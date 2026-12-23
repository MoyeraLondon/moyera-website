/**
 * Insights rendered from an article document in content/article-documents/.
 * Their URL is /insights/<slug>, fixed at publication, so later title edits never move them.
 * Keep in step with lib/insight-documents.ts (enforced by tests/insight-documents.test.ts).
 */
export const INSIGHT_DOCUMENT_SLUGS: readonly string[] = [
  "everyones-using-ai-almost-nobody-can-prove-its-working",
  "ai-training-for-employees",
  "ai-session-young-people-east-london",
  "mauritius-digital-transformation-blueprint",
  "ppn-017-ai-disclosure",
];
