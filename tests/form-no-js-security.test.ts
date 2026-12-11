import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContactEnquiryForm } from "../components/ContactEnquiryForm";
import { EnquiryForm } from "../components/EnquiryForm";

(globalThis as typeof globalThis & { React: typeof React }).React = React;

afterEach(() => {
  vi.doUnmock("react");
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("server-rendered forms without JavaScript", () => {
  it.each([
    ["Contact", () => createElement(ContactEnquiryForm), "/api/contact"],
    [
      "legacy draft",
      () => createElement(EnquiryForm, { email: "info@moyera.com" }),
      "/api/enquiries",
    ],
    [
      "legacy delivery",
      () =>
        createElement(EnquiryForm, {
          email: "info@moyera.com",
          deliveryAvailable: true,
          business: "studios",
        }),
      "/api/enquiries",
    ],
  ])(
    "renders %s as a disabled POST with an email alternative",
    (_label, render, action) => {
      const html = renderToStaticMarkup(render());
      const form = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/)?.[0];
      expect(form).toBeDefined();
      const opening = form!.match(/^<form\b[^>]*>/)![0];
      expect(opening).toContain('method="post"');
      expect(opening).toContain(`action="${action}"`);
      const submit = form!.match(/<button\b(?=[^>]*type="submit")[^>]*>/)?.[0];
      expect(submit).toContain('disabled=""');
      expect(form).not.toMatch(/\bform(?:action|method)=/i);
      const alternative = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1];
      expect(alternative).toBeDefined();
      expect(alternative).toMatch(
        /<a\s+href="mailto:info@moyera\.com">info@moyera\.com<\/a>/
      );
      expect(alternative).toMatch(/email/i);
    }
  );

  it("does not deliver a native URL-encoded legacy form POST", async () => {
    vi.stubEnv("MOYERA_DELIVERY_URL", "https://delivery.example.invalid");
    vi.stubEnv("SITE_URL", "https://www.moyera.com");
    const provider = vi.fn();
    vi.stubGlobal("fetch", provider);
    const { POST } = await import("../app/api/enquiries/route");
    const response = await POST(
      new Request("https://www.moyera.com/api/enquiries", {
        method: "POST",
        headers: {
          origin: "https://www.moyera.com",
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ email: "ada@example.com", message: "Hi" }),
      })
    );
    expect(response.status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });
});

function find(
  node: React.ReactNode,
  tag: string
): React.ReactElement<Record<string, unknown>> | undefined {
  if (!React.isValidElement<Record<string, unknown>>(node)) return undefined;
  if (node.type === tag) return node;
  for (const child of React.Children.toArray(
    node.props.children as React.ReactNode
  )) {
    const found = find(child, tag);
    if (found) return found;
  }
  return undefined;
}

// Run the actual component handlers with a small hook harness. Fetch is always
// stubbed; these tests never contact a delivery endpoint or email provider.
function hookHarness() {
  const slots: unknown[] = [];
  let cursor = 0;
  let effects: Array<() => void> = [];
  vi.doMock("react", async importOriginal => {
    const actual = await importOriginal<typeof import("react")>();
    return {
      ...actual,
      useState(initial: unknown) {
        const index = cursor++;
        if (!(index in slots))
          slots[index] = typeof initial === "function" ? initial() : initial;
        return [
          slots[index],
          (value: unknown) => {
            slots[index] =
              typeof value === "function" ? value(slots[index]) : value;
          },
        ];
      },
      useRef(initial: unknown) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = { current: initial };
        return slots[index];
      },
      useEffect(effect: () => void) {
        cursor++;
        effects.push(effect);
      },
    };
  });
  return {
    render(component: () => React.ReactNode) {
      cursor = 0;
      effects = [];
      return component();
    },
    flushEffects() {
      effects.forEach(effect => effect());
    },
  };
}

