import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  contactEnquirySchema,
  CONTACT_DELIVERY_ERROR,
} from "../lib/contact-enquiry";
import type { ContactEnquiry } from "../lib/contact-enquiry";
import { readFile } from "node:fs/promises";

const site = vi.hoisted(() => ({ publicOrigin: "https://www.moyera.com" }));
vi.mock("../lib/content", () => ({ getSite: vi.fn(async () => site) }));

const example: ContactEnquiry = {
  firstName: "Ada",
  surname: "Lovelace",
  email: "ada@example.com",
  phone: "+44 20 1234 5678",
  organisation: "Example Organisation",
  message: "Hello",
  consent: true,
  website: "",
};
let POST: (request: Request) => Promise<Response>;
let provider: ReturnType<typeof vi.fn>;

function request(
  data: unknown = example,
  headers: Record<string, string> = {}
): Request {
  return new Request("https://untrusted-host.example/api/contact", {
    method: "POST",
    headers: {
      origin: "https://www.moyera.com",
      "content-type": "application/json",
      "x-forwarded-for": "192.0.2.5",
      ...headers,
    },
    body: JSON.stringify(data),
  });
}

function acceptedResponse(status = 200): Response {
  return Response.json({ id: "resend-accepted-id" }, { status });
}

async function expectGenericFailure(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ error: CONTACT_DELIVERY_ERROR });
}

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("RESEND_API_KEY", "test-server-only-key");
  vi.stubEnv("SITE_URL", "https://www.moyera.com/");
  site.publicOrigin = "https://www.moyera.com";
  // All tests replace global fetch before the route is imported or invoked.
  provider = vi.fn().mockImplementation(async () => acceptedResponse());
  vi.stubGlobal("fetch", provider);
  ({ POST } = await import("../app/api/contact/route"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Contact-only validation", () => {
  it("trims fields, allows short messages and defaults optional details", () => {
    const result = contactEnquirySchema.parse({
      ...example,
      firstName: " Ada ",
      email: " ada@example.com ",
      message: " Hi ",
      phone: undefined,
      organisation: undefined,
    });
    expect(result).toMatchObject({
      firstName: "Ada",
      email: "ada@example.com",
      message: "Hi",
      phone: "",
      organisation: "",
    });
  });
  it.each([
    { firstName: " " },
    { surname: "" },
    { email: "invalid" },
    { message: " " },
    { message: "x".repeat(5001) },
    { consent: false },
    { consent: undefined },
    { website: "spam" },
    { firstName: "Ada\r\nBcc: victim@example.com" },
    { phone: "x".repeat(81) },
    { organisation: "x".repeat(161) },
  ])("rejects invalid Contact details %#", overrides => {
    expect(
      contactEnquirySchema.safeParse({ ...example, ...overrides }).success
    ).toBe(false);
  });
});

