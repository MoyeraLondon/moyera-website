import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { MissionVisionSection } from "../components/MissionVisionSection";

let source: string;
let css: string;
let html: string;

beforeAll(async () => {
  [source, css] = await Promise.all([
    readFile("components/MissionVisionSection.tsx", "utf8"),
    readFile("app/mission-vision.css", "utf8"),
  ]);
  html = renderToStaticMarkup(
    createElement(MissionVisionSection, {
      lightbulbSrc: "/test-originals/lightbulb.jpg",
      globeSrc: "/test-originals/globe.jpg",
    })
  );
});

describe("Mission and vision: isolated SSR and stylesheet contracts", () => {
  it("renders the two exact unnumbered statements under semantic article headings", () => {
    expect(html).toContain(
      "To help organisations understand change, deliver it well, and build the skills to sustain it."
    );
    expect(html).toContain(
      "A new era of understanding, where every organisation can use digital and AI with confidence, whatever its size or location."
    );
    const articles = [
      ...html.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/g),
    ];
    expect(articles).toHaveLength(2);
    articles.forEach(([, attributes, content], index) => {
      const heading = content.match(/<h3\b[^>]*id="([^"]+)"[^>]*>(.*?)<\/h3>/)!;
      expect(attributes).toContain(`aria-labelledby="${heading[1]}"`);
      expect(heading[2]).toBe(index === 0 ? "OUR MISSION" : "OUR VISION");
    });
    expect(html).not.toContain("section-label");
  });

  it("requires both photograph sources and emits real img elements without selecting fallback assets", () => {
    expect(source).toMatch(/lightbulbSrc: string;/);
    expect(source).toMatch(/globeSrc: string;/);
    expect(html.match(/<img\b/g)).toHaveLength(2);
    expect(html).toContain('src="/test-originals/lightbulb.jpg"');
    expect(html).toContain('src="/test-originals/globe.jpg"');
    expect(source).not.toMatch(
      /https?:\/\/|\/manus-storage\/|data:image|placeholder/i
    );
    expect(source).not.toContain('"use client"');
  });

  it("puts mission photo before text and vision text before photo on desktop", () => {
    const articles = [
      ...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g),
    ];
    expect(articles[0][1].indexOf("<img")).toBeLessThan(
      articles[0][1].indexOf("mission-vision-panel")
    );
    expect(articles[1][1].indexOf("mission-vision-panel")).toBeLessThan(
      articles[1][1].indexOf("<img")
    );
    expect(html).toContain('class="wrap mission-vision-rows"');
  });

  it("uses only the small decorative open-frame SVG rather than a wordmark", () => {
    expect(html.match(/d="M16 2H2V24H24V10"/g)).toHaveLength(2);
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(2);
    expect(html.match(/stroke="currentColor"/g)).toHaveLength(2);
    expect(source).not.toMatch(/BrandSymbol|<text\b|<image\b/);
  });

  it("scopes equal 340px rows, 24px spacing, ivory panels and the specified photo treatment", () => {
    const base = css.split("@media")[0];
    expect(base).toMatch(
      /\.mission-vision \.mission-vision-rows\s*\{[^}]*gap: 24px;/
    );
    expect(base).toMatch(
      /grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);\s*gap: 0;\s*height: 340px;/
    );
    expect(base).toMatch(
      /justify-content: center;[\s\S]*padding: 56px;\s*background: #f7f4ef;/
    );
    expect(base).toContain("object-fit: cover;");
    expect(base).toContain("object-position: 50% 60%;");
    expect(base).toMatch(
      /\.mission-vision-photo--globe img\s*\{\s*object-position: 40% 65%;/
    );
    expect(base).toContain("filter: grayscale(1) contrast(1.06);");
    expect(base).toContain("rgba(78, 53, 84, 0.5) 0%");
    expect(base).toContain("rgba(78, 53, 84, 0.92) 100%");
    expect(base).toMatch(/font-size: 28px;[\s\S]*font-weight: 400;/);
    expect(css).not.toMatch(/@font-face|background-image|url\(/);
    const selectors = [
      ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{[^{}]*\}/g),
    ];
    expect(selectors.length).toBeGreaterThan(0);
    selectors.forEach(([, selector]) =>
      expect(selector.trim().startsWith(".mission-vision")).toBe(true)
    );
  });

  it("keeps tablet halves readable and stacks photo first on phones with an explicit 24px paragraph override", () => {
    const tablet = css.slice(
      css.indexOf("@media (min-width: 768px)"),
      css.indexOf("@media (max-width: 767.98px)")
    );
    const phone = css.slice(css.indexOf("@media (max-width: 767.98px)"));
    expect(tablet).toContain("padding: 32px;");
    expect(tablet).toContain("font-size: 24px;");
    expect(phone).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(phone).toContain("height: 240px;");
    expect(phone).toContain("height: auto;");
    expect(phone).toContain("padding: 32px;");
    expect(phone).toMatch(
      /\.mission-vision-row--vision \.mission-vision-photo\s*\{\s*order: -1;/
    );
    expect(phone).toContain("font-size: 24px !important;");
  });
});
