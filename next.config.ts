import type { NextConfig } from "next";
import { seoRedirects } from "./lib/seo-redirects";

// Browser enquiries remain same-origin; provider endpoints and credentials are unchanged.
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://*.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://manus.im https://*.manus.im https://*.manus.computer https://*.manuscdn.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "connect-src 'self' https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.g.doubleclick.net https://*.google.com https://*.google.co.uk https://pagead2.googlesyndication.com https://www.googleadservices.com https://*.manus.computer wss://*.manus.computer https://manus.im https://*.manus.im https://*.manuscdn.com ws://localhost:* ws://127.0.0.1:*",
  "frame-src 'self' https://www.googletagmanager.com https://td.doubleclick.net https://*.doubleclick.net",
  "form-action 'self'",
  "frame-ancestors 'self' https://manus.im https://*.manus.im https://manus.ai https://*.manus.ai https://*.manus.computer",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  htmlLimitedBots: /.*/,
  allowedDevOrigins: ["*.manus.computer", "127.0.0.1", "localhost"],
  // Retain published runtime records, never private editorial records or uploads.
  outputFileTracingIncludes: { "/*": ["./content/*.json", "./content/insights-published/**/*.json"] },
  outputFileTracingExcludes: { "/*": [
    "./content/insights-editorial/**", "./content/insights-private-media/**",
    "./content/editorial/**", "./content/flagship-private-media/**",
  ] },
  async redirects() {
    const rules = await seoRedirects();
    // Canonical host redirects apply to pages, not API origin checks or POSTs.
    return rules.map(rule => rule.source === "/:path*" && "has" in rule
      ? { ...rule, source: "/:path((?!api(?:/|$)).*)" }
      : rule);
  },
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        // Preserve the production minimum even when the draft CSP is report-only.
        ...(process.env.NODE_ENV === "development" ? [
          { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'" },
        ] : []),
        { key: process.env.NODE_ENV === "development" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", value: csp },
        { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
      ] },
      { source: "/api/:path*", headers: [
        { key: "Cache-Control", value: "private, no-store" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ] },
      { source: "/404", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
      { source: "/_next/static/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/images/seo/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/images/optimized/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/fonts/:name([a-zA-Z0-9-]+-[a-f0-9]{16}).:ext(woff|woff2)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};
export default nextConfig;
