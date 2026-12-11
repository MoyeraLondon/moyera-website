import { servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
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
import { ServicePanels } from "../components/BusinessOverview";
import { ConsultingMethodSection } from "../components/ConsultingMethodSection";
import { MethodInteractive } from "../components/MethodInteractive";
import {
  ConsultingApproachPage,
  ConsultingHomePage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { CinematicHero } from "../components/CinematicHero";
import { MotionMedia } from "../components/MotionMedia";
import { InsightsPage } from "../components/EditorialPages";
import { SiteImage } from "../components/SiteImage";
import { BusinessAboutPage } from "../components/BusinessEditorialPages";
import { EndCTA } from "../components/Primitives";
import { getArticles, getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination } from "../lib/routes";
import programmeRecords from "../content/flagship-programmes.json";
import { SERVICE_PATHS } from "../lib/canonical-paths";
import { IMPLEMENTATION_PATH } from "../lib/project-implementation";
import { sourceBeforeApprovedRelease } from "./release-source-helpers";
import homeContent from "../content/cms-home.json";
import { HOME_HERO_VIDEO_LABEL } from "../lib/home-hero-media";

// Approved draft title-based anchors, pinned independently of the app mapper.
const approvedProgrammeAnchors: Readonly<Record<string, string>> = {
  "digital-leadership": "digital-project-product-ai-leadership",
  "workflow-pilot": "digital-workflow-pilot",
  "leadership-lab": "project-implementation-change-adoption",
  "ai-governance-review": "ai-governance-readiness-review",
};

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

// These are SSR/source contracts, not browser geometry or visual acceptance tests.
// The parent separately checks line counts, clipping and overflow at 375px/390px.
function elementsOfType(
  node: ReactNode,
  type: unknown
): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement<Record<string, unknown>>(child)) return [];
    return [
      ...(child.type === type ? [child] : []),
      ...elementsOfType(child.props.children as ReactNode, type),
    ];
  });
}
function textContent(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
function elementWithClass(html: string, tag: string, className: string) {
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
function splitSelectors(selectors: string) {
  const result: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < selectors.length; index += 1) {
    if (selectors[index] === "(" || selectors[index] === "[") depth += 1;
    if (selectors[index] === ")" || selectors[index] === "]") depth -= 1;
    if (selectors[index] === "," && depth === 0) {
      result.push(selectors.slice(start, index).trim());
      start = index + 1;
    }
  }
  result.push(selectors.slice(start).trim());
  return result;
}
function styleRules(css: string) {
  return [
    ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].map(([, selectors, declarations]) => ({
    selectors: splitSelectors(selectors),
    declarations: Object.fromEntries(
      [...declarations.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(
        ([, property, value]) => [property, value.trim().replace(/\s+/g, " ")]
      )
    ),
  }));
}
function rule(css: string, selector: string, latest = false) {
  const matches = styleRules(css).filter(item =>
    item.selectors.includes(selector)
  );
  const result = latest ? matches.at(-1) : matches[0];
  expect(result, `Missing CSS selector ${selector}`).toBeDefined();
  return result!.declarations;
}
const introText =
  "MOYERA London delivers practical training in digital transformation, artificial intelligence and digital leadership, so your people can carry the work forward. We also offer digital transformation and implementation, and AI strategy and governance. Engage us for a training programme, one focused service, or both together.";
const closingText =
  "Tell us what you're trying to achieve. In a free 30-minute discovery session, we'll help you work out which service fits, or tell you honestly if none of them do.";
const descriptions = [
  [
    "digital-transformation",
    "We help organisations plan digital change and see it through. We assess where you are today, agree priorities with your leadership team, then lead the implementation: programme management, change adoption and measuring results against a baseline.",
  ],
  [
    "ai-strategy-governance",
    "We help you adopt artificial intelligence safely and with purpose. Our AI consulting covers readiness, strategy and governance, so your teams know which AI tools to use, where they add value, and what controls need to be in place.",
  ],
  [
    "training-development",
    "Practical training programmes that build lasting skills in your team. We deliver digital transformation, AI and digital leadership training for managers and staff, in English, with translation support available.",
  ],
] as const;

let data: Content;
let responsive: string;
let mobile: string;
let glyphs: string;
let serviceCss: string;
let squareCss: string;
let layout: string;
let styleImports: string;
let home: string;
let about: string;
let services: string;
let programmes: string;
beforeAll(async () => {
  data = await getContent();
  [responsive, serviceCss, squareCss, layout, styleImports] = await Promise.all([
    readFile("app/responsive.css", "utf8"),
    readFile("app/services-refinement.css", "utf8"),
    readFile("app/square-lists.css", "utf8"),
    readFile("app/layout.tsx", "utf8"),
    readFile("app/website-styles.css", "utf8"),
  ]);
  const breakpoint = responsive.indexOf("@media (max-width: 767.98px)");
  expect(breakpoint).toBeGreaterThan(0);
  glyphs = responsive.slice(0, breakpoint);
  mobile = responsive.slice(breakpoint);
  home = renderToStaticMarkup(createElement(ConsultingHomePage, { data }));
  about = renderToStaticMarkup(createElement(ConsultingApproachPage, { data }));
  services = renderToStaticMarkup(
    createElement(ConsultingServicesPage, { data })
  );
  programmes = renderToStaticMarkup(createElement(ConsultingServicesPage, { data }));
});

describe("phone refinement: global cascade and source contracts", () => {

  it("keeps all responsive layout overrides below 768px; only explicitly requested square-marker styling is global", () => {
    expect(
      [...responsive.matchAll(/@media\s*\(([^)]+)\)/g)].map(match => match[1])
    ).toEqual(["max-width: 767.98px"]);
    const selectors = styleRules(glyphs).flatMap(item => item.selectors);
    expect(selectors).toEqual([
      ".method-deliverables li::before",
      ".method-light .method-deliverables li::before",
      ".flagship-offer ul li::before",
      ".leadership-card li::before",
      ".deliverables-list li::before",
      ".flagship-offer ul li",
      ".leadership-card li",
      ".method-deliverables li",
      ".square-marker",
    ]);
    expect(glyphs).not.toMatch(
      /grid-template|font-family|object-fit|filter\s*:/
    );
    expect(responsive).not.toMatch(/font-family\s*:/);
    for (const { selectors, declarations } of styleRules(serviceCss))
      if ("font-family" in declarations) {
        const isServiceTitle = selectors.length === 1 && selectors[0] === ".service-panels-london.service-panels-buttons .service-panel h3";
        expect(declarations["font-family"]).toBe(isServiceTitle ? "var(--sans)" : "inherit");
      }
    expect(responsive + serviceCss).not.toMatch(
      /line-clamp|text-overflow:\s*ellipsis/
    );
  });

  it("resolves declared canonical routes, including published articles, verifies aliases separately and renders one H1 per page", async () => {
    const routes = allRoutes(data);
    const publishedCount = data.articles.filter(article => !article.isSample).length;
    expect(routes).toHaveLength(27 + publishedCount);
    expect(new Set(routes.map(route => route.path)).size).toBe(routes.length);
    let rendered = 0;
    let aliases = 0;
    for (const { path } of routes) {
      navigation.pathname = path;
      const render = Page({
        params: Promise.resolve({ slug: path.split("/").filter(Boolean) }),
        searchParams: Promise.resolve({}),
      });
      const destination = legacyDestination(path, data);
      if (destination) {
        await expect(render, path).rejects.toThrow(
          `PERMANENT_REDIRECT:${destination}`
        );
        aliases += 1;
      } else {
        const html = renderToStaticMarkup(await render);
        expect(html.match(/<h1\b/g), path).toHaveLength(1);
        // Article-owned semantic source footers are allowed; the global shell is not.
        expect(html, path).not.toMatch(/<header\b[^>]*class="[^"]*site-header|<footer\b[^>]*class="[^"]*site-footer/);
        expect(textContent(html), path).not.toContain("↗");
        const footer = renderToStaticMarkup(
          createElement(Footer, { site: data.site })
        );
        expect(footer, path).toContain('<h2 class="eyebrow">Contact</h2>');
        rendered += 1;
      }
    }
    expect({ rendered, aliases }).toEqual({ rendered: 27 + publishedCount, aliases: 0 });
    expect(legacyDestination("/approach", data)).toBe("/about");
    expect(legacyDestination("/london", data)).toBe("/");
  });

  it("provides 20px phone gutters, zero grid minimums and wrapping without concealing horizontal overflow", () => {
    expect(rule(mobile, ".wrap", true)).toMatchObject({
      width: "calc(100% - 40px)",
      "max-width": "calc(100% - 40px)",
      "margin-inline": "auto",
      "padding-inline": "0",
    });
    expect(rule(mobile, "body")).toMatchObject({
      "min-width": "0",
      "font-size": "16px",
    });
    expect(rule(mobile, "main")["min-width"]).toBe("0");
    expect(rule(mobile, "main p")["overflow-wrap"]).toBe("break-word");
    expect(rule(mobile, "input")).toMatchObject({
      "max-width": "100%",
      "min-width": "0",
    });
    expect(mobile).not.toMatch(/overflow-x:\s*hidden/);
  });


  it("stacks the home, Services, Programmes, About, forms, listings and detail-page grids into a single column", () => {
    for (const selector of [
      ".intro-grid",
      ".editorial-split",
      ".section-heading",
      ".consulting-pillars .pillar-grid",
      ".flagship-strip .offer-grid",
      ".consulting-service-groups .service-panels-london",
      ".service-panels-studios",
      ".why-grid",
      ".flagship-offers-page .flagship-offer",
      ".about-principles .why-grid",
      ".approach-timeline",
      ".course-detail-grid",
      ".article-layout",
      ".contact-grid",
      ".enquiry-form",
      ".portfolio-grid",
      ".perspective-cards",
      ".insight-grid",
      ".experience-inline",
      ".leadership-grid",
      ".studio-image-gallery-grid",
    ])
      expect(rule(mobile, selector)["grid-template-columns"], selector).toBe(
        "minmax(0, 1fr)"
      );
    for (const selector of [
      ".course-row",
      ".insight-row",
      ".service-row",
      ".offer-at-glance",
      ".curriculum-grid",
    ])
      expect(rule(mobile, selector)["grid-template-columns"], selector).toBe(
        "minmax(0, 1fr)"
      );
    expect(
      rule(mobile, ".site-footer.footer-london .footer-top")[
        "grid-template-columns"
      ]
    ).toBe("minmax(0, 1fr)");
    expect(
      rule(
        mobile,
        ".site-footer.footer-london .footer-bottom > .footer-sitemap"
      )["grid-template-columns"]
    ).toBe("minmax(0, 1fr)");
    expect(
      rule(mobile, ".site-footer.footer-london .footer-top > *")
    ).toMatchObject({
      "grid-column": "auto",
      "grid-row": "auto",
      "min-width": "0",
    });
  });

  it("keeps every CTA tappable with full-width phone actions and separate control gaps", () => {
    for (const selector of [
      "a.action-link",
      ".banner-diagnostic-button",
      ".programme-enquiry-button",
      ".pillar-button",
      ".service-panel-action",
      ".form-actions button",
      ".filter-list button",
      ".site-footer.footer-london .footer-sitemap a",
      ".contact-arms a",
      ".contact-email",
      ".linkedin-link",
      ".cinematic-meta a",
      ".business-shortcuts a",
    ])
      expect(rule(mobile, selector, true)["min-height"], selector).toBe("44px");
    expect(rule(mobile, "button")["min-height"]).toBe("44px");
    for (const selector of [
      ".action-link",
      ".page-hero .banner-diagnostic-button",
      ".end-cta .action-link",
      ".flagship-offer .programme-enquiry-button",
    ])
      expect(rule(mobile, selector)).toMatchObject({
        width: "100%",
        "max-width": "100%",
        "white-space": "normal",
      });
    expect(rule(mobile, ".form-actions")).toMatchObject({
      gap: "12px",
      "flex-wrap": "wrap",
    });
    expect(rule(mobile, ".footer-london .footer-social-links a")).toEqual({
      width: "44px",
      height: "44px",
    });
  });

  it("stacks banner/hero text and actions and reserves a separate phone pause-control area", () => {
    for (const selector of [
      ".page-hero .hero-bottom",
      ".cinematic-hero .cinematic-content",
      ".cinematic-hero .cinematic-bottom",
    ])
      expect(rule(mobile, selector)).toMatchObject({
        display: "flex",
        "flex-direction": "column",
        "align-items": "stretch",
        gap: "24px",
      });
    expect(rule(mobile, ".cinematic-hero")).toMatchObject({
      height: "auto",
      "min-height": "0",
      "max-height": "none",
      "padding-block": "40px 88px",
    });
    expect(
      rule(mobile, ".cinematic-homepage .motion-toggle-icon")
    ).toMatchObject({
      right: "20px",
      bottom: "16px",
      width: "44px",
      height: "44px",
    });
    expect(rule(mobile, ".cinematic-homepage .cinematic-action")).toMatchObject(
      { width: "100%", "min-height": "48px" }
    );
    expect(home).toContain("Book a discovery session");
  });


  it("keeps all five readable Home Method (removed only from About) tabs and all four native programme jump links while stacking both phone controls", () => {
    for (const html of [home]) {
      const method = elementWithClass(html, "div", "london-method");
      expect(method).toContain('data-active-step="1"');
      const tabs = [
        ...method.matchAll(
          /<button\b[^>]*role="tab"[^>]*>([\s\S]*?)<\/button>/g
        ),
      ];
      expect(tabs).toHaveLength(5);
      expect(tabs.map(([, copy]) => textContent(copy))).toEqual([
        "01 LISTEN",
        "02 ALIGN",
        "03 BUILD",
        "04 PROVE",
        "05 SUSTAIN",
      ]);
      expect(method.match(/aria-selected="true"/g)).toHaveLength(1);
      expect(method).toContain(
        'id="method-panel-0" role="tabpanel" aria-live="polite"'
      );
    }
    expect(rule(mobile, ".london-method-tabs")).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
      gap: "8px",
    });
    expect(rule(mobile, ".london-method-tabs button")).toMatchObject({
      width: "100%",
      "min-height": "64px",
      "min-width": "0",
      transform: "none",
    });
    const jump = elementWithClass(programmes.slice(programmes.indexOf('<nav class="programme-jump-nav" aria-label="Flagship programmes"')), "nav", "programme-jump-nav");
    expect([...jump.matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map(([, href, label]) => [href, textContent(label)]))
      .toEqual(programmeRecords.map(record => [`#${approvedProgrammeAnchors[record.id]}`, record.title]));
    expect(rule(mobile, ".programme-jump-nav > .wrap")).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
      gap: "12px",
    });
    expect(rule(mobile, ".programme-jump-nav a")).toMatchObject({
      "min-height": "48px",
      "font-size": "16px",
    });
  });

  it("draws 6px solid plum CSS squares instead of emoji/font bullets for Method, Flagship and other deliverables at every viewport", () => {
    expect(rule(squareCss, "body ul.square-list > li::before")).toMatchObject({
      content: '"" !important',
      position: "static !important",
      width: "6px",
      height: "6px",
      background: "#4e3554",
      "border-radius": "0",
      "font-size": expect.stringMatching(/^inherit(?: !important)?$/),
      "line-height": expect.stringMatching(/^inherit(?: !important)?$/),
    });
    expect(rule(glyphs, ".square-marker")).toMatchObject({
      display: "inline-block",
      width: "6px",
      height: "6px",
      background: "#4e3554",
      "border-radius": "0",
    });
    expect(about).toContain('Connect on LinkedIn</a>');
    expect(about).not.toContain('Connect on LinkedIn <span');
    expect(squareCss).not.toMatch(
      /↗|→|font-family|position:\s*absolute|font-size:\s*0/
    );
  });

  it("keeps phone photographs covered/proportional, programme text unclipped and the existing greyscale treatment untouched", async () => {
    const programmeCss = await readFile("app/programme-details.css", "utf8");
    const consultingCss = await readFile("app/consulting.css", "utf8");
    expect(
      rule(programmeCss, ".flagship-offers-page .programme-detail-photo")
    ).toMatchObject({
      "aspect-ratio": "4 / 3",
      width: "100%",
      "border-radius": "0",
    });
    expect(
      rule(programmeCss, ".flagship-offers-page .programme-detail-photo img")
    ).toMatchObject({ width: "100%", height: "100%", "object-fit": "cover" });
    expect(
      rule(
        programmeCss,
        ".flagship-offers-page .programme-detail-photo img",
        true
      )
    ).toEqual({ filter: "grayscale(1) contrast(1.08)" });
    expect(
      rule(
        consultingCss,
        ".flagship-strip .programme-photo-card > .programme-photo"
      )
    ).toMatchObject({ "object-fit": "cover" });
    expect(rule(mobile, ".flagship-strip .programme-photo-card")).toMatchObject(
      { "aspect-ratio": "auto", "min-height": "440px" }
    );
    expect(rule(mobile, ".flagship-strip .programme-card-copy")).toMatchObject({
      "max-width": "100%",
      "white-space": "normal",
      overflow: "visible",
      "text-overflow": "clip",
    });
    expect(responsive + serviceCss).not.toMatch(
      /filter\s*:|object-fit:\s*(?:fill|contain)/
    );
  });
});

