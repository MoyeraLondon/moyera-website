import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { INSIGHT_DOCUMENTS, insightFaqs } from "../lib/insight-documents";
import { INSIGHT_DOCUMENT_SLUGS } from "../lib/insight-document-slugs";
import { SERVICE_PATHS } from "../lib/canonical-paths";
import { articlePath } from "../lib/business";
import { getContent } from "../lib/content";

const data = await getContent();
const docs = Object.values(INSIGHT_DOCUMENTS);
const AVOID = /\b(revolutionis|game-changing|cutting-edge|unlock|supercharg|leverag|synergy|holistic|seamless|world-class|bespoke solutions|empower|journey)\w*/i;

function links(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(links);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return [...(typeof record.href === "string" ? [record.href] : []), ...Object.values(record).flatMap(links)];
  }
  return [];
}

describe("Insights article documents", () => {
  it("keeps the slug list, the registry and the listing in step, at /insights/<slug>", () => {
    expect([...INSIGHT_DOCUMENT_SLUGS].sort()).toEqual(Object.keys(INSIGHT_DOCUMENTS).sort());
    for (const slug of INSIGHT_DOCUMENT_SLUGS) {
      const article = data.articles.find(item => item.slug === slug);
      expect(article, slug).toBeDefined();
      expect(articlePath(article!)).toBe(`/insights/${slug}`);
      expect(INSIGHT_DOCUMENTS[slug].header.title).toBe(article!.title);
    }
  });

  it("links only to live internal routes, never guessed service URLs", () => {
    const routes = new Set([...Object.values(SERVICE_PATHS), "/contact", ...data.articles.filter(a => !a.isSample).map(articlePath)]);
    for (const doc of docs) {
      for (const href of links(doc.blocks).filter(href => href.startsWith("/"))) {
        expect(routes.has(href), `${doc.slug}: ${href}`).toBe(true);
      }
    }
  });

  it("follows the brand rules: no avoid-list words, no Angola, no unapproved AI service names", async () => {
    for (const doc of docs.filter(doc => doc.slug !== "everyones-using-ai-almost-nobody-can-prove-its-working")) {
      const text = JSON.stringify(doc);
      expect(text, doc.slug).not.toMatch(AVOID);
      expect(text, doc.slug).not.toMatch(/Angola|Marielle|AI Strategy & Governance|AI Strategy &amp; Governance/);
      expect(insightFaqs(doc.slug).length, doc.slug).toBeGreaterThanOrEqual(3);
    }
    const services = JSON.parse(await readFile("content/services.json", "utf8"));
    expect(services.find((s: { slug: string }) => s.slug === "ai-strategy-governance").title).toBe("AI Strategy, Enablement & Adoption");
  });
});
