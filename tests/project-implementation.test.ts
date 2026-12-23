import { createHash } from "node:crypto";
import { getImageDelivery, imageDelivery } from "../lib/image-delivery";
import { LEGAL_IMAGES } from "../lib/legal-image-data";
import { readFile, readdir } from "node:fs/promises";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import sitemap from "../app/sitemap";
import { ConsultingHomePage, ConsultingServicesPage } from "../components/ConsultingPages";
import { ProgrammePhotoCard } from "../components/ProgrammePhotoCard";
import { FlagshipProgrammeDetails, PROGRAMME_BROCHURES, type Programme } from "../components/FlagshipProgrammeDetails";
import { ImplementationOfferingSection } from "../components/ImplementationOfferingSection";
import { InsightsCatalogue } from "../components/InsightsNotebook";
import { ServiceScopeAccordion } from "../components/ServiceScopeAccordion";
import { EnquiryForm } from "../components/EnquiryForm";
import { getContent, type Content } from "../lib/content";
import { articlePath } from "../lib/business";
import { allRoutes, metadataFor, legacyDestination } from "../lib/routes";
import { enquiryTypeLabel, enquirySchema, enquiryTypes, createMailto } from "../lib/enquiry";
import { programmesForService, serviceForProgramme } from "../lib/service-programme-links";
import { IMPLEMENTATION_COPY, IMPLEMENTATION_OFFER, IMPLEMENTATION_PATH, IMPLEMENTATION_IMAGE, IMPLEMENTATION_FOCAL, offeringCategory, implementationContent, implementationMetadata, implementationStructuredData } from "../lib/project-implementation";
import { jsonLd, pageStructuredData } from "../lib/structured-data";
import { SERVICE_SCOPE_ITEMS } from "../lib/service-scope";
import { attributes, visibleText, decodeHtml } from "./hero-method-media-helpers";
import originalApproved from "./fixtures/feature-implementation-approved.json";
import { releaseImplementationCopy as approved, RELEASE_IMPLEMENTATION_IMAGE, releaseProgrammeSectionIds, releaseProgrammeHref, releaseDraftPublicAssets, releaseRemovedProgrammePdfs, releaseChangedPublicText } from "./release-implementation-helpers";
import { sourceBeforeApprovedRelease } from "./release-source-helpers";
import boundaries from "./fixtures/content20-boundaries-before.json";
import pagesBefore from "./fixtures/content20-pages-before.json";
import sourceBefore from "./fixtures/content20-source-before.json";
import stylesImagesBefore from "./fixtures/content20-styles-images-before.json";
import catalogue from "./fixtures/training-first-content-baseline.json";
import { sourceBeforeImplementation, replaceOnce } from "./content20-migration-helpers";
import { sourceBeforePrivacyWord } from "./privacy-policy-migration-helpers";
import { APPROVED_COOKIE_DESCRIPTION, ORIGINAL_COOKIE_DESCRIPTION } from "./cookies-policy-amendment-helpers";
import { APPROVED_PRIVACY_AMENDMENTS, APPROVED_ANALYTICS_GLANCE, approvedPrivacyText } from "./privacy-policy-amendment-helpers";
import { privacyWordSource, privacyWordSections, privacySections, tableTextRows, normalizeWordText, wordHtmlText } from "./privacy-policy-word-helpers";

