import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import sitemap from "../app/sitemap";
import { ContactFAQSection } from "../components/ContactFAQSection";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { SiteImage } from "../components/SiteImage";
import { getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination, metadataFor } from "../lib/routes";
import { SERVICE_PATHS, canonicalArticlePath } from "../lib/canonical-paths";
import { LEGAL_IMAGES } from "../lib/legal-image-data";
import { SERVICE_SCOPE_ITEMS } from "../lib/service-scope";
import { getSiteImage, SITE_IMAGE_ASSETS, SITE_IMAGES, type SiteImageAsset } from "../lib/site-images";
import { responsiveImageSitemapUrls as siteImageSitemapUrls } from "../lib/responsive-image-sitemap";
import { getImageDelivery } from "../lib/image-delivery";
import { deliveredAsset, deliveredImage, deliveredWebpSrcSet } from "./final-preview-image-helpers";
import programmes from "../content/flagship-programmes.json";
import homeContent from "../content/cms-home.json";

// Source/SSR/encoded-file contracts only. No browser, image viewing, external API,
// deployment, dependency, environment or application-source changes in this suite.
const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
const serviceSlugs = ["training-development", "digital-transformation", "ai-strategy-governance"];
const serviceTitles = ["Training & Development", "Digital Transformation & Implementation", "AI Strategy & Governance"];
const retiredCourses = ["ai-marketing", "ui-ux", "social-digital-marketing"];
const retiredVisible = /Technology\s*&\s*Risk Advisory|technology risk|technology advisory|AI-enabled marketing|UI\/UX foundations|Social media and digital skills/i;
const heroParagraph = homeContent.heroSummary;
const servicesIntro = "MOYERA London delivers practical training in digital transformation, artificial intelligence and digital leadership, so your people can carry the work forward. We also offer digital transformation and implementation, and AI strategy and governance. Engage us for a training programme, one focused service, or both together.";
const independentAdvice = "We don't resell software, so our recommendations on AI tools, platforms and partners are based only on what fits your organisation and your budget.";
const comingSoonDescription = "In development. Get in touch to hear when it launches.";
const productDescription = "How to plan, deliver and improve projects and products that meet real user needs.";
const updatedFaq = [
  ["Do you offer AI training for teams and leaders?", "Yes. Our AI Foundation course is available now, with Intermediate and Advanced levels coming soon. We also run AI for business and leadership. Sessions are practical and tailored to your organisation."],
  ["What other training courses do you offer?", "Digital transformation, digital leadership, project and product management, Agile and human-centred design. Our flagship programme, Digital Project, Product & AI Leadership, brings these together."],
  ["Are you independent of software vendors?", "Yes. We don't resell software, so our recommendations on AI tools and platforms are based only on what fits your organisation and your budget."],
];
function decode(value: string) { return value.replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"'); }
function text(value: string) { return decode(value.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim(); }
function attrs(tag: string) { return Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, decode(value)])); }
function props(path: string) { return { params: Promise.resolve({ slug: path.split("/").filter(Boolean) }), searchParams: Promise.resolve({}) }; }
async function renderRoute(path: string) { navigation.pathname = path; return renderToStaticMarkup(await Page(props(path))); }
function asset(role: string): SiteImageAsset { const found = getSiteImage(undefined, role); expect(found, role).toBeDefined(); return found!; }
function jpegDimensions(bytes: Buffer) {
  expect(bytes.subarray(0, 2).toString("hex")).toBe("ffd8");
  for (let offset = 2; offset < bytes.length;) {
    if (bytes[offset++] !== 0xff) continue;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd8 || marker === 0xd9) continue;
    const length = bytes.readUInt16BE(offset);
    if ([0xc0, 0xc1, 0xc2].includes(marker)) return [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)];
    offset += length;
  }
  throw new Error("No JPEG frame dimensions");
}
function webpDimensions(bytes: Buffer) {
  expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  for (let offset = 12; offset + 8 < bytes.length;) {
    const type = bytes.toString("ascii", offset, offset + 4);
    const length = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (type === "VP8X") return [1 + bytes.readUIntLE(start + 4, 3), 1 + bytes.readUIntLE(start + 7, 3)];
    if (type === "VP8 ") return [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff];
    if (type === "VP8L") { const packed = bytes.readUInt32LE(start + 1); return [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1]; }
    offset = start + length + (length % 2);
  }
  throw new Error("No WebP frame dimensions");
}
let data: Content;
let home: string;
let services: string;
beforeAll(async () => { data = await getContent(); [home, services] = await Promise.all([renderRoute("/"), renderRoute("/what-we-do")]); });

