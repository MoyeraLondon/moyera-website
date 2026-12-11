import { SEO_SERVICE_PATHS, SEO_ARTICLE_PATHS, SEO_ORIGIN, canonicalFixtureLink, speedMarkupBeforeSeo } from "./seo-migration-helpers";
import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import { metadata as rootMetadata } from "../app/layout";
import {
  ConsultingHomePage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import { ServicePage } from "../components/DetailPages";
import { Footer } from "../components/Footer";
import { BUSINESS_NAMES } from "../lib/business";
import { CONTACT_FAQ_ITEMS } from "../lib/contact-faq";
import { getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination, metadataFor } from "../lib/routes";
import { HOME_HERO_MEDIA } from "../lib/home-hero-media";
import { attributes, cssDeclarations, HOME_OVERRIDE_PREFIX, METHOD_VIDEO_LABEL } from "./hero-method-media-helpers";
import { expandedStylesheetOrder } from "./stylesheet-order";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => {
    throw new Error(`PERMANENT_REDIRECT:${destination}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

// Follow the existing route SSR/element helpers. Stylesheet assertions below
// are bounded cascade contracts, not claims about browser-computed geometry.
// Actual section-content gaps, equal card boxes, crop, focus and motion are
// separately measured in the parent browser acceptance audit.
function text(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?])/g, "$1")
    .trim();
}

function element(html: string, tag: string, className: string) {
  const opening = [
    ...html.matchAll(
      new RegExp(`<${tag}\\b[^>]*\\bclass="([^"]*)"[^>]*>`, "g")
    ),
  ].find(match => match[1].split(/\s+/).includes(className));
  expect(opening, `Missing ${tag}.${className}`).toBeDefined();
  const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, "g");
  tags.lastIndex = opening!.index!;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(opening!.index!, tags.lastIndex);
  }
  throw new Error(`Unclosed ${tag}.${className}`);
}

function rules(css: string, selector: string) {
  return Object.fromEntries(
    [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selectors]) =>
        selectors
          .split(/,(?![^()]*\))/)
          .map(value => value.trim())
          .includes(selector)
      )
      .flatMap(([, , declarations]) =>
        [...declarations.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(
          ([, name, value]) => [name, value.trim().replace(/\s+/g, " ")]
        )
      )
  );
}

async function renderRoute(path: string) {
  navigation.pathname = path;
  return renderToStaticMarkup(
    await Page({
      params: Promise.resolve({ slug: path.split("/").filter(Boolean) }),
      searchParams: Promise.resolve({}),
    })
  );
}

const serviceSlugs = [
  "training-development",
  "digital-transformation",
  "ai-strategy-governance",
];
const trainingAudience =
  "For leaders, managers and teams who want practical skills they can use straight away, through workshops, programmes or training designed around your organisation.";
const brushstroke =
  "/manus-storage/pexels-mrish_marina_alekseevna-20195869-7057418_12e05ae2.webp";
const cardPrefix = ".service-panels-london.service-panels-buttons";
const mediaPrefix = ".cinematic-hero.cinematic-homepage > .motion-media";
const outcomesSelector =
  ".section.muted-section:has(> .editorial-split .outcome-row)";

let data: Content;
let home: string;
let services: string;
let faqCss: string;
let mediaCss: string;
let serviceCss: string;
let bandCss: string;
let spacingCss: string;
let homeOverrideCss: string;
beforeAll(async () => {
  data = await getContent();
  home = renderToStaticMarkup(createElement(ConsultingHomePage, { data }));
  services = renderToStaticMarkup(
    createElement(ConsultingServicesPage, { data })
  );
  [faqCss, mediaCss, serviceCss, bandCss, spacingCss, homeOverrideCss] = await Promise.all([
    readFile("app/contact-faq.css", "utf8"),
    readFile("app/brand-media-refinement.css", "utf8"),
    readFile("app/services-refinement.css", "utf8"),
    readFile("app/services-merged.css", "utf8"),
    readFile("app/section-spacing.css", "utf8"),
    readFile("app/home-hero-media.css", "utf8"),
  ]);
});

