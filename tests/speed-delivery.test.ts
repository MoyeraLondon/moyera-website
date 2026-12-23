import { sourceBeforeApprovedRelease, approvedReleaseBaselineHash } from "./release-source-helpers";
import { releaseImplementationCopy, releaseProgrammeHref, releaseProgrammeSectionIds } from "./release-implementation-helpers";
import { IMPLEMENTATION_TEST_PATH, snapshotWithImplementation, sourceBeforeImplementation } from "./content20-migration-helpers";
import { sourceBeforePdfInsight, PDF_ARTICLE_PATH, insightsSnapshotWithPdfAddition } from "./pdf-insight-migration-helpers";
import { SEO_SERVICE_PATHS, SEO_ARTICLE_PATHS, SEO_ORIGIN, canonicalFixtureLink, speedMarkupBeforeSeo } from "./seo-migration-helpers";
import { legalFixtureRoute } from "./legal-policy-migration-helpers";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page from "../app/[[...slug]]/page";
import RootLayout from "../app/layout";
import nextConfig from "../next.config";
import { Header } from "../components/Header";
import { Wordmark } from "../components/Brand";
import { SiteImage } from "../components/SiteImage";
import { InsightsCatalogue } from "../components/InsightsNotebook";
import { getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination } from "../lib/routes";
import { IMAGE_DELIVERY_ASSETS } from "../lib/image-delivery-data";
import { getImageDelivery, imageDelivery, imageDeliverySizes, imageVariantUrl } from "../lib/image-delivery";
import { MAIN_LATIN_FONT_URL } from "../lib/font-delivery";
import { attributes, visibleText } from "./hero-method-media-helpers";
import { expandedStylesheetOrder } from "./stylesheet-order";
import pdfRecord from "./fixtures/pdf-insight-record-approved.json";
import pdfBoundaries from "./fixtures/pdf-insight-boundaries-before.json";
import implementation from "./fixtures/implementation-feature-9e0cacc.json";