describe("final Preview update: approved copy and route catalogue", () => {
  it("removes all retired service/course links, visible content and metadata from every canonical public route", async () => {
    const routes = allRoutes(data).filter(route => !legacyDestination(route.path, data));
    const forbiddenPaths = ["/london/technology-risk-advisory", ...retiredCourses.map(slug => `/academy/${slug}`)];
    const shell = renderToStaticMarkup(createElement(Header)) + renderToStaticMarkup(createElement(Footer, { site: data.site }));
    expect(text(shell)).not.toMatch(retiredVisible);
    for (const route of routes) {
      const html = await renderRoute(route.path);
      expect(text(html), route.path).not.toMatch(retiredVisible);
      expect(JSON.stringify(await generateMetadata(props(route.path))), route.path).not.toMatch(retiredVisible);
      expect(html.match(/<h1\b/g), route.path).toHaveLength(1);
      for (const path of forbiddenPaths) expect(html + shell, route.path).not.toContain(`href="${path}`);
    }
    expect(routes.map(route => route.path)).not.toEqual(expect.arrayContaining(forbiddenPaths));
    const manifest = JSON.parse(await readFile("public/manus-routes.json", "utf8"));
    expect(JSON.stringify(manifest)).not.toMatch(retiredVisible);
    const publishedPaths = new Set(data.articles.filter(article => !article.isSample && article.markdown !== undefined).map(article => `/insights/${article.slug}`));
    // The checked-in route manifest is a static baseline; published articles are dynamic.
    expect(manifest.routes.map((route: { path: string }) => route.path).filter((path: string) => path !== "/insights/:slug").sort()).toEqual(allRoutes(data).map(route => route.path).filter(path => !publishedPaths.has(path)).sort());
  });
  it("renders the three exact FAQ answers identically in visible rows and FAQPage schema", () => {
    const html = renderToStaticMarkup(createElement(ContactFAQSection));
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    expect(schema.mainEntity).toHaveLength(8);
    for (const [question, answer] of updatedFaq) {
      expect(schema.mainEntity.find((item: { name: string }) => item.name === question).acceptedAnswer.text).toBe(answer);
      expect(text(html.slice(0, html.indexOf("<script")))).toContain(answer);
    }
  });
  it("adds only the narrowly scoped three-column, full-height, mobile-stack and title-size cascade", async () => {
    const css = await readFile("app/three-services.css", "utf8");
    expect(css).toContain("grid-template-columns: repeat(3, minmax(0, 1fr));");
    expect(css).toContain("grid-auto-rows: 1fr;");
    expect(css).toContain("height: 100%;");
    expect(css).toContain("font-size: clamp(26px, 2.4vw, 34px);");
    expect(css).toContain("@media (max-width: 767.98px)");
    expect(css).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(css).toContain("padding-bottom: 32px;");
    expect(css).toContain("padding-top: 32px;");
    const layout = await readFile("app/layout.tsx", "utf8");
    const cascade = await readFile("app/website-styles.css", "utf8");
    expect(layout).toContain('import "./website-styles.css";');
    expect(cascade.indexOf('@import "./three-services.css"')).toBeLessThan(cascade.indexOf('@import "./site-images.css"'));
    expect(cascade.indexOf('@import "./site-images.css"')).toBeLessThan(cascade.indexOf('@import "./home-hero-media.css"'));
    const existing = await readFile("app/services-refinement.css", "utf8");
    expect(existing).toContain("margin-top: auto;");
    expect(existing).toContain("align-self: flex-end;");
  });
});

