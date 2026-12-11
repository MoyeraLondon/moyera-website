import type { MetadataRoute } from "next";
import { getContent } from "@/lib/content";
import { allRoutes } from "@/lib/routes";
import { articleBusiness, articlePath } from "@/lib/business";
import { absolutePublicUrl, PUBLIC_ORIGIN } from "@/lib/canonical-paths";
import { responsiveImageSitemapUrls } from "@/lib/responsive-image-sitemap";
import { getImageDelivery, imageDelivery } from "@/lib/image-delivery";
import { INNER_BANNER_PHOTOS } from "@/lib/banner-photos";
import { insightsForTopic } from "@/lib/insights";
import { LEGAL_UPDATED_DATE } from "@/lib/legal-policy";
import { SEO_DRAFT_MODIFIED } from "@/lib/seo-draft";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await getContent();
  const articles = data.articles.filter(article => articleBusiness(article) === "london");
  const samplePaths = new Set(articles.filter(article => article.isSample).map(articlePath));
  const published = articles.filter(article => !article.isSample);
  if (!published.length) samplePaths.add("/insights");

  return allRoutes(data).filter(route => !samplePaths.has(route.path)).map(route => {
    // Match the live All catalogue: published records take precedence over samples.
    // The static role map may contain sample cards which are not currently rendered.
    const responsiveImages = route.path === "/insights" ? (() => {
      const banner = getImageDelivery(INNER_BANNER_PHOTOS["insights-page-hero"].src);
      const bannerImage = banner && !banner.decorative && banner.kind === "photo"
        ? imageDelivery(banner, "full").src : undefined;
      const cataloguePublished = data.articles.filter(article => !article.isSample);
      const visible = insightsForTopic(cataloguePublished.length ? cataloguePublished : data.articles, "All");
      const images = visible.flatMap((article, index) => {
        if (!article.image) return [];
        const asset = getImageDelivery(article.image);
        if (!asset) return [absolutePublicUrl(article.image)];
        if (asset.decorative || asset.kind !== "photo") return [];
        const src = imageDelivery(asset, index === 0 ? "full" : "card").src;
        return src ? [absolutePublicUrl(src)] : [];
      });
      return [...(bannerImage ? [absolutePublicUrl(bannerImage)] : []), ...images];
    })() : responsiveImageSitemapUrls(route.path, PUBLIC_ORIGIN);
    const article = published.find(item => articlePath(item) === route.path);
    const asset = article?.image ? getImageDelivery(article.image) : undefined;
    // The published CMS cover is authoritative; catalogue images use approved variants.
    const articleImage = article?.image ? absolutePublicUrl(
      article.markdown !== undefined ? article.image :
        (asset ? imageDelivery(asset, "full").src : undefined) ?? article.image
    ) : undefined;
    const legal = ["/privacy-policy", "/cookies"].includes(route.path);
    return {
      url: absolutePublicUrl(route.path),
      images: [...new Set([...responsiveImages, ...(articleImage ? [articleImage] : [])])],
      lastModified: article ? article.publicationDate ?? new Date(article.date).toISOString().slice(0, 10)
        : legal ? LEGAL_UPDATED_DATE : SEO_DRAFT_MODIFIED,
      ...(legal ? { priority: 0.3 } : {}),
    };
  });
}
