import { afterEach, describe, expect, it, vi } from "vitest";
import { getContent } from "../lib/content";
import { metadataFor } from "../lib/routes";

afterEach(() => vi.unstubAllEnvs());

describe("production handover security", () => {
  it("uses the requested apex canonical origin when no override is set", async () => {
    vi.stubEnv("SITE_URL", "");
    const metadata = metadataFor("/contact", await getContent());
    expect(metadata.alternates?.canonical).toBe("https://moyera.com/contact");
    expect(metadata.openGraph?.url).toBe("https://moyera.com/contact");
  });

  it.each(["production", "development"])("retains protected same-origin policy and approved Preview embedding in %s", async environment => {
    vi.stubEnv("NODE_ENV", environment);
    vi.resetModules();
    const { default: config } = await import("../next.config");
    if (!config.headers) throw new Error("Expected security headers");
    const groups = await config.headers();
    const site = groups.find(group => group.source === "/:path*")!;
    const headers = new Map(site.headers.map(header => [header.key.toLowerCase(), header.value]));
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(headers.get("strict-transport-security")).toBe("max-age=31536000");
    expect(groups.flatMap(group => group.headers).some(header => header.key.toLowerCase() === "x-frame-options")).toBe(false);
    // Literal approved draft next.config.ts policy. Browser form/provider access
    // remains same-origin; frame ancestors allow only self and approved Preview.
    const approvedCsp = [
      "default-src 'self'", "base-uri 'self'", "object-src 'none'",
      `script-src 'self' 'unsafe-inline'${environment === "development" ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://*.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://manus.im https://*.manus.im https://*.manus.computer https://*.manuscdn.com`,
      "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:",
      "font-src 'self' data:", "media-src 'self' blob:",
      "connect-src 'self' https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.g.doubleclick.net https://*.google.com https://*.google.co.uk https://pagead2.googlesyndication.com https://www.googleadservices.com https://*.manus.computer wss://*.manus.computer https://manus.im https://*.manus.im https://*.manuscdn.com ws://localhost:* ws://127.0.0.1:*",
      "frame-src 'self' https://www.googletagmanager.com https://td.doubleclick.net https://*.doubleclick.net", "form-action 'self'",
      "frame-ancestors 'self' https://manus.im https://*.manus.im https://manus.ai https://*.manus.ai https://*.manus.computer",
    ].join("; ");
    expect(headers.get(environment === "development" ? "content-security-policy-report-only" : "content-security-policy")).toBe(approvedCsp);
    if (environment === "development") expect(headers.get("content-security-policy")).toBe("base-uri 'self'; object-src 'none'");
    else expect(headers.has("content-security-policy-report-only")).toBe(false);
    expect(groups.find(group => group.source === "/api/:path*")?.headers).toEqual([
      { key: "Cache-Control", value: "private, no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ]);
    expect(config.outputFileTracingIncludes).toEqual({ "/*": ["./content/*.json", "./content/insights-published/**/*.json"] });
    expect(config.outputFileTracingExcludes).toEqual({ "/*": ["./content/insights-editorial/**", "./content/insights-private-media/**", "./content/editorial/**", "./content/flagship-private-media/**"] });
  });
});
