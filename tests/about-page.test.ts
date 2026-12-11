import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  Children,
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import Page from "../app/[[...slug]]/page";
import {
  ConsultingApproachPage,
  ConsultingHomePage,
} from "../components/ConsultingPages";
import { Footer } from "../components/Footer";
import { VisibleBreadcrumbs } from "../components/SeoEnhancements";
import { MethodInteractive } from "../components/MethodInteractive";
import { ConsultingMethodSection } from "../components/ConsultingMethodSection";
import { WhyMoyeraBlocks } from "../components/WhyMoyeraBlocks";
import { WhyMoyeraSection } from "../components/WhyMoyeraSection";
import { BRAND_CORE_LOGOS } from "../lib/brand";
import { getContent, type Content } from "../lib/content";
import { legacyDestination, metadataFor, staticRoutes } from "../lib/routes";
import { expandedStylesheetOrder } from "./stylesheet-order";

const navigation = vi.hoisted(() => ({
  pathname: "/about",
  permanentRedirect: vi.fn((destination: string) => {
    throw new Error(`PERMANENT_REDIRECT:${destination}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: navigation.permanentRedirect,
  notFound: navigation.notFound,
}));

const heroCopy =
  "MOYERA London is a digital transformation and AI consultancy. We help organisations see what needs to change, make it happen, and build the skills to keep improving.";
const introductionCopy =
  "From strategy and AI adoption to project delivery and training, we work alongside your team at every step, bringing in trusted specialist partners when the work calls for it.";
const methodIntroduction =
  "A consistent, proportionate approach for every engagement, from a two-day workshop to a six-month programme.";
const diagnosticCopy =
  "Book a free 30-minute discovery session. Tell us about your challenge and we'll give you an honest view of where to start, and whether we're the right fit.";

const principles = [
  [
    "GOVERNANCE FIRST",
    "AI and digital projects fail when nobody owns the decisions. We set clear ownership, decision rights and controls from day one, so your AI governance and risk management are in place before the technology goes live.",
  ],
  [
    "INDEPENDENT ADVICE",
    "We don't resell software, so our recommendations on AI tools, platforms and partners are based only on what fits your organisation and your budget.",
  ],
  [
    "PROOF, NOT PROMISES",
    "Every engagement starts with a baseline and ends with measured results and a named owner. You see what your digital transformation delivered in time saved, costs reduced or services improved, not only a final report.",
  ],
  [
    "SKILLS THAT STAY",
    "We build your team's skills as we go. Through practical training in project management, AI and digital leadership, every engagement leaves your people better equipped to carry the work forward without relying on consultants.",
  ],
];

const methodSteps = [
  {
    title: "LISTEN",
    detail:
      "Understand the real problem and the people living with it. Interviews, observation, process and technology review, baseline data. We move on when you agree the problem and the baseline.",
    summary: "Start with a shared view of the current reality.",
    delivers: [
      "Stakeholder listening map",
      "Current-state baseline",
      "Problem statement",
    ],
    tone: "plum",
  },
  {
    title: "ALIGN",
    detail:
      "Agree direction, scope, owners and success measures. Co-design workshops, options appraisal, governance, legal and language requirements. We move on when your sponsor signs off scope and ownership.",
    summary: "Turn insight into an owned direction.",
    delivers: [
      "Decision log",
      "Prioritised roadmap",
      "Named owners and measures",
    ],
    tone: "lilac",
  },
  {
    title: "BUILD",
    detail:
      "Co-create and deliver the solution, training or advice with your team, coordinating any vendors or partners. We move on when the deliverable meets the agreed requirements.",
    summary: "Make the agreed change useful in practice.",
    delivers: [
      "Working deliverable",
      "Adoption support",
      "Delivery governance",
    ],
    tone: "purple",
  },
  {
    title: "PROVE",
    detail:
      "Measure what changed against the baseline, honestly, including what did not work. We move on when the evidence has been reviewed with your sponsor.",
    summary: "Show what changed and what still needs attention.",
    delivers: [
      "Evidence review",
      "Outcome readout",
      "Refine / scale recommendation",
    ],
    tone: "white",
  },
  {
    title: "SUSTAIN",
    detail:
      "Hand over knowledge, ownership, support and an improvement plan so the benefits last. We finish when named owners accept responsibility.",
    summary: "Leave capability, not dependency.",
    delivers: ["Handover pack", "Named capability owners", "Improvement plan"],
    tone: "plum",
  },
];

function normaliseWhitespace(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function textContent(html: string) {
  return normaliseWhitespace(
    html
      .replace(/<[^>]*>/g, " ")
      .replace(/&#x27;|&#39;|&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
  );
}

// Match a class token and balance nested tags (the Method section contains a section).
function elementWithClass(html: string, tag: string, className: string) {
  const openings = html.matchAll(
    new RegExp(`<${tag}\\b[^>]*\\bclass="([^"]*)"[^>]*>`, "g")
  );
  const opening = [...openings].find(match =>
    match[1].split(/\s+/).includes(className)
  );
  expect(opening, `Missing ${tag}.${className}`).toBeDefined();
  const start = opening!.index!;
  const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, tags.lastIndex);
  }
  throw new Error(`Unclosed ${tag}.${className}`);
}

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

