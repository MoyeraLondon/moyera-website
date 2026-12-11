import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { readFile } from "node:fs/promises";
import {
  Children,
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page from "../app/[[...slug]]/page";
import sitemap from "../app/sitemap";
import * as ConsultingPages from "../components/ConsultingPages";
import { ConsultingMethodSection } from "../components/ConsultingMethodSection";
import { FlagshipProgrammeDetails, ProgrammeJumpNav, type Programme } from "../components/FlagshipProgrammeDetails";
import { ServiceDeliverySection } from "../components/ServiceDeliverySection";
import { EndCTA } from "../components/Primitives";
import { getContent, type Content } from "../lib/content";
import programmeRecords from "../content/flagship-programmes.json";
import {
  allRoutes,
  legacyDestination,
  metadataFor,
  staticRoutes,
} from "../lib/routes";

// Approved draft title-based anchors, pinned independently of the app mapper.
const approvedProgrammeAnchors: Readonly<Record<string, string>> = {
  "digital-leadership": "digital-project-product-ai-leadership",
  "workflow-pilot": "digital-workflow-pilot",
  "leadership-lab": "project-implementation-change-adoption",
  "ai-governance-review": "ai-governance-readiness-review",
};

vi.mock("next/navigation", () => ({
  permanentRedirect: (destination: string) => {
    throw new Error(`PERMANENT_REDIRECT:${destination}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

// Bounded source/SSR contracts only. Browser acceptance separately verifies
// real clipping, equal box measurements, image crop and keyboard interaction.
function instances(
  node: ReactNode,
  type: unknown
): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement<Record<string, unknown>>(child)) return [];
    return [
      ...(child.type === type ? [child] : []),
      ...instances(child.props.children as ReactNode, type),
    ];
  });
}

function rules(css: string, selector: string) {
  return Object.fromEntries(
    [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selectors]) =>
        selectors
          .split(",")
          .map(value => value.trim())
          .includes(selector)
      )
      .flatMap(([, , declarations]) =>
        [...declarations.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(
          ([, property, value]) => [property, value.trim().replace(/\s+/g, " ")]
        )
      )
  );
}

let data: Content;
let services: string;
beforeAll(async () => {
  data = await getContent();
  services = renderToStaticMarkup(
    createElement(ConsultingPages.ConsultingServicesPage, { data })
  );
});

describe("merged Services and Flagship Programmes", () => {


  it("keeps the four programme jumps below a full-size heading and body paragraph in one naturally sized lilac band", async () => {
    const band = services.match(/<section class="section merged-programmes-intro"[^>]*>[\s\S]*?<\/section>/)?.[0];
    expect(band).toBeDefined();
    expect(band).toContain('id="programmes" aria-labelledby="programmes-heading"><div class="wrap"><div class="merged-programmes-heading">');
    expect(band).toContain('<h2 id="programmes-heading">Flagship <em>Programmes.</em></h2>');
    expect(band).toContain('<p>Four focused, fixed-scope engagements. Easy to start, built to deliver measurable value.</p></div><nav class="programme-jump-nav" aria-label="Flagship programmes">');
    const links = [...band!.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(([, href, label]) => [href, label]);
    expect(links).toEqual(programmeRecords.map(record => [`#${approvedProgrammeAnchors[record.id]}`, record.title.replace(/&/g, "&amp;")]));
    for (const id of Object.values(approvedProgrammeAnchors))
      expect(services.match(new RegExp(`\\bid="${id}"`, "g")), id).toHaveLength(1);
    expect(services.match(/aria-label="Flagship programmes"/g)).toHaveLength(1);
    expect(services).toContain(`${band}<section class="section flagship-offers-page">`);
    const css = await readFile("app/services-merged.css", "utf8");
    const [desktop, phone] = css.split("@media (max-width: 767.98px)");
    const bandRule = rules(desktop, ".section.merged-programmes-intro");
    expect(bandRule).toMatchObject({ "padding-block": "56px 40px", background: "#e7e1ef" });
    expect(bandRule).not.toHaveProperty("max-width");
    expect(bandRule).not.toHaveProperty("height");
    expect(bandRule).not.toHaveProperty("min-height");
    expect(rules(desktop, ".merged-programmes-heading")).toMatchObject({ "grid-template-columns": "minmax(0, 1fr)", gap: "18px" });
    expect(rules(desktop, ".merged-programmes-intro h2")).not.toHaveProperty("font-size");
    expect(rules(phone, ".merged-programmes-intro h2")).not.toHaveProperty("font-size");
    expect(rules(desktop, ".merged-programmes-intro p")).toMatchObject({ "font-size": "16px", "line-height": "1.65" });
    expect(rules(desktop, ".merged-programmes-intro .programme-jump-nav")).toMatchObject({ padding: "0", border: "0", background: "transparent" });
    expect(rules(desktop, ".merged-programmes-intro .programme-jump-nav > .wrap")).toMatchObject({ width: "100%", "max-width": "none", padding: "0", "grid-template-columns": "repeat(4, minmax(0, 1fr))" });
    expect(rules(phone, ".merged-programmes-intro .programme-jump-nav > .wrap")).toMatchObject({ "grid-template-columns": "minmax(0, 1fr)" });
  });

  it("exports the shared native jump helper and defaults details navigation on while the merged page opts out without changing any details", () => {
    const node = ConsultingPages.ConsultingServicesPage({ data });
    const detail = instances(node, FlagshipProgrammeDetails);
    const nav = instances(node, ProgrammeJumpNav);
    expect(detail).toHaveLength(1);
    expect(nav).toHaveLength(1);
    expect(detail[0].props.showNavigation).toBe(false);
    expect(nav[0].props.programmes).toBe(detail[0].props.programmes);
    const programmes = detail[0].props.programmes as readonly Programme[];
    const helper = renderToStaticMarkup(createElement(ProgrammeJumpNav, { programmes }));
    const defaultDetails = renderToStaticMarkup(createElement(FlagshipProgrammeDetails, { programmes }));
    const explicitDetails = renderToStaticMarkup(createElement(FlagshipProgrammeDetails, { programmes, showNavigation: true }));
    const withoutNav = renderToStaticMarkup(createElement(FlagshipProgrammeDetails, { programmes, showNavigation: false }));
    expect(defaultDetails).toBe(explicitDetails);
    expect(defaultDetails).toBe(`${helper}${withoutNav}`);
    expect(withoutNav).not.toContain('<nav');
    expect(services).toContain(withoutNav);
  });


  it("removes the retired rendering export and both retired canonical routes from route tables, the manifest and sitemap", async () => {
    expect(ConsultingPages).not.toHaveProperty("FlagshipOffersPage");
    const manifest = JSON.parse(
      await readFile("public/manus-routes.json", "utf8")
    ) as { routes: { path: string }[] };
    for (const routes of [staticRoutes, allRoutes(data), manifest.routes]) {
      expect(routes.filter(route => route.path === "/what-we-do")).toHaveLength(
        1
      );
      expect(
        routes.some(route => ["/offers", "/programmes"].includes(route.path))
      ).toBe(false);
    }
    const urls = (await sitemap()).map(route => route.url);
    const origin = "https://moyera.com";
    expect(urls).toContain(`${origin}/what-we-do`);
    expect(new Set(urls).size).toBe(urls.length);
    expect(
      urls.some(url => /\/(?:offers|programmes)(?:[?#]|$)|#/.test(url))
    ).toBe(false);
    for (const route of ["/offers", "/programmes"]) {
      expect(legacyDestination(route, data)).toBe("/what-we-do#programmes");
      expect(metadataFor(route, data).alternates).toEqual(
        metadataFor("/what-we-do", data).alternates
      );
      expect(metadataFor(route, data).openGraph).toEqual(
        metadataFor("/what-we-do", data).openGraph
      );
    }
  });

  it("keeps merged jumps smooth and header-offset, with three desktop columns and one phone column", async () => {
    const css = await readFile("app/services-merged.css", "utf8");
    const [desktop, phone] = css.split("@media (max-width: 767.98px)");
    expect(rules(desktop, ".merged-services-nav > .wrap")).toMatchObject({
      "grid-template-columns": "repeat(3, minmax(0, 1fr))",
    });
    expect(rules(phone, ".merged-services-nav > .wrap")).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
    });
    for (const id of ["services", "programmes", "delivery"])
      expect(rules(desktop, `#${id}`)).toMatchObject({
        "scroll-margin-top": "108px",
      });
    const globals = await readFile("app/globals.css", "utf8");
    expect(rules(globals.split("@media")[0], "html")["scroll-behavior"]).toBe(
      "smooth"
    );
    expect(globals).toMatch(
      /prefers-reduced-motion: reduce[\s\S]*scroll-behavior: auto/
    );
  });

  it("contains the 40/60 delivery grid inside the standard wrap with equal zero-minimum role tracks and one phone column", async () => {
    expect(
      renderToStaticMarkup(createElement(ServiceDeliverySection))
    ).toContain(
      'aria-labelledby="delivery-heading"><div class="wrap"><div class="delivery-grid">'
    );
    const css = await readFile("app/delivery-redesign.css", "utf8");
    const [desktop, phone] = css.split("@media (max-width: 767.98px)");
    expect(rules(desktop, ".delivery-redesign .delivery-grid")).toMatchObject({
      display: "grid",
      "grid-template-columns": "minmax(0, 2fr) minmax(0, 3fr)",
      "min-width": "0",
      "align-items": "stretch",
    });
    expect(
      rules(desktop, ".delivery-redesign .delivery-role-grid")
    ).toMatchObject({
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
      "grid-auto-rows": "1fr",
      "align-items": "stretch",
      "min-width": "0",
    });
    for (const selector of [
      ".delivery-grid",
      ".delivery-photo",
      ".delivery-content",
      ".delivery-role",
    ])
      expect(
        rules(desktop, `.delivery-redesign ${selector}`)["min-width"]
      ).toBe("0");
    for (const selector of [".delivery-grid", ".delivery-role-grid"])
      expect(
        rules(phone, `.delivery-redesign ${selector}`)["grid-template-columns"]
      ).toBe("minmax(0, 1fr)");
    expect(rules(phone, ".delivery-redesign .delivery-photo")).toMatchObject({
      height: "240px",
    });
    expect(
      rules(desktop, ".delivery-redesign .delivery-accountability")["font-size"]
    ).toBe("18px");
    expect(
      rules(phone, ".delivery-redesign .delivery-accountability")["font-size"]
    ).toBe("18px !important");
    expect(css).not.toMatch(/100vw|border-left|linear-gradient|mix-blend-mode/);
  });
});

describe.each(["/offers", "/programmes"])(
  "retired %s permanent redirect",
  route => {
    it.each([
      { name: "no query", query: {}, suffix: "" },
      {
        name: "single value",
        query: { programme: "AI & Digital Leadership Lab" },
        suffix: "?programme=AI+%26+Digital+Leadership+Lab",
      },
      {
        name: "repeated values and blank",
        query: { tag: ["one", "two words"], blank: "", omitted: undefined },
        suffix: "?tag=one&tag=two+words&blank=",
      },
      {
        name: "reserved characters",
        query: { returnTo: "/contact?x=1#form", unicode: "São Paulo" },
        suffix: "?returnTo=%2Fcontact%3Fx%3D1%23form&unicode=S%C3%A3o+Paulo",
      },
    ])(
      "preserves $name before the destination fragment",
      async ({ query, suffix }) => {
        await expect(
          Page({
            params: Promise.resolve({ slug: route.split("/").filter(Boolean) }),
            searchParams: Promise.resolve(query),
          })
        ).rejects.toThrow(`PERMANENT_REDIRECT:/what-we-do${suffix}#programmes`);
      }
    );
  }
);
