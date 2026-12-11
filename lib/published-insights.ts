import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { insightSlugPattern, publishedInsight } from "./insight-contract.mjs";
import type { Article } from "./content";

/** Only published records are read from this directory. Drafts stay on the private editorial branch. */
export async function getPublishedInsights(existingSlugs: readonly string[]): Promise<Article[]> {
  const directory = path.join(process.cwd(), "content", "insights-published");
  let filenames: string[];
  try {
    filenames = await readdir(directory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const reserved = new Set(existingSlugs);
  const published: Article[] = [];
  for (const file of filenames.filter(name => name.endsWith(".json") && insightSlugPattern.test(name.slice(0, -5))).sort()) {
    const slug = file.slice(0, -5);
    if (reserved.has(slug) || slug === "digital-transformation-africa-energy-sector") {
      throw new Error(`Duplicate or reserved Insights URL: ${slug}`);
    }
    const record = publishedInsight.parse(JSON.parse(await readFile(path.join(directory, file), "utf8")));
    const wordCount = record.body.trim().split(/\s+/).length;
    published.push({
      slug,
      title: record.title,
      category: record.category,
      excerpt: record.summary,
      label: "Perspective",
      image: record.featuredImage,
      body: [],
      author: record.author,
      date: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${record.date}T00:00:00.000Z`)),
      readingTime: `${Math.max(1, Math.ceil(wordCount / 200))} min read`,
      isSample: false,
      markdown: record.body,
      seoTitle: record.seoTitle,
      metaDescription: record.metaDescription,
      publicationDate: record.date,
    });
    reserved.add(slug);
  }
  return published;
}
