import { SITE_IMAGE_PAGE_ROLES } from "./site-images";
import { getImageDelivery, imageDelivery } from "./image-delivery";
import { LEGAL_IMAGES } from "./legal-image-data";
import { PDF_INSIGHT_PATH } from "./pdf-insight";
import { WHAT_WE_DO_PATH } from "./seo-draft";
import programmes from "../content/flagship-programmes.json";

export const RESPONSIVE_PAGE_IMAGE_ROLES: Readonly<Record<string, readonly string[]>> = {
  "/": ["home-hero-poster", ...(SITE_IMAGE_PAGE_ROLES["/"] ?? [])],
  [WHAT_WE_DO_PATH]: SITE_IMAGE_PAGE_ROLES[WHAT_WE_DO_PATH] ?? SITE_IMAGE_PAGE_ROLES["/services"] ?? [],
  "/about": SITE_IMAGE_PAGE_ROLES["/approach"] ?? [],
  "/our-story": ["founder"],
  "/insights": ["insights-ai-value", ...(SITE_IMAGE_PAGE_ROLES["/insights"] ?? [])],
  [PDF_INSIGHT_PATH]: ["insights-ai-value"],
  "/training-development": SITE_IMAGE_PAGE_ROLES["/london/training-development"] ?? [],
  "/digital-transformation-implementation": SITE_IMAGE_PAGE_ROLES["/london/digital-transformation"] ?? [],
  "/ai-strategy-governance": SITE_IMAGE_PAGE_ROLES["/london/ai-strategy-governance"] ?? [],
};

export function responsiveImageSitemapUrls(path: string, origin: string): string[] {
  const absolute = (source: string) => `${origin.replace(/\/$/, "")}${source}`;
  const legal = path === "/privacy-policy" ? LEGAL_IMAGES.privacy : path === "/cookies" ? LEGAL_IMAGES.cookies : undefined;
  if (legal) return [absolute(legal.variants[legal.variants.length - 1].jpg)];
  const urls = (RESPONSIVE_PAGE_IMAGE_ROLES[path] ?? []).map(role => {
    // Resolve actual CMS programme photos before static role defaults.
    const programme = programmes.find(item => item.id === role);
    const asset = programme ? getImageDelivery(programme.image) : getImageDelivery(undefined, role);
    if (!asset) return programme?.image ? absolute(programme.image) : undefined;
    if (asset.decorative || asset.kind !== "photo") return undefined;
    const card = (path === "/" && role !== "home-hero-poster") ||
      (path === "/insights" && ["insights-ai-governance", "insights-change-adoption"].includes(role));
    const source = imageDelivery(asset, card ? "card" : "full").src;
    return source ? absolute(source) : undefined;
  });
  return [...new Set(urls.filter((url): url is string => Boolean(url)))];
}
