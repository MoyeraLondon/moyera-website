import { programmeSectionHref } from "./programme-sections";
import type { Article, Service } from "./content";
import { INSIGHT_DOCUMENT_SLUGS } from "./insight-document-slugs";

export const PUBLIC_ORIGIN = "https://moyera.com";
export const SERVICE_PATHS: Readonly<Record<string, string>> = {
  "training-development": "/training-development",
  "digital-transformation": "/digital-transformation-implementation",
  "ai-strategy-governance": "/ai-strategy-governance",
};

export const STATIC_REDIRECTS: Readonly<Record<string, string>> = {
  "/approach": "/about",
  "/services": "/what-we-do",
  "/what-we-do/project-implementation-change-adoption": programmeSectionHref("leadership-lab"),
  "/services/project-implementation-change-adoption": programmeSectionHref("leadership-lab"),
  "/london/services/project-implementation-change-adoption": programmeSectionHref("leadership-lab"),
  "/london/what-we-do": "/what-we-do",
  "/london/what-we-do/project-implementation-change-adoption": programmeSectionHref("leadership-lab"),
  "/offers": "/what-we-do#programmes",
  "/programmes": "/what-we-do#programmes",
  "/london": "/",
  "/london/about": "/about",
  "/london/approach": "/about",
  "/london/academy": "/academy",
  "/london/insights": "/insights",
  "/london/contact": "/contact",
  "/london/services": "/what-we-do",
  "/privacy": "/privacy-policy",
  "/london/privacy": "/privacy-policy",
  "/london/privacy-policy": "/privacy-policy",
  "/london/cookies": "/cookies",
  "/london/training-development": "/training-development",
  "/london/digital-transformation": "/digital-transformation-implementation",
  "/digital-transformation": "/digital-transformation-implementation",
  "/london/digital-transformation-implementation": "/digital-transformation-implementation",
  "/london/ai-strategy-governance": "/ai-strategy-governance",
  "/london/technology-risk-advisory": "/what-we-do",
  "/technology-risk-advisory": "/what-we-do",
  "/insights/digital-transformation-africa-energy-sector": "/insights",
  "/london/insights/digital-transformation-africa-energy-sector": "/insights",
};

export function titleSlug(title: string): string {
  return title.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/&/g, " and ").replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function canonicalArticlePath(
  article: Pick<Article, "slug"> & Partial<Pick<Article, "title" | "markdown">>
): string {
  // Published CMS records retain the filename/UUID slug, including after title edits.
  // So do article documents: their slug is the approved URL.
  // Only the older catalogue uses the approved title-derived URL migration.
  const fixed = article.markdown !== undefined || INSIGHT_DOCUMENT_SLUGS.includes(article.slug);
  return `/insights/${fixed ? article.slug : article.title ? titleSlug(article.title) : article.slug}`;
}

export function servicePath(service: Pick<Service, "slug" | "arm">): string {
  return service.arm === "london"
    ? (SERVICE_PATHS[service.slug] ?? `/london/${service.slug}`)
    : `/${service.arm}/${service.slug}`;
}

export function absolutePublicUrl(path: string): string {
  return `${PUBLIC_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}
