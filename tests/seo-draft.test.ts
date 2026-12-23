import { describe, expect, it } from "vitest";
import { getContent } from "../lib/content";
import { allRoutes, metadataFor } from "../lib/routes";
import {
  breadcrumbsFor,
  courseMeta,
  getDraftSeo,
  SEO_TITLE_SUFFIX,
} from "../lib/seo-draft";
import { STATIC_REDIRECTS } from "../lib/canonical-paths";
import { seoRedirects } from "../lib/seo-redirects";
import {
  organization,
  pageStructuredData,
  siteStructuredData,
} from "../lib/structured-data";
import { articlePath } from "../lib/business";
import { insightFaqs } from "../lib/insight-documents";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";

const data = await getContent();
const routes = allRoutes(data);
describe("content 21 + 22 draft SEO", () => {
  it("preserves 30 public routes after retiring the standalone Implementation page", () => {
    expect(routes).toHaveLength(32); // +2 Insights article documents (9 and 13 Dec 2026). +2 (23 Dec 2026).
    expect(routes.map(route => route.path)).toContain("/what-we-do");
    expect(routes.map(route => route.path)).not.toContain(
      "/what-we-do/project-implementation-change-adoption"
    );
    expect(routes.map(route => route.path)).not.toContain("/services");
  });
  it("uses absolute apex sharing and self-referencing canonicals on every page", () => {
    for (const route of routes) {
      const meta = metadataFor(route.path, data);
      expect(meta.alternates?.canonical).toBe(
        `https://moyera.com${route.path}`
      );
      expect(meta.openGraph?.url).toBe(`https://moyera.com${route.path}`);
      expect(meta.openGraph?.siteName).toBe("MOYERA London");
      const sample = data.articles.some(article => article.isSample && articlePath(article) === route.path);
      expect(meta.robots).toEqual({ index: !sample, follow: true });
      expect(JSON.stringify(meta.openGraph)).toContain(
        '"width":1200,"height":630'
      );
    }
  });
  it("keeps course summaries/status without publishing course FAQs", () => {
    for (const course of data.courses) {
      const seo = courseMeta(course);
      expect(seo.faqs).toEqual([]);
      if (course.status === "COMING SOON")
        expect(seo.summary).toContain("in development");
    }
  });
  it("has direct HTTP301 redirect destinations with no landing-page chains", async () => {
    expect(STATIC_REDIRECTS["/services"]).toBe("/what-we-do");
    expect(
      STATIC_REDIRECTS["/services/project-implementation-change-adoption"]
    ).toBe("/what-we-do#project-implementation-change-adoption");
    for (const redirect of await seoRedirects()) {
      expect(redirect.statusCode).toBe(301);
      expect(
        STATIC_REDIRECTS[redirect.destination.split("#")[0]],
        redirect.source
      ).toBeUndefined();
    }
  });
  it("forwards repeated queries in direct landing and child HTTP301 responses", () => {
    for (const [source, target] of [
      ["/services", "/what-we-do"],
      [
        "/services/project-implementation-change-adoption",
        "/what-we-do#project-implementation-change-adoption",
      ],
    ]) {
      const response = proxy(
        new NextRequest(
          `http://localhost:3000${source}?tag=one&tag=two&source=qa`
        )
      );
      expect(response.status).toBe(301);
      const expected = new URL(target, "http://localhost:3000");
      expected.search = "?tag=one&tag=two&source=qa";
      expect(response.headers.get("location")).toBe(expected.toString());
    }
  });
  it("combines the old route and www host into a single final-origin HTTP301", () => {
    const response = proxy(
      new NextRequest("https://www.moyera.com/services?source=qa", {
        headers: { host: "www.moyera.com", "x-forwarded-proto": "https" },
      })
    );
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(
      "https://moyera.com/what-we-do?source=qa"
    );
  });
  it("shares entity identity and breadcrumbs without non-Contact FAQ graphs", () => {
    expect(organization.legalName).toBe("MOYERA Ltd");
    expect(organization.founder.name).toBe("Stephane Forbes");
    expect(siteStructuredData["@graph"]).toHaveLength(2);
    for (const route of routes) {
      const graph = pageStructuredData(route.path, data)["@graph"];
      const breadcrumbs = graph.find(
        node => node["@type"] === "BreadcrumbList"
      );
      if (route.path !== "/")
        expect(breadcrumbs?.itemListElement).toHaveLength(
          breadcrumbsFor(route.path, data).length
        );
      const faq = graph.find(node => node["@type"] === "FAQPage");
      const visible = getDraftSeo(route.path, data).faqs;
      expect(visible).toEqual([]);
      // Article documents mark up only their own visible FAQ section, word for word.
      const article = data.articles.find(item => articlePath(item) === route.path);
      const articleFaqs = article && article.markdown === undefined ? insightFaqs(article.slug) : [];
      if (articleFaqs.length) {
        expect(faq?.mainEntity).toEqual(articleFaqs.map(item => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })));
      } else {
        expect(faq).toBeUndefined();
      }
    }
  });
});
