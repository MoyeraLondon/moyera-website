import { INSIGHT_DOCUMENT_SLUGS } from "../lib/insight-document-slugs";
import implementationCopy from "./fixtures/implementation-feature-9e0cacc.json";
import { PDF_ARTICLE_SLUG } from "./pdf-insight-migration-helpers";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import RootLayout, { metadata as rootMetadata } from "../app/layout";
import NotFound from "../app/not-found";
import { metadata as notFoundMetadata } from "../app/404/page";
import manifest from "../app/manifest";
import sitemap from "../app/sitemap";
import robots from "../app/robots";
import nextConfig from "../next.config";
import { getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination, metadataFor } from "../lib/routes";
import { articlePath } from "../lib/business";
import { insightFaqs } from "../lib/insight-documents";
import { absolutePublicUrl, canonicalArticlePath, PUBLIC_ORIGIN, SERVICE_PATHS, titleSlug } from "../lib/canonical-paths";
import { SEO_ICONS, SEO_SHARE_IMAGE } from "../lib/seo-assets";
import { seoRedirects } from "../lib/seo-redirects";
import { jsonLd, organization, ORGANIZATION_ID, pageStructuredData } from "../lib/structured-data";
import { CONTACT_FAQ_ITEMS } from "../lib/contact-faq";
import { getImageDelivery, imageDelivery } from "../lib/image-delivery";
import { programmesForService, serviceForProgramme, serviceForArticle } from "../lib/service-programme-links";
import { ServiceScopeAccordion } from "../components/ServiceScopeAccordion";
import { SERVICE_SCOPE_ITEMS } from "../lib/service-scope";
import { attributes, visibleText } from "./hero-method-media-helpers";
import { SEO_ARTICLE_PATHS, SEO_ORIGIN, SEO_SERVICE_PATHS } from "./seo-migration-helpers";
import approvedPdf from "./fixtures/pdf-insight-record-approved.json";

