import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { getContent } from "../lib/content";
import { allRoutes } from "../lib/routes";
import Page, { generateMetadata } from "../app/[[...slug]]/page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/insights",
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
const request = (path: string) => new NextRequest(`https://preview.example.test${path}`);

describe("SEO early error-response boundary", () => {
  it("passes every declared canonical route through without application noindex response headers", async () => {
    const routes = allRoutes(await getContent());
    expect(routes).toHaveLength(32); // +2 Insights article documents (9 and 13 Dec 2026). +2 (23 Dec 2026). // Approved removal of the standalone Implementation route.
    for (const { path } of routes) {
      const response = proxy(request(path));
      expect(response.status, path).toBe(200);
      expect(response.headers.get("x-middleware-next"), path).toBe("1");
      expect(response.headers.get("x-middleware-rewrite"), path).toBeNull();
      expect(response.headers.get("x-robots-tag"), path).toBeNull();
    }
  });
  it("rewrites unknown non-insight paths and malformed insight paths to 404, not a redirect or success shell", () => {
    for (const path of ["/unknown-page", "/academy/unknown-course", "/insights/INVALID", "/insights/invalid--slug", "/insights/one/two", "/404"]) {
      const response = proxy(request(path));
      expect(response.status, path).toBe(404);
      expect(response.headers.get("x-middleware-rewrite"), path).toBe("https://preview.example.test/404");
      expect(response.headers.get("location"), path).toBeNull();
    }
  });
  it("passes valid insight slugs to the dynamic page, which rejects an unknown article and its metadata", async () => {
    const path = "/insights/unknown-article";
    const response = proxy(request(path));
    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    const props = { params: Promise.resolve({ slug: ["insights", "unknown-article"] }), searchParams: Promise.resolve({}) };
    await expect(Page(props)).rejects.toThrow("NOT_FOUND");
    await expect(generateMetadata(props)).rejects.toThrow("NOT_FOUND");
    expect(proxy(request("/insights/newly-published-cms-slug")).headers.get("x-middleware-next")).toBe("1");
  });
  it("leaves canonical/contact/API/static resources untouched and returns required old paths as direct 301s", () => {
    for (const path of ["/", "/about", "/what-we-do", "/contact?type=Individual+Training", "/training-development", "/api/contact", "/api/enquiries", "/api/health", "/images/seo/example.png", "/fonts/example.woff2", "/robots.txt", "/sitemap.xml"]) {
      const response = proxy(request(path));
      expect(response.status, path).toBe(200);
      expect(response.headers.get("x-middleware-next"), path).toBe("1");
      expect(response.headers.get("x-middleware-rewrite"), path).toBeNull();
    }
    // The approved draft proxy now performs these existing aliases itself.
    for (const [source, target] of [["/services", "/what-we-do"], ["/approach", "/about"], ["/offers", "/what-we-do#programmes"], ["/london/contact", "/contact"], ["/insights/ai-governance-before-adoption-public-sector", "/insights/why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector"], ["/academy/ai-marketing", "/academy"]]) {
      const response = proxy(request(source));
      expect(response.status, source).toBe(301);
      expect(response.headers.get("location"), source).toBe(`https://preview.example.test${target}`);
      expect(response.headers.get("x-middleware-next"), source).toBeNull();
      expect(response.headers.get("x-middleware-rewrite"), source).toBeNull();
    }
  });
});
