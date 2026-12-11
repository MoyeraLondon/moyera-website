import type { Article } from "./content";

export const INSIGHT_TOPICS = [
  "All",
  "AI Governance",
  "Digital Transformation",
  "Training & Skills",
] as const;
export type InsightTopic = (typeof INSIGHT_TOPICS)[number];

export function insightTopic(article: Article): string {
  return article.category === "Change & Adoption"
    ? "Digital Transformation"
    : article.category;
}

export function insightsForTopic(
  articles: readonly Article[],
  topic: InsightTopic,
): Article[] {
  return articles
    .map((article, index) => ({
      article,
      index,
      date: Number.isNaN(Date.parse(article.date)) ? 0 : Date.parse(article.date),
    }))
    .filter(({ article }) => topic === "All" || insightTopic(article) === topic)
    .sort((a, b) => b.date - a.date || a.index - b.index)
    .map(({ article }) => article);
}