// Literal expectations reviewed against approved draft content/seo-draft-pages.json
// and lib/seo-draft.ts; the genuine Markdown article keeps its original CMS SEO.
const approvedArticleSeo: Record<string, [string, string]> = {
  "ai-governance-before-adoption-public-sector": ["AI Governance Before AI Adoption | MOYERA London", "AI governance helps public institutions assess purpose, risk and accountability before adoption. Read MOYERA’s perspective and consider your next step."],
  "change-adoption-underfunded-tech-rollout": ["Change adoption in tech rollouts | MOYERA London", "Change adoption turns tech rollouts into everyday value through ownership, training and measurable support. Explore MOYERA’s practical perspective."],
  "everyones-using-ai-almost-nobody-can-prove-its-working": ["Using AI: prove it works | MOYERA London", "Using AI is easy; proving value is harder. MOYERA offers a vendor-neutral, five-step route from pilots to measurable value. Find your next step."],
};
const approvedCourseSeo: Record<string, [string, string]> = {
  "executive-digital-transformation": ["Executive Digital Transformation | MOYERA London", "Executive Digital Transformation: practical training to assess strategic drivers and digital maturity. Explore learning aims and discuss your training needs."],
  "ai-for-leaders": ["AI for Leaders & Decision-Makers | MOYERA London", "AI for Leaders: practical training to recognise appropriate AI use cases. Explore indicative learning and discuss a programme for your team."],
  "ai-foundations": ["AI Foundation Skills Course | MOYERA London", "AI Foundation: practical training to explain core AI concepts in plain language. Explore indicative learning and discuss a programme for your team."],
  "ai-intermediate": ["AI Intermediate Training | MOYERA London", "AI Intermediate: coming soon to structure repeatable AI-assisted workflows. Explore indicative learning and discuss a programme for your team."],
  "ai-advanced": ["AI Advanced Training Course | MOYERA London", "AI Advanced: coming soon for experienced practitioners ready to explore more complex applications. Explore the learning aims and discuss your training needs."],
  "ai-governance": ["AI Governance Training Course | MOYERA London", "AI Governance: practical training to identify responsibilities across the AI lifecycle. Explore indicative learning and discuss a programme for your team."],
  "project-management": ["Project Management Training | MOYERA London", "Project Management: practical training to define scope and stakeholder needs. Explore indicative learning and discuss a programme for your team."],
  "product-management": ["Project & Product Management | MOYERA London", "Project & Product Management: practical training to understand customer problems. Explore indicative learning and discuss a programme for your team."],
  "agile-scrum": ["Agile and Scrum Training | MOYERA London", "Agile and Scrum: practical training to explain agile values and Scrum roles. Explore indicative learning and discuss a programme for your team."],
  "digital-leadership": ["Digital Leadership Training | MOYERA London", "Digital Leadership: practical training to connect digital priorities to organisational purpose. Explore the learning aims and discuss training for your team."],
  "organisational-change": ["Organisational Change Management | MOYERA London", "Organisational Change Management: practical training to assess the human impact of change. Explore indicative learning and discuss a programme for your team."],
  "design-thinking": ["Design Thinking Training | MOYERA London", "Design Thinking: practical training for teams solving service, product or organisational problems. Explore the learning aims and discuss your training needs."],
  "professional-digital-skills": ["Digital Skills for Professionals | MOYERA London", "Digital Skills: practical training to work more confidently with digital tools. Explore indicative learning and discuss a programme for your team."],
};
const programmeSections: Record<string, string> = {
  "digital-leadership": "digital-project-product-ai-leadership",
  "workflow-pilot": "digital-workflow-pilot",
  "leadership-lab": "project-implementation-change-adoption",
  "ai-governance-review": "ai-governance-readiness-review",
};
const approvedRobotRules = ["*", "GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "OAI-SearchBot"].map(userAgent => ({ userAgent, allow: "/", disallow: ["/api/", "/admin", "/test", "/tests", "/thank-you", "/404"] }));

// Pure data/source/SSR contracts. Real HTTP 301/404 and browser geometry are
// independently audited by the parent; no requests or provider calls here.
const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
afterEach(() => vi.unstubAllEnvs());
let data: Content;
beforeAll(async () => { data = await getContent(); });
const exactPages = [
  ["/", "Governance Consultancy London | MOYERA London", "MOYERA is a London governance consultancy helping organisations across Angola and Africa adopt AI, deliver change and build capability. Start a conversation."],
  ["/what-we-do", "What We Do: Governance & Change | MOYERA London", "What We Do brings together governance, AI, transformation and training across Angola and Africa, with vendor-neutral advice. Explore support for your next step."],
  ["/training-development", "AI leadership training London | MOYERA London", "AI leadership training from MOYERA builds practical confidence for responsible adoption through tailored workshops and programmes. Enquire today."],
  ["/digital-transformation-implementation", "Digital transformation consulting | MOYERA London", "Digital transformation consulting for practical priorities, roadmaps and adoption across people, processes and technology. Book a discovery call with MOYERA."],
  ["/ai-strategy-governance", "Governance Consulting for AI | MOYERA London", "AI governance consulting for readiness, strategy, risk and responsible adoption, helping leaders make clear decisions. Explore a practical starting point."],
  ["/about", "Governance: Our MOYERA Approach | MOYERA London", "Governance consultancy London organisations can trust for AI, transformation and training across Angola and Africa. Explore our approach or enquire today."],
  ["/insights", "Insights on Governance & AI | MOYERA London", "Insights on AI governance, digital transformation and practical skills from MOYERA London. Explore perspectives on turning understanding into action."],
  ["/contact", "Contact: Book a Discovery Session | MOYERA London", "Contact MOYERA London to discuss governance, training or digital change. Explore your challenge in a free 30-minute discovery session, no obligation."],
  ["/privacy-policy", "Privacy Policy & Your Data Rights | MOYERA London", "Privacy Policy explaining how MOYERA collects, uses and protects personal information and your UK GDPR rights. Read the policy or contact us about your data."],
  ["/cookies", "Cookies Policy & Your Choices | MOYERA London", "Cookies Policy explaining the Google analytics and advertising cookies MOYERA uses only with your consent, and how to change your cookie choice at any time."],
] as const;
function props(path: string, query: Record<string, string | string[] | undefined> = {}) {
  return { params: Promise.resolve({ slug: path.split("/").filter(Boolean) }), searchParams: Promise.resolve(query) };
}
async function renderPage(path: string) {
  navigation.pathname = path;
  return renderToStaticMarkup(await Page(props(path)));
}
type Node = Record<string, any>;
function schemaNodes(html: string): Node[] {
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(([, text]) => {
    const parsed = JSON.parse(text);
    return parsed["@graph"] ?? [parsed];
  });
}
function nodes(route: string, type: string): Node[] {
  return pageStructuredData(route, data)["@graph"].filter(node => node["@type"] === type);
}

describe("SEO exact metadata and fixed public identity", () => {
  it("pins the independently selected feature copy rather than the obsolete 90-day source", async () => {
    const fixture = await readFile("tests/fixtures/implementation-feature-9e0cacc.json");
    expect(createHash("sha256").update(fixture).digest("hex")).toBe("679eb846ef2e076d9abf2b36125d793970380942a98f37671f66c798de17eacc");
    expect(implementationCopy.faqs).toHaveLength(6);
    expect(fixture.toString("utf8")).not.toMatch(/90.days/i);
  });
  it("keeps every public title and description unique, including Academy, courses and Our Story", () => {
    const routes = allRoutes(data);
    expect(routes).toHaveLength(25 + data.articles.length);
    expect(new Set(routes.map(route => route.path)).size).toBe(routes.length);
    expect(new Set(routes.map(route => route.title)).size).toBe(routes.length);
    expect(new Set(routes.map(route => route.description)).size).toBe(routes.length);
    expect(routes.map(route => route.path)).toEqual(expect.arrayContaining(["/our-story", "/academy", "/about", ...data.courses.map(course => `/academy/${course.slug}`)]));
    expect(routes.some(route => route.path.startsWith("/london") || ["/approach", "/offers", "/programmes", "/digital-transformation"].includes(route.path))).toBe(false);
    expect(SERVICE_PATHS).toEqual(SEO_SERVICE_PATHS);
    expect(data.courses.map(course => course.slug).sort()).toEqual(Object.keys(approvedCourseSeo).sort());
    for (const course of data.courses) {
      const [title, description] = approvedCourseSeo[course.slug];
      expect(metadataFor(`/academy/${course.slug}`, data)).toMatchObject({ title: { absolute: title }, description });
    }
  });
  it("uses the fixed apex origin, en_GB and approved share image despite conflicting environment/content origins", async () => {
    vi.stubEnv("SITE_URL", "https://internal.example.test");
    vi.stubEnv("BRAND_IMAGE_URL", "https://unapproved.example.test/share.png");
    const untrusted = { ...data, site: { ...data.site, publicOrigin: "https://3000-fake.manus.computer" } };
    expect(PUBLIC_ORIGIN).toBe(SEO_ORIGIN);
    expect(absolutePublicUrl("contact")).toBe(`${SEO_ORIGIN}/contact`);
    for (const route of allRoutes(untrusted)) {
      const metadata = metadataFor(route.path, untrusted);
      expect(metadata.metadataBase?.toString()).toBe(`${SEO_ORIGIN}/`);
      expect(metadata.alternates?.canonical).toBe(`${SEO_ORIGIN}${route.path}`);
      const article = data.articles.find(item => articlePath(item) === route.path);
      const cmsImage = article?.markdown !== undefined && !article.isSample && article.image ? `${SEO_ORIGIN}${article.image}` : undefined;
      const documentImage = article && !article.isSample && INSIGHT_DOCUMENT_SLUGS.includes(article.slug) ? `${SEO_ORIGIN}/images/insights/${article.slug}-share.jpg` : undefined;
      const shareImage = cmsImage ?? documentImage ?? `${SEO_ORIGIN}${SEO_SHARE_IMAGE}`;
      expect(metadata.openGraph).toMatchObject({ url: `${SEO_ORIGIN}${route.path}`, siteName: "MOYERA London", locale: "en_GB", title: route.title, description: route.description, images: [cmsImage ? { url: shareImage, alt: article!.title } : { url: shareImage, width: 1200, height: 630, alt: documentImage ? article!.title : "MOYERA London — A New Era of Understanding" }] });
      expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: route.title, description: route.description, images: [shareImage] });
      expect(JSON.stringify(metadata)).not.toMatch(/manus\.computer|internal\.example|unapproved\.example/);
    }
    expect(rootMetadata.metadataBase?.toString()).toBe(`${SEO_ORIGIN}/`);
    const entries = await sitemap();
    const samplePaths = new Set(data.articles.filter(article => article.isSample).map(articlePath));
    const sitemapPaths = allRoutes(data).filter(route => !samplePaths.has(route.path) && (route.path !== "/insights" || data.articles.some(article => !article.isSample))).map(route => route.path);
    expect(entries.map(entry => entry.url).sort()).toEqual(sitemapPaths.map(path => `${SEO_ORIGIN}${path}`).sort());
    expect(new Set(entries.map(entry => entry.url)).size).toBe(entries.length);
    expect(entries).toHaveLength(29); // +1 Insights article document (9 Dec 2026). +2 (16 Dec 2026).
    expect(entries.some(entry => (entry.images ?? []).length > 0)).toBe(true);
    const cmsImageUrls = new Set(data.articles.filter(article => !article.isSample && article.markdown !== undefined && article.image).map(article => `${SEO_ORIGIN}${article.image}`));
    // Approved reconciled CMS uses the reviewed clean-crop programme photo;
    // the original whiteboard remains a safe supported replacement, not a live default.
    const programmes = JSON.parse(await readFile("content/flagship-programmes.json", "utf8")) as Array<{ id: string; image: string }>;
    expect(programmes.find(programme => programme.id === "leadership-lab")?.image).toBe("/manus-storage/pexels-ninthgrid-2149521550-30688593-clean-crop_da6db571.webp");
    for (const [path, filename] of [
      ["/", "moyera-london-ai-digital-leadership-lab-900-1e310666f113.jpg"],
      ["/what-we-do", "moyera-london-ai-digital-leadership-lab-1600-4b16ef08ec50.jpg"],
    ]) expect(entries.find(entry => entry.url === `${SEO_ORIGIN}${path}`)?.images).toContain(`${SEO_ORIGIN}/images/optimized/${filename}`);
    expect(entries.some(entry => entry.url.includes("/project-implementation-change-adoption"))).toBe(false);
    for (const entry of entries) {
      expect(entry.url).toMatch(/^https:\/\/moyera\.com\//);
      const legalHero = entry.url === `${SEO_ORIGIN}/privacy-policy` ? "moyera-london-privacy-policy-hero"
        : entry.url === `${SEO_ORIGIN}/cookies` ? "moyera-london-cookies-policy-hero" : undefined;
      if (legalHero) expect(entry.images).toEqual([`${SEO_ORIGIN}/images/legal/${legalHero}.jpg`]);
      else for (const image of entry.images ?? []) {
        if (cmsImageUrls.has(image)) expect(image).toMatch(/^https:\/\/moyera\.com\/images\/insights\//);
        else expect(image).toMatch(/^https:\/\/moyera\.com\/images\/optimized\//);
      }
    }
    expect(await robots()).toEqual({ rules: approvedRobotRules, sitemap: `${SEO_ORIGIN}/sitemap.xml` });
  });
  it("keeps a new CMS article's canonical slug after title changes and uses its author and publication date", () => {
    const original = { ...approvedPdf, slug: "stable-new-slug", title: "Original title", author: "Alex Writer", date: "19 November 2026", publicationDate: "2026-11-19", markdown: "# Original article", seoTitle: "Custom SEO title", metaDescription: "Approved summary for search." };
    const edited = { ...original, title: "A completely revised title" };
    const path = "/insights/stable-new-slug";
    expect(articlePath(original)).toBe(path);
    expect(articlePath(edited)).toBe(path);
    const updated = { ...data, articles: [...data.articles, edited] };
    expect(legacyDestination(`/london${path}`, updated)).toBe(path);
    expect(metadataFor(path, updated)).toMatchObject({ title: { absolute: "Custom SEO title" }, description: "Approved summary for search.", alternates: { canonical: `${SEO_ORIGIN}${path}` }, robots: { index: true, follow: true }, openGraph: { publishedTime: "2026-11-19T00:00:00.000Z", authors: ["Alex Writer"] } });
    const record = pageStructuredData(path, updated)["@graph"].find(node => node["@type"] === "Article");
    expect(record).toMatchObject({ headline: edited.title, datePublished: "2026-11-19", author: { "@type": "Person", name: "Alex Writer" } });
  });
});

describe("SEO explicit 301 route migration and canonical dispatch", () => {
  it("uses actual Next redirect configuration with only statusCode 301, no self redirect, duplicate sources or loops", async () => {
    const redirects = await nextConfig.redirects!();
    // The approved host migration keeps API origins out of host catch-alls.
    expect(redirects).toEqual((await seoRedirects()).map(rule => rule.source === "/:path*" && "has" in rule ? { ...rule, source: "/:path((?!api(?:/|$)).*)" } : rule));
    expect(redirects.length).toBeGreaterThan(40);
    // A source is intentionally repeated for www, HTTP-apex and ordinary paths;
    // the entire condition signature must still be unique.
    expect(new Set(redirects.map(rule => JSON.stringify([rule.source, rule.has ?? []]))).size).toBe(redirects.length);
    const exact = new Map(redirects.filter(rule => !rule.source.includes(":" ) && !rule.has).map(rule => [rule.source, rule.destination]));
    for (const rule of redirects) {
      expect(rule.statusCode).toBe(301);
      expect(rule).not.toHaveProperty("permanent"); // Next permanent:true is 308, not the requested 301.
      if (rule.has) expect(rule.destination).toMatch(/^https:\/\/moyera\.com\//);
      else expect(rule.destination.split("#")[0]).not.toBe(rule.source);
      const visited = new Set([rule.source]);
      let path = rule.destination.startsWith("https:") ? new URL(rule.destination).pathname : rule.destination.split(/[?#]/)[0];
      while (exact.has(path)) {
        expect(visited.has(path), `redirect loop from ${rule.source}`).toBe(false);
        visited.add(path);
        path = exact.get(path)!.split(/[?#]/)[0];
      }
      if (!rule.source.includes(":")) expect(allRoutes(data).map(route => route.path)).toContain(path);
    }
    expect(redirects).toContainEqual({ source: "/london/academy/:slug", destination: "/academy/:slug", statusCode: 301 });
    expect(redirects).toContainEqual({ source: "/london/:path*", destination: "/:path*", statusCode: 301 });
  });
  it("keeps every public London legacy path as a 301 alias, never a manifest or sitemap duplicate", async () => {
    const redirects = (await nextConfig.redirects!()).filter(rule => !rule.has);
    const publicManifest = JSON.parse(await readFile("public/manus-routes.json", "utf8")) as { routes: Array<{ path: string }> };
    const paths = allRoutes(data).map(route => route.path);
    expect(publicManifest.routes.filter(route => route.path === "/insights/:slug")).toHaveLength(1);
    const cmsPaths = new Set(data.articles.filter(article => article.markdown !== undefined).map(articlePath));
    expect(publicManifest.routes.filter(route => route.path !== "/insights/:slug").map(route => route.path).sort()).toEqual(paths.filter(path => !cmsPaths.has(path)).sort());
    expect(publicManifest.routes.some(route => /^\/london(?:\/|$)/.test(route.path))).toBe(false);
    const entries = await sitemap();
    const samplePaths = new Set(data.articles.filter(article => article.isSample).map(articlePath));
    const sitemapPaths = paths.filter(path => !samplePaths.has(path) && (path !== "/insights" || data.articles.some(article => !article.isSample)));
    expect(new Set(entries.map(entry => entry.url)).size).toBe(entries.length);
    expect(entries.map(entry => entry.url).sort()).toEqual(sitemapPaths.map(path => `${SEO_ORIGIN}${path}`).sort());
    expect(entries.some(entry => /^\/london(?:\/|$)/.test(new URL(entry.url).pathname))).toBe(false);
    for (const path of paths) {
      const legacy = path === "/" ? "/london" : `/london${path}`;
      const rule = redirects.find(rule => rule.source === legacy) ?? redirects.find(rule => rule.source === "/london/:path*");
      expect(rule?.statusCode, legacy).toBe(301);
      if (rule?.source === legacy) expect(rule.destination, legacy).toBe(path);
      expect(legacyDestination(legacy, data), legacy).toBe(path);
      await expect(Page(props(legacy))).rejects.toThrow(`PERMANENT_REDIRECT:${path}`);
    }
    expect(redirects).toContainEqual({ source: "/london/contact", destination: "/contact", statusCode: 301 });
  });
  it("maps old services, aliases, policies, catalogues, articles and retired routes directly to their canonical owners", async () => {
    const redirects = await seoRedirects();
    const expected: Record<string, string> = {
      "/approach": "/about", "/offers": "/what-we-do#programmes", "/programmes": "/what-we-do#programmes", "/services": "/what-we-do",
      "/services/project-implementation-change-adoption": "/what-we-do#project-implementation-change-adoption",
      "/london/services/project-implementation-change-adoption": "/what-we-do#project-implementation-change-adoption",
      "/what-we-do/project-implementation-change-adoption": "/what-we-do#project-implementation-change-adoption",
      "/london/what-we-do/project-implementation-change-adoption": "/what-we-do#project-implementation-change-adoption",
      "/london/what-we-do": "/what-we-do",
      "/london": "/", "/london/about": "/about", "/london/approach": "/about", "/london/services": "/what-we-do",
      "/london/contact": "/contact", "/london/insights": "/insights", "/london/academy": "/academy",
      "/privacy": "/privacy-policy", "/london/privacy": "/privacy-policy", "/london/privacy-policy": "/privacy-policy", "/london/cookies": "/cookies",
      "/london/training-development": "/training-development", "/london/digital-transformation": "/digital-transformation-implementation",
      "/digital-transformation": "/digital-transformation-implementation", "/london/digital-transformation-implementation": "/digital-transformation-implementation",
      "/london/ai-strategy-governance": "/ai-strategy-governance",
      "/technology-risk-advisory": "/what-we-do", "/london/technology-risk-advisory": "/what-we-do",
      "/insights/digital-transformation-africa-energy-sector": "/insights", "/london/insights/digital-transformation-africa-energy-sector": "/insights",
    };
    for (const course of data.courses) expected[`/london/academy/${course.slug}`] = `/academy/${course.slug}`;
    for (const slug of ["ai-marketing", "ui-ux", "social-digital-marketing"]) {
      expected[`/academy/${slug}`] = "/academy";
      expected[`/london/academy/${slug}`] = "/academy";
    }
    for (const [slug, canonical] of Object.entries(SEO_ARTICLE_PATHS)) {
      if (canonical !== `/insights/${slug}`) expected[`/insights/${slug}`] = canonical;
      expected[`/london/insights/${slug}`] = canonical;
      expected[`/london${canonical}`] = canonical;
    }
    for (const [source, destination] of Object.entries(expected)) {
      expect(redirects, source).toContainEqual({ source, destination, statusCode: 301 });
      expect(legacyDestination(source, data), source).toBe(destination);
      expect(metadataFor(source, data).alternates).toEqual(metadataFor(destination.split("#")[0], data).alternates);
    }
    for (const route of allRoutes(data)) expect(legacyDestination(route.path, data), route.path).toBeUndefined();
  });
  it("renders all canonical routes with one H1, no skipped heading level, relative internal links and no legacy hrefs", async () => {
    for (const { path } of allRoutes(data)) {
      const html = await renderPage(path);
      expect(html.match(/<h1\b/g), path).toHaveLength(1);
      const headings = [...html.matchAll(/<h([1-6])\b/g)].map(match => Number(match[1]));
      let previous = 0;
      for (const level of headings) {
        expect(level, `${path}: H${previous} → H${level}`).toBeLessThanOrEqual(previous + 1);
        previous = level;
      }
      for (const match of html.matchAll(/<a\b[^>]*href="([^"]*)"/g)) {
        const href = attributes(`href="${match[1]}"`).href;
        expect(href, path).not.toMatch(/manus\.computer|^\/london(?:\/|$)|^\/approach(?:[?#]|$)|^\/digital-transformation(?:[?#]|$)/);
      }
    }
  });
});

describe("SEO factual and nonduplicated structured data", () => {
  it("models the three service pages, four flagship sections and real Academy courses without invented proof or a duplicate Home entity", async () => {
    const programmes = JSON.parse(await readFile("content/flagship-programmes.json", "utf8")) as Array<{ id: string; title: string; promise: string }>;
    expect(data.services.filter(service => service.arm === "london")).toHaveLength(3);
    for (const service of data.services.filter(service => service.arm === "london")) {
      const records = nodes(SEO_SERVICE_PATHS[service.slug], "Service");
      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({ name: service.title, url: `${SEO_ORIGIN}${SEO_SERVICE_PATHS[service.slug]}`, provider: { "@id": ORGANIZATION_ID }, areaServed: organization.areaServed });
    }
    const flagship = nodes("/what-we-do", "Service");
    expect(flagship).toHaveLength(4);
    expect(flagship.map(offering => [offering.name, offering.description, offering.url])).toEqual(programmes.map(programme => [programme.title, programme.promise, `${SEO_ORIGIN}/what-we-do#${programmeSections[programme.id]}`]));
    for (const offering of flagship) expect(offering.provider).toEqual({ "@id": ORGANIZATION_ID });
    for (const route of allRoutes(data)) {
      // Organization/ProfessionalService is shared by the root, never duplicated.
      expect(nodes(route.path, "ProfessionalService")).toHaveLength(0);
      const course = data.courses.find(item => route.path === `/academy/${item.slug}`);
      const courses = nodes(route.path, "Course");
      expect(courses).toHaveLength(course ? 1 : 0);
      if (course) expect(courses[0]).toMatchObject({ name: course.title, url: `${SEO_ORIGIN}${route.path}`, provider: { "@id": ORGANIZATION_ID }, educationalLevel: course.category, inLanguage: "en-GB" });
      expect(JSON.stringify(pageStructuredData(route.path, data))).not.toMatch(/aggregateRating|reviewRating|priceCurrency|"price"|telephone|accreditation/);
    }
  });
  it("uses each article's actual headline, unchanged publication date, author and correct optimized image", () => {
    for (const article of data.articles) {
      const route = articlePath(article);
      const records = nodes(route, "Article");
      expect(records).toHaveLength(1);
      const asset = getImageDelivery(article.image);
      const author = article.author === "MOYERA London" ? { "@id": ORGANIZATION_ID, "@type": "Organization", name: article.author } : { "@type": "Person", name: article.author };
      expect(records[0]).toMatchObject({ headline: article.title, description: article.markdown !== undefined ? article.metaDescription || article.excerpt : article.excerpt, datePublished: article.publicationDate || new Date(article.date).toISOString().slice(0, 10), author, publisher: { "@id": ORGANIZATION_ID }, image: `${SEO_ORIGIN}${article.markdown !== undefined ? article.image : asset ? imageDelivery(asset, "full").src : article.image}`, mainEntityOfPage: { "@type": "WebPage", "@id": `${SEO_ORIGIN}${route}#webpage` }, inLanguage: "en-GB" });
    }
  });
  it("adds one complete BreadcrumbList to every non-Home public route and none to Home", () => {
    for (const { path } of allRoutes(data)) {
      const lists = nodes(path, "BreadcrumbList");
      expect(lists, path).toHaveLength(path === "/" ? 0 : 1);
      if (!lists.length) continue;
      const items = lists[0].itemListElement;
      expect(items[0]).toEqual({ "@type": "ListItem", position: 1, name: "Home", item: `${SEO_ORIGIN}/` });
      expect(items.at(-1).item).toBe(`${SEO_ORIGIN}${path}`);
      expect(items.map((item: Node) => item.position)).toEqual(items.map((_: Node, index: number) => index + 1));
      for (const item of items) expect(item.item).toMatch(/^https:\/\/moyera\.com\//);
    }
  });
  it("root layout owns one shared Organization per page; Contact and article documents own only their exact visible FAQPage", async () => {
    for (const { path } of allRoutes(data)) {
      const child = await Page(props(path));
      const html = renderToStaticMarkup(await RootLayout({ children: child }));
      expect(html).toContain('<html lang="en-GB">');
      const records = schemaNodes(html);
      expect(records.filter(record => [record["@type"]].flat().includes("Organization")), path).toEqual([organization]);
      const faqs = records.filter(record => record["@type"] === "FAQPage");
      // Contact owns the site FAQ; an article document may mark up only its own visible FAQ.
      const article = data.articles.find(item => articlePath(item) === path);
      const articleFaqs = article && article.markdown === undefined ? insightFaqs(article.slug) : [];
      expect(faqs, path).toHaveLength(path === "/contact" || articleFaqs.length ? 1 : 0);
      if (articleFaqs.length) {
        expect(faqs[0].mainEntity).toEqual(articleFaqs.map(item => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })));
        for (const item of articleFaqs) expect(html, path).toContain(`<h3>${item.question.replace(/'/g, "&#x27;")}</h3>`);
      }
      if (path === "/contact") {
        expect(faqs[0].mainEntity).toEqual(CONTACT_FAQ_ITEMS.map(item => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })));
        expect(faqs[0].mainEntity).toHaveLength(8);
      }
      const ids = records.map(record => record["@id"]).filter(Boolean);
      expect(new Set(ids).size, path).toBe(ids.length);
    }
  });
  it("safely escapes script-close/open tokens and Unicode separators without changing decoded JSON values", () => {
    const value = { headline: '</script><script>alert("x")</script>', text: "<img src=x onerror=alert(1)>\u2028\u2029" };
    const serialized = jsonLd(value);
    expect(serialized).not.toMatch(/<|\u2028|\u2029/);
    expect(serialized).toContain("\\u003c/script>");
    expect(serialized).toContain("\\u2028\\u2029");
    expect(JSON.parse(serialized)).toEqual(value);
    const graph = pageStructuredData(articlePath(data.articles[0]), { ...data, articles: [{ ...data.articles[0], excerpt: value.headline }] });
    expect(jsonLd(graph)).not.toContain("</script>");
  });
});

describe("SEO semantic relationships, error page and approved identity assets", () => {
  it("wraps each existing service accordion button in H3 without dropping IDs, ARIA, initial state or classes", () => {
    for (const slug of Object.keys(SEO_SERVICE_PATHS)) {
      const items = SERVICE_SCOPE_ITEMS[slug];
      const html = renderToStaticMarkup(createElement(ServiceScopeAccordion, { items }));
      const headings = [...html.matchAll(/<h3 class="service-scope-heading">(<button\b[\s\S]*?<\/button>)<\/h3>/g)];
      expect(headings).toHaveLength(items.length);
      headings.forEach(([, button], index) => {
        const attrs = attributes(button.match(/<button\b[^>]*>/)![0]);
        expect(attrs).toMatchObject({ class: "service-scope-trigger", type: "button", "aria-expanded": String(index === 0) });
        expect(attrs.id).toBeTruthy();
        expect(html).toContain(`id="${attrs["aria-controls"]}"`);
        expect(html).toContain(`aria-labelledby="${attrs.id}"`);
        expect(visibleText(button)).toContain(items[index].title);
      });
    }
  });
  it("keeps the default share byte-identical to the approved 1200×630 PNG, with content-hashed filenames", async () => {
    const before = await readFile("public/brand/social-card-v6.png");
    const after = await readFile(`public${SEO_SHARE_IMAGE}`);
    expect(after.equals(before)).toBe(true);
    expect(after.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect([after.readUInt32BE(16), after.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(SEO_SHARE_IMAGE).toContain(`-${createHash("sha256").update(after).digest("hex").slice(0, 12)}.png`);
  });
  it("supplies standard monogram favicon/app sizes and an en-GB browser manifest without a service worker", async () => {
    expect(Object.keys(SEO_ICONS)).toEqual(["16", "32", "48", "64", "96", "128", "180", "192", "256", "384", "512", "ico"]);
    for (const [size, url] of Object.entries(SEO_ICONS)) {
      const bytes = await readFile(`public${url}`);
      expect(url).toContain(`-${createHash("sha256").update(bytes).digest("hex").slice(0, 12)}.`);
      if (size === "ico") expect(bytes.subarray(0, 4).toString("hex")).toBe("00000100");
      else {
        expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
        expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([Number(size), Number(size)]);
      }
    }
    expect(rootMetadata.manifest).toBe("/manifest.webmanifest");
    expect(rootMetadata.icons).toMatchObject({ shortcut: SEO_ICONS[32], apple: [{ url: SEO_ICONS[180], sizes: "180x180", type: "image/png" }] });
    expect(manifest()).toMatchObject({ name: "MOYERA London", short_name: "MOYERA", lang: "en-GB", start_url: "/", scope: "/", display: "browser", icons: [{ src: SEO_ICONS[192], sizes: "192x192", type: "image/png" }, { src: SEO_ICONS[512], sizes: "512x512", type: "image/png" }] });
    expect(await readFile("app/layout.tsx", "utf8")).not.toMatch(/serviceWorker\.register/);
  });
  it("renders the exact styled 404 message and Home/What We Do/Contact links, and calls notFound for unknown routes", async () => {
    const html = renderToStaticMarkup(createElement(NotFound));
    expect(visibleText(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)![1])).toBe("This page has moved or no longer exists.");
    expect([...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(match => [attributes(match[0]).href, visibleText(match[0])])).toEqual([["/", "Home"], ["/what-we-do", "What We Do"], ["/contact", "Contact"]]);
    expect(html).toContain('class="page-hero');
    await expect(Page(props("/does-not-exist"))).rejects.toThrow("NOT_FOUND");
    expect(metadataFor("/does-not-exist", data)).toMatchObject({ description: "This page has moved or no longer exists.", robots: { index: false } });
  });
});
