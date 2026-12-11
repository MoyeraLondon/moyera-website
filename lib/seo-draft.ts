import {
  PROGRAMME_PAGE_PATH,
  programmeSectionHref,
} from "./programme-sections";
import authoredPages from "@/content/seo-draft-pages.json";
import implementationCopy from "@/content/project-implementation.json";
import type { Content, Course } from "./content";
import { articlePath } from "./business";
import { SERVICE_PATHS } from "./canonical-paths";

export const SEO_BRAND = "MOYERA London";
/** Alt text for the default share image (the marble banner with the MOYERA London logo). */
export const SEO_SHARE_IMAGE_ALT = `${SEO_BRAND} — A New Era of Understanding`;
export const SEO_TITLE_SUFFIX = ` | ${SEO_BRAND}`;
export const SEO_DRAFT_MODIFIED = "2026-11-19";
export const ENTITY_DESCRIPTION =
  "MOYERA London is a London-based consultancy delivering training, digital transformation and AI strategy for organisations in the UK and internationally.";
export const WHAT_WE_DO_PATH = PROGRAMME_PAGE_PATH;
export const IMPLEMENTATION_DRAFT_PATH = programmeSectionHref("leadership-lab");

export type SeoFaq = Readonly<{ question: string; answer: string }>;
export type DraftSeo = Readonly<{
  title: string;
  description: string;
  h1: string;
  primaryKeyword: string;
  summary: string;
  faqs: readonly SeoFaq[];
}>;
export type BreadcrumbItem = Readonly<{ name: string; href?: string }>;
type SeoData = Partial<Pick<Content, "services" | "courses" | "articles">>;
const pageCopy = authoredPages as Record<string, Partial<DraftSeo>>;

// Restrained source-based fallbacks keep the site readable before authored copy
// is integrated. The draft mapping replaces these fields, not protected body text.
const defaults: Record<
  string,
  { label: string; keyword: string; h1: string; description: string }
> = {
  "/": {
    label: "Digital Transformation & AI Consultancy",
    keyword: "AI consultancy",
    h1: "MOYERA London. A new era of understanding.",
    description:
      "MOYERA London helps organisations adopt AI, deliver digital transformation and build team capability through practical training. Book a discovery session.",
  },
  "/what-we-do": {
    label: "Training, Transformation & AI Services",
    keyword: "What We Do",
    h1: "What We Do.",
    description:
      "Training, digital transformation and AI strategy, enablement and adoption for organisations in the UK and internationally. Book a discovery session.",
  },
  "/about": {
    label: "About Us",
    keyword: "About MOYERA",
    h1: "About MOYERA. A new era of understanding.",
    description:
      "Meet the people behind MOYERA, a London consultancy helping organisations understand, adopt and get real value from AI and digital change.",
  },
  "/insights": {
    label: "Insights on AI & Digital Transformation",
    keyword: "Insights",
    h1: "Insights. A different point of view.",
    description:
      "Practical thinking on AI adoption, digital transformation and building team capability, from the MOYERA London team. Read our latest insights.",
  },
  "/contact": {
    label: "Contact: Book a Discovery Session",
    keyword: "Contact",
    h1: "Contact MOYERA. Let's talk.",
    description:
      "Talk to MOYERA London about training, digital transformation or AI adoption. Book a free 30-minute discovery session, with no obligation.",
  },
  "/our-story": {
    label: "Our Story: African Roots & Change",
    keyword: "Our Story",
    h1: "Our Story. Rooted in understanding. Open to possibility.",
    description:
      "Our Story connects MOYERA's African roots, global perspective and belief in knowledge-led transformation. Explore the philosophy behind our work and approach.",
  },
  "/academy": {
    label: "Academy: AI & Leadership Training",
    keyword: "Academy",
    h1: "MOYERA Academy. Knowledge in action.",
    description:
      "Academy programmes build practical AI, leadership, project and digital skills for professionals and institutions. Explore training shaped around your context.",
  },
  "/privacy-policy": {
    label: "Privacy Policy & Your Data Rights",
    keyword: "Privacy Policy",
    h1: "Privacy Policy. Your information. Handled with intention.",
    description:
      "Privacy Policy explaining how MOYERA collects, uses and protects personal information and your UK GDPR rights. Read the policy or contact us about your data.",
  },
  "/cookies": {
    label: "Cookies Policy & Your Choices",
    keyword: "Cookies Policy",
    h1: "Cookies Policy. Privacy without unnecessary tracking.",
    description:
      "Cookies Policy explaining the Google analytics and advertising cookies MOYERA uses only with your consent, and how to change your cookie choice at any time.",
  },
  "/training-development": {
    label: "Training & Development Courses",
    keyword: "Training & Development",
    h1: "Training & Development. Build capability that lasts.",
    description:
      "Training & Development equips teams with practical AI, project and digital skills to support lasting adoption. Discuss a programme for your organisation.",
  },
  "/digital-transformation-implementation": {
    label: "Digital Transformation Advisory",
    keyword: "Digital Transformation",
    h1: "Digital Transformation & Implementation. Make transformation meaningful.",
    description:
      "Digital Transformation connects strategy, process improvement and implementation for organisations navigating change. Discuss a roadmap centred on your people.",
  },
  "/ai-strategy-governance": {
    label: "AI Strategy, Enablement & Adoption",
    keyword: "AI strategy",
    h1: "AI Strategy, Enablement & Adoption. Adopt AI with clarity and confidence.",
    description:
      "Vendor-neutral AI strategy, enablement and adoption support: readiness, use cases, responsible AI policies and team training. Book a discovery session.",
  },
};

