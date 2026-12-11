import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import sitemap from "../app/sitemap";
import nextConfig from "../next.config";
import { Footer } from "../components/Footer";
import { LegalPolicyPage } from "../components/LegalPolicyPages";
import { PrivacyPage } from "../components/EditorialPages";
import { getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination } from "../lib/routes";
import { COOKIE_INVENTORY, LEGAL_UPDATED_DATE, LEGAL_UPDATED_LABEL } from "../lib/legal-policy";
import { LEGAL_IMAGES } from "../lib/legal-image-data";
import { SEO_SHARE_IMAGE } from "../lib/seo-assets";
import { attributes, cssDeclarations, cssRules, elementWithClass, visibleText } from "./hero-method-media-helpers";
import { expandedStylesheetOrder } from "./stylesheet-order";
import { privacySections, privacyWordSections, privacyWordSource, tableTextRows, wordHtmlText, type WordTable } from "./privacy-policy-word-helpers";
import { APPROVED_COOKIE_DESCRIPTION, APPROVED_COOKIE_SUBTITLE } from "./cookies-policy-amendment-helpers";

// Pure source/SSR/encoded-byte contracts: no browser, forms, network requests,
// tracking changes, or claims of live Google Rich Results validation.
const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
afterEach(() => { navigation.pathname = "/"; vi.unstubAllEnvs(); });
const origin = "https://moyera.com";
const cases = [
  {
    key: "privacy", cookies: false, path: "/privacy-policy", name: "Privacy Policy", breadcrumb: "Privacy Policy",
    title: "Privacy Policy & Your Data Rights | MOYERA London Consulting",
    description: "Privacy Policy explaining how MOYERA collects, uses and protects personal information and your UK GDPR rights. Read the policy or contact us about your data.",
    headline: "Privacy Policy. Your information. Handled with intention.", italic: "Your information. Handled with intention.",
    label: "LEGAL · PRIVACY POLICY",
    subtitle: "How MOYERA London collects, uses and protects personal information when you visit our website or get in touch with us.",
    alt: "Close-up of a laptop keyboard, MOYERA London privacy policy", basename: "moyera-london-privacy-policy-hero", height: 1279,
    sourceHash: "2a3bb787dfb18ed4e48187e0246fdc82fdc406352a0d6b3570db906ebec48b52",
  },
  {
    key: "cookies", cookies: true, path: "/cookies", name: "Cookies Policy", breadcrumb: "Cookies",
    title: "Cookies Policy & Your Choices | MOYERA London Consulting",
    description: "Cookies Policy explaining the Google analytics and advertising cookies MOYERA uses only with your consent, and how to change your cookie choice at any time.",
    headline: "Cookies Policy. Privacy without unnecessary tracking.", italic: "Privacy without unnecessary tracking.",
    label: "LEGAL · COOKIES",
    subtitle: APPROVED_COOKIE_SUBTITLE,
    alt: "Computer workstation in a server room, MOYERA London cookies policy", basename: "moyera-london-cookies-policy-hero", height: 1277,
    sourceHash: "8df583a997ed65efc35699b9d9226a55a2dd5460c51a4d505d697992fdcdb7c3",
  },
] as const;
function props(path: string, searchParams: Record<string, string | string[]> = {}) {
  return { params: Promise.resolve({ slug: path.split("/").filter(Boolean) }), searchParams: Promise.resolve(searchParams) };
}
let data: Content;
let css: string;
const pages: Record<string, string> = {};
beforeAll(async () => {
  [data, css] = await Promise.all([getContent(), readFile("app/legal-policy.css", "utf8")]);
  for (const page of cases) {
    navigation.pathname = page.path;
    pages[page.key] = renderToStaticMarkup(await Page(props(page.path)));
  }
  navigation.pathname = "/";
});