// The fixture is git-show output from owner-selected 9e0cacc70a5311248a122ae128ca1f16acc30e15,
// not derived from the working tree. Pinning its bytes prevents coordinated drift.
const approvedFixtureHash = "679eb846ef2e076d9abf2b36125d793970380942a98f37671f66c798de17eacc";
const path = "/what-we-do#project-implementation-change-adoption";
const imageBase = "/images/moyera-london-project-implementation-change-adoption";
const imageAlt = "Team planning a project implementation around a whiteboard, MOYERA London";
const seoDescription = "MOYERA London helps organisations implement new systems and processes through structured delivery, change adoption and measurable outcomes.";
const categories: Record<string, string> = { "digital-leadership": "TRAINING", "workflow-pilot": "TRANSFORMATION", "leadership-lab": "IMPLEMENTATION", "ai-governance-review": "GOVERNANCE" };
// Reviewed integration baselines from before the selected offering was reinstated.
// Changed feature hooks are tested by observable behavior instead of new hashes.
const integratedProtected: Record<string, string> = {
  "package.json": "192a9c5dafbac40a40a5eecce1446502630f4dd9d098282e57ccdd95c13966c4",
  "pnpm-lock.yaml": "440bc40895955862759e6b1b504a1db87458235af261a7b2ebd23f87b955d9a8",
  "next.config.ts": "445c9716f2aff0b40509a8f01f188b90d593b0c613f2bcca15b0ffc75de32300",
  "components/ContactEnquiryForm.tsx": "a8b9a5db0d0bf1b21f9623eb9030583473763db03569bc99b0eaa4e612591b50",
  "app/api/contact/route.ts": "2625991cc08a1106a44d88faa9023c4b77046b0e80da56df4a1061ca6e2c468d",
  "app/api/enquiries/route.ts": "32de954a9b79eaf9c8dc5b700158844fecc43345599f5a44871a609e529ba85d",
  "content/site.json": "0af43c24e958711921d6617d333f50136b30cdc8f0601ee53de99c6945e857b9",
};
const unchangedIntegratedSources: Record<string, string> = {
  "components/ConsultingPages.tsx": "087d0678b46f4f074ff9acf25b293899a8f79efc30b114371898c4a585a51d17",
  "lib/enquiry.ts": "007b570c04d8db410f41aa7c95e259b3a2d63c6bce721add31f625490c6ded82",
  "lib/routes.ts": "5bfed97b2832beff1cb97f908e0841624d09226890813058a1c7a5588f08c172",
  "lib/structured-data.ts": "5faa9a817e5edc111fe45eea8695e60e0a397fda26b665c9126242f212d8a590",
  "app/sitemap.ts": "a03d2bdbb8ada49ef9d5f2461d7a59b3987c907eb12aaca5b3df6f06e5847e41",
  "public/manus-routes.json": "eca54b9c03814d0403dcd641b3604f46501887e21cdb01877f8badc1d0308ef8",
  "components/EnquiryForm.tsx": "df56635d6243619e4e79387383c88b1409c24eee5d98f61418e8f41ecca81e96",
};
// Independent hashes and dimensions taken from the selected revision's image manifest
// and checked against its actual Git blobs, including the separate social crop.
const featureMedia: Record<string, [string, number, number]> = {
  "-768.webp": ["41d07677b49908d305cc80e01ac4b13218a6d0ba771a1ee56ab3f31864bf89e2", 768, 512],
  "-768.jpg": ["26a3bfa3da8bad1ebb3ef14de97c0a53ac9637cddd0be23e02c2121d2b55f036", 768, 512],
  "-1280.webp": ["a7158ca8d9db2847341ddfcf879b817d1cbacc6b2355b2cb1464a7518223b194", 1280, 853],
  "-1280.jpg": ["9803cf19dde76335fc9fce55ff166131feabfddba14b892ee92077b89206de55", 1280, 853],
  ".webp": ["7006afc62863d2b3e96ff8078ba660859a6606bce08758ebf98f020022abca75", 1920, 1280],
  ".jpg": ["929f08d99a8331b4bcf39a6f8b15d34d723a6541f44fa8533addc56249e4a094", 1920, 1280],
  "-social.jpg": ["545f4b1db2dc4d519165707a9bea9e201ed4837451901db13c58b78e30cca634", 1200, 630],
};
const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname, permanentRedirect: (to: string) => { throw new Error(`PERMANENT_REDIRECT:${to}`); }, notFound: () => { throw new Error("NOT_FOUND"); } }));
const hash = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const props = (url: string) => ({ params: Promise.resolve({ slug: url.split("/").filter(Boolean) }), searchParams: Promise.resolve({}) });
async function render(url: string) { navigation.pathname = url; return renderToStaticMarkup(await Page(props(url))); }
function offeringArticle(html: string, id: string) {
  const articleId = releaseProgrammeSectionIds[id] ?? id;
  const match = html.match(new RegExp(`<article[^>]*id="${articleId}"[\\s\\S]*?<\\/article>`));
  expect(match, `Missing offering article ${articleId}`).not.toBeNull();
  return match![0];
}
const richText = (html: string) => decodeHtml(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
function elements(node: any, type: unknown): ReactElement<any>[] {
  if (Array.isArray(node)) return node.flatMap(child => elements(child, type));
  if (!node || typeof node !== "object") return [];
  return [...(node.type === type ? [node] : []), ...elements(node.props?.children, type)];
}
function nodes(html: string): any[] { return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(([, raw]) => { const value = JSON.parse(raw); return value["@graph"] ?? [value]; }); }
function imageDimensions(bytes: Buffer, webp: boolean) {
  if (webp) {
    expect(bytes.subarray(0, 4).toString()).toBe("RIFF"); expect(bytes.subarray(8, 12).toString()).toBe("WEBP");
    const chunk = bytes.subarray(12, 16).toString();
    if (chunk === "VP8X") return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
    if (chunk === "VP8 ") return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
    if (chunk === "VP8L") { const bits = bytes.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1]; }
    throw new Error(`Unexpected WebP chunk ${chunk}`);
  }
  expect(bytes.readUInt16BE(0)).toBe(0xffd8);
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) throw new Error("Invalid JPEG marker");
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++]; if (marker === 0xd9 || marker === 0xda) break;
    const length = bytes.readUInt16BE(offset);
    if ([0xc0, 0xc1, 0xc2].includes(marker)) return [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)];
    offset += length;
  }
  throw new Error("JPEG has no supported dimension header");
}
let data: Content, home: string, services: string, detail: string, records: readonly Programme[];
beforeAll(async () => {
  data = await getContent();
  records = elements(ConsultingServicesPage({ data }), FlagshipProgrammeDetails)[0].props.programmes;
  [home, services] = await Promise.all([render("/"), render("/what-we-do")]);
  detail = renderToStaticMarkup(createElement(ImplementationOfferingSection, { offer: IMPLEMENTATION_OFFER }));
});
describe("owner-selected implementation content and bounded offering replacement", () => {
  it("pins and matches the entire independent selected Git fixture, including punctuation and every list", async () => {
    expect(hash(await readFile("tests/fixtures/feature-implementation-approved.json"))).toBe(approvedFixtureHash);
    expect(JSON.parse(await readFile("content/project-implementation.json", "utf8"))).toEqual(approved);
    expect(IMPLEMENTATION_COPY).toEqual(approved);
    expect(originalApproved.services.challenge).toHaveLength(4); expect(approved.services.challenge).toHaveLength(1); expect(approved.challenge.paragraphs).toHaveLength(4);
    expect(originalApproved.services.deliverables).toHaveLength(6); expect(approved.services.deliverables).toHaveLength(5); expect(approved.deliverables).toHaveLength(7);
    expect(approved.faqs).toHaveLength(6);
  });
  it("keeps page-specific defaults until a corresponding CMS field is edited", () => {
    const copy = implementationContent();
    expect(copy.services).toEqual(approved.services); expect(copy.hero).toEqual(approved.hero);
    expect(copy.challenge).toEqual(approved.challenge); expect(copy.deliverables).toEqual(approved.deliverables);
    const revised = { ...IMPLEMENTATION_OFFER, title: "Edited implementation", duration: "5 weeks", promise: "Edited shared promise", challenge: "First edited paragraph\n\nSecond edited paragraph", benefits: ["Edited benefit one", "Edited benefit two"] };
    const edited = implementationContent(revised);
    expect(edited.title).toBe(revised.title); expect(edited.durationLabel).toBe("5 WEEKS · TYPICAL ENGAGEMENT");
    expect([edited.cardDescription, edited.hero.subtitle, edited.services.subtitle]).toEqual([revised.promise, revised.promise, revised.promise]);
    expect(edited.services.challenge).toEqual(["First edited paragraph", "Second edited paragraph"]);
    expect(edited.challenge.paragraphs).toEqual(["First edited paragraph", "Second edited paragraph"]);
    expect(edited.services.deliverables).toEqual(revised.benefits); expect(edited.deliverables).toEqual(revised.benefits);
    expect(edited.engagement.duration).toBe(approved.engagement.duration.replace("12–28 weeks", "5 weeks"));
    expect(edited.services.engagement.duration).toBe(approved.services.engagement.duration.replace("12–28 weeks", "5 weeks"));
    expect(edited.methodology).toEqual(approved.methodology); expect(edited.faqs).toEqual(approved.faqs);
    expect(implementationContent({ ...IMPLEMENTATION_OFFER, title: revised.title }).challenge).toEqual(approved.challenge);
    expect(implementationContent({ ...IMPLEMENTATION_OFFER, title: revised.title }).deliverables).toEqual(approved.deliverables);
  });
  it("propagates CMS title, duration, promise, multi-paragraph challenge, benefits and image override across surfaces", async () => {
    const revised = { ...IMPLEMENTATION_OFFER, title: "Edited implementation title", duration: "5 weeks", promise: "Edited implementation promise", challenge: "Edited challenge first paragraph\n\nEdited challenge second paragraph", benefits: ["Edited benefit one", "Edited benefit two"], image: "/images/flagship/edited-implementation.webp", focal: "41% 22%" };
    const revisedRecords = records.map(record => record.id === "leadership-lab" ? revised : record);
    vi.resetModules(); vi.doMock("../content/flagship-programmes.json", () => ({ default: revisedRecords }));
    try {
      const pages = await import("../components/ConsultingPages");
      const inlineOffering = await import("../components/ImplementationOfferingSection");
      const implementation = await import("../lib/project-implementation");
      const links = await import("../lib/service-programme-links");
      const enquiry = await import("../lib/enquiry");
      const imageSitemap = await import("../lib/responsive-image-sitemap");
      const renderedHome = renderToStaticMarkup(createElement(pages.ConsultingHomePage, { data }));
      const renderedServices = renderToStaticMarkup(createElement(pages.ConsultingServicesPage, { data }));
      const renderedDetail = renderToStaticMarkup(createElement(inlineOffering.ImplementationOfferingSection, { offer: revised }));
      for (const rendered of [renderedHome, renderedServices, renderedDetail]) {
        for (const value of [revised.title, revised.promise, revised.image, "41% 22%"]) expect(rendered).toContain(value);
        const editedImages = [...rendered.matchAll(/<img\b[^>]*>/g)].map(match => attributes(match[0])).filter(image => image.src === revised.image);
        expect(editedImages).toHaveLength(1);
        expect(editedImages[0]).toMatchObject({ alt: "Project implementation and change adoption" });
        expect(editedImages[0]["aria-hidden"]).toBeUndefined();
      }
      expect(renderedHome).toContain('<span class="programme-duration">5 weeks</span>');
      for (const rendered of [renderedServices, renderedDetail]) {
        expect(rendered).toContain("5 weeks");
        expect(rendered).toContain("<p>Edited challenge first paragraph</p><p>Edited challenge second paragraph</p>");
        for (const benefit of revised.benefits) expect(rendered).toContain(benefit);
        expect(rendered).not.toContain("/manus-storage/ai-digital-leadership-lab_76ecb5d0.pdf");
      }
      const comparison = renderedServices.match(/<section class="delivery-note programme-comparison"[\s\S]*?<\/section>/)![0];
      const comparisonLink = comparison.match(/<a\b[^>]*>[\s\S]*?<\/a>/)![0];
      expect(attributes(comparisonLink).href).toBe(path);
      expect(visibleText(comparisonLink)).toBe(revised.title.toUpperCase());
      expect(implementation.implementationMetadata().openGraph?.images).toEqual([{ url: `https://moyera.com${revised.image}`, width: undefined, height: undefined, alt: undefined }]);
      expect(implementation.implementationMetadata().title).toEqual({ absolute: `${revised.title} | MOYERA London` });
      expect(implementation.implementationStructuredData()["@graph"][0]).toMatchObject({ name: revised.title, image: `https://moyera.com${revised.image}` });
      expect(imageSitemap.responsiveImageSitemapUrls("/what-we-do", "https://moyera.com")).toContain(`https://moyera.com${revised.image}`);
      expect(links.programmesForService(data.services.find(service => service.slug === "digital-transformation")!)).toContainEqual(expect.objectContaining({ title: revised.title, href: path }));
      expect(enquiry.enquiryTypeLabel("AI & Digital Leadership Lab")).toBe(revised.title);
    } finally { vi.doUnmock("../content/flagship-programmes.json"); vi.resetModules(); }
  });
  it("stores the complete four-paragraph challenge in both live and editorial CMS records within validation limits", async () => {
    const live = JSON.parse(await readFile("content/flagship-programmes.json", "utf8"));
    const editorial = JSON.parse(await readFile("content/editorial/flagship-programmes.json", "utf8"));
    expect(editorial).toEqual(live);
    const offer = live.find((item: Programme) => item.id === "leadership-lab");
    expect(offer.challenge.split(/\n\s*\n/)).toEqual(approved.services.challenge);
    expect(offer.challenge.length).toBeLessThanOrEqual(1000);
    expect(offer.benefits).toEqual(approved.services.deliverables);
    expect(offer.benefits.every((benefit: string) => benefit.length <= 200)).toBe(true);
    const cms = await readFile(".pages.yml", "utf8");
    const publisher = await readFile("scripts/publish-editorial.mjs", "utf8");
    expect(cms).toMatch(/name: challenge[\s\S]*?maxlength: 1000/);
    expect(publisher).toContain("challenge: homeText(1000)");
    expect(publisher).toContain("benefits: z.array(homeText(200)).min(1).max(6)");
  });
});

