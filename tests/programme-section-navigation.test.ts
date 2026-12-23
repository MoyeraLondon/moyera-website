import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, existsSync } from "node:fs";
import { NextRequest } from "next/server";
import { getContent } from "../lib/content";
import { allRoutes } from "../lib/routes";
import { pageStructuredData } from "../lib/structured-data";
import { STATIC_REDIRECTS } from "../lib/canonical-paths";
import {
  programmeSectionHref,
  PROGRAMME_SECTION_IDS,
} from "../lib/programme-sections";
import { proxy } from "../proxy";
import {
  ConsultingHomePage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import { ProgrammePhotoCard } from "../components/ProgrammePhotoCard";

const data = await getContent();
const home = renderToStaticMarkup(createElement(ConsultingHomePage, { data }));
const landing = renderToStaticMarkup(
  createElement(ConsultingServicesPage, { data })
);
const sections = {
  "digital-leadership": "digital-project-product-ai-leadership",
  "workflow-pilot": "digital-workflow-pilot",
  "leadership-lab": "project-implementation-change-adoption",
  "ai-governance-review": "ai-governance-readiness-review",
};
const oldUrls = [
  "/what-we-do/project-implementation-change-adoption",
  "/services/project-implementation-change-adoption",
  "/london/services/project-implementation-change-adoption",
  "/london/what-we-do/project-implementation-change-adoption",
];

describe("flagship programmes use What We Do sections only", () => {
  it("has the four literal title-based lowercase IDs", () =>
    expect(PROGRAMME_SECTION_IDS).toEqual(sections));
  it.each(Object.entries(sections))(
    "links both card renderers to the correct %s section",
    (id, section) => {
      const href = `/what-we-do#${section}`;
      expect(programmeSectionHref(id)).toBe(href);
      const card = home.match(
        new RegExp(`<a(?=[^>]*data-programme="${id}")[^>]*>[\\s\\S]*?<\\/a>`)
      )?.[0];
      expect(card).toContain(`href="${href}"`);
      expect(card).toContain("Learn more");
      const generic = renderToStaticMarkup(
        createElement(ProgrammePhotoCard, {
          programme: {
            id,
            title: "Programme",
            duration: "Duration",
            promise: "Existing promise",
            image: "/images/moyera-london-digital-workflow-pilot.jpg",
            focal: "50% 50%",
          },
        })
      );
      expect(generic).toContain(`href="${href}"`);
      expect(landing).toMatch(new RegExp(`<article[^>]*id="${section}"`));
      expect(landing).toContain(`id="${id}" class="programme-legacy-anchor"`);
    }
  );
  it.each(oldUrls)(
    "redirects %s directly with HTTP301 and preserves queries before the fragment",
    source => {
      expect(STATIC_REDIRECTS[source]).toBe(
        "/what-we-do#project-implementation-change-adoption"
      );
      const response = proxy(
        new NextRequest(`http://localhost:3002${source}?ref=test&ref=two`)
      );
      expect(response.status).toBe(301);
      expect(response.headers.get("location")).toBe(
        "http://localhost:3002/what-we-do?ref=test&ref=two#project-implementation-change-adoption"
      );
      const redirects = readFileSync("public/_redirects", "utf8");
      expect(redirects).toContain(
        `${source} /what-we-do#project-implementation-change-adoption 301!`
      );
      expect(redirects).toContain(
        `https://www.moyera.com${source} https://moyera.com/what-we-do#project-implementation-change-adoption 301!`
      );
    }
  );
  it("removes the standalone renderer and public route, leaving all other routes", () => {
    expect(existsSync("components/ImplementationDetailPage.tsx")).toBe(false);
    expect(allRoutes(data)).toHaveLength(32); // +2 Insights article documents (9 and 13 Dec 2026). +2 (23 Dec 2026).
    const manifest = JSON.parse(
      readFileSync("public/manus-routes.json", "utf8")
    );
    expect(manifest.routes.filter((r: { path: string }) => r.path !== "/insights/:slug").map((r: { path: string }) => r.path).sort()).toEqual(
      allRoutes(data)
        .map(r => r.path)
        .sort()
    );
    expect(manifest.routes.filter((r: { path: string }) => r.path === "/insights/:slug")).toEqual([{ path: "/insights/:slug", title: "Published Insight" }]);
    expect(
      manifest.routes.some((r: { path: string }) => oldUrls.includes(r.path))
    ).toBe(false);
    expect(readFileSync("app/[[...slug]]/page.tsx", "utf8")).not.toContain(
      "ImplementationDetailPage"
    );
  });
  it("models all four flagship services on their actual sections, with no standalone service URL", () => {
    const graph = pageStructuredData("/what-we-do", data)["@graph"];
    const services = graph.filter(n => n["@type"] === "Service");
    expect(services).toHaveLength(4);
    expect(services.map(n => n.url).sort()).toEqual(
      Object.values(sections)
        .map(id => `https://moyera.com/what-we-do#${id}`)
        .sort()
    );
    expect(
      graph.find(n => n["@type"] === "ItemList")?.itemListElement as unknown[]
    ).toHaveLength(4);
  });
});
