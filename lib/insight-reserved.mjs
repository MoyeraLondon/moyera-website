// Keep this transformation identical to titleSlug in canonical-paths.ts: it
// represents live canonical URLs, in addition to the original legacy slugs.
function titleSlug(title) {
  return title.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/&/g, " and ").replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Reserve existing legacy and canonical URLs, plus the retired URL. */
export function reservedInsightSlugs(originalArticles) {
  if (!Array.isArray(originalArticles)) throw new Error("Existing article data is invalid.");
  const reserved = new Set(["digital-transformation-africa-energy-sector"]);
  for (const article of originalArticles) {
    if (!article || typeof article !== "object" || typeof article.slug !== "string" || !article.slug ||
        (article.title !== undefined && typeof article.title !== "string")) {
      throw new Error("Existing article data is invalid.");
    }
    reserved.add(article.slug);
    // canonicalArticlePath uses the original slug if the title is absent or empty.
    if (article.title) reserved.add(titleSlug(article.title));
  }
  return reserved;
}