describe("retained inline implementation, aliases, compatibility copy and SEO safety", () => {
  it("publishes implementation only as a title-based section and redirects all four standalone aliases", async () => {
    expect(IMPLEMENTATION_PATH).toBe(path);
    const paths = allRoutes(data).map(route => route.path);
    expect(paths).toHaveLength(32); expect(paths).toContain("/what-we-do"); // +2 Insights article documents (23 Dec 2026).
    for (const old of ["/services/project-implementation-change-adoption", "/what-we-do/project-implementation-change-adoption", "/london/services/project-implementation-change-adoption", "/london/what-we-do/project-implementation-change-adoption"]) {
      expect(paths).not.toContain(old); expect(legacyDestination(old, data)).toBe(path);
      await expect(Page(props(old))).rejects.toThrow(`PERMANENT_REDIRECT:${path}`);
    }
    const manifest = JSON.parse(await readFile("public/manus-routes.json", "utf8"));
    expect(manifest.routes.filter((route: any) => route.path === "/insights/:slug")).toEqual([{ path: "/insights/:slug", title: "Published Insight" }]);
    expect(manifest.routes.filter((route: any) => route.path !== "/insights/:slug").map((route: any) => route.path).sort()).toEqual(paths.sort());
  });
  it("keeps the retained implementation sharing accessor factual and apex-scoped", () => {
    const metadata = implementationMetadata();
    expect(metadata.title).toEqual({ absolute: `${approved.title} | MOYERA London` });
    expect(metadata.description).toBe(seoDescription); expect(metadata.alternates?.canonical).toBe(`https://moyera.com${path}`);
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.openGraph?.url).toBe(`https://moyera.com${path}`);
    expect(JSON.stringify(metadata)).not.toMatch(/www\.moyera|manus\.computer|AI & Digital Leadership Lab|ai-digital-leadership-lab[^" ]*\.pdf/);
    const asset = getImageDelivery(RELEASE_IMPLEMENTATION_IMAGE)!;
    const delivery = imageDelivery(asset, "full");
    expect(metadata.openGraph?.images).toEqual([{ url: `https://moyera.com${delivery.src}`, width: delivery.width, height: delivery.height, alt: asset.alt }]);
    expect(metadata.twitter).toMatchObject({ images: [`https://moyera.com${delivery.src}`] });
  });
  it("canonicalizes retired metadata to the actual What We Do parent instead of a second implementation page", async () => {
    for (const old of ["/services/project-implementation-change-adoption", "/what-we-do/project-implementation-change-adoption"]) {
      expect(await generateMetadata(props(old))).toEqual(metadataFor("/what-we-do", data));
      expect(metadataFor(old, data).alternates?.canonical).toBe("https://moyera.com/what-we-do");
    }
  });
  it("renders one parent H1 and an inline H2/H3 hierarchy with no standalone page", () => {
    expect(services.match(/<h1\b/g)).toHaveLength(1); expect(detail).not.toMatch(/<h1\b/);
    expect([...detail.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map(([, value]) => visibleText(value))).toEqual([approved.title]);
    expect([...detail.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/g)].map(([, value]) => visibleText(value))).toEqual(["The challenge", "What you get"]);
  });
  it("retains only Listen, Align, Build, Prove, Sustain in compatibility copy without reviving standalone methodology UI", () => {
    const copy = implementationContent();
    expect(copy.methodology).toEqual(originalApproved.methodology);
    expect(copy.methodology.map(stage => stage.name)).toEqual(["Listen", "Align", "Build", "Prove", "Sustain"]);
    expect(copy.methodologyNote).toBe(originalApproved.methodologyNote);
    expect(copy.methodologyNote).toContain("not rigid project phases or guaranteed weekly milestones");
    expect(detail).not.toMatch(/implementation-method-stage|id="implementation-method"/);
  });
  it("keeps original FAQ compatibility data but renders no non-Contact FAQs or FAQPage", () => {
    expect(implementationContent().faqs).toEqual(originalApproved.faqs);
    expect(implementationContent().monitoringNote).toBe(originalApproved.monitoringNote);
    for (const html of [home, services, detail]) expect(html).not.toMatch(/implementation-faq-title|FAQPage|contact-faq-section/);
  });
  it("models the four actual inline Service entities and keeps serialization injection-safe", () => {
    const graph = pageStructuredData("/what-we-do", data);
    const offered = graph["@graph"].filter(node => node["@type"] === "Service");
    expect(offered).toHaveLength(4);
    expect(offered.find(node => node.name === approved.title)).toMatchObject({ url: `https://moyera.com${path}`, description: approved.cardDescription });
    expect(graph["@graph"].some(node => node["@type"] === "FAQPage")).toBe(false);
    expect(implementationStructuredData()["@graph"].map(node => node["@type"])).toEqual(["Service", "BreadcrumbList"]);
    const malicious = { ...graph, probe: '</script><script>alert(1)</script>\u2028\u2029' };
    const serialized = jsonLd(malicious); expect(serialized).not.toMatch(/<|\u2028|\u2029/); expect(JSON.parse(serialized)).toEqual(malicious);
  });
  it("keeps all sample pages noindex and excludes them and section fragments from the 28-entry sitemap", async () => {
    const entries = await sitemap(); const samples = data.articles.filter(article => article.isSample).map(articlePath);
    expect(entries).toHaveLength(30); // +2 Insights article documents (9 and 13 Dec 2026). +2 (23 Dec 2026).
    expect(entries.map(entry => entry.url).sort()).toEqual(allRoutes(data).map(route => route.path).filter(url => !samples.includes(url)).map(url => `https://moyera.com${url}`).sort());
    for (const url of samples) { expect(metadataFor(url, data).robots).toEqual({ index: false, follow: true }); expect(entries.some(entry => entry.url === `https://moyera.com${url}`)).toBe(false); }
    expect(entries.some(entry => entry.url.includes("#"))).toBe(false);
    expect(entries.find(entry => entry.url === "https://moyera.com/what-we-do")?.images?.length).toBeGreaterThan(0);
  });
});

describe("selected media and unrelated integration preservation", () => {
  it.each(Object.entries(featureMedia))("keeps the exact selected feature derivative %s and real dimensions", async (suffix, [expected, width, height]) => {
    const bytes = await readFile(`public${imageBase}${suffix}`);
    expect(hash(bytes)).toBe(expected); expect(imageDimensions(bytes, suffix.endsWith(".webp"))).toEqual([width, height]);
  });
  it("retains both historical image registries except the explicitly bounded feature entry and legacy alias migration", async () => {
    let delivery = sourceBeforeApprovedRelease(await readFile("lib/image-delivery-data.ts", "utf8"), "lib/image-delivery-data.ts");
    const added = delivery.match(/^  \{"role":"leadership-lab","basename":"moyera-london-project-implementation-change-adoption".*\},\n/m)![0];
    const asset = JSON.parse(added.trim().replace(/,$/, ""));
    expect(asset).toEqual({ role: "leadership-lab", basename: "moyera-london-project-implementation-change-adoption", alt: imageAlt, decorative: false, kind: "photo", banner: false, width: 1920, height: 1280, aliases: ["leadership-lab", "programme-leadership-lab", `${imageBase}.webp`, `${imageBase}.jpg`], variants: [[768, 512, "41d07677b499", "26a3bfa3da8b", null], [1280, 853, "a7158ca8d9db", "9803cf19dde7", null], [1920, 1280, "7006afc62863", "929f08d99a83", null]] });
    delivery = replaceOnce(delivery, added, "");
    delivery = replaceOnce(delivery, '"role":"legacy-ai-digital-leadership-lab"', '"role":"leadership-lab"');
    delivery = replaceOnce(delivery, '"aliases":["/manus-storage/pexels-ninthgrid-2149521550-30688593-clean-crop_da6db571.webp","/brand/pexels-ninthgrid-2149521550-30688593-clean-crop.webp"', '"aliases":["leadership-lab","/manus-storage/pexels-ninthgrid-2149521550-30688593-clean-crop_da6db571.webp","programme-leadership-lab","/brand/pexels-ninthgrid-2149521550-30688593-clean-crop.webp"');
    expect(hash(delivery)).toBe(stylesImagesBefore["lib/image-delivery-data.ts"]);
    let registry = sourceBeforeApprovedRelease(await readFile("lib/site-images.ts", "utf8"), "lib/site-images.ts");
    const addedRecord = registry.match(/  \{\n    "role": "leadership-lab",\n[\s\S]*?\n  \},\n(?=  \{\n    "role": "legacy-ai-digital-leadership-lab")/)![0];
    const record = JSON.parse(addedRecord.trim().replace(/,$/, ""));
    expect(record).toMatchObject({ role: "leadership-lab", webp: `${imageBase}.webp`, jpeg: `${imageBase}.jpg`, width: 1920, height: 1280, alt: imageAlt, decorative: false, kind: "photo", sourceSha256: featureMedia[".webp"][0], aliases: ["programme-leadership-lab"] });
    registry = replaceOnce(registry, addedRecord, "");
    registry = replaceOnce(registry, '"role": "legacy-ai-digital-leadership-lab"', '"role": "leadership-lab"');
    registry = replaceOnce(registry, '    "aliases": [\n      "/brand/pexels-ninthgrid-2149521550-30688593-clean-crop.webp"', '    "aliases": [\n      "programme-leadership-lab",\n      "/brand/pexels-ninthgrid-2149521550-30688593-clean-crop.webp"');
    expect(hash(registry)).toBe(stylesImagesBefore["lib/site-images.ts"]);
  });
  it("changes only the visible legacy enquiry label; enum, validation, form and receiver stay compatible", () => {
    const value = "AI & Digital Leadership Lab";
    expect(enquiryTypes).toContain(value); expect(enquiryTypes).not.toContain(approved.title); expect(enquiryTypeLabel(value)).toBe(approved.title);
    const parsed = enquirySchema.parse({ business: "london", type: value, name: "Local Tester", email: "test@example.test", message: "An entirely local compatibility test; no request is sent.", consent: true });
    expect(parsed.type).toBe(value); expect(createMailto("info@moyera.com", parsed).href).toMatch(/^mailto:info@moyera\.com\?/);
    const html = renderToStaticMarkup(createElement(EnquiryForm, { email: "info@moyera.com", business: "london", initialType: value }));
    expect(html).toContain('value="AI &amp; Digital Leadership Lab" selected="">Project Implementation &amp; Change Adoption</option>');
    expect(visibleText(html)).not.toContain(value);
  });
  it("keeps optional suffix undefined for old accordions and their rendered text and links", () => {
    for (const items of Object.values(SERVICE_SCOPE_ITEMS)) {
      expect(items.every(item => !item.link || !("suffix" in item.link))).toBe(true);
      const html = renderToStaticMarkup(createElement(ServiceScopeAccordion, { items }));
      for (const item of items) if (item.link) expect(visibleText(html)).toContain(`${item.paragraph} ${item.link.label}`);
    }
  });
});
