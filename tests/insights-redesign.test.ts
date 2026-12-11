import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import sitemap from "../app/sitemap";
import { ConsultingPageBanner } from "../components/ConsultingPageBanner";
import { ContactFAQSection } from "../components/ContactFAQSection";
import { Footer } from "../components/Footer";
import { InsightsPage } from "../components/EditorialPages";
import { getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination, metadataFor, staticRoutes } from "../lib/routes";
import { articleBusiness } from "../lib/business";
import { getSiteImage, SITE_IMAGE_ASSETS } from "../lib/site-images";
import { attributes, cssDeclarations, elementWithClass, visibleText } from "./hero-method-media-helpers";
import { responsiveImageSitemapUrls as siteImageSitemapUrls } from "../lib/responsive-image-sitemap";
import { deliveredAsset, deliveredWebpSrcSet } from "./final-preview-image-helpers";
import { SEO_ARTICLE_PATHS } from "./seo-migration-helpers";
import approvedPdf from "./fixtures/pdf-insight-record-approved.json";

// Deterministic source/SSR contracts only: no browser, external APIs, source,
// dependencies, environment, Git, or attached-image changes.
const navigation = vi.hoisted(() => ({ pathname: "/insights" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));

const aiSlug = "ai-governance-before-adoption-public-sector";
const changeSlug = "change-adoption-underfunded-tech-rollout";
const retiredSlug = "digital-transformation-africa-energy-sector";
const imageRoles = ["insights-ai-governance", "insights-change-adoption"];
const approved = [
  {
    slug: aiSlug,
    title: "Why AI governance has to come before AI adoption in the public sector",
    category: "AI Governance",
    excerpt: "Public institutions need a clear basis for responsible AI decisions before tools become embedded in everyday services.",
    image: "/images/moyera-london-insights-ai-governance.jpg",
    body: [
      { heading: "Start with public purpose", text: "AI adoption in the public sector should begin with the public purpose, the decision being supported and the people affected. A clear purpose makes it easier to assess value, proportionality and risk before procurement or implementation begins." },
      { heading: "Governance is an enabler", text: "Clear ownership, acceptable-use rules, human oversight and routes for challenge do not need to slow innovation. They give teams a practical basis for deciding which uses are appropriate and what controls should travel with them." },
      { heading: "Adoption follows understanding", text: "When leaders, professionals and communities understand how a system is intended to work, adoption becomes more deliberate. Governance creates the conditions for responsible experimentation and accountable scale." },
    ],
  },
  {
    slug: changeSlug,
    title: "Change adoption: the part of every tech rollout that gets underfunded",
    category: "Digital Transformation",
    excerpt: "Technology can be delivered on time and still fail to create value if ownership, confidence and everyday adoption are left until the end.",
    image: "/images/moyera-london-insights-change-adoption.jpg",
    body: [
      { heading: "A rollout is not a result", text: "Going live marks a delivery milestone, not the end of the change. The value appears when people can use the new process or product confidently and when leaders can see whether it is improving the work." },
      { heading: "Fund the human work", text: "Listening, role-based support, practical training, manager involvement and feedback loops need time and ownership. Treating these as optional extras creates predictable friction after launch." },
      { heading: "Adoption is measurable", text: "Teams can agree signals before implementation: usage, quality, cycle time, confidence, exceptions and unresolved barriers. Evidence makes adoption a leadership responsibility rather than a vague hope." },
    ],
  },
];
function props(path: string) {
  return { params: Promise.resolve({ slug: path.split("/").filter(Boolean) }), searchParams: Promise.resolve({}) };
}
async function renderRoute(path: string) {
  navigation.pathname = path;
  return renderToStaticMarkup(await Page(props(path)));
}
let data: Content;
beforeAll(async () => { data = await getContent(); });

describe("approved Insights records and canonical routes", () => {

  it.each([`/insights/${retiredSlug}`, `/london/insights/${retiredSlug}`])("permanently redirects retired URL %s to the retained root, with no declared route or article", async path => {
    expect(legacyDestination(path, data)).toBe("/insights");
    await expect(Page(props(path))).rejects.toThrow("PERMANENT_REDIRECT:/insights");
    expect(metadataFor(path, data)).toEqual(metadataFor("/insights", data));
    expect(allRoutes(data).some(route => route.path === path)).toBe(false);
    const manifest = JSON.parse(await readFile("public/manus-routes.json", "utf8"));
    expect(manifest.routes.some((route: { path: string }) => route.path === path)).toBe(false);
    expect((await sitemap()).some(entry => entry.url.endsWith(path))).toBe(false);
  });

  it("removes the retired article from root links and uses topic-specific metadata without sample or placeholder copy", async () => {
    const html = await renderRoute("/insights");
    expect(html).not.toContain(retiredSlug);
    const metadata = await generateMetadata(props("/insights"));
    // Approved draft lib/seo-draft.ts:59–64; original article bodies stay pinned above.
    expect(metadata.description).toBe("Practical thinking on AI adoption, digital transformation and building team capability, from the MOYERA London team. Read our latest insights.");
    expect(metadata.description).not.toMatch(/sample|placeholder|Africa.*energy/i);
  });

  it("keeps both retained samples off the live listing while genuine PDF and published CMS articles remain visible", async () => {
    // Owner decision 19 November 2026 22:45: retain production published filtering,
    // not the superseded draft's sample listing. Sample detail/noindex guards remain.
    const live = await renderRoute("/insights");
    expect(live).toContain(`href="/insights/${approvedPdf.slug}"`);
    expect(visibleText(live)).toContain(approvedPdf.title);
    const cms = {
      ...approvedPdf,
      slug: "insight-123e4567-e89b-42d3-a456-426614174000",
      title: "A genuine published CMS perspective",
      date: "20 November 2026",
      publicationDate: "2026-11-20",
      image: "/images/insights/published-perspective.webp",
      markdown: "A genuine CMS article.",
      seoTitle: "Published CMS perspective | MOYERA London Consulting",
      metaDescription: "A published editorial perspective.",
      isSample: false,
    };
    const withCms = renderToStaticMarkup(createElement(InsightsPage, { data: { ...data, articles: [...data.articles, cms] } }));
    expect(withCms).toContain(`href="/insights/${cms.slug}"`);
    expect(visibleText(withCms)).toContain(cms.title);
    expect(withCms).toContain(`href="/insights/${approvedPdf.slug}"`);
    for (const listing of [live, withCms]) {
      for (const sample of approved) {
        expect(visibleText(listing)).not.toContain(sample.title);
        expect(listing).not.toContain(`href="${SEO_ARTICLE_PATHS[sample.slug]}"`);
        expect(listing).not.toContain(`href="/insights/${sample.slug}"`);
        expect(listing).not.toContain(`data-site-image="${imageRoles[approved.indexOf(sample)]}"`);
      }
      expect(listing).not.toMatch(/sample-label|Sample article|Sample editorial copy/);
    }
  });

  it.each(approved)("renders every unchanged body section for $slug without introducing detail-page photographs", async expected => {
    const path = SEO_ARTICLE_PATHS[expected.slug];
    await expect(Page(props(`/insights/${expected.slug}`))).rejects.toThrow(`PERMANENT_REDIRECT:${path}`);
    const html = await renderRoute(path);
    for (const section of expected.body) {
      expect(visibleText(html)).toContain(section.heading);
      expect(visibleText(html)).toContain(section.text);
    }
    expect(visibleText(html)).toContain(expected.title);
    expect(visibleText(html)).toContain("Sample editorial copy for this website preview.");
    expect(html).not.toMatch(/<img\b|<picture\b/);
    expect(siteImageSitemapUrls(path, data.site.publicOrigin)).toEqual([]);
    expect((await sitemap()).find(entry => entry.url === `${data.site.publicOrigin}${path}`)).toBeUndefined();
    expect(metadataFor(path, data).robots).toMatchObject({ index: false, follow: true });
  });
});

describe("Insights banner, footer and Contact preserved surfaces", () => {


  it("bounds Contact FAQ email to the accordion width, right-aligns desktop and left-aligns only mobile with original wording/schema", async () => {
    const css = await readFile("app/contact-faq.css", "utf8");
    const [desktop, rest] = css.split("@media (max-width: 767.98px)");
    const mobile = rest.split("@media (prefers-reduced-motion: reduce)")[0];
    const selector = ".contact-faq-section .contact-faq-email";
    expect(cssDeclarations(desktop, selector)).toMatchObject({ width: "100%", "max-width": "860px", margin: "32px auto 0", "text-align": "right" });
    expect(cssDeclarations(mobile, selector)).toEqual({ "text-align": "left" });
    expect(cssDeclarations(desktop, ".contact-faq-section .contact-faq-accordion")).toMatchObject({ width: "100%", "max-width": "860px", margin: "0 auto" });
    const faq = renderToStaticMarkup(createElement(ContactFAQSection));
    expect(visibleText(elementWithClass(faq, "p", "contact-faq-email")).replace(/\s+([.,!?])/g, "$1")).toBe("Still have a question? Email us at info@moyera.com.");
    expect(faq).toContain('href="mailto:info@moyera.com"');
    const schema = JSON.parse(faq.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(8);
  });
});

describe("Insights native photo roles and sitemap scope", () => {
  it("retains 38 prior roles with the reviewed HQ founder replacement and the approved offering role's unchanged two outputs", async () => {
    expect(SITE_IMAGE_ASSETS).toHaveLength(39);
    expect(new Set(SITE_IMAGE_ASSETS.map(item => item.role)).size).toBe(39);
    const prior = SITE_IMAGE_ASSETS.filter(item => item.role !== "leadership-lab");
    expect(prior).toHaveLength(38);
    // Approved draft lib/site-images.ts: founder's two former outputs are replaced
    // by the reviewed HQ JPEG/WebP/AVIF trio; all other role output counts remain.
    expect(prior.filter(item => item.role !== "founder").flatMap(item => Object.keys(item.outputs))).toHaveLength(61);
    expect(prior.flatMap(item => Object.keys(item.outputs))).toHaveLength(64);
    expect(SITE_IMAGE_ASSETS.flatMap(item => Object.keys(item.outputs))).toHaveLength(66);
    expect(getSiteImage(undefined, "founder")).toMatchObject({
      width: 1000, height: 1333,
      jpeg: "/images/moyera-london-stephane-forbes-founder-hq.jpg",
      webp: "/images/moyera-london-stephane-forbes-founder-hq.webp",
      outputs: {
        "moyera-london-stephane-forbes-founder-hq.jpg": { bytes: 116192, sha256: "bdb2f414160a46b0b775f7f081f52a2367a5e1199d9fcb1d70d35169c38d4071" },
        "moyera-london-stephane-forbes-founder-hq.webp": { bytes: 60056, sha256: "adbf7ab029d32a287045e2ac690d8dc571c9431f01b1d5529a7944b9521b1b82" },
        "moyera-london-stephane-forbes-founder-hq.avif": { bytes: 38761, sha256: "5fa67d2af3f902d7f80d5a5b79b23c0e6d0a5ebb7645d9158e28bc20117957cc" },
      },
    });
    const feature = getSiteImage(undefined, "leadership-lab")!;
    expect(feature).toMatchObject({ role: "leadership-lab", kind: "photo", width: 1920, height: 1280, alt: "Team planning a project implementation around a whiteboard, MOYERA London", webp: "/images/moyera-london-project-implementation-change-adoption.webp", jpeg: "/images/moyera-london-project-implementation-change-adoption.jpg" });
    const previous = getSiteImage(undefined, "legacy-ai-digital-leadership-lab")!;
    expect(previous).toMatchObject({ kind: "photo", width: 1600, height: 1200, webp: "/images/moyera-london-ai-digital-leadership-lab.webp", jpeg: "/images/moyera-london-ai-digital-leadership-lab.jpg" });
    for (const [item, expected] of [
      [feature, { "moyera-london-project-implementation-change-adoption.webp": "7006afc62863d2b3e96ff8078ba660859a6606bce08758ebf98f020022abca75", "moyera-london-project-implementation-change-adoption.jpg": "929f08d99a8331b4bcf39a6f8b15d34d723a6541f44fa8533addc56249e4a094" }],
      [previous, { "moyera-london-ai-digital-leadership-lab.webp": "bbed0dc58a7e8ad6c6569b9faec3823efda006860e27c86380764f94d0a6f849", "moyera-london-ai-digital-leadership-lab.jpg": "4b16ef08ec50fab41e74728e286d3047fc698f20d4ed33c0256c49fba3bd1f12" }],
    ] as const) {
      expect(Object.keys(item.outputs).sort()).toEqual(Object.keys(expected).sort());
      for (const [file, digest] of Object.entries(expected)) {
        const bytes = await readFile(`public/images/${file}`);
        expect(createHash("sha256").update(bytes).digest("hex"), file).toBe(digest);
        expect(item.outputs[file]).toEqual({ bytes: bytes.length, sha256: digest });
      }
    }
    imageRoles.forEach((role, index) => {
      const item = getSiteImage(undefined, role)!;
      expect(item).toBeDefined();
      expect(item).toMatchObject({ role, kind: "photo", decorative: false, banner: false, quality: 80, jpeg: approved[index].image });
      expect(item.webp).toBe(approved[index].image.replace(/\.jpg$/, ".webp"));
      expect(item.width).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
      expect(item.width).toBeLessThanOrEqual(1600);
      expect(item.alt.length).toBeGreaterThan(20);
      expect(item.alt).not.toMatch(/placeholder|sample|image to be supplied|stock photo/i);
      expect(getSiteImage(approved[index].image)).toBe(item);
    });
  });

  it("renders both sample pictures in the sample-only catalogue with meaningful alts and dimensions", () => {
    const sampleOnly = { ...data, articles: data.articles.filter(article => article.isSample) };
    const html = renderToStaticMarkup(createElement(InsightsPage, { data: sampleOnly }));
    const images = [...html.matchAll(/<img\b[^>]*>/g)].map(match => attributes(match[0]));
    for (const role of imageRoles) {
      const item = getSiteImage(undefined, role)!;
      const responsive = deliveredAsset(role, undefined, role === "insights-change-adoption" ? "card" : "full");
      expect(images.filter(image => image["data-site-image"] === role)).toHaveLength(1);
      expect(images.find(image => image["data-site-image"] === role)).toMatchObject({ src: responsive.src, srcSet: responsive.jpegSrcSet, alt: item.alt, width: String(responsive.width), height: String(responsive.height), loading: "lazy", decoding: "async" });
      expect(html).toContain(`<source type="image/webp" srcSet="${responsive.webpSrcSet}"`);
    }
  });

});