describe("final Preview update: dynamic photo manifest and native fallback renderer", () => {
  it("has descriptive named formats, 80 quality and bounded intrinsic dimensions matching actual encoded WebP/JPEG files", async () => {
    const roles = SITE_IMAGE_ASSETS.map(item => item.role);
    expect(new Set(roles).size).toBe(roles.length);
    expect(roles).not.toContain("technology-risk-advisory");
    for (const item of SITE_IMAGE_ASSETS) {
      expect(item.width, item.role).toBeGreaterThan(0);
      expect(item.height, item.role).toBeGreaterThan(0);
      if (item.kind === "png") continue;
      expect(item.quality, item.role).toBe(80);
      // The selected feature retains its own approved 1920×1280 implementation photo.
      expect(item.width, item.role).toBeLessThanOrEqual(item.role === "leadership-lab" ? 1920 : item.banner ? 2400 : 1600);
      if (item.role === "leadership-lab") expect([item.width, item.height]).toEqual([1920, 1280]);
      for (const [format, url] of [["webp", item.webp], ["jpg", item.jpeg]]) {
        expect(url, item.role).toMatch(new RegExp(`^/images/moyera-london-[a-z0-9-]+\\.${format}$`));
        const bytes = await readFile(`public${url}`);
        expect(createHash("sha256").update(bytes).digest("hex"), url!).toBe((item as SiteImageAsset).outputs[basename(url!)]!.sha256);
        expect(format === "jpg" ? jpegDimensions(bytes) : webpDimensions(bytes), url!).toEqual([item.width, item.height]);
      }
    }
  });
  it("resolves legacy aliases and approved replacements dynamically, strips query strings and supports the shared workshop role override", () => {
    for (const item of SITE_IMAGE_ASSETS) {
      expect(getSiteImage(undefined, item.role)).toBe(item);
      expect(SITE_IMAGES[item.role]).toBe(item);
      for (const url of [item.webp, item.jpeg, item.png]) if (url) expect(getSiteImage(`${url}?v=preview#asset`)).toBe(item);
      for (const url of item.replacementSources) expect(getSiteImage(url)).toBe(item);
    }
    const training = asset("training-development");
    expect(getSiteImage(training.originalSources[0])).toBe(training);
    expect(getSiteImage(training.originalSources[0], "digital-transformation")).toBe(asset("digital-transformation"));
    expect(asset("digital-transformation").alt).not.toMatch(/sticky notes/i);
    expect(getSiteImage("/unknown-photo.jpg")).toBeUndefined();
  });
  it("renders native picture WebP plus JPEG fallback, accessible mapped alt, exact dimensions and lazy/priority policies", () => {
    for (const item of SITE_IMAGE_ASSETS.filter(item => item.kind === "photo")) {
      const html = renderToStaticMarkup(createElement(SiteImage, { src: item.originalSources[0], imageRole: item.role, alt: "Stale legacy alt", width: 1, height: 1, className: "existing-photo", style: { objectPosition: "75% 50%" } }));
      const responsive = deliveredAsset("", item.role);
      expect(html).toContain(`<source type="image/webp" srcSet="${responsive.webpSrcSet}"`);
      const image = attrs(html.match(/<img\b[^>]*>/)![0]);
      expect(image).toMatchObject({ src: responsive.src, srcSet: responsive.jpegSrcSet, alt: responsive.alt, width: String(responsive.width), height: String(responsive.height), loading: "lazy", decoding: "async", class: "existing-photo", "data-site-image": item.role });
      expect(image.style).toContain("object-position:75% 50%");
      expect(image["aria-hidden"]).toBe(item.decorative ? "true" : undefined);
    }
    const first = attrs(renderToStaticMarkup(createElement(SiteImage, { src: asset("insights").webp!, priority: true })).match(/<img\b[^>]*>/)![0]);
    expect(first).toMatchObject({ loading: "eager", fetchPriority: "high" });
    const explicit = attrs(renderToStaticMarkup(createElement(SiteImage, { src: asset("insights").webp!, priority: true, loading: "lazy", fetchPriority: "low" })).match(/<img\b[^>]*>/)![0]);
    // Approved draft: hero/LCP priority wins contradictory lazy/low caller hints.
    expect(explicit).toMatchObject({ loading: "eager", fetchPriority: "high" });
    const decorative = attrs(renderToStaticMarkup(createElement(SiteImage, { src: asset("insights").webp!, decorative: true })).match(/<img\b[^>]*>/)![0]);
    expect(decorative).toMatchObject({ alt: "", "aria-hidden": "true" });
    const unknown = renderToStaticMarkup(createElement(SiteImage, { src: "/unmapped-icon.png", alt: "Unchanged icon", width: 24, height: 24 }));
    expect(unknown).not.toContain("<picture");
    expect(attrs(unknown.match(/<img\b[^>]*>/)![0])).toMatchObject({ src: "/unmapped-icon.png", alt: "Unchanged icon", width: "24", height: "24" });
  });
});

