import { SEO_SERVICE_PATHS } from "./seo-migration-helpers";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import { ConsultingPageBanner } from "../components/ConsultingPageBanner";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { getContent, type Content } from "../lib/content";
import { enquiryTypeLabel, typesForBusiness } from "../lib/enquiry";
import { allRoutes, legacyDestination } from "../lib/routes";

(globalThis as typeof globalThis & { React: typeof React }).React = React;
const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => {
    throw new Error(`PERMANENT_REDIRECT:${destination}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const oldBookingTerms = /\b(?:diagnostic\s+(?:conversation|call)|scoping\s+call|Discuss your challenge|free 30-minute conversation)\b/i;
const bookingLabel = "Book a discovery session";
const contactTitle = "Contact: Book a Discovery Session | MOYERA London";
const serviceSlugs = [
  "digital-transformation",
  "ai-strategy-governance",
  "training-development",
] as const;

function decode(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');
}
function textContent(html: string) {
  return decode(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}
function propsFor(path: string, query: Record<string, string> = {}) {
  return {
    params: Promise.resolve({ slug: path.split("/").filter(Boolean) }),
    searchParams: Promise.resolve(query),
  };
}
async function renderRoute(path: string) {
  navigation.pathname = path;
  return renderToStaticMarkup(await Page(propsFor(legacyDestination(path, data) ?? path)));
}
async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory()
      ? sourceFiles(path)
      : /\.(?:ts|tsx|json)$/.test(entry.name) ? [path] : [];
  }));
  return groups.flat();
}

let data: Content;
beforeAll(async () => {
  data = await getContent();
});

// SSR/source contracts only: CSS uppercase is not uppercase source text.
// Brochure destinations and final policy copy/indexability remain outside this
// bounded rename pass until the owner provides the PDFs and exact policy text.
describe("discovery session: bounded visible-copy rename", () => {
  it("removes legacy booking phrases from all application/component/content/metadata source without banning generic conversation copy", async () => {
    const files = [
      ...(await Promise.all(["app", "components", "content", "lib"].map(sourceFiles))).flat(),
      "public/manus-routes.json",
    ];
    expect(files).toContain("components/DetailPages.tsx");
    expect(files).toContain("lib/routes.ts");
    for (const path of files) {
      expect(await readFile(path, "utf8"), path).not.toMatch(oldBookingTerms);
    }
    const closing = await readFile("components/Primitives.tsx", "utf8");
    expect(closing).toContain("<Eyebrow>A conversation is a beginning</Eyebrow>");
    expect(closing).toContain("Let’s begin with a conversation.");
  });


  it("keeps route titles/descriptions and generated social metadata free of legacy booking phrases, including aliases and the route manifest", async () => {
    const routes = allRoutes(data);
    expect(routes).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: "/contact", title: contactTitle }),

    ]));
    for (const route of routes) {
      expect(`${route.title} ${route.description}`, route.path).not.toMatch(oldBookingTerms);
      const metadata = await generateMetadata(propsFor(route.path));
      expect(JSON.stringify(metadata), route.path).not.toMatch(oldBookingTerms);
    }
    const manifest = JSON.parse(await readFile("public/manus-routes.json", "utf8")) as {
      routes: { path: string; title: string }[];
    };
    expect(JSON.stringify(manifest)).not.toMatch(oldBookingTerms);
    expect(manifest.routes.find(route => route.path === "/contact")?.title).toBe(contactTitle);
    expect(manifest.routes.some(route => route.path === "/london/contact")).toBe(false);
  });



  it.each(["Consulting Enquiry", "Digital Project, Product & AI Leadership"])("preserves the legacy Contact alias redirect and all enquiry parameters for %s", async type => {
    const query = { type, programme: "AI & Digital Leadership Lab", service: "AI Strategy & Governance" };
    const forwarded = new URLSearchParams(query).toString();
    await expect(Page(propsFor("/london/contact", query))).rejects.toThrow(
      `PERMANENT_REDIRECT:/contact?${forwarded}`
    );
  });

});
