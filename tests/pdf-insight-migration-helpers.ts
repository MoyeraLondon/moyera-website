import { expect } from "vitest";
import { sourceBeforeApprovedRelease } from "./release-source-helpers";
import approvedRecord from "./fixtures/pdf-insight-record-approved.json";
import boundaries from "./fixtures/pdf-insight-boundaries-before.json";

// Independent approval fixtures; never infer an expected article from production.
export const PDF_ARTICLE_SLUG = "everyones-using-ai-almost-nobody-can-prove-its-working";
export const PDF_ARTICLE_PATH = `/insights/${PDF_ARTICLE_SLUG}`;

function replaceExactlyOnce(source: string, current: string, previous: string): string {
  expect(source.split(current), `Approved PDF migration hook: ${current}`).toHaveLength(2);
  return source.replace(current, previous);
}

/** Remove only the approved record/route/imports/guard, preserving all other bytes. */
export function sourceBeforePdfInsight(source: string, path: string): string {
  source = sourceBeforeApprovedRelease(source, path);
  if (path === "content/articles.json") {
    const record = JSON.stringify(approvedRecord, null, 2).split("\n").map(line => `  ${line}`).join("\n");
    return replaceExactlyOnce(source, `${record},\n`, "");
  }
  if (path === "public/manus-routes.json") {
    const record = JSON.stringify({ path: PDF_ARTICLE_PATH, title: approvedRecord.title }, null, 2).split("\n").map(line => `    ${line}`).join("\n");
    return replaceExactlyOnce(source, `${record},\n`, "");
  }
  if (path === "components/DetailPages.tsx") {
    for (const hook of [
      'import { PDF_INSIGHT_SLUG } from "@/lib/pdf-insight";\n',
      'import { PdfInsightArticle } from "./PdfInsightArticle";\n',
      '  if (article.slug === PDF_INSIGHT_SLUG) return <PdfInsightArticle />;\n',
    ]) source = replaceExactlyOnce(source, hook, "");
  }
  return source;
}

/** Transform only the superseded featured/latest selection in the old text fixture. */
export function insightsSnapshotWithPdfAddition(expected: { text: string; links: string[] }) {
  const former = boundaries.articles[0];
  const oldFeature = `FEATURED · ${former.category} ${former.title} ${former.excerpt} MOYERA London · ${former.date} · ${former.readingTime} READ ARTICLE Latest perspectives.`;
  const newFeature = `FEATURED · ${approvedRecord.category} ${approvedRecord.title} ${approvedRecord.excerpt} MOYERA London · ${approvedRecord.date} · ${approvedRecord.readingTime} READ ARTICLE Latest perspectives. ${former.category} ${former.title} ${former.excerpt} ${former.date} · ${former.readingTime}`;
  const text = replaceExactlyOnce(expected.text, oldFeature, newFeature);
  // The new featured link precedes the two untouched legacy article links.
  const firstArticle = `/insights/${former.slug}`;
  expect(expected.links.filter(href => href === firstArticle)).toHaveLength(1);
  const links = expected.links.flatMap(href => href === firstArticle ? [PDF_ARTICLE_PATH, href] : [href]);
  return { text, links };
}
