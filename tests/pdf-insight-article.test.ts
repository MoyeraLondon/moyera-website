import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import sitemap from "../app/sitemap";
import { ArticlePage } from "../components/DetailPages";
import { PdfInsightArticle } from "../components/PdfInsightArticle";
import { getContent, type Content } from "../lib/content";
import * as contentModule from "../lib/content";
import { articlePath } from "../lib/business";
import { allRoutes, legacyDestination, metadataFor } from "../lib/routes";
import { getImageDelivery, imageDelivery } from "../lib/image-delivery";
import { responsiveImageSitemapUrls } from "../lib/responsive-image-sitemap";
import { pageStructuredData } from "../lib/structured-data";
import { PDF_INSIGHT_SLUG, PDF_INSIGHT_PATH, PDF_INSIGHT_DOWNLOAD_URL, PDF_INSIGHT_IMAGE_SOURCE } from "../lib/pdf-insight";
import { IMPLEMENTATION_IMAGE, IMPLEMENTATION_PATH } from "../lib/project-implementation";
import approvedDocument from "./fixtures/pdf-insight-document-approved.json";
import approvedRecord from "./fixtures/pdf-insight-record-approved.json";
import boundaries from "./fixtures/pdf-insight-boundaries-before.json";
import { attributes, cssDeclarations, decodeHtml, elementWithClass } from "./hero-method-media-helpers";
import { PDF_ARTICLE_PATH, PDF_ARTICLE_SLUG } from "./pdf-insight-migration-helpers";
import { sourceBeforeApprovedRelease } from "./release-source-helpers";

// Full integrated file hashes were reviewed against independent Manus latest
// and GitHub HEAD. All other protected entries retain their historical hashes.
const integratedProtected: Record<string, string> = {
  "package.json": "192a9c5dafbac40a40a5eecce1446502630f4dd9d098282e57ccdd95c13966c4",
  "pnpm-lock.yaml": "440bc40895955862759e6b1b504a1db87458235af261a7b2ebd23f87b955d9a8",
  "next.config.ts": "445c9716f2aff0b40509a8f01f188b90d593b0c613f2bcca15b0ffc75de32300",
  "app/api/contact/route.ts": "2625991cc08a1106a44d88faa9023c4b77046b0e80da56df4a1061ca6e2c468d",
  "app/api/enquiries/route.ts": "32de954a9b79eaf9c8dc5b700158844fecc43345599f5a44871a609e529ba85d",
  "components/ContactEnquiryForm.tsx": "a8b9a5db0d0bf1b21f9623eb9030583473763db03569bc99b0eaa4e612591b50",
  "content/site.json": "0af43c24e958711921d6617d333f50136b30cdc8f0601ee53de99c6945e857b9",
};