// Recognisable catalogue aliases, rather than mid-word truncation of long titles.
const courseLabels: Record<string, { keyword: string; label: string }> = {
  "executive-digital-transformation": {
    keyword: "Executive Digital Transformation",
    label: "Executive Digital Transformation",
  },
  "ai-for-leaders": {
    keyword: "AI for Leaders",
    label: "AI for Leaders & Decision-Makers",
  },
  "ai-foundations": {
    keyword: "AI Foundation",
    label: "AI Foundation Skills Course",
  },
  "ai-intermediate": {
    keyword: "AI Intermediate",
    label: "AI Intermediate Training",
  },
  "ai-advanced": {
    keyword: "AI Advanced",
    label: "AI Advanced Training Course",
  },
  "ai-governance": {
    keyword: "AI Governance",
    label: "AI Governance Training Course",
  },
  "project-management": {
    keyword: "Project Management",
    label: "Project Management Training",
  },
  "product-management": {
    keyword: "Project & Product Management",
    label: "Project & Product Management",
  },
  "agile-scrum": {
    keyword: "Agile and Scrum",
    label: "Agile and Scrum Training",
  },
  "digital-leadership": {
    keyword: "Digital Leadership",
    label: "Digital Leadership Training",
  },
  "organisational-change": {
    keyword: "Organisational Change Management",
    label: "Organisational Change Management",
  },
  "design-thinking": {
    keyword: "Design Thinking",
    label: "Design Thinking Training",
  },
  "professional-digital-skills": {
    keyword: "Digital Skills",
    label: "Digital Skills for Professionals",
  },
};
const lowerFirst = (value: string) =>
  value.charAt(0).toLowerCase() + value.slice(1);