// Native SSR, source and encoded-byte contracts only; no network/browser/provider changes.
const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
const protectedFiles: Record<string, string> = JSON.parse(readFileSync("tests/fixtures/speed-protected-baseline.json", "utf8"));
const pagesBefore: Record<string, { text: string; links: string[] }> = JSON.parse(readFileSync("tests/fixtures/speed-latest-pages-before.json", "utf8"));
const legalPages: Record<string, { text: string; links: string[] }> = JSON.parse(readFileSync("tests/fixtures/legal-policy-content.json", "utf8"));
const manifest = JSON.parse(readFileSync("docs/responsive-image-manifest.json", "utf8")) as {
  quality: number;
  assets: Array<{ role: string; sourceFile: string; sourceSha256: string; sourceWidth: number; sourceHeight: number; quality: number | null; maxWidth: number; outputs: Record<string, { width: number; height: number; format: string; bytes: number; sha256: string }> }>;
};
// These two supplied uploads are outside this worktree, so three roles have
// output-only provenance in this scoped run. Pin their recorded identity and
// dimensions independently, and check every encoded derivative against the
// independently pinned latest manifest; never extend this to another source.
const externalUploadSources: Record<string, { sourceFile: string; sourceSha256: string; sourceWidth: number; sourceHeight: number }> = {
  insights: { sourceFile: "/home/ubuntu/upload/pexels-sora-shimazaki-5668762.webp", sourceSha256: "d7869cba039112f783f9eff8071fa025a58216ff04f2d93eecbe64d7f4b5d0e2", sourceWidth: 2048, sourceHeight: 1365 },
  "insights-ai-governance": { sourceFile: "/home/ubuntu/upload/pexels-sora-shimazaki-5668762.webp", sourceSha256: "d7869cba039112f783f9eff8071fa025a58216ff04f2d93eecbe64d7f4b5d0e2", sourceWidth: 2048, sourceHeight: 1365 },
  founder: { sourceFile: "/home/ubuntu/upload/ChatGPTImageNov17,2026at02_01_51PM.png", sourceSha256: "06d9ae1acb61b7c63f111bee814e6a16331649d7dba54e62f7a1aaf64286a7e7", sourceWidth: 1536, sourceHeight: 1024 },
};
const hash = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest("hex");
const imageAttrs = (html: string) => [...html.matchAll(/<img\b[^>]*>/g)].map(match => attributes(match[0]));
const candidates = (srcSet: string) => srcSet.split(", ").map(candidate => {
  const match = candidate.match(/^(\S+) (\d+)w$/);
  expect(match, candidate).not.toBeNull();
  return { url: match![1], width: Number(match![2]) };
});
function dimensions(bytes: Buffer, format: string) {
  if (format === "AVIF") {
    expect(bytes.toString("ascii", 4, 8)).toBe("ftyp");
    expect(bytes.toString("ascii", 8, 12)).toBe("avif");
    const ispe = bytes.indexOf(Buffer.from("ispe"));
    expect(ispe).toBeGreaterThan(0);
    return [bytes.readUInt32BE(ispe + 8), bytes.readUInt32BE(ispe + 12)];
  }
  if (format === "PNG") {
    expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  }
  if (format === "JPEG") {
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
  } else {
    expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    for (let offset = 12; offset + 8 < bytes.length;) {
      const type = bytes.toString("ascii", offset, offset + 4);
      const length = bytes.readUInt32LE(offset + 4);
      const start = offset + 8;
      if (type === "VP8X") return [1 + bytes.readUIntLE(start + 4, 3), 1 + bytes.readUIntLE(start + 7, 3)];
      if (type === "VP8 ") return [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff];
      if (type === "VP8L") { const packed = bytes.readUInt32LE(start + 1); return [(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1]; }
      offset = start + length + length % 2;
    }
  }
  throw new Error(`No ${format} dimensions`);
}
let data: Content;
type CmsRecord = { slug: string; title: string; category: string; summary: string; author: string; date: string; body: string };
let cmsRecords: CmsRecord[];
beforeAll(async () => {
  data = await getContent();
  // Expectations come from published files, not the application's loaded article objects.
  const directory = "content/insights-published";
  const names = (await readdir(directory)).filter(name => /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(name)).sort();
  cmsRecords = await Promise.all(names.map(async name => ({
    ...JSON.parse(await readFile(`${directory}/${name}`, "utf8")), slug: name.slice(0, -5),
  })));
});

function replaceOnce(text: string, from: string, to: string) {
  expect(text.split(from), `Bounded CMS fixture transformation: ${from}`).toHaveLength(2);
  return text.replace(from, to);
}
function withCmsChanges(expected: { text: string; links: string[] }, path: string, records = cmsRecords) {
  let { text, links } = { text: expected.text, links: [...expected.links] };
  if (path === "/contact") {
    text = replaceOnce(text, "SEND ENQUIRY QUESTIONS", "SEND ENQUIRY The form requires JavaScript. Please email info@moyera.com directly. QUESTIONS");
    const privacy = links.indexOf("/privacy");
    expect(privacy).toBeGreaterThanOrEqual(0);
    links.splice(privacy + 1, 0, "mailto:info@moyera.com");
  }
  if (path === "/insights") {
    // Once a published article exists the CMS intentionally hides sample cards.
    // Replace just the full PDF + two historical sample listing, preserving the
    // surrounding page snapshot and independently deriving published entries.
    const sampleText = pdfBoundaries.articles.map(a => `${a.category} ${a.title} ${a.excerpt} ${a.date} · ${a.readingTime}`).join(" ");
    const pdfFeature = `FEATURED · ${pdfRecord.category} ${pdfRecord.title} ${pdfRecord.excerpt} ${pdfRecord.author} · ${pdfRecord.date} · ${pdfRecord.readingTime} READ ARTICLE Latest perspectives.`;
    const published = [
      { slug: pdfRecord.slug, category: pdfRecord.category, title: pdfRecord.title, summary: pdfRecord.excerpt, author: pdfRecord.author, date: pdfRecord.date, reading: pdfRecord.readingTime },
      ...records.map(a => ({ ...a, date: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${a.date}T00:00:00.000Z`)), reading: `${Math.max(1, Math.ceil(a.body.trim().split(/\s+/).length / 200))} min read` })),
    ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const [featured, ...latest] = published;
    const feature = `FEATURED · ${featured.category} ${featured.title} ${featured.summary} ${featured.author} · ${featured.date} · ${featured.reading} READ ARTICLE Latest perspectives.`;
    const cards = latest.length ? latest.map(a => `${a.category} ${a.title} ${a.summary} ${a.date} · ${a.reading}`).join(" ") : "No other perspectives in this topic yet.";
    text = replaceOnce(text, `${pdfFeature} ${sampleText}`, `${feature} ${cards}`);
    const sampleLinks = pdfBoundaries.articles.map(a => `/insights/${a.slug}`);
    const first = links.indexOf(PDF_ARTICLE_PATH);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(links.slice(first, first + 3)).toEqual([PDF_ARTICLE_PATH, ...sampleLinks]);
    links.splice(first, 3, ...published.map(a => `/insights/${a.slug}`));
  }
  return { text, links };
}

// Exact owner-approved draft edits applied to historical whole-page expectations.
// Original paragraphs/tables/approval fixtures remain byte-for-byte.
const reviewedBrochures: Record<string, string> = {
  "/manus-storage/digital-project-product-ai-leadership_f9ac46ae.pdf": "/brochures/MOYERA-Digital-Project-Product-AI-Leadership-b04c5748c8f8.pdf",
  "/manus-storage/digital-workflow-pilot_0f9774cc.pdf": "/brochures/MOYERA-Digital-Workflow-Pilot-57dfb494f16d.pdf",
  "/manus-storage/ai-governance-readiness-review_e78be69a.pdf": "/brochures/MOYERA-AI-Governance-Readiness-Review-6a212594195b.pdf",
};
function reviewedLink(href: string) {
  const canonical = canonicalFixtureLink(href);
  if (reviewedBrochures[canonical]) return reviewedBrochures[canonical];
  if (canonical === IMPLEMENTATION_TEST_PATH) return releaseProgrammeHref("leadership-lab");
  if (canonical.startsWith("/services#")) {
    const id = canonical.slice("/services#".length);
    return id === "programmes" ? "/what-we-do#programmes" : releaseProgrammeHref(id);
  }
  if (canonical.startsWith("#") && releaseProgrammeSectionIds[canonical.slice(1)]) return `#${releaseProgrammeSectionIds[canonical.slice(1)]}`;
  return canonical.replace(/^\/services(?=\/|$)/, "/what-we-do");
}
function withReviewedDraftChanges(expected: { text: string; links: string[] }, path: string) {
  let text = expected.text;
  const links = expected.links.map(reviewedLink);
  if (path === "/") {
    text = replaceOnce(text, "Starts with understanding.", "Starts with governance.");
    text = replaceOnce(text, implementation.durationLabel, "12–28 weeks");
    text = replaceOnce(text, implementation.cardDescription, releaseImplementationCopy.cardDescription);
  }
  if (path === "/what-we-do") {
    text = replaceOnce(text, "Our Services.", "What We Do.");
    text = replaceOnce(text, "Book a discovery session Services Flagship Programmes", "Book a discovery session What We Do Flagship Programmes");
    const old = `${implementation.category} ${implementation.durationLabel} ${implementation.title} ${implementation.services.subtitle} The challenge ${implementation.services.challenge.join(" ")} What you get ${implementation.services.deliverables.join(" ")} Duration ${implementation.services.engagement.duration} Format ${implementation.services.engagement.format} Fee ${implementation.services.engagement.fee} Book a discovery session Learn more`;
    const current = `${implementation.category} 12–28 weeks ${implementation.title} ${releaseImplementationCopy.services.subtitle} The challenge ${releaseImplementationCopy.services.challenge.join(" ")} What you get ${releaseImplementationCopy.services.deliverables.join(" ")} Duration ${releaseImplementationCopy.services.engagement.duration} Format ${releaseImplementationCopy.services.engagement.format} Fee ${releaseImplementationCopy.services.engagement.fee} Book a discovery session Download Brochure`;
    text = replaceOnce(text, old, current);
    text = replaceOnce(text, `${implementation.title} ${implementation.cardDescription} 12–24 weeks · typical engagement`, `${implementation.title.toUpperCase()} ${releaseImplementationCopy.cardDescription} 12–28 weeks`);
    // Four genuine brochure actions remain in the same programme order. Draft also adds the implementation H2 section anchor.
    const actions = links.reduce<number[]>((indices, href, index) => { if (href === releaseProgrammeHref("leadership-lab")) indices.push(index); return indices; }, []);
    expect(actions).toHaveLength(3);
    links[actions[1]] = "/brochures/MOYERA-Project-Implementation-Change-Adoption-e533264f0836.pdf";
    links[actions[0]] = "#project-implementation-change-adoption";
    expect(links[actions[1] - 1]).toBe("/contact");
    links.splice(actions[1] - 1, 0, releaseProgrammeHref("leadership-lab"));
  }
  if (path === "/about") {
    text = replaceOnce(text, "A New Era of Understanding.", "A New Era of Governance.");
    text = replaceOnce(text, "From strategy and AI adoption to project delivery and training,", "MOYERA London Consulting is a London-based governance and change consultancy delivering AI governance, digital transformation, training and implementation programmes, primarily across Angola and Africa. From strategy and AI adoption to project delivery and training,");
  }
  if (path === "/our-story") {
    text = replaceOnce(text, "Rooted in understanding.", "Our Story. Rooted in understanding.");
    text = replaceOnce(text, "Founder photograph to be supplied ", "");
  }
  if (path === "/academy") text = replaceOnce(text, "Knowledge in action.", "MOYERA Academy. Knowledge in action.");
  if (path === "/insights") text = replaceOnce(text, "A different point of view.", "Insights. A different point of view.");
  if (path === "/contact") text = replaceOnce(text, "Let's talk.", "Contact MOYERA. Let's talk.");
  if (path === "/privacy-policy") text = replaceOnce(text, "Your information. Handled with intention.", "Privacy Policy . Your information. Handled with intention.");
  if (path === "/cookies") text = replaceOnce(text, "Privacy, without unnecessary tracking.", "Cookies Policy . Privacy without unnecessary tracking.");
  if (path === "/training-development") text = replaceOnce(text, "Training & Development Build capability that lasts.", "Training & Development for AI Leadership Build capability that lasts.");
  if (path === "/ai-strategy-governance") text = replaceOnce(text, "AI Strategy & Governance Adopt AI with clarity and confidence.", "AI Strategy & Governance Consulting Adopt AI with clarity and confidence.");
  if (path === "/contact" || path === "/what-we-do") {
    const count = path === "/contact" ? 1 : 4;
    expect(text.split("English or Portuguese"), `${path}: approved language substitutions`).toHaveLength(count + 1);
    text = text.replaceAll("English or Portuguese", "English, with translation support available");
  }
  return { text, links };
}
const reviewedRelated: Record<string, Array<[string, string]>> = {
  "/what-we-do": [["/training-development", "Training & Development"], ["/digital-transformation-implementation", "Digital Transformation & Implementation"], ["/digital-transformation-implementation", "Digital Transformation & Implementation"], ["/ai-strategy-governance", "AI Strategy & Governance"]],
  "/training-development": [[releaseProgrammeHref("digital-leadership"), "Digital Project, Product & AI Leadership"]],
  "/digital-transformation-implementation": [[releaseProgrammeHref("workflow-pilot"), "Digital Workflow Pilot"], [releaseProgrammeHref("leadership-lab"), "Project Implementation & Change Adoption"]],
  "/ai-strategy-governance": [[releaseProgrammeHref("ai-governance-review"), "AI Governance & Readiness Review"]],
  [SEO_ARTICLE_PATHS["ai-governance-before-adoption-public-sector"]]: [["/ai-strategy-governance", "AI Strategy & Governance"]],
  [SEO_ARTICLE_PATHS["change-adoption-underfunded-tech-rollout"]]: [["/digital-transformation-implementation", "Digital Transformation & Implementation"]],
};
const reviewedSummaries: Record<string, string> = {
  "/training-development": "MOYERA designs practical AI leadership training and development for leaders, managers and teams who need to work differently with confidence. Through workshops, programmes or organisation-shaped training, participants build applied knowledge, usable frameworks and capability that supports sustainable adoption.",
  "/digital-transformation-implementation": "MOYERA helps public institutions, enterprises and growing businesses understand their digital capabilities, prioritise opportunities and deliver practical transformation programmes. You leave with a shared view of readiness, a sequenced roadmap, clear responsibilities and adoption considerations.",
  "/ai-strategy-governance": "AI governance consulting for leaders and institutions assessing AI readiness, setting adoption priorities and establishing practical oversight. MOYERA connects strategy, responsible AI, risk, workforce enablement and change so organisations can move from questions to considered action.",
};
function markupBeforeReviewedDraft(html: string, path: string) {
  let normalized = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  normalized = normalized.replace(/<h2 class="seo-section-heading">[^<]*<\/h2>/g, "");
  const breadcrumbs = normalized.match(/<nav\b[^>]*class="seo-breadcrumbs wrap"[\s\S]*?<\/nav>/)?.[0];
  if (path !== "/") {
    expect(breadcrumbs, path).toBeDefined();
    const course = data.courses.find(course => `/academy/${course.slug}` === path);
    const service = data.services.find(service => SEO_SERVICE_PATHS[service.slug] === path);
    const article = data.articles.find(article => (SEO_ARTICLE_PATHS[article.slug] ?? `/insights/${article.slug}`) === path);
    const label = course?.title ?? service?.title ?? article?.title ?? ({ "/what-we-do": "What We Do", "/about": "About", "/our-story": "Our Story", "/academy": "Academy", "/insights": "Insights", "/contact": "Contact", "/privacy-policy": "Privacy Policy", "/cookies": "Cookies" } as Record<string,string>)[path];
    expect(visibleText(breadcrumbs!)).toBe(`Home / ${course ? "Academy / " : service ? "What We Do / " : article ? "Insights / " : ""}${label}`);
    expect(attributes(breadcrumbs!.match(/<a\b[^>]*>/)![0]).href).toBe("/");
    expect(breadcrumbs).toContain('aria-current="page"');
    normalized = normalized.replace(breadcrumbs!, "");
  } else expect(breadcrumbs).toBeUndefined();
  const summary = normalized.match(/<section class="seo-offering-summary section"[\s\S]*?<\/section>/)?.[0];
  const course = data.courses.find(course => `/academy/${course.slug}` === path);
  let expectedSummary = reviewedSummaries[path];
  if (course) {
    const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
    const outcomes = course.outcomes.map(lowerFirst);
    const list = outcomes.length < 2 ? outcomes[0] : `${outcomes.slice(0, -1).join(", ")} and ${outcomes.at(-1)}`;
    expectedSummary = `${course.title} is ${course.status === "COMING SOON" ? "a forthcoming" : "a practical"} programme for ${lowerFirst(course.audience)}. Its indicative learning aims are to ${list}. ${course.status === "COMING SOON" ? "The course is in development; scope and delivery remain subject to confirmation." : "Final scope and delivery are agreed on enquiry."}`;
  }
  if (expectedSummary) {
    expect(summary, path).toBeDefined();
    expect(visibleText(summary!)).toBe(`The offering at a glance ${expectedSummary}`);
    normalized = normalized.replace(summary!, "");
  } else expect(summary, path).toBeUndefined();
  for (const [href, label] of reviewedRelated[path] ?? []) {
    const anchors = [...normalized.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)];
    const matches = anchors.filter(match => attributes(match[0]).href === href && visibleText(match[0]) === label);
    expect(matches.length, `${path}: exact approved relationship ${href}`).toBeGreaterThan(0);
    normalized = normalized.replace(matches[0][0], "");
  }
  return normalized;
}

describe("speed-only immutable boundaries and whole-site wording", () => {
  it("retains the prior programme-card source after only the named feature hooks", async () => {
    const path = "components/ProgrammePhotoCard.tsx";
    const source = await readFile(path, "utf8");
    const expected = "c55dddf82abdfbb771e052bcbc5bf9021e5aea4d4e617fd1a4b699bc7252f1af";
    expect(hash(sourceBeforeImplementation(source, path))).toBe(expected);
    // The approved wrapper is inverted by sourceBeforeImplementation itself.
    const hook = '  return <Draft21ProgrammeCard programme={programme} />;\n';
    expect(() => sourceBeforeImplementation(source.replace(hook, ""), path)).toThrow();
    expect(hash(sourceBeforeImplementation(source + hook, path))).not.toBe(expected);
    const changed = replaceOnce(source, hook, '  return <Draft21ProgrammeCard programme={programme} data-unapproved="true" />;\n');
    expect(() => sourceBeforeImplementation(changed, path)).toThrow();
  });
  it("retains the complete 32-route historical fixture mapped to the 28 approved concrete routes", () => {
    expect(Object.keys(pagesBefore)).toHaveLength(32);
    const cmsPaths = cmsRecords.map(record => `/insights/${record.slug}`);
    // Later article documents (9 Dec 2026) join the historical fixture's routes.
    const documentPaths = ["/insights/ai-training-for-employees", "/insights/ai-session-young-people-east-london", "/insights/mauritius-digital-transformation-blueprint", "/insights/ppn-017-ai-disclosure"];
    const expected = [...new Set(Object.keys(pagesBefore).map(path => legalFixtureRoute(canonicalFixtureLink(path)).replace(/^\/services(?=\/|$)/, "/what-we-do"))), PDF_ARTICLE_PATH, ...documentPaths, ...cmsPaths];
    expect(new Set(expected).size).toBe(expected.length);
    expect(allRoutes(data).map(route => route.path).sort()).toEqual(expected.sort());
    expect(allRoutes(data).filter(route => route.path === PDF_ARTICLE_PATH)).toHaveLength(1);
    expect(allRoutes(data).filter(route => route.path === IMPLEMENTATION_TEST_PATH)).toHaveLength(0);
    expect(allRoutes(data).filter(route => route.path === "/what-we-do")).toHaveLength(1);
    expect(Object.keys(legalPages).sort()).toEqual(["/cookies", "/privacy-policy"]);
  });
  it("only transforms the approved offering block, preserving unrelated text and links", () => {
    const before = pagesBefore["/services"];
    const normal = snapshotWithImplementation(before, "/services");
    const changed = snapshotWithImplementation({ text: `${before.text} UNAPPROVED OUTSIDE COPY`, links: [...before.links, "/unapproved-link"] }, "/services");
    expect(changed.text).toBe(`${normal.text} UNAPPROVED OUTSIDE COPY`);
    expect(changed.links).toEqual([...normal.links, "/unapproved-link"]);
    expect(normal.text).toContain(implementation.services.challenge.join(" "));
    expect(normal.text).not.toContain("Adoption tracking for 90 days after go-live");
    expect(() => snapshotWithImplementation({ ...before, text: before.text.replace("Most AI training is either too technical", "Unapproved change: AI training is too technical") }, "/services")).toThrow();
  });
  it("renders each published CMS filename route with its independently stored title", async () => {
    for (const article of cmsRecords) {
      const path = `/insights/${article.slug}`;
      const html = renderToString(await Page({ params: Promise.resolve({ slug: path.split("/").filter(Boolean) }), searchParams: Promise.resolve({}) }));
      expect(visibleText(html), path).toContain(article.title);
      expect(html, path).toMatch(/<h1\b/);
    }
  });
});

describe("responsive image encoded outputs and delivery caps", () => {
  it("pins the complete pre-merge latest responsive manifest independently of its outputs", async () => {
    // SHA-256 of docs/responsive-image-manifest.json in independent latest aec8bdc.
    expect(hash(await readFile("docs/responsive-image-manifest.json"))).toBe("24840b819b28b85ad596aa2bd9a0641ec1bb0d038d52914152bf51d8ab9aa67b");
  });
  it("retains all 40 historical roles/481 outputs and pins the 44 reviewed current media roles", () => {
    expect(IMAGE_DELIVERY_ASSETS).toHaveLength(44);
    expect(new Set(IMAGE_DELIVERY_ASSETS.map(asset => asset.role)).size).toBe(44);
    expect(manifest.assets).toHaveLength(40);
    expect(manifest.assets.flatMap(asset => Object.keys(asset.outputs))).toHaveLength(481);
    expect(IMAGE_DELIVERY_ASSETS.filter(asset => !["leadership-lab", "project-implementation-change-adoption", "legal-privacy", "legal-cookies"].includes(asset.role)).map(asset => asset.role === "legacy-ai-digital-leadership-lab" ? "leadership-lab" : asset.role).sort()).toEqual(manifest.assets.map(asset => asset.role).sort());
    expect(hash(sourceBeforeApprovedRelease(readFileSync("lib/image-delivery-data.ts", "utf8"), "lib/image-delivery-data.ts"))).toBe(approvedReleaseBaselineHash("lib/image-delivery-data.ts"));
    expect(manifest.quality).toBe(80);
    const safeAssets = IMAGE_DELIVERY_ASSETS.map(asset => ({ ...asset, aliases: asset.aliases.filter(alias => !["/home/ubuntu/upload/MOYERA-Founder-Stephane-Forbes-HQ.jpg", "/home/ubuntu/upload/ChatGPTImageNov17,2026at02_01_51PM.png"].includes(alias)) }));
    expect(JSON.stringify(safeAssets)).not.toMatch(/sourceFile|sourceSha256|sourceWidth|sourceHeight|outputs|\/home\/ubuntu|\.\/public/);
    expect(manifest.assets.filter(asset => !asset.sourceFile.includes("/public/")).map(asset => asset.role).sort()).toEqual(Object.keys(externalUploadSources).sort());
  });
  it("pins the selected whiteboard role and all six derivative bytes to feature 9e0cacc", async () => {
    const role = IMAGE_DELIVERY_ASSETS.find(asset => asset.role === "project-implementation-change-adoption")!;
    expect(role).toEqual({
      role: "project-implementation-change-adoption", basename: "moyera-london-project-implementation-change-adoption",
      alt: "Team planning a project implementation around a whiteboard, MOYERA London", decorative: false, kind: "photo", banner: false, width: 1920, height: 1280,
      aliases: ["leadership-lab", "programme-leadership-lab", "/images/moyera-london-project-implementation-change-adoption.webp", "/images/moyera-london-project-implementation-change-adoption.jpg"],
      variants: [[768, 512, "41d07677b499", "26a3bfa3da8b", null], [1280, 853, "a7158ca8d9db", "9803cf19dde7", null], [1920, 1280, "7006afc62863", "929f08d99a83", null]],
    });
    const outputs = [
      [768, "webp", "41d07677b49908d305cc80e01ac4b13218a6d0ba771a1ee56ab3f31864bf89e2"],
      [768, "jpg", "26a3bfa3da8bad1ebb3ef14de97c0a53ac9637cddd0be23e02c2121d2b55f036"],
      [1280, "webp", "a7158ca8d9db2847341ddfcf879b817d1cbacc6b2355b2cb1464a7518223b194"],
      [1280, "jpg", "9803cf19dde76335fc9fce55ff166131feabfddba14b892ee92077b89206de55"],
      [1920, "webp", "7006afc62863d2b3e96ff8078ba660859a6606bce08758ebf98f020022abca75"],
      [1920, "jpg", "929f08d99a8331b4bcf39a6f8b15d34d723a6541f44fa8533addc56249e4a094"],
    ] as const;
    for (const [width, format, digest] of outputs) {
      const variant = role.variants.find(item => item[0] === width)!;
      const url = imageVariantUrl(role, variant, format)!;
      const bytes = await readFile(`public${url}`);
      expect(hash(bytes), url).toBe(digest);
      expect(dimensions(bytes, format === "jpg" ? "JPEG" : "WEBP"), url).toEqual([width, variant[1]]);
      const featureOriginal = `public/images/${role.basename}${width === 1920 ? "" : `-${width}`}.${format}`;
      expect(hash(await readFile(featureOriginal)), featureOriginal).toBe(digest);
      expect(getImageDelivery(url)).toBe(role);
    }
  });
  // The 40-role/481-output original audit remains authoritative and unchanged.
  it.each(manifest.assets)("retains every originally audited output byte for $role", async audit => {
    const upload = externalUploadSources[audit.role];
    if (upload) expect({ sourceFile: audit.sourceFile, sourceSha256: audit.sourceSha256, sourceWidth: audit.sourceWidth, sourceHeight: audit.sourceHeight }).toEqual(upload);
    else {
      expect(audit.sourceFile).toContain("/public/");
      expect(hash(await readFile(audit.sourceFile.slice(audit.sourceFile.indexOf("/public/") + 1)))).toBe(audit.sourceSha256);
    }
    for (const [name, output] of Object.entries(audit.outputs)) {
      const bytes = await readFile(`public/images/optimized/${name}`);
      expect(bytes.length, name).toBe(output.bytes);
      expect(hash(bytes), name).toBe(output.sha256);
      expect(dimensions(bytes, output.format), name).toEqual([output.width, output.height]);
      if (output.format === "PNG") expect([4, 6].includes(bytes[25]) || bytes.includes(Buffer.from("tRNS"))).toBe(true);
    }
  });
  it.each(IMAGE_DELIVERY_ASSETS)("checks each approved current format, dimension and cap for $role", async asset => {
    const cap = asset.role === "founder" ? 1000 : asset.banner ? 2400 : asset.width;
    const expectedWidths = asset.kind === "photo"
      ? asset.role === "project-implementation-change-adoption" ? [768, 1280, 1920]
        : [...new Set([320, 400, 480, 640, 768, 800, 900, 1024, 1200, 1280, 1600, asset.width].filter(width => width <= asset.width))].sort((a, b) => a - b)
      : asset.role.startsWith("method-") ? [32, 64, 125] : [32, 64, 128, 256, 512];
    expect(asset.variants.map(variant => variant[0])).toEqual(expectedWidths);
    expect(asset.variants.at(-1)?.slice(0, 2)).toEqual([asset.width, asset.height]);
    for (const variant of asset.variants) {
      expect(variant[0]).toBeLessThanOrEqual(cap);
      expect(Math.abs(variant[1] - variant[0] * asset.height / asset.width)).toBeLessThanOrEqual(1);
      for (const format of ["avif", "webp", "jpg", "png"] as const) {
        const url = imageVariantUrl(asset, variant, format);
        if (asset.kind === "png" ? format !== "png" : format === "png" || (format === "avif" && asset.role === "project-implementation-change-adoption")) {
          expect(url).toBeUndefined();
          continue;
        }
        expect(url).toMatch(/^\/images\/optimized\/moyera-london-[a-z0-9-]+-\d+-[a-f0-9]{12}\.(avif|webp|jpg|png)$/);
        const bytes = await readFile(`public${url}`);
        // Exact URL tokens are pinned by the inverse-reviewed-delta source fixture.
        expect(url).toContain(`-${hash(bytes).slice(0, 12)}.`);
        expect(dimensions(bytes, format === "jpg" ? "JPEG" : format.toUpperCase()), url).toEqual([variant[0], variant[1]]);
        expect(getImageDelivery(`${url}?v=preview#asset`)).toEqual(asset.role === "leadership-lab" ? IMAGE_DELIVERY_ASSETS.find(item => item.role === "legacy-ai-digital-leadership-lab") : asset);
      }
    }
  });
  it.each(["insights", "insights-ai-governance"])("also matches the checked local legacy copies of the largest %s encodings", async role => {
    const asset = IMAGE_DELIVERY_ASSETS.find(item => item.role === role)!;
    const largest = asset.variants.at(-1)!;
    for (const format of ["webp", "jpg"] as const) {
      const legacy = await readFile(`public/images/moyera-london-${role}.${format}`);
      const optimized = await readFile(`public${imageVariantUrl(asset, largest, format)}`);
      expect(legacy.equals(optimized), `${role}.${format}`).toBe(true);
    }
  });
  it.each(IMAGE_DELIVERY_ASSETS.filter(asset => asset.kind === "photo"))("pairs identical WebP/JPEG ladders and enforces 900px card cap for $role", asset => {
    for (const placement of ["full", "card"] as const) {
      const delivered = imageDelivery(asset, placement);
      const webp = candidates(delivered.webpSrcSet);
      const jpeg = candidates(delivered.jpegSrcSet);
      expect(webp.map(item => item.width)).toEqual(jpeg.map(item => item.width));
      if (delivered.avifSrcSet) expect(candidates(delivered.avifSrcSet).map(item => item.width)).toEqual(webp.map(item => item.width));
      expect(webp.map(item => item.width)).toEqual(asset.variants.filter(item => item[0] <= (placement === "card" ? 900 : asset.width)).map(item => item[0]));
      expect(delivered.width).toBe(webp.at(-1)!.width);
      expect(delivered.src).toBe(jpeg.at(-1)!.url);
      expect(delivered.pngSrcSet).toBe("");
      expect(getImageDelivery(undefined, asset.role)).toBe(asset);
    }
  });
  it("resolves old approved aliases and role overrides without including missing or upscaled founder candidates", () => {
    const founder = getImageDelivery(undefined, "founder")!;
    expect(founder.variants.map(item => item[0])).toEqual([320, 400, 480, 640, 768, 800, 900, 1000]);
    expect(imageDelivery(founder).jpegSrcSet).not.toContain("1024w");
    const training = getImageDelivery(undefined, "training-development")!;
    expect(getImageDelivery(training.aliases.find(source => source.startsWith("/manus-storage/")), "digital-transformation")?.role).toBe("digital-transformation");
    expect(getImageDelivery("/unknown-photo.jpg")).toBeUndefined();
  });
});

describe("native image attributes and preserved placement semantics", () => {
  it.each(IMAGE_DELIVERY_ASSETS)("keeps image attributes on img and correctly sizes all approved formats for $role", asset => {
    const html = renderToStaticMarkup(createElement(SiteImage, { src: asset.aliases[0], imageRole: asset.role, className: "unchanged-frame", style: { objectPosition: "75% 50%" }, alt: "Outdated legacy alt", width: 1, height: 1 }));
    const delivered = imageDelivery(asset);
    const image = imageAttrs(html)[0];
    const expectedSizes = asset.role === "founder"
      ? "(max-width: 767.98px) calc(100vw - 40px), (max-width: 1100px) 44vw, 480px"
      : `auto, ${imageDeliverySizes(asset)}`;
    expect(image).toMatchObject({ class: "unchanged-frame", style: "object-position:75% 50%", src: delivered.src, width: String(delivered.width), height: String(delivered.height), loading: "lazy", decoding: "async", sizes: expectedSizes, "data-site-image": asset.role, alt: asset.decorative ? "" : asset.alt });
    expect(image.fetchPriority).toBeUndefined();
    if (asset.kind === "png") {
      expect(html).not.toMatch(/<picture\b|<source\b|\.jpg|\.webp/);
      expect(image.srcSet).toBe(delivered.pngSrcSet);
    } else {
      expect(html).toContain(`<picture class="site-image-picture" data-site-image-role="${asset.role}">`);
      expect([...html.matchAll(/<source\b[^>]*>/g)].map(match => attributes(match[0]))).toEqual([...(delivered.avifSrcSet ? [{ type: "image/avif", srcSet: delivered.avifSrcSet, sizes: image.sizes }] : []), { type: "image/webp", srcSet: delivered.webpSrcSet, sizes: image.sizes }]);
      expect(image.srcSet).toBe(delivered.jpegSrcSet);
    }
  });
  it("allows explicit loading/priority/size overrides but keeps photos and unknown-icon semantics", () => {
    const src = getImageDelivery(undefined, "insights")!.aliases[0];
    const priority = imageAttrs(renderToStaticMarkup(createElement(SiteImage, { src, priority: true })))[0];
    expect(priority).toMatchObject({ loading: "eager", fetchPriority: "high", sizes: "100vw" });
    const overridden = imageAttrs(renderToStaticMarkup(createElement(SiteImage, { src, priority: true, loading: "lazy", fetchPriority: "low", decoding: "sync", sizes: "44vw" })))[0];
    expect(overridden).toMatchObject({ loading: "eager", fetchPriority: "high", decoding: "sync", sizes: "44vw" });
    const decorative = imageAttrs(renderToStaticMarkup(createElement(SiteImage, { src, decorative: true })))[0];
    expect(decorative).toMatchObject({ alt: "", "aria-hidden": "true" });
    const unknown = renderToStaticMarkup(createElement(SiteImage, { src: "/unmapped.svg", alt: "Unchanged icon", width: 24, height: 24 }));
    expect(unknown).not.toContain("<picture");
    expect(imageAttrs(unknown)[0]).toMatchObject({ src: "/unmapped.svg", alt: "Unchanged icon", width: "24", height: "24" });
  });
  it("makes only the shared header Wordmark eager/high priority while default Wordmarks remain lazy lossless PNGs", () => {
    const header = imageAttrs(renderToStaticMarkup(createElement(Header)))[0];
    expect(header).toMatchObject({ loading: "eager", fetchPriority: "high", sizes: "64px", width: "512", height: "512", alt: "", "aria-hidden": "true" });
    expect(header.src).toMatch(/\.png$/);
    const defaultLogo = imageAttrs(renderToStaticMarkup(createElement(Wordmark)))[0];
    expect(defaultLogo).toMatchObject({ loading: "lazy", width: "512", height: "512" });
    expect(defaultLogo.fetchPriority).toBeUndefined();
  });
  it("keeps Home desktop video gated on permission AND responsive poster readiness, without a duplicate native Home poster request", async () => {
    const source = await readFile("components/MotionMedia.tsx", "utf8");
    expect(source).toContain("const [posterReady, setPosterReady] = useState(false)");
    expect(source).toContain("const guardedVideo = posterFirst || posterOnlyOnMobile");
    expect(source).toContain("const posterOnly = guardedVideo && (!permitted || !posterReady)");
    expect(source).toContain("const hasVideo = Boolean(media.video) && !failed && !posterOnly");
    expect(source).toContain("setPosterReady(Boolean(poster.current?.complete))");
    expect(source).toContain("onLoad={() => setPosterReady(true)}");
    expect(source).toContain("onError={() => setPosterReady(true)}");
    expect(source.replace(/\s+/g, " ")).toContain("!preference.matches && !connection?.saveData");
    expect(source).toContain("(!posterOnlyOnMobile || !phone.matches)");
    expect(source).toContain("{hasVideo ? (");
    expect(source.replace(/\s+/g, " ")).toContain("poster={ guardedVideo ? undefined : poster.current?.currentSrc || undefined }");
    expect(source).toContain('preload={guardedVideo ? "metadata" : "none"}');
    expect(source).toContain("if (posterOnly) return;");
    expect(source).toContain("!permitted || !inView || !wantsMotion || failed");
  });
});

function faces(css: string) {
  return [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(([, body]) => Object.fromEntries([...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()])));
}
describe("identical font faces with matching main Latin preload and safe cache scope", () => {
  it("compresses responses and caches only versioned static asset scopes for one year, not HTML/API", async () => {
    expect(nextConfig.compress).toBe(true);
    const headers = await nextConfig.headers!();
    const cacheScopes = headers.filter(rule => rule.headers.some(header => header.key.toLowerCase() === "cache-control" && header.value.includes("immutable")));
    expect(cacheScopes.map(rule => rule.source)).toEqual(["/_next/static/:path*", "/images/seo/:path*", "/images/optimized/:path*", "/fonts/:name([a-zA-Z0-9-]+-[a-f0-9]{16}).:ext(woff|woff2)"]);
    for (const rule of cacheScopes) expect(rule.headers).toEqual([{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }]);
    const global = headers.find(rule => rule.source === "/:path*")!;
    expect(global.headers).toEqual([
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ...(process.env.NODE_ENV === "development" ? [{ key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'" }] : []),
      { key: process.env.NODE_ENV === "development" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", value: [
        "default-src 'self'", "base-uri 'self'", "object-src 'none'",
        `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://*.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://manus.im https://*.manus.im https://*.manus.computer https://*.manuscdn.com`,
        "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:", "font-src 'self' data:", "media-src 'self' blob:",
        "connect-src 'self' https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.g.doubleclick.net https://*.google.com https://*.google.co.uk https://pagead2.googlesyndication.com https://www.googleadservices.com https://*.manus.computer wss://*.manus.computer https://manus.im https://*.manus.im https://*.manuscdn.com ws://localhost:* ws://127.0.0.1:*",
        "frame-src 'self' https://www.googletagmanager.com https://td.doubleclick.net https://*.doubleclick.net", "form-action 'self'", "frame-ancestors 'self' https://manus.im https://*.manus.im https://manus.ai https://*.manus.ai https://*.manus.computer",
      ].join("; ") },
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
    ]);
    expect(headers.find(rule => rule.source === "/api/:path*")!.headers).toEqual([
      { key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ]);
    expect(cacheScopes.some(rule => rule.source === "/:path*" || rule.source.startsWith("/api"))).toBe(false);

  });
});

const catalogueBefore = JSON.parse(readFileSync("tests/fixtures/speed-catalogue-bodies-before.json", "utf8")) as Array<{ name: string; file: string; sha256: string }>;
function functionBody(source: string, name: string) {
  const declaration = source.match(new RegExp(`(?:export )?function ${name}\\([\\s\\S]*?\\) \\{`));
  expect(declaration, name).not.toBeNull();
  const start = declaration!.index! + declaration![0].length - 1;
  let depth = 0;
  for (let index = start; index < source.length; index++) {
    if (source[index] === "{") depth++;
    if (source[index] === "}" && --depth === 0) return source.slice(start, index + 1).replace(/\s+/g, " ").trim();
  }
  throw new Error(`Unclosed function ${name}`);
}
describe("route-owned catalogue splitting and decorative texture delivery", () => {
  it.each(catalogueBefore)("retains the exact pre-move body of $name", async record => {
    let source = await readFile(record.file, "utf8");
    if (record.name === "CourseCatalogue") {
      const canonicalHref = 'href={`/academy/${course.slug}`}';
      expect(source.split(canonicalHref)).toHaveLength(2);
      source = source.replace(canonicalHref, 'href={`/london/academy/${course.slug}`}');
    }
    expect(hash(functionBody(source, record.name))).toBe(record.sha256);
  });
  it("keeps the shared catalogue barrel server-owned while interactive leaves retain their client boundaries", async () => {
    const barrel = await readFile("components/Catalogues.tsx", "utf8");
    expect(barrel.trim().split("\n")).toEqual([
      'export { CourseCatalogue, CourseComingSoonLabel } from "./CourseCatalogue";',
      'export { PortfolioCatalogue, ProjectVisual } from "./PortfolioCatalogue";',
      'export { InsightsCatalogue } from "./InsightsNotebook";',
    ]);
    expect(barrel).not.toMatch(/use client|useState|useMemo|lucide-react/);
    for (const file of ["CourseCatalogue", "PortfolioCatalogue", "CatalogueFilters", "InsightsNotebook"]) {
      expect((await readFile(`components/${file}.tsx`, "utf8")).trim()).toMatch(/^"use client";/);
    }
  });
});
