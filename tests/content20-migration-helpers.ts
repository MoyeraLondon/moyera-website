import { expect } from "vitest";
import { sourceBeforeApprovedRelease } from "./release-source-helpers";
import approved from "./fixtures/implementation-feature-9e0cacc.json";
import catalogue from "./fixtures/training-first-content-baseline.json";

export const IMPLEMENTATION_TEST_PATH = "/services/project-implementation-change-adoption";
export const IMPLEMENTATION_TEST_TITLE = approved.title;
export const CONTENT20_CATEGORIES: Record<string, string> = { "digital-leadership": "TRAINING", "workflow-pilot": "TRANSFORMATION", "leadership-lab": "IMPLEMENTATION", "ai-governance-review": "GOVERNANCE" };
const duration = "12–24 weeks";
export const implementationProgrammesById = { ...catalogue.programmesById, "leadership-lab": { ...catalogue.programmesById["leadership-lab"], title: approved.title, duration, promise: approved.cardDescription, image: "/images/moyera-london-project-implementation-change-adoption.webp", focal: "50% 40%" } };

export function replaceOnce(source: string, current: string, previous: string): string {
  expect(source.split(current), `Explicit content20 migration: ${current}`).toHaveLength(2);
  return source.replace(current, previous);
}

/** Inverse ONLY of named, explicitly authorized source hooks; all other bytes stay hashed. */
export function sourceBeforeImplementation(source: string, path: string): string {
  source = sourceBeforeApprovedRelease(source, path);
  const remove = (hook: string) => { source = replaceOnce(source, hook, ""); };
  if (path === "lib/enquiry.ts") remove('  "AI & Digital Leadership Lab": "Project Implementation & Change Adoption",\n');
  if (path === "components/ProgrammePhotoCard.tsx") {
    remove('import { IMPLEMENTATION_PATH, implementationDuration, offeringCategory } from "@/lib/project-implementation";\n');
    remove('import { ImplementationImage } from "./ImplementationImage";\n');
    remove('import { OfferingCategory } from "./OfferingCategory";\n');
    remove('      {programme.id === "leadership-lab" ? (\n        <ImplementationImage className="programme-photo" src={programme.image} style={{ objectPosition: programme.focal }} sizes="(max-width: 767.98px) calc(100vw - 40px), (max-width: 1100px) 44vw, 32vw" />\n      ) : (\n');
    remove('      )}\n');
    remove('        <OfferingCategory category={offeringCategory(programme.id)} onImage />\n');
    source = replaceOnce(source, 'href={programme.id === "leadership-lab" ? IMPLEMENTATION_PATH : `/services#${programme.id}`}', 'href={`/services#${programme.id}`}');
    source = replaceOnce(source, '<span className="programme-duration">{programme.id === "leadership-lab" ? implementationDuration(programme.duration).toUpperCase() : programme.duration}</span>', '<span className="programme-duration">{programme.duration}</span>');
  }
  if (path === "components/ConsultingPages.tsx") {
    source = replaceOnce(source, `    title: "${approved.title}",\n    duration: "${duration}",\n    promise:\n      "${approved.cardDescription}",`, '    title: "AI & Digital Leadership Lab",\n    duration: "3–5 days",\n    promise:\n      "Leaders who can make confident, responsible decisions about AI and digital change.",');
  }
  if (path === "components/FlagshipProgrammeDetails.tsx") {
    remove('import { IMPLEMENTATION_COPY, IMPLEMENTATION_PATH, offeringCategory } from "@/lib/project-implementation";\n');
    remove('import { ImplementationOfferingSection } from "./ImplementationOfferingSection";\n');
    remove('            offer.id === "leadership-lab" ? <ImplementationOfferingSection offer={offer} key={offer.id} /> :\n');
    remove('                <Eyebrow>{offeringCategory(offer.id)}</Eyebrow>\n');
    source = replaceOnce(source, '<a href={IMPLEMENTATION_PATH}>{IMPLEMENTATION_COPY.title.toUpperCase()}</a>', '<a href="#leadership-lab">AI &amp; DIGITAL LEADERSHIP LAB</a>');
    source = replaceOnce(source, '<p>{IMPLEMENTATION_COPY.homeLine}</p>', '<p>Short and strategic, for directors.</p>');
    source = replaceOnce(source, '<p>{IMPLEMENTATION_COPY.duration}</p>', '<p>3–5 days</p>');
  }
  if (path === "lib/service-programme-links.ts") source = replaceOnce(source, `    href: "${IMPLEMENTATION_TEST_PATH}",\n    title: "${approved.title}",`, '    href: "/services#leadership-lab",\n    title: "AI & Digital Leadership Lab",');
  if (path === "lib/service-scope.ts") remove('    readonly suffix?: string;\n');
  if (path === "components/ServiceScopeAccordion.tsx") {
    source = replaceOnce(source, '{item.paragraph ? " " : null}', '{" "}');
    remove('                        {item.link.suffix}\n');
  }
  if (path === "lib/routes.ts") {
    remove('import { IMPLEMENTATION_PATH, IMPLEMENTATION_SEO, implementationMetadata } from "./project-implementation";\n');
    remove('  IMPLEMENTATION_SEO,\n');
    remove('  if (route === IMPLEMENTATION_PATH) return implementationMetadata();\n');
  }
  if (path === "app/[[...slug]]/page.tsx") {
    remove('import { ImplementationDetailPage } from "@/components/ImplementationDetailPage";\n');
    remove('import { IMPLEMENTATION_PATH } from "@/lib/project-implementation";\n');
    remove('  if (route === IMPLEMENTATION_PATH) return <ImplementationDetailPage />;\n');
  }
  if (path === "app/sitemap.ts") {
    remove('import { IMPLEMENTATION_PATH } from "@/lib/project-implementation";\n');
    remove('    ...(route.path === IMPLEMENTATION_PATH ? { lastModified: "2026-11-18" } : {}),\n');
  }
  if (path === "lib/responsive-image-sitemap.ts") {
    remove('import { IMPLEMENTATION_PATH } from "./project-implementation";\n');
    remove('  [IMPLEMENTATION_PATH]: ["leadership-lab"],\n');
  }
  if (path === "public/manus-routes.json") remove('    {\n      "path": "/services/project-implementation-change-adoption",\n      "title": "Project Implementation & Change Adoption | MOYERA London"\n    },\n');
  if (path === "lib/structured-data.ts") {
    remove('import { IMPLEMENTATION_PATH, implementationStructuredData } from "./project-implementation";\n');
    remove('  if (route === IMPLEMENTATION_PATH) return implementationStructuredData();\n');
    source = replaceOnce(source, '      { id: "digital-leadership", title: "Digital Project, Product & AI Leadership", description: "Equip your managers and delivery leads to take digital initiatives from idea to impact, using AI responsibly." },\n', '      { id: "digital-leadership", title: "Digital Project, Product & AI Leadership", description: "Equip your managers and delivery leads to take digital initiatives from idea to impact, using AI responsibly." },\n      { id: "leadership-lab", title: "AI & Digital Leadership Lab", description: "Leaders who can make confident, responsible decisions about AI and digital change." },\n');
  }
  return source;
}

