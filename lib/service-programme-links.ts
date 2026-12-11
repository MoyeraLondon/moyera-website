import programmes from "../content/flagship-programmes.json";
import type { Article, Service } from "./content";
import { programmeSectionHref } from "./programme-sections";

// Also used by the client enquiry form: depend only on public content.
// IDs, not array positions, determine the label. Build validation separately
// rejects missing or blank programme records.
export function flagshipProgrammeTitle(id: string, fallback: string) {
  const title = programmes.find(programme => programme.id === id)?.title;
  return typeof title === "string" && title.trim() ? title : fallback;
}

const SERVICE_LINKS = {
  "training-development": {
    href: "/training-development",
    title: "Training & Development",
  },
  "digital-transformation": {
    href: "/digital-transformation-implementation",
    title: "Digital Transformation & Implementation",
  },
  "ai-strategy-governance": {
    href: "/ai-strategy-governance",
    title: "AI Strategy, Enablement & Adoption",
  },
} as const;

const PROGRAMME_LINKS = {
  "digital-leadership": {
    href: programmeSectionHref("digital-leadership"),
    title: flagshipProgrammeTitle("digital-leadership", "Digital Project, Product & AI Leadership"),
    service: SERVICE_LINKS["training-development"],
  },
  "workflow-pilot": {
    href: programmeSectionHref("workflow-pilot"),
    title: flagshipProgrammeTitle("workflow-pilot", "Digital Workflow Pilot"),
    service: SERVICE_LINKS["digital-transformation"],
  },
  "leadership-lab": {
    href: programmeSectionHref("leadership-lab"),
    title: flagshipProgrammeTitle("leadership-lab", "Project Implementation & Change Adoption"),
    service: SERVICE_LINKS["digital-transformation"],
  },
  "ai-governance-review": {
    href: programmeSectionHref("ai-governance-review"),
    title: flagshipProgrammeTitle("ai-governance-review", "AI Governance & Readiness Review"),
    service: SERVICE_LINKS["ai-strategy-governance"],
  },
} as const;

export function servicePagePath(service: Pick<Service, "arm" | "slug">) {
  if (service.arm === "london" && service.slug in SERVICE_LINKS) {
    return SERVICE_LINKS[service.slug as keyof typeof SERVICE_LINKS].href;
  }
  return `/${service.arm}/${service.slug}`;
}

export function programmesForService(service: Pick<Service, "arm" | "slug">) {
  if (service.arm !== "london") return [];
  const href = servicePagePath(service);
  return Object.values(PROGRAMME_LINKS).filter(programme => programme.service.href === href);
}

export function serviceForProgramme(id: string) {
  return PROGRAMME_LINKS[id as keyof typeof PROGRAMME_LINKS]?.service;
}

export function serviceForArticle(article: Pick<Article, "category">) {
  if (article.category === "AI Governance") return SERVICE_LINKS["ai-strategy-governance"];
  if (article.category === "Training & Skills") return SERVICE_LINKS["training-development"];
  return SERVICE_LINKS["digital-transformation"];
}