const sentence = (value: string) => value.trim().replace(/[.!?]+$/, "") + ".";
function naturalList(items: readonly string[]): string {
  if (items.length < 2) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Course answers are mechanically derived from the supplied catalogue only. */
export function courseFaqs(course: Course): readonly SeoFaq[] {
  const planning =
    "The learning outcomes and programme structure are indicative, with the final scope agreed on enquiry to suit participants and their organisation.";
  const upcoming = course.status === "COMING SOON";
  return [
    {
      question: `Who is ${course.title} for?`,
      answer: `${course.title} is intended for ${lowerFirst(course.audience)}. ${planning} ${upcoming ? "This course is in development; get in touch to hear when it launches." : "Discuss the capability you want to build and the context in which it will be used."}`,
    },
    {
      question: `What will I learn on ${course.title}?`,
      answer: `The indicative outcomes are to ${naturalList(course.outcomes.map(lowerFirst))}. ${planning} ${upcoming ? "The course is coming soon, rather than a confirmed scheduled offering." : "These are learning aims, not guaranteed results."}`,
    },
    {
      question: `How long is ${course.title}?`,
      answer: `The catalogue lists the indicative duration as ${course.duration}. ${upcoming ? "This course is coming soon and is not yet a confirmed scheduled offering." : "Dates, pricing, instructors and final duration are agreed on enquiry."} ${planning} Discuss your participants and priorities before making delivery arrangements.`,
    },
    {
      question: `How can ${course.title} be delivered?`,
      answer: `Listed options include ${naturalList(course.formats.map(lowerFirst))}. Format and location are agreed on enquiry. ${upcoming ? "This course is in development; get in touch to hear when it launches." : "Discuss the most useful format for your participants and working context."} Programme structure and outcomes remain indicative until scope is agreed.`,
    },
  ];
}
function courseDescription(course: Course, keyword: string): string {
  const outcome = lowerFirst(course.outcomes[0]);
  const status =
    course.status === "COMING SOON" ? "Coming soon" : "Practical training";
  const base = `${keyword}: ${status.toLowerCase()} to ${outcome}.`;
  const endings = [
    " Explore indicative learning and discuss a programme for your team.",
    " Explore the learning aims and discuss training for your team.",
    " Discuss learning aims, delivery and scope for your organisation.",
    " Explore learning aims and discuss your training needs.",
    " Discuss your training needs with MOYERA.",
  ];
  const candidate = endings
    .map(end => base + end)
    .find(text => text.length >= 140 && text.length <= 160);
  if (candidate) return candidate;
  // A shorter source outcome is preferable to clipping a sentence or a word.
  const alternative = `${keyword}: ${status.toLowerCase()} for ${lowerFirst(course.audience)}. Explore the learning aims and discuss your training needs.`;
  if (alternative.length >= 140 && alternative.length <= 160)
    return alternative;
  const concise = `${keyword}: ${status.toLowerCase()} with ${course.duration.replace(/ — provisional$/, "").toLowerCase()} as an indicative duration. Discuss learning aims, delivery and scope for your organisation.`;
  return concise;
}
export function courseMeta(course: Course): DraftSeo {
  const labels = courseLabels[course.slug] ?? {
    keyword: course.title,
    label: course.title,
  };
  const summary = `${course.title} is ${course.status === "COMING SOON" ? "a forthcoming" : "a practical"} programme for ${lowerFirst(course.audience)}. Its indicative learning aims are to ${naturalList(course.outcomes.map(lowerFirst))}. ${course.status === "COMING SOON" ? "The course is in development; scope and delivery remain subject to confirmation." : "Final scope and delivery are agreed on enquiry."}`;
  return {
    primaryKeyword: labels.keyword,
    title: labels.label + SEO_TITLE_SUFFIX,
    description: courseDescription(course, labels.keyword),
    h1: `${course.title}${course.status === "COMING SOON" ? " COMING SOON" : ""} Knowledge in practice.`,
    summary,
    faqs: [],
  };
}

/** One data contract for metadata, actual H1s, visible summaries and FAQ JSON-LD. */
export function getDraftSeo(path: string, data: SeoData = {}): DraftSeo {
  const canonical = path
    .split(/[?#]/, 1)[0]
    .replace(/^\/services(?=\/|$)/, WHAT_WE_DO_PATH);
  const course = data.courses?.find(
    item => `/academy/${item.slug}` === canonical
  );
  if (course) return courseMeta(course);
  const service = data.services?.find(
    item => SERVICE_PATHS[item.slug] === canonical
  );
  const article = data.articles?.find(item => articlePath(item) === canonical);
  // Published Markdown is an editorial contract, not a title-derived draft page.
  // Its filename URL and explicitly authored SEO survive subsequent title edits.
  if (article?.markdown !== undefined) return {
    primaryKeyword: article.category,
    title: article.seoTitle || article.title + SEO_TITLE_SUFFIX,
    description: article.metaDescription || article.excerpt,
    h1: article.title,
    summary: article.excerpt,
    faqs: [],
  };
  const fallback = defaults[canonical];
  const keyword =
    fallback?.keyword ??
    article?.title.split(/[:.]/, 1)[0] ??
    service?.title ??
    "MOYERA";
  const base: DraftSeo = {
    primaryKeyword: keyword,
    title: (fallback?.label ?? keyword) + SEO_TITLE_SUFFIX,
    description:
      fallback?.description ??
      article?.excerpt ??
      service?.overview ??
      "Explore MOYERA London's approach to governance, transformation, training and implementation. Discuss practical next steps for your organisation.",
    h1:
      fallback?.h1 ??
      article?.title ??
      service?.title ??
      "MOYERA London",
    summary: service
      ? `${sentence(service.overview)} ${sentence(service.audience)}`
      : "",
    faqs: [],
  };
  const authored = pageCopy[canonical];
  const heading = authored?.h1 ?? base.h1;
  const h1 =
    service && !heading.endsWith(service.short)
      ? `${heading} ${service.short}`
      : heading;
  return {
    title: authored?.title ?? base.title,
    description: authored?.description ?? base.description,
    h1,
    primaryKeyword: authored?.primaryKeyword ?? base.primaryKeyword,
    summary: authored?.summary ?? base.summary,
    // ContactFAQSection owns the only published FAQ content and schema.
    faqs: [],
  };
}

export function breadcrumbsFor(
  path: string,
  data: SeoData = {}
): readonly BreadcrumbItem[] {
  if (path === "/") return [];
  const seo = getDraftSeo(path, data);
  const detail =
    data.services?.find(item => SERVICE_PATHS[item.slug] === path)?.title ??
    data.courses?.find(item => `/academy/${item.slug}` === path)?.title ??
    data.articles?.find(item => articlePath(item) === path)?.title;
  const items: BreadcrumbItem[] = [{ name: "Home", href: "/" }];
  if (
    path === IMPLEMENTATION_DRAFT_PATH ||
    Object.values(SERVICE_PATHS).includes(path)
  )
    items.push({ name: "What We Do", href: WHAT_WE_DO_PATH });
  if (path.startsWith("/academy/"))
    items.push({ name: "Academy", href: "/academy" });
  if (path.startsWith("/insights/"))
    items.push({ name: "Insights", href: "/insights" });
  const name =
    path === WHAT_WE_DO_PATH
      ? "What We Do"
      : path === "/contact"
        ? "Contact"
        : path === "/about"
          ? "About"
          : path === "/insights"
            ? "Insights"
            : path === "/academy"
              ? "Academy"
              : path === "/our-story"
                ? "Our Story"
                : path === "/privacy-policy"
                  ? "Privacy Policy"
                  : path === "/cookies"
                    ? "Cookies"
                    : (detail ?? seo.h1);
  items.push({ name, href: path });
  return items;
}