/** Exact forward text migration for historical SSR snapshots, never broad Lab-string replacement. */
export function snapshotWithImplementation(expected: { text: string; links: string[] }, path: string) {
  let text = expected.text;
  let links = [...expected.links];
  if (path === "/") {
    for (const record of Object.values(catalogue.programmesById)) {
      const durationAndTitle = `${record.duration} ${record.title}`;
      text = replaceOnce(text, durationAndTitle, `${CONTENT20_CATEGORIES[record.id]} ${record.id === "leadership-lab" ? approved.durationLabel : record.duration} ${record.id === "leadership-lab" ? approved.title : record.title}`);
    }
    text = replaceOnce(text, catalogue.programmesById["leadership-lab"].promise, approved.cardDescription);
    const index = links.findIndex(href => href === "/services#leadership-lab");
    expect(index).toBeGreaterThanOrEqual(0);
    links[index] = IMPLEMENTATION_TEST_PATH;
  }
  if (path === "/services") {
    text = replaceOnce(text, "Digital Workflow Pilot AI & Digital Leadership Lab AI Governance", `Digital Workflow Pilot ${approved.title} AI Governance`);
    for (const record of Object.values(catalogue.programmesById)) if (record.id !== "leadership-lab") text = replaceOnce(text, `${record.duration} ${record.title}`, `${CONTENT20_CATEGORIES[record.id]} ${record.duration} ${record.title}`);
    const old = catalogue.programmesById["leadership-lab"];
    const oldBlock = `${old.duration} ${old.title} ${old.promise} The challenge Most AI training is either too technical for leaders or too generic to act on. Senior teams need to understand what AI can and cannot do, how to govern it, and how to lead the people side of change. What you get A practical programme covering AI for leaders, responsible AI, use-case selection, digital transformation, product and project thinking, and leading change Exercises built on your own organisation's challenges A use-case canvas and 90-day action plan for every participant A team priority list and a sponsor report Job aids Duration ${old.duration} Format On-site and remote; English or Portuguese Fee Fixed fee, paid by milestone Book a discovery session DOWNLOAD BROCHURE`;
    const newBlock = `${approved.category} ${approved.durationLabel} ${approved.title} ${approved.services.subtitle} The challenge ${approved.services.challenge.join(" ")} What you get ${approved.services.deliverables.join(" ")} Duration ${approved.services.engagement.duration} Format ${approved.services.engagement.format} Fee ${approved.services.engagement.fee} Book a discovery session Learn more`;
    text = replaceOnce(text, oldBlock, newBlock);
    // The feature's comparison uses the same words as its duration label in sentence case.
    text = replaceOnce(text, "AI & DIGITAL LEADERSHIP LAB Short and strategic, for directors. 3–5 days", `${approved.title} ${approved.cardDescription} 12–24 weeks · typical engagement`);
    const oldNav = links.findIndex(href => href === "#leadership-lab");
    expect(oldNav).toBeGreaterThanOrEqual(0);
    expect(links.slice(oldNav - 2, oldNav + 2)).toEqual(["#digital-leadership", "#workflow-pilot", "#leadership-lab", "#ai-governance-review"]);
    links[oldNav] = IMPLEMENTATION_TEST_PATH; // Selected feature routes the jump-nav item to its detail page.
    const pdfIndex = links.findIndex(href => href === "/manus-storage/ai-digital-leadership-lab_76ecb5d0.pdf");
    expect(pdfIndex).toBeGreaterThanOrEqual(0);
    expect(links[pdfIndex - 1]).toBe("/contact");
    links[pdfIndex] = IMPLEMENTATION_TEST_PATH; // Replace ONLY the obsolete brochure with the feature's detail action; its H2 is plain text.
    const comparisonIndex = links.lastIndexOf("#leadership-lab");
    expect(comparisonIndex).toBeGreaterThanOrEqual(0);
    links[comparisonIndex] = IMPLEMENTATION_TEST_PATH;
  }
  return { text, links };
}
