import aiValue from "../content/article-documents/everyones-using-ai-almost-nobody-can-prove-its-working.json";
import aiTraining from "../content/article-documents/ai-training-for-employees.json";
import aiRegister from "../content/article-documents/ai-register-atrs.json";
import auAiStrategy from "../content/article-documents/african-union-ai-strategy.json";
import type { ArticleDocument } from "../components/PdfInsightArticle";

/** Every Insights article laid out like the approved live article, by slug. */
export const INSIGHT_DOCUMENTS: Readonly<Record<string, ArticleDocument>> = {
  [aiValue.slug]: aiValue as unknown as ArticleDocument,
  [aiTraining.slug]: aiTraining as unknown as ArticleDocument,
  [aiRegister.slug]: aiRegister as unknown as ArticleDocument,
  [auAiStrategy.slug]: auAiStrategy as unknown as ArticleDocument,
};

export function insightDocument(slug: string): ArticleDocument | undefined {
  return Object.hasOwn(INSIGHT_DOCUMENTS, slug) ? INSIGHT_DOCUMENTS[slug] : undefined;
}

/** Visible FAQ items of an article document, for FAQPage structured data. */
export function insightFaqs(slug: string): { question: string; answer: string }[] {
  const document = insightDocument(slug);
  const faq = document?.blocks.find(block => block.type === "faq");
  return faq && faq.type === "faq" ? faq.items : [];
}
