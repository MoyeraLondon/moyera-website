import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/content", () => ({
  getSite: vi.fn(async () => ({ email: "info@moyeralondon.com" })),
}));

const example = {
  type: "General Enquiry",
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Please contact me about the available services.",
  consent: true,
};

let POST: (request: Request) => Promise<Response>;
let provider: ReturnType<typeof vi.fn>;

function makeRequest(
  body: BodyInit | ReadableStream<Uint8Array> | null,
  headers: Record<string, string> = {}
): Request {
  return new Request("https://www.moyera.com/api/enquiries", {
    method: "POST",
    headers: {
      origin: "https://www.moyera.com",
      "content-type": "application/json",
      "x-forwarded-for": "192.0.2.25",
      ...headers,
    },
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
}

function chunkStream(chunks: Uint8Array[]) {
  let reads = 0;
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (reads === chunks.length) {
          controller.close();
        } else {
          controller.enqueue(chunks[reads++]);
        }
      },
      cancel() {
        cancelled = true;
      },
    },
    { highWaterMark: 0 }
  );
  return { stream, state: () => ({ reads, cancelled }) };
}

function bytesInChunks(text: string, size: number): Uint8Array[] {
  const bytes = new TextEncoder().encode(text);
  const chunks: Uint8Array[] = [];
  for (let index = 0; index < bytes.length; index += size)
    chunks.push(bytes.slice(index, index + size));
  return chunks;
}

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("MOYERA_DELIVERY_URL", "https://delivery.example/webhook");
  vi.stubEnv("MOYERA_DELIVERY_TOKEN", "server-only-token");
  vi.stubEnv("SITE_URL", "https://www.moyera.com/");
  provider = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
  vi.stubGlobal("fetch", provider);
  ({ POST } = await import("../app/api/enquiries/route"));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Legacy enquiry bounded request handling", () => {
  it("rejects an oversized stream early without Content-Length or delivery", async () => {
    const chunks = Array.from({ length: 32 }, () =>
      new Uint8Array(4096).fill(120)
    );
    const input = chunkStream(chunks);
    const request = makeRequest(input.stream);
    expect(request.headers.has("content-length")).toBe(false);
    const response = await POST(request);
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: "The enquiry is too large.",
    });
    expect(input.state().reads).toBeLessThan(chunks.length);
    expect(input.state().cancelled).toBe(true);
    expect(provider).not.toHaveBeenCalled();
  });

  it("rejects a single oversized chunk even if cancellation fails", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(100000).fill(120));
      },
      cancel() {
        throw new Error("cancellation failed");
      },
    });
    expect((await POST(makeRequest(stream))).status).toBe(413);
    expect(provider).not.toHaveBeenCalled();
  });

  it("rejects an oversized declared length before reading the request", async () => {
    const input = chunkStream([
      new TextEncoder().encode(JSON.stringify(example)),
    ]);
    expect(
      (await POST(makeRequest(input.stream, { "content-length": "20001" })))
        .status
    ).toBe(413);
    expect(input.state().reads).toBe(0);
    expect(provider).not.toHaveBeenCalled();
  });

  it("enforces the existing 20,000 UTF-16 code-unit boundary", async () => {
    const json = JSON.stringify(example);
    const atLimit = json + " ".repeat(20000 - json.length);
    expect((await POST(makeRequest(atLimit))).status).toBe(200);
    expect((await POST(makeRequest(atLimit + " "))).status).toBe(413);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("accepts a valid multibyte request over 20,000 bytes when within the character limit", async () => {
    const text =
      "\ufeff" +
      JSON.stringify({ ...example, extra: "漢".repeat(8000) + "😀" });
    expect(new TextEncoder().encode(text).byteLength).toBeGreaterThan(20000);
    expect(text.length).toBeLessThan(20000);
    const input = chunkStream(bytesInChunks(text, 7));
    const response = await POST(makeRequest(input.stream));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      accepted: true,
      reference: expect.any(String),
    });
    expect(provider).toHaveBeenCalledTimes(1);
    const options = provider.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(options.body))).toMatchObject({
      to: "info@moyeralondon.com",
      enquiry: example,
    });
  });

  it.each(["{", "", '{"name":'])(
    "returns the existing 400 for malformed or empty JSON",
    async body => {
      expect((await POST(makeRequest(body))).status).toBe(400);
      expect(provider).not.toHaveBeenCalled();
    }
  );

  it("returns 400 when a stream fails before the limit", async () => {
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error("stream failure"));
      },
    });
    expect((await POST(makeRequest(stream))).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });

  it("preserves setup and origin checks before reading or delivery", async () => {
    vi.stubEnv("MOYERA_DELIVERY_URL", "");
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(503);
    vi.stubEnv("MOYERA_DELIVERY_URL", "https://delivery.example/webhook");
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            origin: "https://other.example",
          })
        )
      ).status
    ).toBe(403);
    expect(provider).not.toHaveBeenCalled();
  });

  it.each([
    "http://delivery.example/webhook",
    "ftp://delivery.example/webhook",
    "https://",
    "https://delivery.example:99999/webhook",
    "https://user@delivery.example/webhook",
    "https://user:secret@delivery.example/webhook",
    "https://:secret@delivery.example/webhook",
    "https://delivery.example@",
  ])("rejects an invalid or credential-bearing delivery URL", async url => {
    vi.stubEnv("MOYERA_DELIVERY_URL", url);
    const response = await POST(makeRequest(JSON.stringify(example)));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "The delivery service is not configured correctly.",
    });
    expect(provider).not.toHaveBeenCalled();
  });

  it("sends a valid HTTPS webhook with redirect following disabled", async () => {
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(provider).toHaveBeenCalledWith(
      "https://delivery.example/webhook",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        headers: expect.objectContaining({
          Authorization: "Bearer server-only-token",
        }),
      })
    );
  });

  it("returns a privacy-safe failure when fetch rejects a redirect", async () => {
    provider.mockRejectedValue(
      new TypeError("redirect to https://other.example with server-only-token")
    );
    const response = await POST(makeRequest(JSON.stringify(example)));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error:
        "The enquiry could not be delivered. Please email MOYERA directly.",
    });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(provider.mock.calls[0][1]).toMatchObject({ redirect: "error" });
  });

  it("does not retry if a mocked delivery service returns a redirect response", async () => {
    provider.mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "https://other.example/" },
      })
    );
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(502);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(provider.mock.calls[0][1]).toMatchObject({ redirect: "error" });
  });

  it("continues to allow delivery without an optional token", async () => {
    vi.stubEnv("MOYERA_DELIVERY_TOKEN", "");
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(provider.mock.calls[0][1].headers).toEqual({
      "Content-Type": "application/json",
    });
  });

  it("accepts the two approved production origins without trusting another origin", async () => {
    vi.stubEnv("SITE_URL", "https://moyera.com/");
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), { origin: "https://moyera.com" })
        )
      ).status
    ).toBe(200);
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            origin: "https://www.moyera.com",
          })
        )
      ).status
    ).toBe(200);
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            origin: "https://other.example",
          })
        )
      ).status
    ).toBe(403);
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it("continues to restrict non-production sites to their configured origin", async () => {
    vi.stubEnv("SITE_URL", "https://staging.example/");
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            origin: "https://staging.example",
          })
        )
      ).status
    ).toBe(200);
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), { origin: "https://moyera.com" })
        )
      ).status
    ).toBe(403);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it.each([{ consent: false }, { website: "spam" }])(
    "preserves server-side consent and honeypot rejection",
    async overrides => {
      expect(
        (await POST(makeRequest(JSON.stringify({ ...example, ...overrides }))))
          .status
      ).toBe(400);
      expect(provider).not.toHaveBeenCalled();
    }
  );

  it("preserves the existing provider-failure response", async () => {
    provider.mockResolvedValue(new Response(null, { status: 503 }));
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(502);
  });

  it("limits concurrent requests before consuming more than five bodies", async () => {
    const inputs = Array.from({ length: 20 }, () =>
      chunkStream([new TextEncoder().encode(JSON.stringify(example))])
    );
    const responses = await Promise.all(
      inputs.map(input => POST(makeRequest(input.stream)))
    );
    expect(responses.filter(response => response.status === 200)).toHaveLength(
      5
    );
    expect(responses.filter(response => response.status === 429)).toHaveLength(
      15
    );
    expect(inputs.filter(input => input.state().reads > 0)).toHaveLength(5);
    expect(provider).toHaveBeenCalledTimes(5);
  });

  it("counts malformed, invalid, oversized streamed, and failed-delivery attempts", async () => {
    expect((await POST(makeRequest("{"))).status).toBe(400);
    expect(
      (await POST(makeRequest(JSON.stringify({ ...example, consent: false }))))
        .status
    ).toBe(400);
    const broken = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error("stream failure"));
      },
    });
    expect((await POST(makeRequest(broken))).status).toBe(400);
    expect(
      (await POST(makeRequest(chunkStream([new Uint8Array(20001)]).stream)))
        .status
    ).toBe(413);
    provider.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(502);
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(429);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("prefers a valid Netlify connection IP over varying forwarded values", async () => {
    for (let index = 1; index <= 5; index++) {
      const response = await POST(
        makeRequest(JSON.stringify(example), {
          "x-nf-client-connection-ip": "2001:db8::1",
          "x-forwarded-for": `198.51.100.${index}`,
        })
      );
      expect(response.status).toBe(200);
    }
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            "x-nf-client-connection-ip": "2001:db8::1",
            "x-forwarded-for": "198.51.100.6",
          })
        )
      ).status
    ).toBe(429);
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            "x-nf-client-connection-ip": "2001:db8::2",
            "x-forwarded-for": "198.51.100.1",
          })
        )
      ).status
    ).toBe(200);
    expect(provider).toHaveBeenCalledTimes(6);
  });

  it("falls back to the first valid forwarded IP when the Netlify IP is invalid or absent", async () => {
    for (let index = 0; index < 5; index++) {
      const response = await POST(
        makeRequest(JSON.stringify(example), {
          "x-nf-client-connection-ip": index % 2 ? "" : "not-an-ip",
          "x-forwarded-for": "2001:db8::123, 192.0.2.1",
        })
      );
      expect(response.status).toBe(200);
    }
    const noNetlifyHeader = makeRequest(JSON.stringify(example), {
      "x-forwarded-for": "2001:db8::123, 192.0.2.99",
    });
    expect(noNetlifyHeader.headers.has("x-nf-client-connection-ip")).toBe(
      false
    );
    expect((await POST(noNetlifyHeader)).status).toBe(429);
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            "x-nf-client-connection-ip": "invalid",
            "x-forwarded-for": "198.51.100.40",
          })
        )
      ).status
    ).toBe(200);
    expect(provider).toHaveBeenCalledTimes(6);
  });

  it("groups absent or invalid IP headers under unknown instead of trusting them", async () => {
    const forwardedValues = [
      "invalid-one",
      "198.51.100.01",
      "unknown, 198.51.100.1",
      "[2001:db8::1]",
      "192.0.2.10:443",
    ];
    for (const value of forwardedValues) {
      const response = await POST(
        makeRequest(JSON.stringify(example), {
          "x-nf-client-connection-ip": "invalid-netlify-ip",
          "x-forwarded-for": value,
        })
      );
      expect(response.status).toBe(200);
    }
    const absent = makeRequest(JSON.stringify(example));
    absent.headers.delete("x-forwarded-for");
    expect(absent.headers.has("x-nf-client-connection-ip")).toBe(false);
    expect((await POST(absent)).status).toBe(429);
    expect(provider).toHaveBeenCalledTimes(5);
  });

  it("allows a client again after its 15-minute window expires", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1800000000000);
    for (let index = 0; index < 5; index++)
      expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(
        200
      );
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(429);
    now.mockReturnValue(1800000000000 + 15 * 60 * 1000 + 1);
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(6);
  });

  it("bounds the active client map without blocking an existing client", async () => {
    for (let index = 0; index < 10000; index++) {
      const ip = `198.18.${Math.floor(index / 256)}.${index % 256}`;
      const response = await POST(makeRequest(null, { "x-forwarded-for": ip }));
      expect(response.status).toBe(400);
    }
    const overflow = await POST(
      makeRequest(JSON.stringify(example), { "x-forwarded-for": "198.19.0.1" })
    );
    expect(overflow.status).toBe(429);
    expect(await overflow.json()).toEqual({ error: "Please try again later." });
    expect(
      (
        await POST(
          makeRequest(JSON.stringify(example), {
            "x-forwarded-for": "198.18.0.0",
          })
        )
      ).status
    ).toBe(200);
    expect(provider).toHaveBeenCalledTimes(1);
  }, 30000);

  it("preserves the five-enquiry per-instance rate limit", async () => {
    for (let index = 0; index < 5; index++)
      expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(
        200
      );
    expect((await POST(makeRequest(JSON.stringify(example)))).status).toBe(429);
    expect(provider).toHaveBeenCalledTimes(5);
  });
});
