import { expect } from "vitest";
import { attributes, visibleText } from "./hero-method-media-helpers";

// Independent expectations: do not consult production redirect helpers when
// normalizing historical speed fixtures. Those fixtures remain byte-for-byte.
export const SEO_ORIGIN = "https://moyera.com";
export const SEO_SERVICE_PATHS: Record<string, string> = {
  "training-development": "/training-development",
  "digital-transformation": "/digital-transformation-implementation",
  "ai-strategy-governance": "/ai-strategy-governance",
};
export const SEO_ARTICLE_PATHS: Record<string, string> = {
  "ai-governance-before-adoption-public-sector": "/insights/why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector",
  "change-adoption-underfunded-tech-rollout": "/insights/change-adoption-the-part-of-every-tech-rollout-that-gets-underfunded",
  "everyones-using-ai-almost-nobody-can-prove-its-working": "/insights/everyones-using-ai-almost-nobody-can-prove-its-working",
};
export function canonicalFixtureLink(href: string): string {
  if (!href.startsWith("/")) return href;
  const [, path, suffix] = href.match(/^([^?#]*)([\s\S]*)$/)!;
  const short = path === "/london" ? "/" : path.replace(/^\/london\//, "/");
  const mapped = short === "/approach" ? "/about"
    : short === "/digital-transformation" ? SEO_SERVICE_PATHS["digital-transformation"]
    : SEO_ARTICLE_PATHS[short.replace(/^\/insights\//, "")] ?? short;
  return mapped + suffix;
}
const approvedRelated: Record<string, Array<[string, string]>> = {
  "/services": [
    ["/training-development", "Training & Development"],
    ["/digital-transformation-implementation", "Digital Transformation & Implementation"],
    ["/ai-strategy-governance", "AI Strategy & Governance"],
    ["/ai-strategy-governance", "AI Strategy & Governance"],
  ],
  "/training-development": [["/services#digital-leadership", "Digital Project, Product & AI Leadership"]],
  "/digital-transformation-implementation": [["/services#workflow-pilot", "Digital Workflow Pilot"]],
  "/ai-strategy-governance": [["/services/project-implementation-change-adoption", "Project Implementation & Change Adoption"], ["/services#ai-governance-review", "AI Governance & Readiness Review"]],
  [SEO_ARTICLE_PATHS["ai-governance-before-adoption-public-sector"]]: [["/ai-strategy-governance", "AI Strategy & Governance"]],
  [SEO_ARTICLE_PATHS["change-adoption-underfunded-tech-rollout"]]: [["/digital-transformation-implementation", "Digital Transformation & Implementation"]],
};
export function speedMarkupBeforeSeo(html: string, canonicalPath: string): string {
  let normalized = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  // New screen-reader section headings are not changes to visible wording.
  normalized = normalized.replace(/<h2 class="seo-section-heading">[^<]*<\/h2>/g, "");
  // Remove only the exact new relationship anchors; never replace page copy.
  const related = approvedRelated[canonicalPath] ?? [];
  for (const [href, label] of related) {
    const anchors = [...normalized.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)];
    const candidates = anchors.filter(match => attributes(match[0]).href === href && visibleText(match[0]) === label);
    expect(candidates.length, `${canonicalPath}: approved related ${href}`).toBeGreaterThan(0);
    normalized = normalized.replace(candidates[0][0], "");
  }
  return normalized;
}