describe("latest common square-list first-line alignment", () => {
  it("uses one global two-column row-grid with a 12px text gap and centres the static 6px square on the first line, not the full wrapped item", () => {
    expect(styleRules(squareCss).flatMap(item => item.selectors)).toEqual([
      "body ul.square-list",
      "body ul.square-list > li",
      "body ul.square-list > li::before",
    ]);
    expect(rule(squareCss, "body ul.square-list")).toMatchObject({
      display: "grid",
      "grid-template-columns": "minmax(0, 1fr)",
      "row-gap": "12px !important",
      "list-style": "none",
    });
    expect(rule(squareCss, "body ul.square-list > li")).toMatchObject({
      display: "grid",
      "grid-template-columns": "6px minmax(0, 1fr)",
      "column-gap": "12px",
      "align-items": "start",
      position: "static !important",
      margin: "0 !important",
      padding: "0 !important",
      "min-width": "0",
    });
    expect(rule(squareCss, "body ul.square-list > li::before")).toMatchObject({
      content: '"" !important',
      position: "static !important",
      inset: "auto !important",
      "align-self": "start",
      margin: "calc((1lh - 6px) / 2) 0 0 !important",
      "font-size": expect.stringMatching(/^inherit(?: !important)?$/),
      "line-height": expect.stringMatching(/^inherit(?: !important)?$/),
      width: "6px",
      "min-width": "6px",
      height: "6px",
      background: "#4e3554",
      border: "0",
      "border-radius": "0",
    });
    // Two legacy classes outrank this utility's single class: last import alone
    // cannot reset the light Method marker's zero font size. A zero-font-size
    // pseudo-element makes 1lh zero when the inherited line-height is unitless.
    if (
      rule(glyphs, ".method-light .method-deliverables li::before")[
        "font-size"
      ] === "0"
    )
      expect(
        rule(squareCss, "body ul.square-list > li::before")["font-size"]
      ).toBe("inherit !important");
    expect(squareCss).not.toMatch(
      /@media|translate|50%|align-items:\s*center|position:\s*absolute|font-size:\s*0|↗|→/
    );
  });

  it("attaches that one utility to Home Method, all opted-in service and delivery lists, all four programme lists and legacy leadership lists without rewriting copy or adding comparison lists", () => {
    for (const html of [home]) {
      const deliverables = elementWithClass(html, "div", "method-deliverables");
      expect(deliverables).toContain('<ul class="square-list">');
      expect(deliverables.match(/<li>/g)).toHaveLength(3);
    }
    const serviceCards = [
      ...services.matchAll(/<a class="service-panel"[^>]*>[\s\S]*?<\/a>/g),
    ].map(match => match[0]);
    expect(serviceCards).toHaveLength(3);
    for (const card of serviceCards) {
      expect(card.match(/<ul class="square-list">/g)).toHaveLength(1);
      expect(card.match(/<li>/g)).toHaveLength(3);
    }
    const delivery = elementWithClass(services, "section", "delivery-redesign");
    expect(delivery.match(/<ul class="square-list">/g)).toHaveLength(2);
    const programmeArticles = [
      ...programmes.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g),
    ].map(match => match[0]);
    expect(programmeArticles).toHaveLength(4);
    for (const article of programmeArticles)
      expect(article.match(/<ul class="square-list">/g)).toHaveLength(1);
    const legacyAbout = renderToStaticMarkup(
      createElement(BusinessAboutPage, { data, arm: "london" })
    );
    const leaders = [
      ...legacyAbout.matchAll(
        /<article class="leadership-card">[\s\S]*?<\/article>/g
      ),
    ].map(match => match[0]);
    expect(leaders).toHaveLength(data.leadership.length);
    leaders.forEach((leader, index) => {
      expect(leader.match(/<ul class="square-list">/g)).toHaveLength(1);
      expect(
        [...leader.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, item]) =>
          textContent(item)
        )
      ).toEqual(data.leadership[index].focus);
    });
    expect(
      elementWithClass(programmes, "section", "programme-comparison")
    ).not.toContain("<ul");
    for (const arm of ["london", "studios"] as const)
      expect(
        renderToStaticMarkup(
          createElement(ServicePanels, { services: data.services, arm })
        )
      ).not.toContain("square-list");
  });
});

