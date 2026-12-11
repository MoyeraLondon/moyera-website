import type { Article } from "./content";
import { canonicalArticlePath } from "./canonical-paths";

export type BusinessArm = "london" | "studios";
export const BUSINESS_NAMES = {
  london: "MOYERA London Consulting",
  studios: "MOYERA Studios",
} as const;

export function businessForPath(pathname: string): BusinessArm | null {
  if (
    pathname === "/london" ||
    pathname.startsWith("/london/") ||
    pathname === "/academy" ||
    pathname.startsWith("/academy/")
  )
    return "london";
  return null;
}
export function articleBusiness(
  article: Pick<Article, "category">
): BusinessArm {
  return article.category === "Creativity & Culture" ? "studios" : "london";
}
export function articlePath(
  article: Pick<Article, "category" | "slug"> & Partial<Pick<Article, "title">>
) {
  return canonicalArticlePath(article);
}
export function businessNavigation(arm: BusinessArm | null) {
  if (!arm)
    return [
      { href: "/#businesses", label: "Choose a business" },
      { href: "/our-story", label: "The MOYERA story" },
    ];
  if (arm === "london")
    return [
      { href: "/", label: "Home" },
      { href: "/what-we-do", label: "What We Do" },
      { href: "/what-we-do#programmes", label: "Flagship Programmes" },
      { href: "/about", label: "Our Approach" },
      { href: "/insights", label: "Insights" },
      { href: "/contact", label: "Contact" },
    ];
  return [
    { href: "/studios", label: "Home" },
    { href: "/studios#services", label: "Services" },
    { href: "/studios/portfolio", label: "Portfolio" },
    { href: "/studios/insights", label: "Insights" },
    { href: "/studios/about", label: "About" },
    { href: "/studios/contact", label: "Contact" },
  ];
}
export function navigationIsCurrent(pathname: string, href: string) {
  if (href.includes("#")) return false;
  if (href === "/london" || href === "/studios" || href === "/")
    return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
