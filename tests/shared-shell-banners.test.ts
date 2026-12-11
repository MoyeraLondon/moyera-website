import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { sourceBeforeLegalRedesign } from "./legal-policy-migration-helpers";
import { readFile } from "node:fs/promises";
import { Children, createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  ConsultingApproachPage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import { ConsultingPageBanner } from "../components/ConsultingPageBanner";
import { InsightsPage } from "../components/EditorialPages";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { PageHero } from "../components/Primitives";
import { Wordmark } from "../components/Brand";
import { BRAND_CORE_LOGOS, BRAND_PLAIN_LOGOS } from "../lib/brand";
import { getContent, type Content } from "../lib/content";
import { allRoutes } from "../lib/routes";
import { expandedStylesheetOrder } from "./stylesheet-order";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

const menu = [
  ["/what-we-do", "What We Do"],
  ["/about", "About"],
  ["/insights", "Insights"],
  ["/contact", "Contact"],
];

function rule(css: string, selector: string, latest = false) {
  const rules = [
    ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].filter(match =>
    match[1]
      .split(",")
      .map(item => item.trim())
      .includes(selector)
  );
  expect(rules.length, `Missing CSS selector: ${selector}`).toBeGreaterThan(0);
  return Object.fromEntries(
    [
      ...rules[latest ? rules.length - 1 : 0][2].matchAll(
        /([\w-]+)\s*:\s*([^;]+);/g
      ),
    ].map(([, property, value]) => [
      property,
      value.trim().replace(/\s+/g, " "),
    ])
  );
}

function countType(node: ReactNode, type: unknown): number {
  return Children.toArray(node).reduce<number>((count, child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return count;
    return (
      count +
      Number(child.type === type) +
      countType(child.props.children, type)
    );
  }, 0);
}

describe("one shared header and footer on every public route", () => {
  let data: Content;
  beforeAll(async () => {
    data = await getContent();
  });


  it("keeps both logo lockup APIs boxed, including historical plain lockup callers", () => {
    expect(BRAND_PLAIN_LOGOS).toEqual(BRAND_CORE_LOGOS);
    for (const lockup of ["logo", "core"] as const) {
      const html = renderToStaticMarkup(
        createElement(Wordmark, { lockup, tone: "plum" })
      );
      expect(html).toContain(`src="${deliveredImage(BRAND_CORE_LOGOS.plum)}"`);
      expect(html).not.toContain("unboxed");
    }
  });


});

describe("shared purple-marble inner page banners", () => {
  let data: Content;
  let css: string;
  beforeAll(async () => {
    [data, css] = await Promise.all([
      getContent(),
      readFile("app/inner-page-banners.css", "utf8"),
    ]);
  });


  it("keeps contours enabled by default on unrelated PageHero callers but suppresses them explicitly on shared banners", () => {
    const props = {
      eyebrow: "Unchanged page",
      title: "Original heading",
      text: "Original body",
    };
    const original = renderToStaticMarkup(createElement(PageHero, props));
    const explicit = renderToStaticMarkup(
      createElement(PageHero, { ...props, showContours: true })
    );
    const hidden = renderToStaticMarkup(
      createElement(PageHero, { ...props, showContours: false })
    );
    expect(original).toBe(explicit);
    expect(original).toContain('class="contours ');
    expect(original).toContain("<svg");
    expect(hidden).not.toContain("<svg");
    expect(hidden).toContain("<h1>Original heading</h1>");
  });

  it("shares the original marble, uniform 75-percent plum tint, fixed heights, white typography and removed Services left border", () => {
    const banner = rule(css, ".page-hero.consulting-page-banner");
    expect(banner.background).toBe(
      `linear-gradient(rgba(78, 53, 84, 0.75), rgba(78, 53, 84, 0.75)), image-set(url("${servedWebp("marble")}") type("image/webp"), url("${servedImage("marble")}") type("image/jpeg")) var(--banner-photo-position, 50% 50%) / cover no-repeat`
    );
    expect(banner).toMatchObject({
      height: "300px",
      "min-height": "300px",
      "padding-block": "40px",
      display: "flex",
      color: "#fff",
      "align-items": "center",
    });
    expect(rule(css, ".page-hero.consulting-page-banner", true)).toMatchObject({
      height: "400px",
      "min-height": "400px",
    });
    expect(css).toContain("@media (max-width: 620px)");
    expect(
      rule(css, ".page-hero.consulting-page-banner > .wrap")
    ).toMatchObject({ width: "100%", "border-left": "0", "container-type": "inline-size" });
    expect(rule(css, ".page-hero.consulting-page-banner h1")).toMatchObject({
      "font-size": "min(clamp(40px, 4.7vw, 66px), 7.2cqw)",
      "white-space": "nowrap",
      "max-width": "none",
    });
    for (const selector of ["h1 em", ".eyebrow", ".hero-bottom p"]) {
      expect(
        rule(css, `.page-hero.consulting-page-banner ${selector}`).color
      ).toBe("#fff");
    }
    expect(css.match(/url\(/g)).toHaveLength(2);
    expect(css).not.toMatch(/jonathanborba|fabric|\.cream-hero|font-family\s*:/i);
    expect(rule(css, ".page-hero.consulting-page-banner .hero-bottom")).toEqual({
      "min-height": "76px",
      "align-items": "center",
    });
    expect(rule(css, ".page-hero.consulting-page-banner .hero-bottom", true)).toEqual({
      "flex-direction": "column",
      "align-items": "flex-start",
      "justify-content": "space-between",
      "min-height": "180px",
      gap: "20px",
    });
  });

  it("assigns distinct page-only marble positions inherited on phones without geometry or image overrides", () => {
    const expected = [
      ["services-page-hero", "0% 10%"],
      ["programmes-page-hero", "33% 35%"],
      ["about-page-hero", "67% 65%"],
      ["insights-page-hero", "100% 90%"],
    ] as const;
    const cropRules = [
      ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ].filter(([, , declarations]) => /--banner-photo-position\s*:/.test(declarations));
    expect(cropRules.map(([, selectors]) => selectors.trim())).toEqual(
      expected.map(([className]) => `.page-hero.consulting-page-banner.${className}`)
    );
    for (const [className, position] of expected) {
      expect(rule(css, `.page-hero.consulting-page-banner.${className}`)).toEqual({
        "--banner-photo-position": position,
      });
    }
    expect(new Set(expected.map(([, position]) => position)).size).toBe(4);
    const phoneCss = css.slice(css.indexOf("@media (max-width: 620px)"));
    expect(phoneCss).not.toMatch(/--banner-photo-position|background(?:-position|-size|-image)?\s*:/);
  });

  it("retains the inherited top-right corner frame and uses white, plum, centered diagnostic buttons with safe focus and motion preferences", async () => {
    const character = await readFile("app/character.css", "utf8");
    const frame = rule(character, ".page-hero::after");
    expect(frame).toHaveProperty("border-top");
    expect(frame).toHaveProperty("border-right");
    expect(frame).toHaveProperty("top");
    expect(frame).toHaveProperty("right");
    expect(css).not.toMatch(/::after|display:\s*none/);
    const selector =
      ".page-hero.consulting-page-banner .banner-diagnostic-button";
    expect(rule(css, selector)).toMatchObject({
      background: "#fff",
      color: "#4e3554",
      border: "0",
      "border-radius": "0",
      "justify-content": "center",
      "align-items": "center",
      "text-align": "center",
      "font-size": "13px",
      "font-weight": "700",
      "letter-spacing": "0.07em",
      "text-transform": "uppercase",
      "min-height": "48px",
    });
    expect(rule(css, `${selector}:hover`)).toMatchObject({
      background: "#4e3554",
      color: "#fff",
    });
    expect(rule(css, `${selector}:focus-visible`)).toMatchObject({
      background: "#4e3554",
      color: "#fff",
    });
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(rule(css, selector, true).transition).toBe("none");
  });
});