describe("latest Services delivery accountability and shared homepage Method", () => {

  it("passes methodSteps through the preserved Home component without About or Services Method", async () => {
    const homeInstances = elementsOfType(
      ConsultingHomePage({ data }),
      ConsultingMethodSection
    );
    const servicesInstances = elementsOfType(
      ConsultingServicesPage({ data }),
      ConsultingMethodSection
    );
    expect(homeInstances).toHaveLength(1);
    expect(servicesInstances).toHaveLength(0);
    const aboutInstances = elementsOfType(
      ConsultingApproachPage({ data }),
      ConsultingMethodSection
    );
    expect(aboutInstances).toHaveLength(0);
    expect(
      elementsOfType(ConsultingApproachPage({ data }), MethodInteractive)
    ).toHaveLength(0);
    const source = await readFile("components/ConsultingPages.tsx", "utf8");
    expect(source).toContain(
      'import { ConsultingMethodSection } from "./ConsultingMethodSection"'
    );
    expect(
      source.match(/<ConsultingMethodSection steps=\{methodSteps\} \/>/g)
    ).toHaveLength(1);
    expect(source).not.toContain('className="section method-preview"');
    expect(source).not.toContain('className="method-visual-placeholder"');
  });

  it("uses the exact delivery H2, full opener, uppercase role headings, four/three ordered items and full-width closing paragraph", () => {
    const note = elementWithClass(services, "section", "delivery-redesign");
    expect(note).toContain(
      '<h2 id="delivery-heading">How delivery <em>works.</em></h2>'
    );
    expect(
      [...note.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(([, copy]) =>
        textContent(copy)
      )
    ).toEqual([
      "You always know who is doing the work, and who is accountable for it.",
      "We stay accountable for governance, quality and adoption throughout. Every proposal shows exactly who does what.",
    ]);
    const columns = elementWithClass(note, "div", "delivery-role-grid");
    const roles = [
      ...columns.matchAll(
        /<h3>([^<]+)<\/h3><ul class="square-list">([\s\S]*?)<\/ul>/g
      ),
    ];
    expect(
      roles.map(([, title, items]) => [
        title,
        [...items.matchAll(/<li>([^<]+)<\/li>/g)].map(([, item]) => item),
      ])
    ).toEqual([
      [
        "WE LEAD",
        [
          "Strategy and governance",
          "Programme delivery",
          "Change and adoption",
          "Training",
        ],
      ],
      [
        "SPECIALIST PARTNERS",
        ["Software build", "Systems integration", "Data platforms"],
      ],
    ]);
    expect(columns).not.toContain("<p");
    expect(note.indexOf(columns)).toBeGreaterThan(
      note.indexOf("You always know")
    );
    expect(note.indexOf("We stay accountable")).toBeGreaterThan(
      note.indexOf(columns) + columns.length
    );
    expect(note).not.toMatch(/<svg|↗|→/);
    expect(note).toContain("<br/>Every proposal shows exactly who does what.");
  });

  it("uses contained 40/60 delivery columns and equal role boxes with role-colored squares, while preserving inherited fonts and phone stacking", async () => {
    const deliveryCss = await readFile("app/delivery-redesign.css", "utf8");
    expect(rule(deliveryCss, ".delivery-redesign")).toMatchObject({ color: "#1f1a26" });
    expect(rule(deliveryCss, ".delivery-redesign .delivery-grid")).toMatchObject({
      "grid-template-columns": "minmax(0, 2fr) minmax(0, 3fr)",
      "min-width": "0",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-content")
    ).toMatchObject({
      background: "#f7f4ef",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-content h2 em")
    ).toEqual({
      "font-style": "italic",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-opener")
    ).toMatchObject({
      "font-size": "16px",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-role-grid")
    ).toMatchObject({
      display: "grid",
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
      "grid-auto-rows": "1fr",
      gap: "clamp(12px, 1.25vw, 16px)",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-role-grid", true)
    ).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-role h3")
    ).toMatchObject({
      "font-family": "inherit",
      "font-size": "13px",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-role li")
    ).toMatchObject({
      "font-size": "16px",
    });
    expect(
      rule(
        deliveryCss,
        "body .delivery-redesign .delivery-lead ul.square-list > li::before"
      )
    ).toEqual({ background: "#fff" });
    expect(
      rule(
        deliveryCss,
        "body .delivery-redesign .delivery-partners ul.square-list > li::before"
      )
    ).toEqual({ background: "#4e3554" });
    expect(rule(squareCss, "body ul.square-list > li::before")).toMatchObject({
      content: '"" !important',
      position: "static !important",
      width: "6px",
      height: "6px",
      background: "#4e3554",
    });
    expect(
      [...serviceCss.matchAll(/@media\s*\(([^)]+)\)/g)].map(match => match[1])
    ).toEqual([
      "min-width: 768px",
      "max-width: 767.98px",
      "max-width: 767.98px",
      "max-width: 767.98px",
    ]);
    expect(serviceCss).not.toMatch(/max-width:\s*767px|↗|→/);
  });
});

describe("latest programme comparison and matching inner-page closing sections", () => {
  it("places both current comparison options after all four offering articles and before the closing", () => {
    const comparison = elementWithClass(
      programmes,
      "section",
      "programme-comparison"
    );
    expect(
      programmes.match(/class="delivery-note programme-comparison"/g)
    ).toHaveLength(1);
    expect(comparison).toContain(
      'aria-labelledby="programme-comparison-title"'
    );
    const columns = elementWithClass(
      comparison,
      "div",
      "programme-comparison-columns"
    );
    const options = [
      ...columns.matchAll(
        /<div><h3 class="eyebrow"><a href="([^"]+)">([\s\S]*?)<\/a><\/h3><p>([\s\S]*?)<\/p><p>([\s\S]*?)<\/p><\/div>/g
      ),
    ];
    expect(options).toHaveLength(2);
    expect(columns.match(/<a\b/g)).toHaveLength(2);
    expect(columns).not.toMatch(/<button|<svg/);
    expect(options[0][1]).toBe(IMPLEMENTATION_PATH);
    expect(programmes).toContain(`id="${options[1][1].slice(1)}"`);
    const beforeComparison = programmes.slice(
      0,
      programmes.indexOf(comparison)
    );
    expect(beforeComparison.match(/<article\b/g)).toHaveLength(4);
    expect(beforeComparison.match(/<\/article>/g)).toHaveLength(4);
    expect(programmes).not.toMatch(
      /class="offer-note"|Leadership Lab or this programme\?/
    );
    const closing = elementWithClass(
      programmes,
      "section",
      "services-closing"
    );
    expect(programmes.indexOf(comparison) + comparison.length).toBeLessThan(
      programmes.indexOf(closing)
    );
    expect(programmes.endsWith(closing)).toBe(true);
    expect(comparison).toContain(
      '<h2 id="programme-comparison-title">Which leadership programme <em>is right for you?</em></h2>'
    );
    expect(
      options.map(([, href, title, description, duration]) => [
        href, textContent(title), textContent(description), textContent(duration),
      ])
    ).toEqual([
      [
        IMPLEMENTATION_PATH,
        programmeRecords.find(record => record.id === "leadership-lab")!.title.toUpperCase(),
        programmeRecords.find(record => record.id === "leadership-lab")!.promise,
        programmeRecords.find(record => record.id === "leadership-lab")!.duration,
      ],
      [
        "#digital-project-product-ai-leadership",
        programmeRecords.find(record => record.id === "digital-leadership")!.title.toUpperCase(),
        "Hands-on, for the managers and team leads who deliver.",
        programmeRecords.find(record => record.id === "digital-leadership")!.duration,
      ],
    ]);
  });


});

describe("latest Services and shared footer refinements", () => {
  it("places the exact unquoted introduction H2 and paragraph before the four cards with the approved italic phrase", () => {
    const introduction = elementWithClass(
      services,
      "div",
      "services-introduction"
    );
    expect(introduction).toContain(
      '<h2 id="services-section-title">Consulting and training, <em>built around your goals.</em></h2>'
    );
    expect(textContent(introduction.match(/<p>([\s\S]*?)<\/p>/)![1])).toBe(
      introText
    );
    expect(introduction).not.toContain("&quot;");
    expect(services).toContain('aria-labelledby="services-section-title"');
    expect(services.indexOf(introduction)).toBeLessThan(
      services.indexOf(
        'class="service-panels service-panels-london service-panels-buttons"'
      )
    );
    expect(introduction).not.toMatch(/<br\s*\/?>/);
  });

  it.each(descriptions)(
    "adds only the exact %s description between its unchanged H3/tagline and three original offerings",
    (slug, description) => {
      const record = data.services.find(service => service.slug === slug)!;
      const card = [
        ...services.matchAll(/<a class="service-panel"[^>]*>[\s\S]*?<\/a>/g),
      ]
        .map(match => match[0])
        .find(html => html.includes(`id="${slug}"`))!;
      expect(card).toBeDefined();
      expect(textContent(card.match(/<h3>([\s\S]*?)<\/h3>/)![1])).toBe(
        record.title
      );
      expect(
        textContent(card.match(/<h3>[\s\S]*?<\/h3><p>([\s\S]*?)<\/p>/)![1])
      ).toBe(record.short);
      const paragraph = elementWithClass(
        card,
        "p",
        "service-panel-description"
      );
      expect(textContent(paragraph)).toBe(description);
      expect(card).toMatch(
        /<h3>[\s\S]*?<\/h3><p>[\s\S]*?<\/p><p class="service-panel-description">[\s\S]*?<\/p><ul class="square-list">/
      );
      expect(
        [...card.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, copy]) =>
          textContent(copy)
        )
      ).toEqual(record.offerings.slice(0, 3));
      expect(card).toContain(`href="${SERVICE_PATHS[slug]}"`);
      expect(card).not.toMatch(/<svg|<button|&quot;/);
      expect(card).toContain(
        '<span class="service-panel-action">Explore</span>'
      );
    }
  );

  it("removes only the four opted-in London top icons while preserving numbers, default London and Studios icons/arrows and full-card links", () => {
    const cards = [
      ...services.matchAll(/<a class="service-panel"[^>]*>[\s\S]*?<\/a>/g),
    ].map(match => match[0]);
    expect(cards).toHaveLength(3);
    cards.forEach((card, index) => {
      const top = elementWithClass(card, "div", "service-panel-top");
      expect(textContent(top)).toBe(`0${index + 1}`);
      expect(top).not.toContain("<svg");
      expect(card.match(/<a\b/g)).toHaveLength(1);
    });
    for (const arm of ["london", "studios"] as const) {
      const original = renderToStaticMarkup(
        createElement(ServicePanels, { services: data.services, arm })
      );
      const count = data.services.filter(service => service.arm === arm).length;
      expect(original.match(/class="service-panel-top"/g)).toHaveLength(count);
      expect(original.match(/lucide-arrow-up-right/g)).toHaveLength(count);
      expect(original).not.toContain("service-panel-description");
      expect(original).not.toContain("service-panels-buttons");
    }
  });

  it("groups card copy with compact spacing, CSS square bullets and equal rows/bottom-aligned buttons while phones use one full-width column", () => {
    expect(
      rule(serviceCss, ".service-panels-london.service-panels-buttons")
    ).toMatchObject({ "align-items": "stretch" });
    expect(
      rule(serviceCss, ".service-panels-london.service-panels-buttons", true)
    ).toEqual({ "grid-auto-rows": "1fr" });
    expect(serviceCss).toContain("@media (min-width: 768px)");
    expect(
      rule(
        serviceCss,
        ".service-panels-london.service-panels-buttons .service-panel h3"
      )
    ).toEqual({
      "min-height": "0",
      "font-family": "var(--sans)",
      "font-size": "32px",
      "font-weight": "500",
      "letter-spacing": "-0.02em",
      color: "#4e3554",
    });
    expect(
      rule(
        serviceCss,
        ".service-panels-london.service-panels-buttons .service-panel h3 + p"
      )
    ).toEqual({ "margin-top": "6px" });
    expect(rule(squareCss, "body ul.square-list > li::before")).toMatchObject({
      content: '"" !important',
      width: "6px",
      height: "6px",
      background: "#4e3554",
    });
    expect(
      rule(
        serviceCss,
        ".service-panels-london.service-panels-buttons .service-panel-action"
      )
    ).toEqual({
      "align-self": "flex-end",
      "margin-top": "auto",
      "letter-spacing": "0.07em",
      "text-transform": "uppercase",
    });
    expect(
      rule(mobile, ".consulting-service-groups .service-panels-london")[
        "grid-template-columns"
      ]
    ).toBe("minmax(0, 1fr)");
    expect(
      rule(mobile, ".consulting-service-groups .service-panel")
    ).toMatchObject({
      width: "100%",
      "min-width": "0",
      padding: "24px",
      overflow: "visible",
    });
    expect(rule(mobile, ".service-panel-action")).toMatchObject({
      "margin-top": "auto",
      "min-height": "44px",
    });
  });


});

describe("phone refinement: protected source boundaries", () => {
  it("keeps home hero media controls, destinations and accessible heading while displaying editable copy", () => {
    const edited = { ...homeContent, heroLine: "Revised heading", heroEmphasis: "Revised emphasis", heroSummary: "Revised summary" };
    const media = data.site.businessMedia.london;
    const node = CinematicHero({ arm: "london", media, homepage: true, homeContent: edited });
    const motion = elementsOfType(node, MotionMedia);
    expect(motion).toHaveLength(1);
    expect(motion[0].props).toMatchObject({
      media, visualiser: false, iconOnly: true, posterOnlyOnMobile: true,
      videoLabel: HOME_HERO_VIDEO_LABEL, posterSize: { width: 1920, height: 1080 },
    });
    const html = renderToStaticMarkup(node);
    expect(html).toContain('aria-labelledby="london-hero-title"');
    expect(html).toContain('<h1 id="london-hero-title">Revised heading<br/><em>Revised emphasis</em></h1>');
    expect(html).toContain(edited.heroSummary);
    expect(html).toContain('href="/contact"');
    expect(html).toContain("Book a discovery session");
    expect(html).not.toContain("viewfinder-caption");
    const inner = CinematicHero({ arm: "london", media });
    expect(elementsOfType(inner, MotionMedia)[0].props).toMatchObject({ visualiser: true, iconOnly: false, posterOnlyOnMobile: false });
    const innerHtml = renderToStaticMarkup(inner);
    expect(innerHtml).toContain("Technology.<br/><em>With direction.</em>");
    expect(innerHtml).toContain('href="#services"');
  });
  it("loads original samples alongside validated published Markdown without exposing drafts or duplicate URLs", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "moyera-insights-test-"));
    const contentDir = path.join(root, "content");
    const publishedDir = path.join(contentDir, "insights-published");
    await mkdir(publishedDir, { recursive: true });
    await mkdir(path.join(contentDir, "insights-editorial"));
    const sample = data.articles.find(article => article.isSample)!;
    const record = {
      title: "A real published perspective", author: "MOYERA London", category: "AI Governance",
      date: "2026-11-17", summary: "A summary of the published perspective.",
      featuredImage: "/images/insights/example.webp", seoTitle: "Published perspective | MOYERA",
      metaDescription: "A description for search.", body: "## Test heading\n\nA **published** insight.", published: true,
    };
    await writeFile(path.join(contentDir, "articles.json"), JSON.stringify([sample]));
    await writeFile(path.join(publishedDir, "example-perspective.json"), JSON.stringify(record));
    await writeFile(path.join(contentDir, "insights-editorial", "draft.json"), JSON.stringify(record));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
    try {
      const articles = await getArticles();
      expect(articles).toHaveLength(2);
      expect(articles[0]).toEqual(sample);
      expect(articles[1]).toMatchObject({
        slug: "example-perspective", title: record.title, category: record.category,
        isSample: false, image: record.featuredImage, markdown: record.body,
        seoTitle: record.seoTitle, metaDescription: record.metaDescription,
        publicationDate: record.date, date: "17 November 2026", readingTime: "1 min read",
      });
      await writeFile(path.join(publishedDir, `${sample.slug}.json`), JSON.stringify(record));
      await expect(getArticles()).rejects.toThrow(/Duplicate or reserved Insights URL/);
    } finally {
      cwd.mockRestore();
      await rm(root, { recursive: true, force: true });
    }
  });
});
