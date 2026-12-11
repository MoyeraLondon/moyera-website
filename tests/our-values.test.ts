import { servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { OurValuesSection } from "../components/OurValuesSection";

// Source/SSR contracts only; browser geometry and real pointer/keyboard behavior
// are independently checked in the parent task's visual evidence pass.
const values = [
  [
    "Clarity.",
    "We make sure everyone understands the problem before anyone talks about solutions. Clear language, clear scope and clear decisions, at every stage.",
  ],
  [
    "Independence.",
    "We don't resell software, so our recommendations on AI tools, platforms and partners are based only on what fits your organisation and your budget.",
  ],
  [
    "Evidence.",
    "We measure before and after, and we report what the data shows. If something isn't working, we say so and change course.",
  ],
  [
    "Ownership.",
    "We leave your people able to run the work without us. Every engagement builds skills and names an owner on your side.",
  ],
];
function text(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
function rule(css: string, selector: string) {
  const found = [
    ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].filter(([, selectors]) =>
    selectors
      .split(/,(?![^()]*\))/)
      .map(s => s.trim())
      .includes(selector)
  );
  expect(found.length, `Missing CSS ${selector}`).toBeGreaterThan(0);
  return Object.fromEntries(
    found.flatMap(([, , declarations]) =>
      [...declarations.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(
        ([, key, value]) => [key, value.trim().replace(/\s+/g, " ")]
      )
    )
  );
}
let source: string;
let css: string;
let base: string;
let html: string;
beforeAll(async () => {
  [source, css] = await Promise.all([
    readFile("components/OurValuesSection.tsx", "utf8"),
    readFile("app/our-values.css", "utf8"),
  ]);
  base = css.split("@media")[0];
  html = renderToStaticMarkup(createElement(OurValuesSection));
});

describe("About Our values: bounded SSR and implementation contracts", () => {
  it("renders the exact section heading, four H3 value names and complete descriptions in source order", () => {
    expect(html).toContain("<span>03</span><span>Our values</span>");
    expect(html).toMatch(/<h2\b[^>]*>What we <em>stand for\.<\/em><\/h2>/);
    const cards = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)];
    expect(cards).toHaveLength(4);
    expect(
      cards.map(([, card]) => [
        text(card.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)![1]),
        text(card.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)![1]),
      ])
    ).toEqual(values);
    cards.forEach(([, card], i) =>
      expect(card).toContain(`<span class="our-values-number">0${i + 1}</span>`)
    );
    expect(html.match(/<h3\b/g)).toHaveLength(4);
    expect(html).not.toMatch(
      /<(?:article|h3|p|section|div)\b[^>]*(?:aria-hidden="true"|\shidden(?:\s|=|>)|\sinert(?:\s|=|>))/
    );
    expect(css).not.toMatch(
      /(?:\.our-values-description|\.our-values-title)[^{]*\{[^}]*\b(?:display:\s*none|visibility:\s*hidden)/
    );
  });

  it("uses four native buttons with unique title, description and disclosure relationships", () => {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
    const cards = [
      ...html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/g),
    ];
    cards.forEach(([, article, card]) => {
      const title = card.match(/<h3\b[^>]*\bid="([^"]+)"/)![1];
      const description = card.match(/<p\b[^>]*\bid="([^"]+)"/)![1];
      const button = card.match(/<button\b([^>]*)><\/button>/)![1];
      expect(article).toContain(`aria-labelledby="${title}"`);
      expect(button).toContain('type="button"');
      expect(button).toContain(`aria-labelledby="${title}"`);
      expect(button).toContain(`aria-describedby="${description}"`);
      expect(button).toContain(`aria-controls="${description}"`);
      expect(button).toContain('aria-expanded="false"');
      expect(button).toContain('tabindex="0"');
    });
    expect(html.match(/<button\b/g)).toHaveLength(4);
    expect(html).not.toContain('role="button"');
  });

  it("wires tap toggling, keyboard focus, pointer exit and responsive disclosure state in the client component", () => {
    expect(source).toMatch(/^"use client";/);
    expect(source).toContain('import "../app/our-values.css"');
    for (const fragment of [
      "const expanded = isPhone || pinned || hovered || keyboardFocused",
      "aria-expanded={expanded}",
      "onClick={(event) =>",
      '"pointerType" in event.nativeEvent',
      'event.nativeEvent.pointerType === "touch"',
      "!window.matchMedia(HOVER_QUERY).matches || touchClick",
      "setPinned((current) => !current)",
      "onFocus={(event) =>",
      'event.currentTarget.matches(":focus-visible")',
      "onBlur={() => setKeyboardFocused(false)}",
      "onPointerLeave={() => setHovered(false)}",
      "onPointerCancel={() => setHovered(false)}",
      'event.pointerType !== "touch"',
      "tabIndex={isPhone ? -1 : 0}",
      'media.addEventListener("change", updatePhone)',
      'media.removeEventListener("change", updatePhone)',
    ])
      expect(source).toContain(fragment);
    expect(
      rule(
        base,
        '.our-values .our-values-card[data-focus="true"] .our-values-toggle:focus-visible'
      )
    ).toMatchObject({ outline: "2px solid #4e3554" });
  });

  it("uses ivory, generous spacing, a four-column 24px grid, square 440px cards and the inset white frame", () => {
    expect(rule(base, ".our-values")).toMatchObject({
      background: "#f7f4ef",
      "padding-block": "72px",
    });
    expect(rule(base, ".our-values .section-label")).toMatchObject({
      color: "#4e3554",
    });
    expect(rule(base, ".our-values-grid")).toMatchObject({
      display: "grid",
      "grid-template-columns": "repeat(4, minmax(0, 1fr))",
      gap: "24px",
    });
    expect(rule(base, ".our-values .our-values-card")).toMatchObject({
      height: "440px",
      "border-radius": "0",
      color: "#fff",
    });
    expect(rule(base, ".our-values-frame")).toMatchObject({
      inset: "16px",
      border: "1px solid rgb(255 255 255 / 75%)",
    });
    expect(rule(base, ".our-values-card-content")).toMatchObject({
      padding: "40px",
    });
    expect(rule(base, ".our-values > .wrap > h2")["font-size"]).toBeUndefined();
    expect(rule(base, ".our-values > .wrap > h2 em")).toMatchObject({
      "font-style": "italic",
    });
    expect(
      rule(base, ".our-values .our-values-card .our-values-title")
    ).toMatchObject({
      color: "#fff",
      "font-family": '"MOYERA Values", var(--serif)',
      "font-style": "italic",
      "font-weight": "300",
    });
    expect(css).toContain('font-family: "MOYERA Values";');
    expect(source).not.toContain('import "@fontsource/source-sans-3/300-italic.css"');
    expect(
      rule(base, ".our-values .our-values-card .our-values-description")
    ).toMatchObject({ color: "#f1ecf6" });
  });

  it("enlarges the marble with four distinct crops and deepens the 42% overlay to 94% over 400ms", () => {
    expect(rule(base, ".our-values-marble::before")).toMatchObject({
      "background-image":
        `image-set(url("${servedWebp("marble")}") type("image/webp"), url("${servedImage("marble")}") type("image/jpeg"))`,
      "background-size": "cover",
      "background-position": "var(--marble-position)",
      transform: "scale(1.4)",
    });
    const positions = [
      rule(base, ".our-values .our-values-card")["--marble-position"],
      ...[2, 3, 4].map(
        i => rule(base, `.our-values-card:nth-child(${i})`)["--marble-position"]
      ),
    ];
    expect(new Set(positions).size).toBe(4);
    expect(rule(base, ".our-values-card::after")).toMatchObject({
      background: "rgb(78 53 84 / 42%)",
      transition: "background-color 0.4s ease",
    });
    expect(
      rule(base, '.our-values-card[data-open="true"]::after')
    ).toMatchObject({ "background-color": "rgb(78 53 84 / 94%)" });
    expect(
      rule(base, ".our-values .our-values-card .our-values-description")
    ).toMatchObject({
      opacity: "0",
      transform: "translateY(8px)",
      transition: "opacity 0.4s ease, transform 0.4s ease",
    });
    expect(
      rule(base, '.our-values-card[data-open="true"] .our-values-description')
    ).toMatchObject({ opacity: "1", transform: "translateY(0)" });
    const hover = css.slice(css.indexOf("@media (hover: hover)"));
    expect(rule(hover, ".our-values-card:hover::after")).toMatchObject({
      "background-color": "rgb(78 53 84 / 94%)",
    });
    expect(
      rule(hover, ".our-values-card:hover .our-values-description")
    ).toMatchObject({ opacity: "1", transform: "translateY(0)" });
  });

  it("uses two tablet columns and one 320px phone column with always-readable descriptions and an 80% overlay", () => {
    const tablet = css.slice(
      css.indexOf("@media (min-width: 768px)"),
      css.indexOf("@media (max-width: 767.98px)")
    );
    const phone = css.slice(
      css.indexOf("@media (max-width: 767.98px)"),
      css.indexOf("@media (prefers-reduced-motion")
    );
    expect(rule(tablet, ".our-values-grid")).toMatchObject({
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
    });
    expect(rule(phone, ".our-values-grid")).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
    });
    expect(rule(phone, ".our-values .our-values-card")).toMatchObject({
      height: "320px",
    });
    expect(rule(phone, ".our-values .our-values-card::after")).toMatchObject({
      "background-color": "rgb(78 53 84 / 80%)",
    });
    expect(
      rule(phone, ".our-values .our-values-card .our-values-description")
    ).toMatchObject({ opacity: "1", transform: "none" });
    expect(
      rule(phone, ".our-values .our-values-card .our-values-toggle")
    ).toMatchObject({ display: "none" });
  });

  it("disables overlay and description transitions and slide movement for reduced motion", () => {
    const reduced = css.slice(
      css.indexOf("@media (prefers-reduced-motion: reduce)")
    );
    expect(rule(reduced, ".our-values-card::after")).toMatchObject({
      transition: "none",
    });
    expect(
      rule(reduced, ".our-values .our-values-card .our-values-description")
    ).toMatchObject({ transition: "none", transform: "none" });
  });
});
