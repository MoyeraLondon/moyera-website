import { readFile } from "node:fs/promises";
import path from "node:path";
import { getPublishedInsights } from "./published-insights";
import { reservedInsightSlugs } from "./insight-reserved.mjs";

export interface BusinessMedia {
  video: string;
  poster: string;
  image: string;
  alt: string;
  credit: string;
  source: string;
  videoCredit: string;
  videoSource: string;
}
export interface Site {
  name: string;
  email: string;
  location: string;
  tagline: string;
  publicOrigin: string;
  socialLinks: { label: string; url: string }[];
  shellImage: string;
  studiosImage: string;
  businessMedia: Record<"london" | "studios", BusinessMedia>;
  founder: { name: string; biography: string; image: string };
  deliveryConfigured: boolean;
}
export interface Leader {
  name: string;
  role: string;
  focus: string[];
  biography: string;
}
export interface Service {
  slug: string;
  arm: "london" | "studios";
  title: string;
  short: string;
  overview: string;
  offerings: string[];
  outcomes: string[];
  audience: string;
}
export interface Course {
  slug: string;
  title: string;
  category: string;
  audience: string;
  overview: string;
  outcomes: string[];
  structure: string[];
  duration: string;
  formats: string[];
  status: string;
}
export interface Project {
  slug: string;
  title: string;
  category: string;
  label: string;
  description: string;
  medium: string;
  visual: string;
  image: string;
}
export interface Article {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  label: string;
  image: string;
  body: { heading: string; text: string }[];
  author: string;
  date: string;
  readingTime: string;
  isSample: boolean;
  markdown?: string;
  seoTitle?: string;
  metaDescription?: string;
  publicationDate?: string;
}

async function load<T>(name: string): Promise<T> {
  return JSON.parse(
    await readFile(path.join(process.cwd(), "content", `${name}.json`), "utf8")
  ) as T;
}
export const getSite = () => load<Site>("site");
export const getServices = () => load<Service[]>("services");
export const getCourses = () => load<Course[]>("courses");
export const getProjects = () => load<Project[]>("projects");
export async function getArticles() {
  const original = await load<Article[]>("articles");
  return [...original, ...(await getPublishedInsights([...reservedInsightSlugs(original)]))];
}
export async function getContent() {
  const [site, leadership, services, courses, projects, articles] =
    await Promise.all([
      getSite(),
      load<Leader[]>("leadership"),
      getServices(),
      getCourses(),
      getProjects(),
      getArticles(),
    ]);
  return { site, leadership, services, courses, projects, articles };
}
export type Content = Awaited<ReturnType<typeof getContent>>;