describe("Contact delivery via Resend (all provider calls mocked)", () => {
  it("sends the requested fields to Resend with the fixed sender, recipient, and visitor reply-to", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const result = await response.json();
    expect(result).toEqual({ accepted: true, reference: expect.any(String) });
    expect(result.reference).not.toBe("resend-accepted-id");
    expect(provider).toHaveBeenCalledTimes(1);
    const [url, options] = provider.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(options.method).toBe("POST");
    expect(options.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer test-server-only-key",
      "Idempotency-Key": result.reference,
    });
    expect(result.reference).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(options.redirect).toBe("error");
    expect(timeout).toHaveBeenCalledWith(10000);
    expect(options.signal).toBeInstanceOf(AbortSignal);
    const payload = JSON.parse(options.body);
    expect(payload).toEqual({
      from: "MOYERA <no-reply@send.moyera.com>",
      to: ["info@moyera.com"],
      subject: "Website enquiry from Ada Lovelace",
      reply_to: "ada@example.com",
      text: expect.any(String),
    });
    for (const value of [
      `Reference: ${result.reference}`,
      "First name: Ada",
      "Surname: Lovelace",
      "Email address: ada@example.com",
      "Phone: +44 20 1234 5678",
      "Organisation: Example Organisation",
      "Consent: Agreed",
      "Hello",
    ]) {
      expect(payload.text).toContain(value);
    }
  });

  it("reuses a client UUID and identical provider payload after an ambiguous delivery failure", async () => {
    const id = "a93e512f-4f66-4b22-a804-1a44e23c083d";
    provider.mockRejectedValueOnce(new Error("connection lost after send"));
    await expectGenericFailure(
      await POST(request(example, { "idempotency-key": id })),
      502
    );
    const response = await POST(request(example, { "idempotency-key": id }));
    expect(await response.json()).toEqual({ accepted: true, reference: id });
    expect(provider).toHaveBeenCalledTimes(2);
    const first = provider.mock.calls[0][1];
    const second = provider.mock.calls[1][1];
    expect(first.headers["Idempotency-Key"]).toBe(id);
    expect(second.headers).toEqual(first.headers);
    expect(second.body).toBe(first.body);
    expect(JSON.parse(first.body).text).toContain(`Reference: ${id}`);
  });

  it("generates distinct UUID v4 identifiers for older clients without the header", async () => {
    const one = await (await POST(request())).json();
    const two = await (await POST(request())).json();
    const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(one.reference).toMatch(uuidV4);
    expect(two.reference).toMatch(uuidV4);
    expect(two.reference).not.toBe(one.reference);
    expect(provider.mock.calls[0][1].headers["Idempotency-Key"]).toBe(one.reference);
    expect(provider.mock.calls[1][1].headers["Idempotency-Key"]).toBe(two.reference);
  });

  it.each([
    "",
    "not-a-uuid",
    "a93e512f-4f66-1b22-a804-1a44e23c083d",
    "a93e512f-4f66-4b22-7804-1a44e23c083d",
    "a93e512f-4f66-4b22-a804-1a44e23c083d-extra",
    "a93e512f-4f66-4b22-a804-1a44e23c083d, a93e512f-4f66-4b22-a804-1a44e23c083d",
  ])("rejects an invalid supplied idempotency key %j generically", async id => {
    await expectGenericFailure(
      await POST(request(example, { "idempotency-key": id })),
      400
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it("accepts uppercase UUID v4 keys without changing the reference", async () => {
    const id = "A93E512F-4F66-4B22-A804-1A44E23C083D";
    const response = await POST(request(example, { "idempotency-key": id }));
    expect(await response.json()).toEqual({ accepted: true, reference: id });
    expect(provider.mock.calls[0][1].headers["Idempotency-Key"]).toBe(id);
  });

  it("rejects native URL-encoded form POSTs without invoking the provider", async () => {
    const nativePost = new Request("https://www.moyera.com/api/contact", {
      method: "POST",
      headers: {
        origin: "https://www.moyera.com",
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ email: "ada@example.com", message: "Hi" }),
    });
    await expectGenericFailure(await POST(nativePost), 415);
    expect(provider).not.toHaveBeenCalled();
  });

  it("supports optional details and a missing honeypot", async () => {
    const {
      phone: _phone,
      organisation: _organisation,
      website: _website,
      ...minimal
    } = example;
    expect((await POST(request(minimal))).status).toBe(200);
    const payload = JSON.parse(provider.mock.calls[0][1].body);
    expect(payload.text).toContain("Phone: Not provided");
    expect(payload.text).toContain("Organisation: Not provided");
  });

  it.each([200, 201, 202])(
    "accepts a successful response %s only with an email id",
    async status => {
      provider.mockResolvedValue(acceptedResponse(status));
      expect((await POST(request())).status).toBe(200);
    }
  );

  it.each([undefined, "", "   "])(
    "fails closed when the API key is missing or blank",
    async key => {
      vi.stubEnv("RESEND_API_KEY", key);
      await expectGenericFailure(await POST(request()), 503);
      expect(provider).not.toHaveBeenCalled();
    }
  );

  it.each([400, 401, 409, 429, 503, 302])(
    "does not accept provider HTTP failure %s or inspect its body",
    async status => {
      const upstream = new Response("private provider details", { status });
      const json = vi.spyOn(upstream, "json");
      provider.mockResolvedValue(upstream);
      await expectGenericFailure(await POST(request()), 502);
      expect(json).not.toHaveBeenCalled();
    }
  );

  it("hides provider exceptions and does not log sensitive details", async () => {
    const log = vi.spyOn(console, "log");
    const warn = vi.spyOn(console, "warn");
    const error = vi.spyOn(console, "error");
    provider.mockRejectedValue(new Error("private key and visitor details"));
    await expectGenericFailure(await POST(request()), 502);
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    "",
    "not json",
    "null",
    "[]",
    "{}",
    '{"id":null}',
    '{"id":42}',
    '{"id":""}',
    '{"id":"   "}',
    '{"id":{}}',
  ])(
    "rejects a malformed or missing accepted id in a 2xx response: %s",
    async body => {
      provider.mockResolvedValue(new Response(body, { status: 200 }));
      await expectGenericFailure(await POST(request()), 502);
    }
  );

  it("rejects a 204 no-content response because it has no accepted email id", async () => {
    provider.mockResolvedValue(new Response(null, { status: 204 }));
    await expectGenericFailure(await POST(request()), 502);
  });

  it("fails generically when the ten-second timeout aborts the provider request", async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(ms => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), ms);
      return controller.signal;
    });
    let markStarted!: () => void;
    const started = new Promise<void>(resolve => {
      markStarted = resolve;
    });
    provider.mockImplementation((_url, options) => {
      markStarted();
      return new Promise((_resolve, reject) => {
        options.signal.addEventListener("abort", () =>
          reject(new Error("timeout"))
        );
      });
    });
    const pending = POST(request());
    await started;
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(9999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expectGenericFailure(await pending, 502);
    expect(timeout).toHaveBeenCalledWith(10000);
  });

  it.each([
    { website: "bot" },
    { consent: false },
    { consent: undefined },
    { firstName: "" },
    { surname: "" },
    { email: "bad" },
    { message: " " },
    { firstName: "Ada\r\nBcc: victim@example.com" },
  ])("validates contact input on the server %j", async overrides => {
    await expectGenericFailure(
      await POST(request({ ...example, ...overrides })),
      400
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it.each([
    "https://evil.example",
    "null",
    "",
    "https://untrusted-host.example",
    "http://www.moyera.com",
    "https://www.moyera.com.evil.example",
    "https://www.moyera.com:444",
  ])(
    "does not trust an unallowed or absent origin %s even with a production Host header",
    async origin => {
      await expectGenericFailure(
        await POST(request(example, { origin, host: "www.moyera.com" })),
        403
      );
      expect(provider).not.toHaveBeenCalled();
    }
  );

  it.each([
    ["https://moyera.com", "https://moyera.com"],
    ["https://moyera.com", "https://www.moyera.com"],
    ["https://www.moyera.com", "https://moyera.com"],
    ["https://www.moyera.com", "https://www.moyera.com"],
  ])(
    "allows production origin %s configured with request origin %s",
    async (configured, origin) => {
      vi.stubEnv("SITE_URL", configured);
      expect((await POST(request(example, { origin }))).status).toBe(200);
    }
  );

  it("uses only the exact HTTPS origin for a nonproduction SITE_URL", async () => {
    vi.stubEnv("SITE_URL", "https://preview.example:8443/path");
    expect(
      (await POST(request(example, { origin: "https://preview.example:8443" })))
        .status
    ).toBe(200);
    for (const origin of [
      "https://moyera.com",
      "https://www.moyera.com",
      "https://preview.example",
      "http://preview.example:8443",
      "https://other.preview.example:8443",
    ]) {
      await expectGenericFailure(
        await POST(request(example, { origin, host: "preview.example:8443" })),
        403
      );
    }
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("does not treat a nonstandard port on a production hostname as a production origin", async () => {
    vi.stubEnv("SITE_URL", "https://moyera.com:8443");
    expect(
      (await POST(request(example, { origin: "https://moyera.com:8443" })))
        .status
    ).toBe(200);
    await expectGenericFailure(
      await POST(request(example, { origin: "https://moyera.com" })),
      403
    );
    await expectGenericFailure(await POST(request(example)), 403);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("uses SITE_URL, then site.publicOrigin, then the fixed production fallback", async () => {
    vi.stubEnv("SITE_URL", "https://configured.example/");
    expect(
      (await POST(request(example, { origin: "https://configured.example" })))
        .status
    ).toBe(200);
    vi.stubEnv("SITE_URL", "");
    site.publicOrigin = "https://content.example";
    expect(
      (await POST(request(example, { origin: "https://content.example" })))
        .status
    ).toBe(200);
    await expectGenericFailure(await POST(request()), 403);
    site.publicOrigin = "https://moyera.com";
    expect((await POST(request())).status).toBe(200);
    site.publicOrigin = "";
    expect(
      (await POST(request(example, { origin: "https://moyera.com" }))).status
    ).toBe(200);
  });

  it.each([
    "not a url",
    "http://preview.example",
    "https://user:secret@preview.example",
  ])("fails closed for unsafe configured site URL %s", async origin => {
    vi.stubEnv("SITE_URL", origin);
    await expectGenericFailure(await POST(request()), 503);
    expect(provider).not.toHaveBeenCalled();
  });

  it.each(["20001", "-1", "Infinity", "not-a-number"])(
    "rejects invalid or oversized declared content length %s",
    async length => {
      await expectGenericFailure(
        await POST(request(example, { "content-length": length })),
        413
      );
      expect(provider).not.toHaveBeenCalled();
    }
  );

  it("enforces the actual byte limit even when the declared length is small", async () => {
    await expectGenericFailure(
      await POST(
        request(
          { ...example, message: "é".repeat(11000) },
          { "content-length": "1" }
        )
      ),
      413
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it("allows a request of exactly 20,000 bytes", async () => {
    const base = JSON.stringify({ ...example, padding: "" });
    const data = {
      ...example,
      padding: "x".repeat(20000 - Buffer.byteLength(base)),
    };
    expect(Buffer.byteLength(JSON.stringify(data))).toBe(20000);
    expect((await POST(request(data))).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("rejects a streamed body as soon as its accumulated size exceeds the limit", async () => {
    const cancelled = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(12000));
        controller.enqueue(new Uint8Array(8001));
      },
      cancel: cancelled,
    });
    const streamedRequest = new Request("https://www.moyera.com/api/contact", {
      method: "POST",
      headers: {
        origin: "https://www.moyera.com",
        "content-type": "application/json",
      },
      body: stream,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    await expectGenericFailure(await POST(streamedRequest), 413);
    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(provider).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON, missing bodies, and non-JSON content", async () => {
    const malformed = new Request("https://www.moyera.com/api/contact", {
      method: "POST",
      headers: {
        origin: "https://www.moyera.com",
        "content-type": "application/json",
      },
      body: "{",
    });
    const missing = new Request("https://www.moyera.com/api/contact", {
      method: "POST",
      headers: {
        origin: "https://www.moyera.com",
        "content-type": "application/json",
      },
    });
    await expectGenericFailure(await POST(malformed), 400);
    await expectGenericFailure(await POST(missing), 400);
    await expectGenericFailure(
      await POST(request(example, { "content-type": "text/plain" })),
      415
    );
    expect(provider).not.toHaveBeenCalled();
  });

  it("accepts JSON with parameters but rejects misleading media-type prefixes", async () => {
    expect(
      (
        await POST(
          request(example, {
            "content-type": "application/json; charset=utf-8",
          })
        )
      ).status
    ).toBe(200);
    await expectGenericFailure(
      await POST(request(example, { "content-type": "application/jsonp" })),
      415
    );
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("prefers the Netlify client IP over changing forwarded IP values", async () => {
    for (let i = 0; i < 5; i++) {
      expect(
        (
          await POST(
            request(example, {
              "x-nf-client-connection-ip": "192.0.2.44",
              "x-forwarded-for": `198.51.100.${i + 1}`,
            })
          )
        ).status
      ).toBe(200);
    }
    await expectGenericFailure(
      await POST(
        request(example, {
          "x-nf-client-connection-ip": "192.0.2.44",
          "x-forwarded-for": "198.51.100.20",
        })
      ),
      429
    );
    expect(provider).toHaveBeenCalledTimes(5);
  });

  it("limits each client to five attempts in fifteen minutes and resets at the window boundary", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    for (let i = 0; i < 5; i++)
      expect((await POST(request())).status).toBe(200);
    await expectGenericFailure(await POST(request()), 429);
    expect(provider).toHaveBeenCalledTimes(5);
    expect(
      (await POST(request(example, { "x-forwarded-for": "192.0.2.6" }))).status
    ).toBe(200);
    now.mockReturnValue(1_000_000 + 15 * 60 * 1000 - 1);
    await expectGenericFailure(await POST(request()), 429);
    now.mockReturnValue(1_000_000 + 15 * 60 * 1000);
    expect((await POST(request())).status).toBe(200);
    expect(provider).toHaveBeenCalledTimes(7);
  });

  it("uses the first forwarded IP and groups requests without one under unknown", async () => {
    for (let i = 0; i < 5; i++) {
      expect(
        (
          await POST(
            request(example, {
              "x-forwarded-for": `192.0.2.7, 198.51.100.${i}`,
            })
          )
        ).status
      ).toBe(200);
    }
    await expectGenericFailure(
      await POST(
        request(example, { "x-forwarded-for": "192.0.2.7, 203.0.113.1" })
      ),
      429
    );
    for (let i = 0; i < 5; i++) {
      expect(
        (await POST(request(example, { "x-forwarded-for": "" }))).status
      ).toBe(200);
    }
    await expectGenericFailure(
      await POST(request(example, { "x-forwarded-for": "" })),
      429
    );
    expect(provider).toHaveBeenCalledTimes(10);
  });

  it("also rate-limits rejected validation attempts", async () => {
    for (let i = 0; i < 5; i++) {
      await expectGenericFailure(
        await POST(request({ ...example, consent: false })),
        400
      );
    }
    await expectGenericFailure(await POST(request()), 429);
    expect(provider).not.toHaveBeenCalled();
  });
});

describe("Contact form contract", () => {
  it("has only the requested fields and waits for genuine acceptance", async () => {
    const source = await readFile("components/ContactEnquiryForm.tsx", "utf8");
    const fields = [...source.matchAll(/name="([a-zA-Z]+)"/g)].map(
      match => match[1]
    );
    expect(fields).toEqual([
      "firstName",
      "surname",
      "email",
      "phone",
      "organisation",
      "message",
      "website",
      "consent",
    ]);
    expect(source).toContain('fetch("/api/contact"');
    expect(source).toContain("!response.ok");
    expect(source).toContain("json.accepted !== true");
    expect(source).toContain("sending.current");
    expect(source).toContain("disabled={!hydrated || pending}");
    expect(source).toContain(
      'placeholder="Tell us a little about your challenge"'
    );
    expect(source).toMatch(/name="email"[\s\S]*?type="email"[\s\S]*?inputMode="email"[\s\S]*?autoComplete="email"/);
    expect(source).toMatch(/name="phone"[\s\S]*?type="tel"[\s\S]*?inputMode="tel"[\s\S]*?autoComplete="tel"/);
    expect(source).toContain('autoCapitalize="off"');
    expect(source).toContain("spellCheck={false}");
    expect(source).toContain('href="/privacy"');
    expect(source).not.toContain("form.reset");
    expect(source).toContain('href="mailto:info@moyera.com"');
    expect(source).not.toContain("ArrowUpRight");
    expect(source).not.toContain("RESEND_API_KEY");
  });
});
