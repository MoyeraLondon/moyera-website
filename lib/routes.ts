import type { Metadata } from "next";
import type { Content } from "./content";
import { articleBusiness, articlePath } from "./business";
import { absolutePublicUrl, SERVICE_PATHS, STATIC_REDIRECTS } from "./canonical-paths";
import { SEO_SHARE_IMAGE } from "./seo-assets";
import { INSIGHT_DOCUMENT_SLUGS } from "./insight-document-slugs";
import { getDraftSeo, SEO_BRAND, SEO_SHARE_IMAGE_ALT, WHAT_WE_DO_PATH } from "./seo-draft";

export const staticRoutes = [
  "/", WHAT_WE_DO_PATH, "/about", "/insights", "/contact", "/our-story",
  "/academy", "/privacy-policy", "/cookies",
].map(path => ({ path, ...getDraftSeo(path) }));

export function allRoutes(data: Content) {
  const paths = [
    ...staticRoutes.map(route => route.path),
    ...data.services.filter(service => service.arm === "london")
      .map(service => SERVICE_PATHS[service.slug]).filter((path): path is string => Boolean(path)),
    ...data.courses.map(course => `/academy/${course.slug}`),
    ...data.articles.filter(article => articleBusiness(article) === "london").map(articlePath),
  ];
  return [...new Set(paths)].map(path => ({ path, ...getDraftSeo(path, data) }));
}

export function legacyDestination(route: string, data: Content): string | undefined {
  if (STATIC_REDIRECTS[route]) return STATIC_REDIRECTS[route];
  const retired = ["ai-marketing", "ui-ux", "social-digital-marketing"];
  if (retired.some(slug => route === `/academy/${slug}` || route === `/london/academy/${slug}`))
    return "/academy";
  if (data.courses.some(course => route === `/london/academy/${course.slug}`))
    return route.replace(/^\/london/, "");
  const article = data.articles.find(item =>
    route === `/insights/${item.slug}` || route === `/london/insights/${item.slug}` ||
    route === `/london${articlePath(item)}`);
  if (article && route !== articlePath(article)) return articlePath(article);
  if (route.startsWith("/london/academy/")) return route.replace(/^\/london/, "");
  if (route.startsWith("/london/")) return route.replace(/^\/london/, "");
  return undefined;
}

export function metadataFor(route: string, data: Content): Metadata {
  const canonicalRoute = (legacyDestination(route, data) || route).split("#")[0];
  const entry = allRoutes(data).find(item => item.path === canonicalRoute);
  if (!entry) return {
    title: { absolute: `Page not found | ${SEO_BRAND}` },
    description: "This page has moved or no longer exists.",
    robots: { index: false, follow: true },
    openGraph: {
      title: `Page not found | ${SEO_BRAND}`,
      description: "This page has moved or no longer exists.",
      images: [{ url: absolutePublicUrl(SEO_SHARE_IMAGE), width: 1200, height: 630, alt: SEO_SHARE_IMAGE_ALT }],
    },
    twitter: {
      card: "summary_large_image", title: `Page not found | ${SEO_BRAND}`,
      description: "This page has moved or no longer exists.",
      images: [absolutePublicUrl(SEO_SHARE_IMAGE)],
    },
  };
  const url = absolutePublicUrl(canonicalRoute);
  const article = data.articles.find(item => articlePath(item) === canonicalRoute);
  const cmsImage = article && article.markdown !== undefined && !article.isSample && article.image
    ? absolutePublicUrl(article.image) : undefined;
  // Article documents share a 1200x630 crop of their own hero photo (scripts/prepare-insight-hero-media.py).
  const documentImage = article && !article.isSample && INSIGHT_DOCUMENT_SLUGS.includes(article.slug)
    ? absolutePublicUrl(`/images/insights/${article.slug}-share.jpg`) : undefined;
  const image = cmsImage || documentImage || absolutePublicUrl(SEO_SHARE_IMAGE);
  const sample = Boolean(article?.isSample) || (canonicalRoute === "/insights" &&
    !data.articles.some(item => articleBusiness(item) === "london" && !item.isSample));
  return {
    title: { absolute: entry.title },
    description: entry.description,
    metadataBase: new URL(absolutePublicUrl("/")),
    keywords: [...new Set([
      entry.primaryKeyword, SEO_BRAND, "governance", "digital transformation", "training", "international",
    ])],
    alternates: article ? { canonical: url } : { canonical: url, languages: { "en-GB": url } },
    robots: { index: !sample, follow: true },
    openGraph: {
      title: entry.title, description: entry.description, siteName: SEO_BRAND, locale: "en_GB",
      type: article ? "article" : "website", url,
      images: [cmsImage ? { url: image, alt: article!.title } : {
        url: image, width: 1200, height: 630,
        alt: documentImage ? article!.title : SEO_SHARE_IMAGE_ALT,
      }],
      ...(article ? {
        publishedTime: new Date(article.publicationDate || article.date).toISOString(),
        authors: [article.author],
      } : {}),
    },
    twitter: { card: "summary_large_image", title: entry.title, description: entry.description, images: [image] },
  };
}