describe("hydration and Contact client retry lifecycle", () => {
  it("enables the legacy submit only after its hydration effect", async () => {
    vi.resetModules();
    const hooks = hookHarness();
    vi.stubGlobal("window", { location: { search: "" } });
    const { EnquiryForm: ClientForm } = await import(
      "../components/EnquiryForm"
    );
    const render = () =>
      hooks.render(() => ClientForm({ email: "info@moyera.com" }));
    expect(find(render(), "button")?.props.disabled).toBe(true);
    hooks.flushEffects();
    expect(find(render(), "button")?.props.disabled).toBe(false);
  });

  it("enables Contact after hydration and keeps a UUID only for the same validated serialized enquiry", async () => {
    vi.resetModules();
    const hooks = hookHarness();
    const { ContactEnquiryForm: ClientForm } = await import(
      "../components/ContactEnquiryForm"
    );
    const render = () => hooks.render(() => ClientForm());
    expect(find(render(), "button")?.props.disabled).toBe(true);
    hooks.flushEffects();
    expect(find(render(), "button")?.props.disabled).toBe(false);

    const firstId = "a93e512f-4f66-4b22-a804-1a44e23c083d";
    const secondId = "b93e512f-4f66-4b22-b804-1a44e23c083d";
    const randomUUID = vi
      .fn()
      .mockReturnValueOnce(firstId)
      .mockReturnValueOnce(secondId);
    vi.stubGlobal("crypto", { randomUUID });
    let rejectFirst!: (error: Error) => void;
    const firstResponse = new Promise((_resolve, reject) => {
      rejectFirst = reject;
    });
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(firstResponse)
      .mockResolvedValueOnce(
        Response.json({ error: "failed" }, { status: 502 })
      )
      .mockResolvedValueOnce(
        Response.json({ error: "failed" }, { status: 502 })
      )
      .mockResolvedValueOnce(Response.json({ accepted: true }));
    vi.stubGlobal("fetch", fetchMock);
    class FakeFormData {
      private fields: Record<string, string>;
      constructor(form: { fields: Record<string, string> }) {
        this.fields = form.fields;
      }
      get(name: string) {
        return this.fields[name] ?? null;
      }
      [Symbol.iterator]() {
        return Object.entries(this.fields)[Symbol.iterator]();
      }
    }
    vi.stubGlobal("FormData", FakeFormData);
    const form = {
      fields: {
        firstName: " Ada ",
        surname: "Lovelace",
        email: "ada@example.com",
        phone: "",
        organisation: "",
        message: "Hello",
        consent: "on",
        website: "",
      },
      querySelector: vi.fn(),
    };
    async function submit() {
      const handler = find(render(), "form")?.props.onSubmit as (event: {
        preventDefault: () => void;
        currentTarget: typeof form;
      }) => Promise<void>;
      await handler({ preventDefault: vi.fn(), currentTarget: form });
    }
    const firstAttempt = submit();
    expect(find(render(), "button")?.props.disabled).toBe(true);
    await submit();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    rejectFirst(new Error("connection lost"));
    await firstAttempt;
    form.fields.email = "invalid";
    await submit(); // invalid details neither send nor create a new identifier
    expect(fetchMock).toHaveBeenCalledTimes(1);
    form.fields.email = "ada@example.com";
    form.fields.firstName = "Ada"; // schema trimming makes this the same validated enquiry
    await submit();
    form.fields.message = "A different enquiry";
    await submit();
    await submit();

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(randomUUID).toHaveBeenCalledTimes(2);
    const attempts = fetchMock.mock.calls.map(([, options]) => options);
    expect(attempts.map(options => options.headers["Idempotency-Key"])).toEqual(
      [firstId, firstId, secondId, secondId]
    );
    expect(attempts[0].body).toBe(attempts[1].body);
    expect(attempts[1].body).not.toBe(attempts[2].body);
    expect(attempts[2].body).toBe(attempts[3].body);
    expect(find(render(), "form")).toBeUndefined();
  });
});