function encodedDimensions(bytes: Buffer, format: "avif" | "webp" | "jpg"): [number, number] {
  if (format === "avif") {
    expect(bytes.toString("ascii", 4, 8)).toBe("ftyp");
    expect(bytes.toString("ascii", 8, 12)).toBe("avif");
    const offset = bytes.indexOf(Buffer.from("ispe"));
    expect(offset).toBeGreaterThan(0);
    return [bytes.readUInt32BE(offset + 8), bytes.readUInt32BE(offset + 12)];
  }
  if (format === "jpg") {
    expect(bytes.subarray(0, 2).toString("hex")).toBe("ffd8");
    for (let offset = 2; offset + 8 < bytes.length;) {
      if (bytes[offset++] !== 0xff) continue;
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xd8 || marker === 0xd9) continue;
      const length = bytes.readUInt16BE(offset);
      if ([0xc0, 0xc1, 0xc2].includes(marker)) return [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)];
      offset += length;
    }
  } else {
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    for (let offset = 12; offset + 8 < bytes.length;) {
      const type = bytes.toString("ascii", offset, offset + 4);
      const length = bytes.readUInt32LE(offset + 4);
      const start = offset + 8;
      if (type === "VP8X") return [1 + bytes.readUIntLE(start + 4, 3), 1 + bytes.readUIntLE(start + 7, 3)];
      if (type === "VP8 ") return [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff];
      if (type === "VP8L") {
        const packed = bytes.readUInt32LE(start + 1);
        return [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1];
      }
      offset = start + length + length % 2;
    }
  }
  throw new Error(`Missing encoded ${format} dimensions`);
}
function mediaLayer(query: string): string {
  const start = css.indexOf(`@media ${query}`);
  expect(start, query).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", start);
  let depth = 1;
  for (let index = open + 1; index < css.length; index++) {
    if (css[index] === "{") depth++;
    if (css[index] === "}" && --depth === 0) return css.slice(open + 1, index);
  }
  throw new Error(`Unclosed legal CSS media query ${query}`);
}

 describe("brief 17: complete legal heroes and privacy content", () => {
  it("retains all thirteen source-numbered privacy sections with visible wording and real anchor targets", () => {
    const sections = privacySections(pages.privacy);
    expect(sections).toHaveLength(13);
    expect(pages.privacy).not.toMatch(/Policy text to follow|legal-policy-placeholder/);
    privacyWordSections.forEach(({ title, number }, index) => {
      const section = sections[index];
      const id = attributes(section.slice(0, section.indexOf(">") + 1)).id;
      expect(id).toBeTruthy();
      expect(attributes(section.slice(0, section.indexOf(">") + 1))).toMatchObject({ id, "aria-labelledby": `${id}-heading` });
      expect(visibleText(section.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)![1])).toBe(privacyWordSource.headings[index]);
      expect(section).toMatch(/<(?:p|li)\b/);
      expect(section).not.toMatch(/\b(?:hidden|aria-hidden)="(?:true|)"/);
    });
  });
  it("retains four method-icon glance cards and replaces obsolete privacy templates with the approved basis, rights and complaints wording", () => {
    const html = pages.privacy;
    const glance = elementWithClass(html, "div", "legal-glance-grid");
    expect([...glance.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/g)].map(match => visibleText(match[1]))).toEqual([
      "How we collect data", "Cookies only with consent", "Never sold or rented", "Your rights",
    ]);
    expect(glance.match(/class="legal-glance-icon"/g)).toHaveLength(4);
    expect(glance.match(/class="method-icon"/g)).toHaveLength(4);
    const basis = elementWithClass(html, "table", "legal-basis-table");
    const sourceBasis = privacyWordSource.blocks.filter((block): block is WordTable => block.type === "table")[1];
    const rows = [...basis.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(row => [...row[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(cell => wordHtmlText(cell[2])));
    expect(rows).toEqual(tableTextRows(sourceBasis));
    const sections = privacySections(html);
    const rights = sections[11];
    for (const block of privacyWordSections[11].blocks) if (block.type === "paragraph") expect(wordHtmlText(rights)).toContain(block.text.trim());
    const complaints = sections[12];
    expect(wordHtmlText(complaints)).toContain("Please contact us first so we can try to resolve your concern. You also have the right to complain to the Information Commissioner's Office (ICO) at ico.org.uk or on 0303 123 1113.");
    expect(visibleText(complaints)).not.toContain("acknowledge your complaint within 30 days");
    expect(complaints).toContain('href="https://ico.org.uk/"');
    expect(complaints).toContain('href="tel:03031231113"');
  });
  it("provides complete desktop and native collapsible mobile anchor menus with current-location feedback", async () => {
    const index = elementWithClass(pages.privacy, "aside", "legal-policy-index");
    const ids = privacySections(pages.privacy).map(section => attributes(section.slice(0, section.indexOf(">") + 1)).id);
    for (const [tag, className] of [["nav", "legal-index-desktop"], ["details", "legal-index-mobile"]]) {
      const menu = elementWithClass(index, tag, className);
      expect([...menu.matchAll(/<a\b[^>]*class="legal-index-link"[^>]*>/g)].map(match => attributes(match[0]).href)).toEqual(ids.map(id => `#${id}`));
      expect(menu).toContain('href="#who-we-are" aria-current="location"');
      expect(menu).toContain('href="/cookies"');
      if (tag === "details") expect(menu).toContain("<summary><span>On this page</span>");
    }
    const source = await readFile("components/LegalPageIndex.tsx", "utf8");
    expect(source).toContain('"use client";');
    expect(source).toContain("IntersectionObserver");
    expect(source).toContain('window.addEventListener("hashchange"');
    expect(source).toContain('event.key === "Escape"');
    expect(source).toContain("summaryRef.current?.focus");
  });
});

 describe("brief 17: audited cookie inventory and contact/cross-policy links", () => {
  it("lists the consent record and Google cookies, with Google cookies only on acceptance (Dec 2026)", () => {
    expect(COOKIE_INVENTORY.map(cookie => cookie.name)).toEqual(["moyera-cookie-consent", "_ga, _ga_*", "_gcl_au and other Google Ads cookies"]);
    const table = elementWithClass(pages.cookies, "table", "legal-cookies-table");
    expect([...table.matchAll(/<th\b[^>]*>([^<]*)<\/th>/g)].map(match => match[1])).toEqual(["NAME", "PURPOSE", "SET BY", "EXPIRES"]);
    expect(pages.cookies).not.toMatch(/Cookies text to follow|legal-policy-placeholder/);
    const cards = elementWithClass(pages.cookies, "div", "legal-cookie-card-grid");
    expect([...cards.matchAll(/<h3\b[^>]*>([^<]*)<\/h3>/g)].map(match => match[1])).toEqual(["Strictly necessary", "Analytics", "Marketing"]);
    expect([...cards.matchAll(/class="legal-cookie-status[^\"]*">([^<]*)<\/span>/g)].map(match => match[1])).toEqual(["ALWAYS ON", "ONLY IF YOU ACCEPT", "ONLY IF YOU ACCEPT"]);
    const text = visibleText(pages.cookies);
    expect(text).toContain("Their cookies stay off unless you choose");
    expect(text).not.toMatch(/Google Analytics is planned|not currently enabled|No advertising pixels/i);
    expect(pages.cookies).toContain("Cookie settings");
  });
  it("uses the four official browser-help destinations with safe new-tab attributes", () => {
    const links = elementWithClass(pages.cookies, "div", "legal-browser-links");
    const actual = [...links.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)];
    expect(actual.map(match => [visibleText(match[0]), attributes(match[0]).href])).toEqual([
      ["Google Chrome", "https://support.google.com/chrome/answer/95647?hl=en&co=GENIE.Platform%3DDesktop"],
      ["Safari", "https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac"],
      ["Mozilla Firefox", "https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox"],
      ["Microsoft Edge", "https://support.microsoft.com/en-us/edge/manage-cookies-in-microsoft-edge-view-allow-block-delete-and-use"],
    ]);
    for (const match of actual) expect(attributes(match[0])).toMatchObject({ target: "_blank", rel: "noopener noreferrer" });
  });
  it.each(cases)("retains the mail contact panel and canonical cross-policy destination at $path", page => {
    const html = pages[page.key];
    const panel = elementWithClass(html, "section", "legal-contact-panel");
    expect(panel).toContain('href="mailto:info@moyera.com">EMAIL INFO@MOYERA.COM</a>');
    expect(visibleText(panel)).toContain(page.cookies ? "QUESTIONS Anything else you would like to know?" : "YOUR DATA Questions about your information?");
    if (page.cookies) expect(panel).toContain('href="/privacy-policy"');
    else {
      expect(elementWithClass(html, "aside", "legal-policy-index")).toContain('href="/cookies"');
      expect(visibleText(panel)).not.toContain("always within one month");
      expect(visibleText(panel)).toContain("We may extend this by up to two further months for complex or numerous requests");
    }
    expect(html).not.toMatch(/<form\b|<header\b|<footer\b/);
    navigation.pathname = page.path;
    const footer = renderToStaticMarkup(createElement(Footer, { site: data.site }));
    const legal = footer.match(/<nav aria-labelledby="footer-legal-heading">([\s\S]*?)<\/nav>/)![1];
    const links = [...legal.matchAll(/<a\b[^>]*>([^<]*)<\/a>/g)];
    expect(links.map(match => [attributes(match[0]).href, match[1]])).toEqual([["/privacy-policy", "Privacy Policy"], ["/cookies", "Cookies"]]);
    expect(links.filter(match => attributes(match[0])["aria-current"] === "page").map(match => attributes(match[0]).href)).toEqual([page.path]);
  });
});

 describe("brief 17: exact canonical metadata, schema and sitemap", () => {
  it("keeps /privacy consent links functional with explicit 301 aliases, query preservation and no legacy sitemap entry", async () => {
    const redirects = await nextConfig.redirects!();
    for (const path of ["/privacy", "/london/privacy", "/london/privacy-policy"]) {
      expect(redirects).toContainEqual({ source: path, destination: "/privacy-policy", statusCode: 301 });
      expect(legacyDestination(path, data)).toBe("/privacy-policy");
      await expect(Page(props(path, { tag: ["one", "two words"], blank: "" }))).rejects.toThrow("PERMANENT_REDIRECT:/privacy-policy?tag=one&tag=two+words&blank=");
    }
    expect(allRoutes(data).filter(route => route.path === "/privacy-policy")).toHaveLength(1);
    expect(allRoutes(data).some(route => route.path === "/privacy")).toBe(false);
    expect((await sitemap()).some(entry => entry.url === `${origin}/privacy`)).toBe(false);
    for (const file of ["components/ContactEnquiryForm.tsx", "components/EnquiryForm.tsx"]) {
      expect(await readFile(file, "utf8"), file).toContain('href="/privacy"');
    }
  });
});

 describe("brief 17: image provenance, dimensions and priority", () => {
  it.each(cases)("delivers the exact uploaded $key filename as quality-80 WebP and JPEG at 768/1280/1920", async page => {
    const manifest = JSON.parse(await readFile("docs/legal-image-manifest.json", "utf8")) as Array<{
      basename: string; sourceSha256: string; sourceWidth: number; sourceHeight: number; quality: number;
      variants: Array<{ width: number; height: number; webp: string; jpg: string; webpBytes: number; jpgBytes: number }>;
    }>;
    expect(manifest).toHaveLength(2);
    const record = manifest.find(item => item.basename === page.basename)!;
    expect(record).toMatchObject({ sourceSha256: page.sourceHash, sourceWidth: 1920, sourceHeight: page.height, quality: 80 });
    expect(record.variants.map(variant => variant.width)).toEqual([768, 1280, 1920]);
    const approved = LEGAL_IMAGES[page.key];
    expect(approved).toMatchObject({ width: 1920, height: page.height, alt: page.alt, title: `MOYERA London Consulting – ${page.alt}`, role: `legal-${page.key}` });
    // Preserve the three independent original fallback records exactly, while
    // validating the approved responsive AVIF/WebP/JPEG expansion separately.
    expect(approved.variants.filter(variant => [768, 1280, 1920].includes(variant.width)).map(({ width, height, webp, jpg, webpBytes, jpgBytes }) => ({ width, height, webp, jpg, webpBytes, jpgBytes }))).toEqual(record.variants);
    expect(approved.variants.map(variant => variant.width)).toEqual([320, 400, 480, 640, 768, 800, 900, 1024, 1200, 1280, 1600, 1920]);
    for (const variant of approved.variants) for (const format of ["avif", "webp", "jpg"] as const) {
      const url = variant[format];
      const bytes = await readFile(`public${url}`);
      expect(bytes.length, url).toBe(variant[`${format}Bytes`]);
      expect(encodedDimensions(bytes, format), url).toEqual([variant.width, variant.height]);
      const digest = url.match(/-([a-f0-9]{12})\.(?:avif|webp|jpg)$/)?.[1];
      if (digest) expect(createHash("sha256").update(bytes).digest("hex").slice(0, 12), url).toBe(digest);
    }
    for (const variant of record.variants) {
      for (const format of ["webp", "jpg"] as const) {
        const suffix = variant.width === 1920 ? "" : `-${variant.width}`;
        expect(variant[format]).toBe(`/images/legal/${page.basename}${suffix}.${format}`);
        const bytes = await readFile(`public${variant[format]}`);
        expect(bytes.length).toBe(variant[`${format}Bytes`]);
        expect(encodedDimensions(bytes, format)).toEqual([variant.width, variant.height]);
        if (format === "webp") expect(bytes.length).toBeLessThan(200_000);
      }
    }
    const html = pages[page.key];
    const hero = elementWithClass(html, "section", "legal-hero");
    const image = attributes(hero.match(/<img\b[^>]*class="legal-hero-photo"[^>]*>/)![0]);
    expect(image).toMatchObject({ alt: page.alt, width: "1920", height: String(page.height), loading: "eager", fetchPriority: "high", sizes: "100vw", src: record.variants[2].jpg });
    expect(image.srcSet).toBe(approved.variants.map(variant => `${variant.jpg} ${variant.width}w`).join(", "));
    const sources = [...hero.matchAll(/<source\b[^>]*>/g)].map(match => attributes(match[0]));
    expect(sources).toEqual(["avif", "webp"].map(format => ({ type: `image/${format}`, sizes: "100vw", srcSet: approved.variants.map(variant => `${variant[format as "avif" | "webp"]} ${variant.width}w`).join(", ") })));
    const preloads = [...html.matchAll(/<link\b[^>]*>/g)].map(match => attributes(match[0])).filter(link => link.rel === "preload" && link.as === "image");
    expect(preloads).toHaveLength(1);
    expect(preloads[0]).toMatchObject({ type: "image/avif", href: approved.variants[0].avif, imageSrcSet: sources[0].srcSet, imageSizes: "100vw", fetchPriority: "high" });
  });
});

 describe("brief 17: responsive legal CSS stays scoped and content stays visible", () => {
  it("imports only component-owned legal styling and scopes every selector to the legal body or explicit Footer current link", async () => {
    const order = expandedStylesheetOrder();
    expect(order).not.toContain("./legal-policy.css");
    expect(await readFile("components/LegalHero.tsx", "utf8")).toContain('import "../app/legal-policy.css";');
    const rules = cssRules(css);
    expect(rules.length).toBeGreaterThan(50);
    for (const rule of rules) for (const selector of rule.selectors) {
      expect(selector).toMatch(/\.legal-policy-page\b|\.footer-london[\s\S]*nav\[aria-labelledby="footer-legal-heading"\][\s\S]*a\[aria-current="page"\]/);
      if (rule.declarations.display === "none") expect(selector).toMatch(/legal-index-mobile|legal-index-desktop|details-marker/);
      if (rule.declarations.visibility) expect(rule.declarations.visibility).not.toBe("hidden");
      if (rule.declarations.opacity) expect(rule.declarations.opacity).not.toBe("0");
      if (rule.declarations["clip-path"] || rule.declarations.clip) expect(selector).toMatch(/legal-visually-hidden|legal-policy-table thead/);
    }
    expect(cssDeclarations(css.split("@media")[0], ".legal-policy-page")).toMatchObject({ "font-size": "16px" });
  });
  it("uses desktop 4/3-column grids and sticky anchors, tablet two-column grids and a nonsticky native dropdown", () => {
    const desktop = css.split("@media")[0];
    expect(cssDeclarations(desktop, ".legal-policy-page .legal-glance-grid")["grid-template-columns"]).toBe("repeat(4, minmax(0, 1fr))");
    for (const grid of ["legal-rights-grid", "legal-cookie-card-grid"]) expect(cssDeclarations(desktop, `.legal-policy-page .${grid}`)["grid-template-columns"]).toBe("repeat(3, minmax(0, 1fr))");
    expect(cssDeclarations(desktop, ".legal-policy-page .legal-policy-index").position).toBe("sticky");
    const tablet = mediaLayer("(max-width: 1024px)");
    for (const grid of ["legal-glance-grid", "legal-rights-grid", "legal-cookie-card-grid"]) expect(cssDeclarations(tablet, `.legal-policy-page .${grid}`)["grid-template-columns"]).toBe("repeat(2, minmax(0, 1fr))");
    expect(cssDeclarations(tablet, ".legal-policy-page .legal-policy-index").position).toBe("static");
    expect(cssDeclarations(tablet, ".legal-policy-page .legal-index-mobile").display).toBe("block");
    expect(cssDeclarations(tablet, ".legal-policy-page .legal-index-desktop").display).toBe("none");
  });
  it("stacks mobile cards and contact buttons, preserves table-cell labels and provides at least 44px controls", () => {
    const mobile = mediaLayer("(max-width: 767px)");
    for (const grid of ["legal-glance-grid", "legal-rights-grid", "legal-cookie-card-grid", "legal-contact-panel"]) expect(cssDeclarations(mobile, `.legal-policy-page .${grid}`)["grid-template-columns"]).toBe("minmax(0, 1fr)");
    expect(cssDeclarations(mobile, ".legal-policy-page .legal-email-button").width).toBe("100%");
    expect(cssDeclarations(mobile, ".legal-policy-page .legal-policy-table tbody tr").display).toBe("block");
    expect(cssDeclarations(mobile, ".legal-policy-page .legal-policy-table td::before").content).toBe("attr(data-label)");
    for (const page of cases) {
      for (const cell of pages[page.key].matchAll(/<td\b[^>]*>/g)) {
        // The original Word company-details table has a deliberately blank
        // value-column header. Retain it exactly; Cookies labels stay nonempty.
        expect(attributes(cell[0])).toHaveProperty("data-label");
        if (page.cookies) expect(attributes(cell[0])["data-label"]).toBeTruthy();
      }
    }
    const desktop = css.split("@media")[0];
    for (const control of ["legal-index-link", "legal-index-policy-link", "legal-browser-button", "legal-email-button", "legal-contact-policy-link"]) expect(parseFloat(cssDeclarations(desktop, `.legal-policy-page .${control}`)["min-height"])).toBeGreaterThanOrEqual(44);
    expect(parseFloat(cssDeclarations(mediaLayer("(max-width: 1024px)"), ".legal-policy-page .legal-index-mobile summary")["min-height"])).toBeGreaterThanOrEqual(44);
    expect(css).toMatch(/\.legal-hero-title[\s\S]*?font-size:\s*40px/);
    expect(css).toMatch(/rgba\(78,\s*53,\s*84,\s*0?\.92\)/);
    expect(css).toMatch(/rgba\(78,\s*53,\s*84,\s*0?\.6(?:0)?\)/);
    expect(css).toContain(".legal-hero-frame");
  });
});