describe("final Preview update: protected implementation boundaries", () => {
  it.each([
    ["app/api/contact/route.ts", "2625991cc08a1106a44d88faa9023c4b77046b0e80da56df4a1061ca6e2c468d"],
    ["app/api/enquiries/route.ts", "32de954a9b79eaf9c8dc5b700158844fecc43345599f5a44871a609e529ba85d"],
    ["lib/contact-enquiry.ts", "82e528a96c7a56700de6d107e5db2989ade36c25fde9b2f142efd0c75a912113"],
    ["lib/contact-faq.ts", "3e2cc0711091c6db2ba9dd3dc62654edac3f496f7bedf87e5b690e28757553f4"],
  ])("preserves the exact protected fingerprint of %s", async (path, expected) => {
    let source = await readFile(path, "utf8");
    if (path === "lib/contact-faq.ts") {
      const approved = "Both. We deliver on-site, remotely or as a mix, in English, with translation support available.";
      expect(source.split(approved)).toHaveLength(2);
      source = source.replace(approved, "Both. We deliver on-site, remotely or as a mix, in English or Portuguese.");
    }
    expect(createHash("sha256").update(source).digest("hex")).toBe(expected);
  });
  it("keeps package specifiers in sync with the pnpm lockfile, including Markdown dependencies", async () => {
    const pkg = JSON.parse(await readFile("package.json", "utf8"));
    const lock = await readFile("pnpm-lock.yaml", "utf8");
    for (const section of ["dependencies", "devDependencies"]) {
      const importer = lock.match(new RegExp(`    ${section}:\\n([\\s\\S]*?)(?=    (?:devDependencies|optionalDependencies):\\n|packages:\\n)`))?.[1];
      expect(importer, section).toBeDefined();
      const rows = [...importer!.matchAll(/^      (?:'([^']+)'|([^:\n]+)):\n        specifier: (.+)\n        version: (.+)$/gm)];
      const specifiers = Object.fromEntries(rows.map(([, quoted, plain, specifier]) => [quoted || plain, specifier.replace(/^'|'$/g, "")]));
      expect(specifiers).toEqual(pkg[section]);
      const packages = lock.split("\npackages:\n")[1]?.split("\nsnapshots:\n")[0];
      expect(packages).toBeDefined();
      for (const [, quoted, plain, , resolved] of rows) {
        const name = quoted || plain;
        const version = resolved.replace(/^'|'$/g, "").split("(")[0];
        expect(version, name).toMatch(/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/);
        const key = name.startsWith("@") ? `'${name}@${version}'` : `${name}@${version}`;
        expect(packages, name).toContain(`  ${key}:`);
      }
    }
    for (const name of ["react-markdown", "mdast-util-from-markdown"]) {
      const version = pkg.dependencies[name];
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
      expect(lock).toContain(`  ${name}@${version}:`);
    }
  });
});
