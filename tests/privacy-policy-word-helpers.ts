import { readFileSync } from "node:fs";

export type WordParagraph = {
  type: "paragraph";
  style: string;
  text: string;
  runs: Array<{ text: string; bold: boolean }>;
};
export type WordTable = { type: "table"; rows: WordParagraph[][][] };
export type WordSource = {
  sourceFilename: string;
  sourceSha256: string;
  headings: string[];
  blocks: Array<WordParagraph | WordTable>;
};

// Deliberately import the independent Word fixture, NOT content/privacy-policy.json
// or constants owned by the renderer. Only whitespace is normalized; punctuation,
// case, qualifications, dates and spelling remain exact source contracts.
export const privacyWordSource: WordSource = JSON.parse(readFileSync("tests/fixtures/privacy-policy-word-source.json", "utf8"));
export const normalizeWordText = (text: string) => text.replace(/\s+/g, " ").trim();
export function wordHtmlText(html: string): string {
  return normalizeWordText(html
    .replace(/<!--[^]*?-->/g, "")
    .replace(/<script\b[^>]*>[^]*?<\/script>/g, "")
    .replace(/<br\s*\/?\s*>/g, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, value: string) => String.fromCodePoint(parseInt(value, 16)))
    .replace(/&#([0-9]+);/g, (_, value: string) => String.fromCodePoint(parseInt(value, 10)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, "\u00a0").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
}
export function privacySections(html: string): string[] {
  return [...html.matchAll(/<section\b[^>]*class="legal-section"[^>]*>[^]*?<\/section>/g)].map(match => match[0]);
}
export const privacyWordSections = privacyWordSource.headings.map((heading, index) => {
  const start = privacyWordSource.blocks.findIndex(block => block.type === "paragraph" && block.text === heading);
  const next = privacyWordSource.blocks.findIndex((block, blockIndex) => blockIndex > start && block.type === "paragraph" && block.style === "Heading1");
  return { number: String(index + 1).padStart(2, "0"), title: heading.replace(/^\d+\. /, ""), blocks: privacyWordSource.blocks.slice(start + 1, next < 0 ? undefined : next) };
});
export function tableTextRows(table: WordTable): string[][] {
  return table.rows.map(row => row.map(cell => normalizeWordText(cell.map(paragraph => paragraph.text).join(" "))));
}
