import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { InsightsCatalogue } from "../components/InsightsNotebook";
import { InsightsCatalogue as CatalogueExport } from "../components/Catalogues";
import { getContent, type Article } from "../lib/content";
import { INSIGHT_TOPICS, insightTopic, insightsForTopic, type InsightTopic } from "../lib/insights";
import { attributes, cssDeclarations, elementWithClass, visibleText } from "./hero-method-media-helpers";
import { SEO_ARTICLE_PATHS } from "./seo-migration-helpers";
import approvedPdf from "./fixtures/pdf-insight-record-approved.json";

// Select the controlled topic for SSR without adding a browser/test-renderer
// dependency. Normal hooks run unchanged unless the notebook's initial All
// state is explicitly overridden. Exercise the button handlers separately.
const selected = vi.hoisted(() => ({ topic: null as InsightTopic | null, setTopic: vi.fn() }));
vi.mock("react", async importOriginal => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: (initial: unknown) => initial === "All" && selected.topic !== null
      ? [selected.topic, selected.setTopic]
      : actual.useState(initial),
  };
});
afterEach(() => { selected.topic = null; selected.setTopic.mockClear(); });
let samples: Article[];
let articles: Article[];
let css: string;
beforeAll(async () => {
  // Approved examples exercise the sample-only fallback even after publication.
  articles = (await getContent()).articles;
  samples = articles.filter(article => article.isSample);
  css = await readFile("app/insights-notebook.css", "utf8");
});
function renderTopic(topic: InsightTopic, articles: Article[] = samples) {
  selected.topic = topic;
  return renderToStaticMarkup(createElement(InsightsCatalogue, { articles }));
}
function buttons(html: string): Record<string, string>[] {
  return [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(match => ({ ...attributes(match[0]), text: visibleText(match[0]) }));
}

describe("Insights topic sorting and filtering", () => {
  it("declares exactly four always-visible topics and keeps the catalogue re-export", () => {
    expect(INSIGHT_TOPICS).toEqual(["All", "AI Governance", "Digital Transformation", "Training & Skills"]);
    expect(CatalogueExport).toBe(InsightsCatalogue);
  });

  it("keeps the same-date approved order, featuring AI first and Change adoption next without mutating records", () => {
    const before = JSON.stringify(samples);
    expect(insightsForTopic(samples, "All").map(article => article.slug)).toEqual([
      "ai-governance-before-adoption-public-sector", "change-adoption-underfunded-tech-rollout",
    ]);
    expect(insightsForTopic(samples, "All")).not.toBe(samples);
    expect(JSON.stringify(samples)).toBe(before);
    expect(insightsForTopic(samples, "AI Governance")).toEqual([samples[0]]);
    expect(insightsForTopic(samples, "Digital Transformation")).toEqual([samples[1]]);
    expect(insightsForTopic(samples, "Training & Skills")).toEqual([]);
  });

  it("sorts newest first within the selected topic, preserving input order for ties and placing invalid dates last", () => {
    // Test-only copies of approved records exercise sorting; no article is added
    // to the production content and no copy is invented for the site.
    const old = { ...samples[0], date: "1 November 2026" };
    const current = { ...samples[0], date: "10 November 2026" };
    const tied = { ...samples[0], date: "10 November 2026" };
    const invalid = { ...samples[0], date: "not a date" };
    const otherTopic = { ...samples[1], date: "17 November 2026" };
    const inputs = Object.freeze([invalid, old, current, otherTopic, tied]);
    const filtered = insightsForTopic(inputs, "AI Governance");
    expect(filtered).toEqual([current, tied, old, invalid]);
    expect(filtered[0]).toBe(current);
    expect(filtered[1]).toBe(tied);
    expect(insightsForTopic(inputs, "All")).toEqual([otherTopic, current, tied, old, invalid]);
    expect(inputs).toEqual([invalid, old, current, otherTopic, tied]);
    expect(insightsForTopic([], "All")).toEqual([]);
  });

  it("maps legacy Change & Adoption category into Digital Transformation without relabelling unrelated topics", () => {
    const legacy = { ...samples[1], category: "Change & Adoption" };
    expect(insightTopic(legacy)).toBe("Digital Transformation");
    expect(insightTopic(samples[0])).toBe("AI Governance");
    expect(insightsForTopic([legacy], "Digital Transformation")).toEqual([legacy]);
    expect(insightsForTopic([legacy], "AI Governance")).toEqual([]);
  });
});

describe("Insights notebook SSR", () => {
  it.each(INSIGHT_TOPICS)("keeps all four text buttons visible for %s with exactly one controlled active state", topic => {
    const html = renderTopic(topic);
    const tabs = buttons(html);
    expect(tabs.map(tab => tab.text)).toEqual([...INSIGHT_TOPICS]);
    expect(tabs.filter(tab => tab["aria-pressed"] === "true").map(tab => tab.text)).toEqual([topic]);
    expect(tabs.filter(tab => tab["aria-pressed"] === "false")).toHaveLength(3);
    for (const tab of tabs) expect(tab).toMatchObject({ type: "button", "aria-controls": "insights-results" });
    expect(html).toContain('aria-label="Filter Insights by topic"');
    expect(html).toContain('id="insights-results"');
    expect(html).toContain('role="status" aria-live="polite"');
    expect(html).not.toMatch(/<select\b|<option\b/);
  });

  it("wires each topic button to its corresponding state update", () => {
    selected.topic = "All";
    const tree = InsightsCatalogue({ articles: samples });
    const options = tree.props.children[0].props.children;
    expect(options).toHaveLength(INSIGHT_TOPICS.length);
    options.forEach((button: { props: { onClick: () => void } }, index: number) => {
      button.props.onClick();
      expect(selected.setTopic).toHaveBeenLastCalledWith(INSIGHT_TOPICS[index]);
    });
    expect(selected.setTopic).toHaveBeenCalledTimes(INSIGHT_TOPICS.length);
  });

  it("prefers published articles globally before topic filtering and sorts only the visible published results", () => {
    const sampleAi = { ...samples[0], title: "Sample AI", slug: "sample-ai", date: "30 November 2026", isSample: true };
    const sampleTraining = { ...samples[1], title: "Sample training", slug: "sample-training", category: "Training & Skills", isSample: true };
    const publishedAiOld = { ...samples[0], title: "Published AI old", slug: "published-ai-old", date: "1 November 2026", isSample: false };
    const publishedAiNew = { ...samples[0], title: "Published AI new", slug: "published-ai-new", date: "11 November 2026", isSample: false };
    const publishedDigital = { ...samples[1], title: "Published digital", slug: "published-digital", date: "12 November 2026", isSample: false };
    const articles = [sampleAi, publishedAiOld, sampleTraining, publishedDigital, publishedAiNew];
    const before = JSON.stringify(articles);
    const resultLinks = (html: string) => [...html.matchAll(/<a\b[^>]*class="insights-(?:featured-article|article-card)"[^>]*>/g)]
      .map(match => attributes(match[0]).href);

    const all = renderTopic("All", articles);
    expect(resultLinks(all)).toEqual(["/insights/published-digital", "/insights/published-ai-new", "/insights/published-ai-old"]);
    expect(elementWithClass(all, "a", "insights-featured-article")).toContain("Published digital");
    expect(all).not.toContain(sampleAi.title);
    expect(all).not.toContain(sampleTraining.title);

    const ai = renderTopic("AI Governance", articles);
    expect(resultLinks(ai)).toEqual(["/insights/published-ai-new", "/insights/published-ai-old"]);
    expect(ai).not.toContain(sampleAi.title);
    expect(ai).not.toContain(publishedDigital.title);
    const digital = renderTopic("Digital Transformation", articles);
    expect(resultLinks(digital)).toEqual(["/insights/published-digital"]);
    expect(visibleText(digital)).toContain("No other perspectives in this topic yet.");
    const training = renderTopic("Training & Skills", articles);
    expect(resultLinks(training)).toEqual([]);
    expect(visibleText(training)).toContain("No perspectives in this topic yet.");
    expect(training).not.toContain(sampleTraining.title);
    expect(JSON.stringify(articles)).toBe(before);
  });

  it("falls back to samples only when there are no published articles, and handles an empty input", () => {
    const all = renderTopic("All", samples);
    expect(elementWithClass(all, "a", "insights-featured-article")).toContain(samples[0].title);
    expect(elementWithClass(all, "a", "insights-article-card")).toContain(samples[1].title);
    const empty = renderTopic("All", []);
    expect(buttons(empty)).toHaveLength(4);
    expect(visibleText(empty)).toContain("No perspectives in this topic yet.");
    expect(empty).not.toMatch(/insights-featured-article|insights-article-card/);
  });




  it.each(["AI Governance", "Digital Transformation"] as const)("features the newest matching article alone for %s and does not duplicate it in Latest", topic => {
    const html = renderTopic(topic);
    const expected = insightsForTopic(samples, topic)[0];
    expect(elementWithClass(html, "a", "insights-featured-article")).toContain(`href="${SEO_ARTICLE_PATHS[expected.slug]}"`);
    expect(html.match(/<a\b/g)).toHaveLength(1);
    expect(html).not.toContain('class="insights-article-card"');
    expect(visibleText(html)).toContain("No other perspectives in this topic yet.");
    expect(html).not.toContain(samples.find(article => article.slug !== expected.slug)!.title);
  });

  it("uses an honest empty Training & Skills topic without a fabricated feature/card/photo or hidden tabs", () => {
    const html = renderTopic("Training & Skills");
    expect(buttons(html)).toHaveLength(4);
    expect(visibleText(html)).toContain("No perspectives in this topic yet.");
    expect(html).not.toMatch(/<a\b|<img\b|<picture\b|insights-featured-article|insights-article-card|placeholder/i);
  });
});

describe("Insights notebook scoped CSS contracts", () => {
  it("uses text-only four-topic tabs with a whole-row lilac rule and active plum two-pixel underline", () => {
    const desktop = css.split("@media")[0];
    expect(cssDeclarations(desktop, ".insights-topic-tabs")).toMatchObject({ display: "flex", "flex-wrap": "wrap", "border-bottom": "1px solid #cfc3e0" });
    expect(cssDeclarations(desktop, ".insights-topic-tabs button")).toMatchObject({ border: "0", "border-bottom": "2px solid transparent", "border-radius": "0", background: "transparent", "text-transform": "none" });
    expect(cssDeclarations(desktop, '.insights-topic-tabs button[aria-pressed="true"]')).toMatchObject({ color: "#4e3554", "border-bottom-color": "#4e3554" });
    expect(cssDeclarations(css, ".insights-topic-tabs button:focus-visible")).toMatchObject({ outline: "2px solid #4e3554" });
    expect(cssDeclarations(css, ".insights-topic-tabs")).not.toHaveProperty("display", "none");
  });

  it("sets two-column 4:3 featured photography, light 44px title and plum visual READ ARTICLE CTA", () => {
    const desktop = css.split("@media")[0];
    expect(cssDeclarations(desktop, ".insights-featured-article")).toMatchObject({ display: "grid", "grid-template-columns": "minmax(0, 1fr) minmax(0, 1fr)" });
    expect(cssDeclarations(desktop, ".insights-featured-photo")).toMatchObject({ "aspect-ratio": "4 / 3" });
    expect(cssDeclarations(desktop, ".insights-notebook .insights-featured-title")).toMatchObject({ "font-size": "44px", "font-weight": "300" });
    expect(cssDeclarations(desktop, ".insights-read-article")).toMatchObject({ background: "#4e3554", color: "#fff", display: "inline-block" });
    expect(css).toContain('font-family: "MOYERA Insights Light"');
    expect(css).toContain("source-sans-3-latin-300-normal.woff2");
  });

  it("sets three borderless Latest columns, 16:10 grayscale images, 26px card titles, two-line summaries and thin metadata rules", () => {
    const desktop = css.split("@media")[0];
    expect(cssDeclarations(desktop, ".insights-latest-grid")).toMatchObject({ display: "grid", "grid-template-columns": "repeat(3, minmax(0, 1fr))" });
    expect(cssDeclarations(desktop, ".insights-article-card")).toMatchObject({ border: "0", background: "transparent" });
    expect(cssDeclarations(desktop, ".insights-card-photo")).toMatchObject({ "aspect-ratio": "16 / 10" });
    for (const selector of [".insights-notebook .insights-featured-photo img", ".insights-notebook .insights-card-photo img"]) {
      expect(cssDeclarations(desktop, selector)).toMatchObject({ width: "100%", height: "100%", "object-fit": "cover", filter: "grayscale(1)", "border-radius": "0" });
    }
    expect(cssDeclarations(desktop, ".insights-notebook .insights-article-card h3")).toMatchObject({ "font-size": "26px" });
    expect(cssDeclarations(desktop, ".insights-notebook .insights-card-summary")).toMatchObject({ display: "-webkit-box", "-webkit-box-orient": "vertical", "-webkit-line-clamp": "2", overflow: "hidden" });
    expect(cssDeclarations(desktop, ".insights-notebook .insights-article-card .insights-article-meta")).toMatchObject({ "border-top": "1px solid #cfc3e0" });
  });

  it("lifts whole links by four pixels and underlines titles on hover, stacks both grids on mobile, and disables lift/transition for reduced motion", async () => {
    const hover = css.split("@media (hover: hover)")[1].split("@media (max-width: 767.98px)")[0];
    const mobile = css.split("@media (max-width: 767.98px)")[1].split("@media (prefers-reduced-motion: reduce)")[0];
    const reduced = css.split("@media (prefers-reduced-motion: reduce)")[1];
    expect(hover).toBeDefined();
    for (const selector of [".insights-featured-article:hover", ".insights-article-card:hover"]) {
      expect(cssDeclarations(hover, selector)).toMatchObject({ transform: "translateY(-4px)" });
      expect(cssDeclarations(reduced, selector)).toMatchObject({ transform: "none" });
    }
    for (const selector of [".insights-featured-article:hover h2", ".insights-article-card:hover h3"]) expect(cssDeclarations(hover, selector)).toMatchObject({ "text-decoration": "underline" });
    for (const selector of [".insights-featured-article", ".insights-latest-grid"]) expect(cssDeclarations(mobile, selector)).toMatchObject({ "grid-template-columns": "minmax(0, 1fr)" });
    for (const selector of [".insights-featured-article", ".insights-article-card"]) expect(cssDeclarations(reduced, selector)).toMatchObject({ transition: "none" });
    const source = await readFile("components/InsightsNotebook.tsx", "utf8");
    expect(source).toContain('import "../app/insights-notebook.css"');
    // Styles remain notebook-scoped; the global layout/style cascade is untouched.
    expect(css).not.toMatch(/(?:^|\n)(?:body|\.site-footer|\.site-header|\.cinematic-hero)\b/);
  });
});