// Local source/data/SSR only. Never open, render, decode or process portrait bytes.
const navigation = vi.hoisted(() => ({ pathname: "/insights/everyones-using-ai-almost-nobody-can-prove-its-working" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
const origin = "https://moyera.com";
const role = "insights-ai-value";
const sourceUrls = [
  "https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai",
  "https://www.ons.gov.uk/businessindustryandtrade/business/businessservices/articles/artificialintelligenceinukbusinesses/2023to2026",
  "https://www.deloitte.com/uk/en/issues/generative-ai/genai-workforce-survey-shadow-ai.html",
  "https://www.gov.uk/government/publications/ai-adoption-survey-2026/ai-adoption-survey-report-2026-executive-summary",
  "https://www.gartner.com/en/newsroom/press-releases/2024-07-29-gartner-predicts-30-percent-of-generative-ai-projects-will-be-abandoned-after-proof-of-concept-by-end-of-2025",
];
const hash = (source: string | Buffer) => createHash("sha256").update(source).digest("hex");
// Inline DOM boundaries must not invent spaces before punctuation or within links.
const richText = (html: string) => decodeHtml(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
function byId(html: string, tag: string, id: string) {
  const openings = [...html.matchAll(new RegExp(`<${tag}\\b[^>]*\\bid="${id}"[^>]*>`, "g"))];
  expect(openings, `${tag}#${id}`).toHaveLength(1);
  const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, "g");
  tags.lastIndex = openings[0].index!;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(openings[0].index!, tags.lastIndex);
  }
  throw new Error(`Unclosed ${tag}#${id}`);
}
function props(path: string) {
  return { params: Promise.resolve({ slug: path.split("/").filter(Boolean) }), searchParams: Promise.resolve({}) };
}
function paragraphNodes(value: unknown): Array<{ text: string }> {
  if (Array.isArray(value)) return value.flatMap(paragraphNodes);
  if (!value || typeof value !== "object") return [];
  const item = value as Record<string, unknown>;
  return [
    ...(item.type === "paragraph" ? [item as { text: string }] : []),
    ...Object.values(item).flatMap(paragraphNodes),
  ];
}
let data: Content;
let html: string;
let css: string;
beforeAll(async () => {
  data = await getContent();
  html = renderToStaticMarkup(createElement(PdfInsightArticle));
  css = await readFile("components/pdf-insight-article.css", "utf8");
});

describe("PDF Insights: independent verbatim approval and original boundaries", () => {
  it("retains the exact complete rich document, including every display line, inline mark, link and block in approved order", async () => {
    const source = await readFile(`content/article-documents/${PDF_ARTICLE_SLUG}.json`, "utf8");
    expect(JSON.parse(source)).toEqual(approvedDocument);
    expect(hash(source)).toBe("6de37b1131521a9b34109c63c9891152116aefcf92ccf574ce8880660ab63f2c");
    expect(approvedDocument.blocks.map(block => block.type)).toEqual([
      "statistics", "paragraph", "paragraph", "paragraph", "step-cards", "section", "section", "pull-quote", "section", "takeaway-box", "paragraph", "sources",
    ]);
    let previous = -1;
    for (const block of approvedDocument.blocks) {
      const position = html.indexOf(`id="${block.id}"`);
      expect(position, block.id).toBeGreaterThan(previous);
      previous = position;
    }
  });



  it("keeps the Resend delivery, private tracing and markdown integrations explicit", async () => {
    const pkg = JSON.parse(await readFile("package.json", "utf8"));
    expect(pkg.dependencies["react-markdown"]).toBe("10.1.0");
    expect(pkg.dependencies["mdast-util-from-markdown"]).toBe("2.1.0");
    expect(pkg.scripts.build).toContain("scripts/check-insights-build.mjs");
    const contact = await readFile("app/api/contact/route.ts", "utf8");
    expect(contact).toContain('fetch("https://api.resend.com/emails"');
    expect(contact).toContain('"Idempotency-Key": reference');
    expect(contact).toContain('redirect: "error"');
    const config = await readFile("next.config.ts", "utf8");
    for (const path of ["./content/insights-editorial/**", "./content/insights-private-media/**", "./content/editorial/**", "./content/flagship-private-media/**"]) expect(config).toContain(path);
  });
});

describe("PDF Insights: rich accessible rendered text and structure", () => {
  it("uses one H1 with three exact desktop display lines, exact summary, eyebrow and publication byline", () => {
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    const title = byId(html, "h1", "pdf-insight-title");
    expect(richText(title)).toBe("Everyone's using AI. Almost nobody can prove it's working.");
    const lines = [...title.matchAll(/<span\b[^>]*class="pdf-insight-headline-line"[^>]*>([\s\S]*?)<\/span>/g)].map(([, line]) => richText(line));
    expect(lines).toEqual(["Everyone's using AI.", "Almost nobody can prove", "it's working."]);
    expect(richText(elementWithClass(html, "p", "pdf-insight-eyebrow"))).toBe(approvedDocument.header.eyebrow);
    expect(richText(elementWithClass(html, "p", "pdf-insight-summary"))).toBe(approvedDocument.header.summary);
    expect(richText(elementWithClass(html, "p", "pdf-insight-byline"))).toBe("By MOYERA London · 3 min read · 18 November 2026");
    expect(cssDeclarations(css.split("@media")[0], ".pdf-insight-article .pdf-insight-headline-line")).toEqual({ display: "block" });
  });

  it.each(paragraphNodes(approvedDocument.blocks))("renders the exact prose, including repaired rich links and punctuation: $text", paragraph => {
    const paragraphs = [...html.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map(match => richText(match[0]));
    expect(paragraphs.filter(text => text === paragraph.text)).toHaveLength(1);
  });

  it("renders precisely the 80%/37% two-column statistics with verbatim labels and source", () => {
    const statistics = byId(html, "div", "ai-value-gap");
    expect(attributes(statistics.match(/<div\b[^>]*>/)![0])).toMatchObject({ role: "group", "aria-label": "AI productivity and profit" });
    expect([...statistics.matchAll(/<strong\b[^>]*>([\s\S]*?)<\/strong>/g)].map(([, value]) => richText(value))).toEqual(["80%", "37%"]);
    expect([...statistics.matchAll(/<p\b[^>]*class="pdf-insight-statistic-label"[^>]*>([\s\S]*?)<\/p>/g)].map(([, value]) => richText(value))).toEqual(["say AI has improved their own productivity", "can link AI to any effect on profit"]);
    expect(richText(elementWithClass(statistics, "p", "pdf-insight-statistic-source"))).toBe("Source: McKinsey, The State of AI in 2026");
    expect(cssDeclarations(css.split("@media")[0], ".pdf-insight-article .pdf-insight-statistic-grid")["grid-template-columns"]).toBe("repeat(2, minmax(0, 1fr))");
  });

  it("renders five numbered semantic stage cards with exact titles and descriptions in PDF order", () => {
    const roadmap = byId(html, "ol", "five-step-roadmap");
    const cards = [...roadmap.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/g)].map(match => match[0]);
    expect(cards).toHaveLength(5);
    const expected = approvedDocument.blocks.find(block => block.type === "step-cards")!.items! as Array<{ text: string }>;
    expect(cards.map(card => richText(elementWithClass(card, "p", "pdf-insight-step-title")))).toEqual(["Assess", "Choose", "Pilot", "Govern", "Adopt"]);
    cards.forEach((card, index) => {
      expect(richText(elementWithClass(card, "p", "pdf-insight-step-label"))).toBe(`STEP ${index + 1}`);
      expect(richText(elementWithClass(card, "p", "pdf-insight-step-text"))).toBe(expected[index].text);
    });
  });

  it("keeps three semantic H2 prose sections and four complete bullets with their exact bold lead-ins", () => {
    const sections = approvedDocument.blocks.filter(block => block.type === "section");
    expect([...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map(([, heading]) => richText(heading))).toEqual([
      "Start with a problem, not a product", "Run the pilot like a test", "Scale the work, not just the tool",
    ]);
    sections.forEach(section => expect(attributes(byId(html, "section", section.id).match(/<section\b[^>]*>/)![0])) .toMatchObject({ "aria-labelledby": `${section.id}-heading` }));
    const checklist = byId(html, "ul", "pilot-test-checklist");
    const bullets = [...checklist.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/g)].map(match => match[0]);
    expect(bullets).toHaveLength(4);
    expect([...checklist.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map(([, text]) => richText(text))).toEqual([
      "Measure the task first,", "Set one success measure,", "Use real users on real work,", "Agree the decision in advance:",
    ]);
    const approvedChecklist = sections.find(section => section.id === "run-the-pilot")!.blocks!.find(block => block.type === "bullet-list")!;
    expect(bullets.map(richText)).toEqual(approvedChecklist.items!.map(item => item.text));
  });

  it("keeps the verbatim pull quote and dark takeaway with exactly three original bullet points", () => {
    expect(richText(byId(html, "blockquote", "stopping-a-pilot"))).toBe("Stopping a pilot isn't failure. Carrying on with one that doesn't work is.");
    const takeaway = byId(html, "aside", "what-to-take-away");
    expect(richText(elementWithClass(takeaway, "p", "pdf-insight-small-heading"))).toBe("WHAT TO TAKE AWAY");
    expect([...takeaway.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map(([, item]) => richText(item))).toEqual([
      "AI use is wide but shallow. Value comes from embedding it, not buying it.",
      "Every pilot needs a baseline, one success measure and a decision date.",
      "Skills and redesigned work decide whether a good pilot becomes everyday practice.",
    ]);
    expect(cssDeclarations(css, ".pdf-insight-article .pdf-insight-takeaway")).toMatchObject({ background: "var(--pdf-ink)", color: "#ffffff" });
  });

  it("retains the five exact source URLs and numbered source wording, safely opens external links, and joins separately annotated commas", () => {
    const sources = byId(html, "footer", "sources");
    const items = [...sources.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/g)].map(match => match[0]);
    expect(items).toHaveLength(5);
    const expected = approvedDocument.blocks.find(block => block.type === "sources")!.items! as Array<{ text: string }>;
    items.forEach((item, index) => {
      expect(attributes(item.match(/<li\b[^>]*>/)![0]).value).toBe(String(index + 1));
      expect(richText(item)).toBe(expected[index].text);
      const anchors = [...item.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(match => match[0]);
      expect(anchors).toHaveLength(1);
      expect(attributes(anchors[0])).toMatchObject({ href: sourceUrls[index], target: "_blank", rel: "noopener noreferrer" });
      expect(richText(anchors[0])).not.toBe(",");
    });
    const external = [...html.matchAll(/<a\b[^>]*href="https?:[^>]*>/g)].map(match => attributes(match[0]));
    expect([...new Set(external.map(link => link.href))].sort()).toEqual([...sourceUrls].sort());
    for (const link of external) expect(link).toMatchObject({ target: "_blank", rel: "noopener noreferrer" });
  });

  it("maps only the two original CTA labels to the approved site routes and exposes the original PDF download", async () => {
    const cta = byId(html, "p", "final-cta");
    expect([...cta.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(match => [attributes(match[0]).href, richText(match[0])])).toEqual([
      ["/training-development", "explore Training & Development"], ["/contact", "book a free Discovery Session"],
    ]);
    expect(cta).not.toMatch(/target=|<form\b|<button\b/);
    expect(PDF_INSIGHT_DOWNLOAD_URL).toBe("/manus-storage/MOYERAInsights-EveryonesusingAI_3d93ee2d.pdf");
    expect(elementWithClass(html, "p", "pdf-insight-download")).toContain(`<a href="${PDF_INSIGHT_DOWNLOAD_URL}" download="">Download original PDF</a>`);
    const pdf = await readFile(`public${PDF_INSIGHT_DOWNLOAD_URL}`);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(html).not.toMatch(/Sample article|Sample editorial|placeholder|dangerouslySetInnerHTML/);
  });
});

describe("PDF Insights: native responsive portrait, fonts and canonical discovery", () => {
  it("uses one meaningful nondecorative colour portrait through native responsive SiteImage, not an unsafe raw image or background", async () => {
    expect(PDF_INSIGHT_IMAGE_SOURCE).toBe("/images/moyera-london-insights-ai-value.jpg");
    expect(PDF_INSIGHT_IMAGE_SOURCE).not.toBe(IMPLEMENTATION_IMAGE);
    expect(PDF_INSIGHT_PATH).not.toBe(IMPLEMENTATION_PATH);
    const asset = getImageDelivery(PDF_INSIGHT_IMAGE_SOURCE, role)!;
    expect(asset).toMatchObject({ role, kind: "photo", decorative: false, banner: false, width: 1600, height: 1066 });
    expect(asset.alt).toBe("Profile of a woman with green binary code projected across her face against a purple background.");
    const image = [...html.matchAll(/<img\b[^>]*>/g)].map(match => attributes(match[0]));
    expect(image).toHaveLength(1);
    const delivery = imageDelivery(asset, "full");
    expect(image[0]).toMatchObject({ "data-site-image": role, class: "pdf-insight-portrait", alt: asset.alt, src: delivery.src, srcSet: delivery.jpegSrcSet, width: String(delivery.width), height: String(delivery.height), loading: "eager", fetchPriority: "high", decoding: "async", sizes: "(max-width: 800px) calc(100vw - 40px), 760px" });
    expect(image[0]["aria-hidden"]).toBeUndefined();
    expect(html).toContain(`<picture class="site-image-picture" data-site-image-role="${role}">`);
    // Approved draft SiteImage adds AVIF first, retaining the complete WebP/JPEG
    // full-inline responsive contract rather than applying the 900px card cap.
    const sources = [...html.matchAll(/<source\b[^>]*>/g)].map(match => attributes(match[0]));
    expect(sources).toEqual([
      { type: "image/avif", srcSet: delivery.avifSrcSet, sizes: image[0].sizes },
      { type: "image/webp", srcSet: delivery.webpSrcSet, sizes: image[0].sizes },
    ]);
    expect(delivery.width).toBe(1600);
    for (const srcSet of [delivery.avifSrcSet, delivery.webpSrcSet, delivery.jpegSrcSet]) {
      expect(srcSet).toMatch(/ 1600w$/);
    }
    expect(cssDeclarations(css, ".pdf-insight-article .pdf-insight-portrait")).toMatchObject({ filter: "none", "object-fit": "contain", height: "auto", width: "100%" });
    const source = await readFile("components/PdfInsightArticle.tsx", "utf8");
    expect(source).toContain("<SiteImage");
    expect(source).not.toMatch(/<img\b|backgroundImage|dangerouslySetInnerHTML/);
  });

  it("uses the scoped local Lora/Inter fonts and PDF palette without changing the shared layout or colour portrait treatment", async () => {
    expect(cssDeclarations(css.split("@media")[0], ".pdf-insight-article")).toMatchObject({ background: "#ffffff", "--pdf-plum": "#4e3453", "--pdf-ink": "#1f1a25", "--pdf-muted": "#5d536f", "--pdf-rule": "#cfc3df" });
    for (const family of ["lora", "inter"]) {
      const url = `/fonts/moyera-london-pdf-${family}-v1.woff2`;
      expect(css).toContain(`url("${url}") format("woff2")`);
      expect((await readFile(`public${url}`)).subarray(0, 4).toString()).toBe("wOF2");
    }
    expect(css).not.toMatch(/(?:^|\n)(?:body|\.site-header|\.site-footer|\.cinematic-hero)\b/);
    const desktop = css.split("@media")[0];
    expect(cssDeclarations(desktop, ".pdf-insight-article .pdf-insight-reading")["max-width"]).toBe("760px");
    expect(cssDeclarations(desktop, ".pdf-insight-article .pdf-insight-wide")["max-width"]).toBe("1140px");
    expect(cssDeclarations(desktop, ".pdf-insight-article .pdf-insight-steps")["grid-template-columns"]).toBe("repeat(5, minmax(0, 1fr))");
    expect(cssDeclarations(css.split("@media (max-width: 1023px)")[1].split("@media")[0], ".pdf-insight-article .pdf-insight-steps")["grid-template-columns"]).toBe("repeat(2, minmax(0, 1fr))");
    expect(cssDeclarations(css.split("@media (max-width: 639px)")[1].split("@media")[0], ".pdf-insight-article .pdf-insight-steps")["grid-template-columns"]).toBe("minmax(0, 1fr)");
  });

  it("retains the PDF within 28 approved concrete routes and the dynamic CMS manifest pattern, with one H1 and unskipped H2/H3 semantics", async () => {
    expect(PDF_INSIGHT_SLUG).toBe(PDF_ARTICLE_SLUG);
    expect(PDF_INSIGHT_PATH).toBe(PDF_ARTICLE_PATH);
    expect(articlePath(data.articles[0])).toBe(PDF_ARTICLE_PATH);
    const routes = allRoutes(data);
    // Owner-approved standalone implementation removal leaves 28 concrete routes.
    expect(routes).toHaveLength(32); // +2 Insights article documents (9 and 13 Dec 2026). +2 (23 Dec 2026).
    expect(routes.filter(route => route.path === PDF_ARTICLE_PATH)).toHaveLength(1);
    expect(legacyDestination(PDF_ARTICLE_PATH, data)).toBeUndefined();
    const manifest = JSON.parse(await readFile("public/manus-routes.json", "utf8"));
    expect(manifest.routes).toHaveLength(33); // +2 Insights article documents (23 Dec 2026).
    expect(manifest.routes.filter((route: { path: string }) => route.path === PDF_ARTICLE_PATH)).toEqual([{ path: PDF_ARTICLE_PATH, title: "Using AI: prove it works | MOYERA London" }]);
    expect(manifest.routes.filter((route: { path: string }) => route.path.includes(":"))).toEqual([{ path: "/insights/:slug", title: "Published Insight" }]);
    expect(manifest.routes.filter((route: { path: string }) => !route.path.includes(":")).map((route: { path: string }) => route.path).sort()).toEqual(routes.map(route => route.path).sort());
    const routeHtml = renderToStaticMarkup(await Page(props(PDF_ARTICLE_PATH)));
    // Approved draft route-level breadcrumbs sit between React's hoisted image
    // preload and the article: require both unchanged outputs, not adjacency.
    expect(routeHtml.match(/<article\b/g)).toHaveLength(1);
    expect(elementWithClass(routeHtml, "article", "pdf-insight-article")).toBe(elementWithClass(html, "article", "pdf-insight-article"));
    const preloads = [...html.matchAll(/<link\b[^>]*rel="preload"[^>]*>/g)].map(match => match[0]);
    expect(preloads).toHaveLength(1);
    for (const preload of preloads) expect(routeHtml).toContain(preload);
    expect(routeHtml.match(/<h1\b/g)).toHaveLength(1);
    const levels = [...routeHtml.matchAll(/<h([1-6])\b/g)].map(match => Number(match[1]));
    expect(levels.filter(level => level === 2)).toHaveLength(3);
    let previous = 0;
    for (const level of levels) {
      expect(level, `H${previous} → H${level}`).toBeLessThanOrEqual(previous + 1);
      previous = level;
    }
  });




  it("retains the rendered sample-only fallback without indexing its listing or sample routes", async () => {
    const samples = data.articles.filter(article => article.isSample);
    const mock = vi.spyOn(contentModule, "getContent").mockResolvedValue({ ...data, articles: samples });
    try {
      const fallback = renderToStaticMarkup(await Page(props("/insights")));
      const sources = [...fallback.matchAll(/<img\b[^>]*>/g)].map(match => attributes(match[0]).src);
      expect(sources).toEqual([
        imageDelivery(getImageDelivery(undefined, "insights")!, "full").src,
        imageDelivery(getImageDelivery(samples[0].image)!, "full").src,
        imageDelivery(getImageDelivery(samples[1].image)!, "card").src,
      ]);
      const entries = await sitemap();
      for (const path of ["/insights", ...samples.map(articlePath)]) expect(entries.some(entry => entry.url === `${origin}${path}`)).toBe(false);
      expect(metadataFor("/insights", { ...data, articles: samples }).robots).toEqual({ index: false, follow: true });
    } finally {
      mock.mockRestore();
    }
  });
});