describe("November site refinement: rendered content and scoped visual contracts", () => {



  it("keeps exactly the four ordered service titles, paragraphs, three bullets and final Explore affordances in the existing action variant", () => {
    const panels = element(services, "div", "service-panels-buttons");
    const cards = [
      ...panels.matchAll(/<a class="service-panel"[\s\S]*?<\/a>/g),
    ].map(match => match[0]);
    expect(cards).toHaveLength(3);
    expect(cards.map(card => card.match(/\bid="([^"]+)"/)?.[1])).toEqual(
      serviceSlugs
    );
    cards.forEach((card, index) => {
      const service = data.services.find(
        item => item.slug === serviceSlugs[index]
      )!;
      expect(text(card.match(/<h3>([\s\S]*?)<\/h3>/)![1])).toBe(service.title);
      expect(text(card)).toContain(service.short);
      expect(text(element(card, "p", "service-panel-description"))).not.toBe(
        ""
      );
      expect(
        [...card.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, value]) =>
          text(value)
        )
      ).toEqual(service.offerings.slice(0, 3));
      expect(card).toContain(`href="${SEO_SERVICE_PATHS[service.slug]}"`);
      expect(card).toMatch(
        /<span class="service-panel-action">Explore<\/span><\/a>$/
      );
      expect(card).not.toMatch(/<button\b|<a\b[^>]*>[\s\S]*<a\b/);
    });
    const title = rules(
      serviceCss.split("@media")[0],
      `${cardPrefix} .service-panel h3`
    );
    expect(title).toMatchObject({
      "font-weight": "500",
      "letter-spacing": "-0.02em",
      "font-size": "32px",
      color: "#4e3554",
    });
  });

  it("matches Home programme title family, weight and tracking and enlarges tagline, description and bullets by 15% from measured baselines", async () => {
    const [globals, consulting] = await Promise.all([
      readFile("app/globals.css", "utf8"),
      readFile("app/consulting.css", "utf8"),
    ]);
    const variables = rules(globals, ":root");
    const family = (value: string) =>
      value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => variables[name]);
    const homeTitle = {
      ...rules(globals.split("@media")[0], "h3"),
      ...rules(consulting.split("@media")[0], ".offer-card h3"),
    };
    const title = rules(
      serviceCss.split("@media")[0],
      `${cardPrefix} .service-panel h3`
    );
    expect(family(title["font-family"])).toBe(family(homeTitle["font-family"]));
    for (const property of ["font-weight", "letter-spacing"])
      expect(title[property], property).toBe(homeTitle[property]);
    const [desktop, phone] = serviceCss.split("@media (max-width: 767.98px)");
    // Both direct paragraphs include the tagline and longer description.
    // Baselines were measured before the change: desktop 12px, phone 16px.
    for (const selector of [
      `${cardPrefix} .service-panel > p`,
      `${cardPrefix} .service-panel li`,
    ]) {
      expect(
        parseFloat(rules(desktop, selector)["font-size"]),
        selector
      ).toBeCloseTo(12 * 1.15, 8);
      expect(
        parseFloat(rules(phone, selector)["font-size"]),
        selector
      ).toBeCloseTo(16 * 1.15, 8);
      expect(rules(phone, selector)["font-size"]).toContain("!important");
    }
  });

  it("retains equal-height column cards and bottom-right desktop Explore alignment instead of altering the action design", () => {
    expect(rules(serviceCss, `${cardPrefix} .service-panel`)).toMatchObject({
      display: "flex",
      "flex-direction": "column",
    });
    expect(rules(serviceCss, cardPrefix)).toMatchObject({
      "align-items": "stretch",
      "grid-auto-rows": "1fr",
    });
    const desktop = serviceCss.split("@media")[0];
    expect(rules(desktop, `${cardPrefix} .service-panel-action`)).toMatchObject(
      {
        "align-self": "flex-end",
        "margin-top": "auto",
        "letter-spacing": "0.07em",
        "text-transform": "uppercase",
      }
    );
  });

  it("keeps the programme link band natural, with 40px below its links and 56px before the first unchanged programme", () => {
    const band = element(services, "section", "merged-programmes-intro");
    expect([...band.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(([link]) => [attributes(link).href, text(link)])).toEqual([
      ["#digital-project-product-ai-leadership", "Digital Project, Product & AI Leadership"],
      ["#digital-workflow-pilot", "Digital Workflow Pilot"],
      ["#project-implementation-change-adoption", "Project Implementation & Change Adoption"],
      ["#ai-governance-readiness-review", "AI Governance & Readiness Review"],
    ]);
    expect(services).toContain(
      `${band}<section class="section flagship-offers-page">`
    );
    const desktop = bandCss.split("@media")[0];
    expect(rules(desktop, ".section.merged-programmes-intro")).toMatchObject({
      "padding-block": "56px 40px",
    });
    expect(rules(desktop, ".section.flagship-offers-page")).toMatchObject({
      "padding-top": "56px",
    });
    expect(
      rules(
        desktop,
        ".flagship-offers-page > .wrap > .flagship-offer:first-child"
      )
    ).toMatchObject({ "padding-top": "0", "margin-top": "0" });
  });


});