function styleRules(css: string) {
  return [
    ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].map(match => ({
    selectors: match[1].split(",").map(selector => selector.trim()),
    declarations: Object.fromEntries(
      [...match[2].matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(property => [
        property[1],
        normaliseWhitespace(property[2]),
      ])
    ),
  }));
}

function rule(css: string, selector: string) {
  const matches = styleRules(css).filter(entry =>
    entry.selectors.includes(selector)
  );
  expect(matches.length, `Missing CSS selector: ${selector}`).toBeGreaterThan(
    0
  );
  return matches[0].declarations;
}

describe("About Moyera London on the canonical About route", () => {
  let data: Content;
  let pages: string;
  let aboutSource: string;
  let css: string;
  let globals: string;
  let compact: string;
  let banners: string;
  let aboutHtml: string;
  let homeHtml: string;

  beforeAll(async () => {
    [data, pages, css, globals, compact, banners] = await Promise.all([
      getContent(),
      readFile("components/ConsultingPages.tsx", "utf8"),
      readFile("app/consulting.css", "utf8"),
      readFile("app/globals.css", "utf8"),
      readFile("app/compact.css", "utf8"),
      readFile("app/inner-page-banners.css", "utf8"),
    ]);
    aboutSource = pages.slice(
      pages.indexOf("export function ConsultingApproachPage")
    );
    aboutHtml = renderToStaticMarkup(
      createElement(ConsultingApproachPage, { data })
    );
    homeHtml = renderToStaticMarkup(
      createElement(ConsultingHomePage, { data })
    );
  });

  beforeEach(() => {
    navigation.pathname = "/about";
    navigation.permanentRedirect.mockClear();
    navigation.notFound.mockClear();
  });






  it("shares the redesigned Why heading and body typography without About-specific replacements", async () => {
    const redesign = await readFile("app/why-redesign.css", "utf8");
    expect(
      rule(redesign, ".why-moyera.why-redesign .why-grid h3")
    ).toMatchObject({
      color: "#4e3554",
      "font-family": "var(--sans)",
      "font-size": "21px",
      "font-weight": "500",
      "letter-spacing": "0.045em",
      "white-space": "normal",
    });
    expect(
      rule(redesign, ".why-moyera.why-redesign .why-grid p")
    ).toMatchObject({
      "max-width": "none",
      color: "#1f1a26",
      "font-size": "17px",
      "line-height": "1.65",
    });
    const aboutRules = styleRules(css).filter(entry =>
      entry.selectors.some(selector =>
        /\.about-(?:principles|introduction)/.test(selector)
      )
    );
    expect(aboutRules.length).toBeGreaterThan(0);
    for (const entry of aboutRules) {
      expect(Object.keys(entry.declarations)).not.toEqual(
        expect.arrayContaining(["font-size"])
      );
      for (const property of Object.keys(entry.declarations))
        expect(property).not.toMatch(
          /^(?:font(?:-.+)?|line-height|letter-spacing|color)$/
        );
    }
  });

  it("keeps the exact Method introduction and all five shared mapped steps while opting into the home light palette", () => {
    const method = elementWithClass(homeHtml, "section", "method-preview");
    expect(aboutHtml).not.toContain("method-preview");
    expect(method).toContain("<span>04</span><span>The MOYERA Method</span>");
    const heading = elementWithClass(method, "div", "section-heading");
    expect(heading).toContain("<h2>How we <em>work.</em></h2>");
    expect(textContent(heading.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? "")).toBe(
      methodIntroduction
    );
    expect(
      textContent(elementWithClass(aboutHtml, "section", "about-page-hero"))
    ).not.toContain(methodIntroduction);
    const instances = elementsOfType(
      ConsultingHomePage({ data }),
      ConsultingMethodSection
    );
    expect(instances).toHaveLength(1);
    expect(instances[0].props.steps).toEqual(methodSteps);
    expect(aboutSource).not.toContain("<ConsultingMethodSection");
    expect(elementsOfType(ConsultingApproachPage({ data }), ConsultingMethodSection)).toHaveLength(0);
    expect(aboutSource).not.toContain("<MethodInteractive");
  });

  it("uses light Method tabs while preserving initial Listen selection, icons and panel semantics", () => {
    const method = elementWithClass(homeHtml, "div", "london-method");
    expect(method).toContain(
      'class="london-method method-light" data-active-step="1"'
    );
    expect(method).toContain('role="tablist" aria-label="The MOYERA Method"');
    const tabs = [...method.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
    expect(tabs).toHaveLength(5);
    tabs.forEach(([, attributes, body], index) => {
      expect(attributes).toContain('type="button" role="tab"');
      expect(attributes).toContain(`aria-selected="${index === 0}"`);
      expect(attributes).toContain(`aria-controls="method-panel-${index}"`);
      expect(attributes).toContain(`class="${index === 0 ? "is-active" : ""}"`);
      expect(body).toContain(
        `<span class="method-tab-index">0${index + 1}</span>`
      );
      expect(body).toContain(`<span>${methodSteps[index].title}</span>`);
      expect(body).toContain(
        deliveredImage(`method-${methodSteps[index].title.toLowerCase()}-purple`)
      );
    });
    expect(method).toContain(
      'id="method-panel-0" role="tabpanel" aria-live="polite"'
    );
    expect(method).toContain("THE MOYERA METHOD / 01");
    expect(method).toContain(`<h3>${methodSteps[0].summary}</h3>`);
    expect(textContent(method)).toContain(methodSteps[0].detail);
    for (const deliverable of methodSteps[0].delivers)
      expect(method).toContain(`<li>${deliverable}</li>`);
    expect(elementWithClass(method, "div", "method-panel-mark")).toContain(
      deliveredImage("method-listen-purple")
    );
    expect(
      rule(css, ".method-light .london-method-tabs button.is-active")
    ).toMatchObject({
      background: "#cfc3e0",
      color: "#4e3554",
    });
    expect(rule(css, ".method-light .london-method-panel")).toMatchObject({
      background: "#cfc3e0",
      color: "#1f1a26",
    });
  });

  it("leaves the existing interactive Method implementation unchanged except the requested square-list hook", async () => {
    const source = (
      await readFile("components/MethodInteractive.tsx", "utf8")
    ).replaceAll(' className="square-list"', "");
    expect(createHash("sha256").update(source).digest("hex")).toBe(
      "e87ab2d88e6103b31f89d1544139e9b4fa883fe04b023e933e2e2593055700f5"
    );
  });



  it("uses the original marble covered at the About crop with the shared 75-percent plum overlay and white contrast", () => {
    const banner = rule(banners, ".page-hero.consulting-page-banner");
    expect(banner.background).toMatch(
      /image-set\([\s\S]*\) var\(--banner-photo-position, 50% 50%\) \/ cover no-repeat/
    );
    expect(banner.background).toMatch(
      /linear-gradient\(rgba\(78, 53, 84, 0\.75\), rgba\(78, 53, 84, 0\.75\)\)/
    );
    expect(banner.background.indexOf("linear-gradient")).toBeLessThan(
      banner.background.indexOf("url(")
    );
    expect(banner.color).toBe("#fff");
    const image = banner.background.match(/url\("([^"]+)"\)/)![1];
    // /manus-storage assets are served by the hosting layer, not copied into public.
    expect(image).toBe(servedWebp("marble"));
    expect(
      rule(banners, ".page-hero.consulting-page-banner.about-page-hero")
    ).toEqual({
      "--banner-photo-position": "67% 65%",
    });
    const methodBackground = styleRules(css)
      .filter(
        entry =>
          entry.selectors.includes(".method-visual-placeholder") &&
          "background" in entry.declarations
      )
      .at(-1)!.declarations.background;
    expect(methodBackground).toBe(`image-set(url("${image}") type("image/webp"), url("${servedImage("marble")}") type("image/jpeg")) center / cover no-repeat`);
    const imageRules = styleRules(banners).filter(entry =>
      Object.values(entry.declarations).some(value =>
        value.includes(servedWebp("marble"))
      )
    );
    expect(imageRules).toHaveLength(1);
    expect(imageRules[0].selectors).toEqual([
      ".page-hero.consulting-page-banner",
    ]);
    for (const selector of [
      ".page-hero",
      ".page-hero h1",
      ".page-hero h1 em",
      ".page-hero .eyebrow",
      ".page-hero .hero-bottom p",
      ".page-hero .action-link",
    ]) {
      expect(rule(globals, selector).color).toBe("var(--white)");
    }
  });

  it("preserves unmodified base typography and shares the one-line container cap with all four banners", () => {
    expect(rule(compact, ".page-hero h1")).toMatchObject({
      "font-size": "clamp(40px, 4.7vw, 66px)",
      "margin-top": "20px",
      "max-width": "980px",
    });
    expect(rule(banners, ".page-hero.consulting-page-banner > .wrap")).toEqual({
      width: "100%",
      "border-left": "0",
      "container-type": "inline-size",
    });
    expect(rule(banners, ".page-hero.consulting-page-banner h1")).toEqual({
      "font-size": "min(clamp(40px, 4.7vw, 66px), 7.2cqw)",
      "max-width": "none",
      "white-space": "nowrap",
    });
    const headingRules = styleRules(banners).filter(
      entry =>
        entry.selectors.includes(".page-hero.consulting-page-banner h1") &&
        "font-size" in entry.declarations
    );
    expect(headingRules).toHaveLength(1);
    for (const entry of styleRules(css).filter(item =>
      item.selectors.some(selector => selector.includes("about-page-hero"))
    )) {
      for (const property of Object.keys(entry.declarations)) {
        if (
          property === "font-size" &&
          entry.selectors.includes(".page-hero.about-page-hero h1")
        )
          continue;
        expect(property).not.toMatch(
          /^(?:font(?:-.+)?|line-height|letter-spacing)$/
        );
      }
    }
    expect(
      elementWithClass(aboutHtml, "section", "about-page-hero")
    ).not.toMatch(/<br\b/);
  });


  it.each(["/approach", "/about"])(
    "preserves the original square core Footer Wordmark on %s",
    pathname => {
      navigation.pathname = pathname;
      const footer = renderToStaticMarkup(
        createElement(Footer, { site: data.site })
      );
      const brand = elementWithClass(footer, "a", "footer-brand");
      expect(brand.match(/<img\b/g)).toHaveLength(1);
      expect(brand).toContain(`src="${deliveredImage(BRAND_CORE_LOGOS.plum)}"`);
      expect(brand).toContain('width="512" height="512"');
      expect(brand).toContain('alt=""');
      expect(brand).toContain('aria-hidden="true"');
      expect(brand).toContain('aria-label="MOYERA London Consulting home"');
      expect(brand).not.toContain("footer-horizontal-logo");
      expect(brand).not.toContain("MOYERA-horizontal-purple_2000px_");
      expect(brand).toContain("MOYERA London</span>");
    }
  );
});
