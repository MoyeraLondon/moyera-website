import { servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsultingHomePage } from "../components/ConsultingPages";
import homeContent from "../content/cms-home.json";
import { getContent } from "../lib/content";
import { allRoutes, legacyDestination } from "../lib/routes";
import { articlePath } from "../lib/business";
import sitemap from "../app/sitemap";
import robots from "../app/robots";

describe("supplied Method artwork and closing homepage sections", () => {
  it("uses the same extracted step asset for the active tab and panel without changing React state", async () => {
    const source = await readFile("components/MethodInteractive.tsx", "utf8");
    expect(source).toContain("useState(0)");
    expect(source).toContain("onClick={() => setActive(index)}");
    expect(source).toContain(
      "<MethodIcon step={index} white={!light && selected} />"
    );
    expect(source).toContain("<MethodIcon step={active} white={!light} />");
    expect(source).toContain("THE MOYERA METHOD / 0{active + 1}");
    expect(source).not.toContain("THE LONDON METHOD");
    expect(source).not.toContain("BrandSymbol");
    const icons = await readFile("components/MethodIcon.tsx", "utf8");
    for (const step of ["listen", "align", "build", "prove", "sustain"]) {
      expect(icons).toContain(`name: "${step}"`);
      for (const tone of ["purple", "white"]) {
        expect(icons).toContain(`method-${step}-${tone}_`);
        const image = await readFile(
          `public/brand/method/method-${step}-${tone}.png`
        );
        expect(image.readUInt32BE(16)).toBe(125);
        expect(image.readUInt32BE(20)).toBe(125);
      }
    }
  });

  it("removes all Method placeholder content and uses the marble cover banner", async () => {
    const source = await readFile(
      "components/ConsultingMethodSection.tsx",
      "utf8"
    );
    expect(source).not.toContain("Listen. Align. Build. Prove. Sustain.");
    expect(source).not.toContain(">Method visual placeholder<");
    expect(source).not.toContain("Recommended: landscape image");
    const section = source.slice(source.indexOf('id="method"'));
    expect(section).not.toContain("<br />");
    const css = await readFile("app/consulting.css", "utf8");
    const scoped = css.slice(css.indexOf("/* Supplied Method artwork"));
    expect(scoped).not.toContain("rgba(78, 53, 84, 0.45)");
    expect(scoped).toContain(
      `url("${servedWebp("marble")}") type("image/webp")`
    );
    expect(scoped).toContain("width: 38px");
    expect(scoped).toContain("width: 88px");
    expect(scoped).toContain("opacity: 1");
  });


  it("lists canonical non-sample pages at the supplied domain and references XML from robots", async () => {
    const data = await getContent();
    const samplePaths = new Set(data.articles.filter(article => article.isSample).map(articlePath));
    const hasPublished = data.articles.some(article => !article.isSample);
    if (!hasPublished) samplePaths.add("/insights");
    const expected = [
      ...new Set(
        allRoutes(data)
          .filter(route => !legacyDestination(route.path, data) && !samplePaths.has(route.path))
          .map(route => route.path)
      ),
    ];
    const urls = await sitemap();
    expect(urls.map(entry => entry.url)).toEqual(
      expected.map(path => `https://moyera.com${path}`)
    );
    expect(urls.some(entry => entry.url === "https://moyera.com/privacy-policy")).toBe(true);
    expect(urls.some(entry => entry.url.endsWith("/privacy"))).toBe(false);
    expect(urls.some(entry => entry.url === "https://moyera.com/insights")).toBe(hasPublished);
    for (const article of data.articles) {
      const url = `https://moyera.com${articlePath(article)}`;
      expect(urls.some(entry => entry.url === url), article.slug).toBe(!article.isSample);
    }
    expect(urls.some(entry => entry.url.includes("/london/academy/"))).toBe(false);
    expect(urls.some(entry => entry.url === "https://moyera.com/academy/ai-foundations")).toBe(true);
    expect(urls).toHaveLength(30); // +2 Insights article documents (9 and 13 Dec 2026). +2 (23 Dec 2026).
    expect(await robots()).toEqual({
      sitemap: "https://moyera.com/sitemap.xml",
      rules: ["*", "GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "OAI-SearchBot"].map(userAgent => ({
        userAgent,
        allow: "/",
        disallow: ["/api/", "/admin", "/test", "/tests", "/thank-you", "/404"],
      })),
    });
  });
});
