import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  Children,
  createElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page from "../app/[[...slug]]/page";
import sitemap from "../app/sitemap";
import {
  ConsultingApproachPage,
  ConsultingHomePage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import {
  FlagshipProgrammeDetails,
  type Programme,
} from "../components/FlagshipProgrammeDetails";
import { ProgrammePhotoCard } from "../components/ProgrammePhotoCard";
import { ServicePanels } from "../components/BusinessOverview";
import { AcademyPage } from "../components/BusinessPages";
import {
  BusinessAboutPage,
  BusinessInsightsPage,
} from "../components/BusinessEditorialPages";
import {
  StoryPage,
  InsightsPage,
  PortfolioPage,
} from "../components/EditorialPages";
import {
  ServicePage,
  CoursePage,
  ArticlePage,
  ProjectPage,
} from "../components/DetailPages";
import { EndCTA } from "../components/Primitives";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { getContent, type Content } from "../lib/content";
import { allRoutes, legacyDestination, metadataFor } from "../lib/routes";
import * as publishedInsights from "../lib/published-insights";
import * as contentLoader from "../lib/content";
import { canonicalArticlePath, SERVICE_PATHS } from "../lib/canonical-paths";
import { IMPLEMENTATION_PATH, offeringCategory } from "../lib/project-implementation";
import { getImageDelivery, imageDelivery } from "../lib/image-delivery";
import expectedProgrammes from "../content/flagship-programmes.json";
import homeContent from "../content/cms-home.json";
import approvedCatalogue from "./fixtures/training-first-content-baseline.json";
import { privacyWordSource } from "./privacy-policy-word-helpers";
import { sourceBeforeApprovedRelease } from "./release-source-helpers";

// Exact four approved title-based section destinations; CMS IDs stay stable.
const approvedSectionIds: Readonly<Record<string, string>> = {
  "digital-leadership": "digital-project-product-ai-leadership",
  "workflow-pilot": "digital-workflow-pilot",
  "leadership-lab": "project-implementation-change-adoption",
  "ai-governance-review": "ai-governance-readiness-review",
};
const approvedSectionHref = (id: string) => `/what-we-do#${approvedSectionIds[id]}`;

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

function normalise(text: string) {
  return text.replace(/\s+/g, " ").trim();
}
function decode(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}
function textContent(html: string) {
  return normalise(decode(html.replace(/<[^>]*>/g, " ")));
}
function elementsOfType(
  node: ReactNode,
  type: unknown
): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement<Record<string, unknown>>(child)) return [];
    return [
      ...(child.type === type ? [child] : []),
      ...elementsOfType(child.props.children as ReactNode, type),
    ];
  });
}
function elementWithClass(html: string, tag: string, className: string) {
  const opening = [
    ...html.matchAll(
      new RegExp(`<${tag}\\b[^>]*\\bclass="([^"]*)"[^>]*>`, "g")
    ),
  ].find(match => match[1].split(/\s+/).includes(className));
  expect(opening, `Missing ${tag}.${className}`).toBeDefined();
  const start = opening!.index!;
  const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, tags.lastIndex);
  }
  throw new Error(`Unclosed ${tag}.${className}`);
}
function rule(css: string, selector: string, latest = false) {
  const matches = [
    ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].filter(entry =>
    entry[1]
      .split(",")
      .map(part => part.trim())
      .includes(selector)
  );
  const match = latest ? matches.at(-1) : matches[0];
  expect(match, `Missing CSS selector ${selector}`).toBeDefined();
  return Object.fromEntries(
    [...match![2].matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(
      ([, property, value]) => [property, normalise(value)]
    )
  );
}
function hash(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}
async function renderRoute(path: string) {
  navigation.pathname = path;
  const node = await Page({
    params: Promise.resolve({ slug: path.split("/").filter(Boolean) }),
    searchParams: Promise.resolve({}),
  });
  return renderToStaticMarkup(node);
}

const expectedServices = [
  [
    "training-development",
    "Training & Development",
    "Build capability that lasts.",
  ],
  [
    "digital-transformation",
    "Digital Transformation & Implementation",
    "Make transformation meaningful.",
  ],
  [
    "ai-strategy-governance",
    "AI Strategy & Governance",
    "Adopt AI with clarity and confidence.",
  ],
] as const;

// Independently pinned from feature 9e0cacc's content/project-implementation.json,
// not the mutable public CMS record or the superseded Content-20 fixture.
const implementationApproved = {
  title: "Project Implementation & Change Adoption",
  duration: "12–24 weeks",
  durationLabel: "12–24 WEEKS · TYPICAL ENGAGEMENT",
  cardDescription: "Deliver your new system or process with clear governance, and make sure people are ready to use it.",
  subtitle: "New systems and processes delivered through coordinated implementation, with people prepared to adopt new ways of working.",
  challenge: [
    "Organisations invest in new technologies, processes and transformation programmes expecting measurable improvements.",
    "But implementation can become difficult when responsibilities are unclear, vendors and internal teams work to different plans, decisions are delayed and employees are not properly prepared for change.",
    "The result can be missed milestones, low adoption, persistent workarounds and benefits that never fully materialise.",
    "MOYERA brings project delivery and change adoption together, helping organisations manage implementation while preparing their people to work differently.",
  ],
  deliverables: [
    "An accountable MOYERA delivery lead coordinating the implementation, with clear responsibilities across your organisation, technical vendors and delivery partners.",
    "An integrated delivery plan covering milestones, dependencies, governance, risks and decision points.",
    "Stakeholder engagement, change impact assessment and a practical communications plan.",
    "Process assessment and redesign to support new systems and ways of working.",
    "Role-based training, quick-reference guides and go-live preparation.",
    "Adoption measurement, issue resolution support and knowledge transfer, as agreed in the project scope.",
  ],
  engagement: {
    duration: "Typically 12–24 weeks for a defined implementation engagement; larger or more complex programmes scoped separately.",
    format: "On-site, remote or hybrid; English or Portuguese, subject to delivery-team availability.",
    fee: "Fixed-fee milestones or an agreed delivery retainer, depending on scope and responsibilities.",
  },
} as const;
const approvedCategories: Readonly<Record<string, string>> = {
  "digital-leadership": "TRAINING",
  "workflow-pilot": "TRANSFORMATION",
  "leadership-lab": "IMPLEMENTATION",
  "ai-governance-review": "GOVERNANCE",
};
const approvedImplementationImageBase = "/images/moyera-london-project-implementation-change-adoption";
const approvedImplementationImageAlt = "Team planning a project implementation around a whiteboard, MOYERA London";
let data: Content;
let home: string;
let services: string;
let programmes: string;
let consultingCss: string;
let programmeCss: string;
let closingCss: string;
let globals: string;
beforeAll(async () => {
  data = await getContent();
  [
    home,
    services,
    programmes,
    consultingCss,
    programmeCss,
    closingCss,
    globals,
  ] = await Promise.all([
    renderRoute("/"),
    renderRoute("/what-we-do"),
    renderRoute("/what-we-do"),
    readFile("app/consulting.css", "utf8"),
    readFile("app/programme-details.css", "utf8"),
    readFile("app/closing-refinement.css", "utf8"),
    readFile("app/globals.css", "utf8"),
  ]);
});

describe("brief four: shared brand and bounded content changes", () => {

  it("keeps sample-only Insights noindex and publishes real Markdown routes with their own metadata", async () => {
    const sample = data.articles.find(article => article.isSample)!;
    const published = {
      ...sample, slug: "test-published-perspective", title: "A published perspective",
      image: "/images/insights/test.webp", isSample: false, body: [],
      markdown: "## A useful heading\n\nA **real** article.\n\n<script>unsafe</script>",
      seoTitle: "Published SEO title", metaDescription: "Published SEO description",
      publicationDate: "2026-11-17",
    };
    const loader = vi.spyOn(publishedInsights, "getPublishedInsights");
    const contentSpy = vi.spyOn(contentLoader, "getContent");
    try {
      loader.mockResolvedValue([]);
      const sampleOnly = { ...data, articles: data.articles.filter(article => article.isSample) };
      contentSpy.mockResolvedValue(sampleOnly);
      expect(metadataFor("/insights", sampleOnly).robots).toMatchObject({ index: false, follow: true });
      expect((await sitemap()).some(entry => entry.url === `${data.site.publicOrigin}/insights`)).toBe(false);
      for (const article of sampleOnly.articles) {
        const path = canonicalArticlePath(article);
        expect(metadataFor(path, sampleOnly).robots).toMatchObject({ index: false, follow: true });
        expect((await sitemap()).some(entry => entry.url === `${data.site.publicOrigin}${path}`)).toBe(false);
      }
      loader.mockResolvedValue([published]);
      const withPublished = { ...sampleOnly, articles: [...sampleOnly.articles, published] };
      contentSpy.mockResolvedValue(withPublished);
      const path = canonicalArticlePath(published);
      expect(allRoutes(withPublished).find(route => route.path === path)).toMatchObject({
        title: published.seoTitle, description: published.metaDescription,
      });
      expect(legacyDestination(`/london/insights/${published.slug}`, withPublished)).toBe(path);
      expect(metadataFor("/insights", withPublished).robots).toMatchObject({ index: true, follow: true });
      expect(metadataFor(path, withPublished)).toMatchObject({
        title: { absolute: published.seoTitle }, description: published.metaDescription,
        alternates: { canonical: `${data.site.publicOrigin}${path}` },
        robots: { index: true, follow: true },
        openGraph: { type: "article", images: [{ url: `${data.site.publicOrigin}${published.image}`, alt: published.title }] },
      });
      const urls = (await sitemap()).map(entry => entry.url);
      expect(urls).toContain(`${data.site.publicOrigin}/insights`);
      expect(urls).toContain(`${data.site.publicOrigin}${path}`);
      expect(urls).not.toContain(`${data.site.publicOrigin}${canonicalArticlePath(sample)}`);
      const html = await renderRoute(path);
      expect(html).toContain("<h2>A useful heading</h2>");
      expect(html).toContain("<strong>real</strong>");
      expect(html).not.toContain("<script>unsafe</script>");
      expect(html).not.toContain("Sample article");
      const listing = renderToStaticMarkup(createElement(InsightsPage, { data: withPublished }));
      expect(listing).toContain(`href="${path}"`);
      for (const article of sampleOnly.articles) expect(listing).not.toContain(`href="${canonicalArticlePath(article)}"`);
    } finally {
      loader.mockRestore();
      contentSpy.mockRestore();
    }
  });


});

describe("brief four: Services and homepage share complete pillar records", () => {

  it("reads each pillar title and short copy directly from shared services instead of duplicating copy", () => {
    const changed: Content = {
      ...data,
      services: data.services.map(service => ({
        ...service,
        title: `${service.title} revised`,
        short: `${service.short} Revised shared copy.`,
      })),
    };
    for (const page of [ConsultingHomePage, ConsultingServicesPage]) {
      const html = renderToStaticMarkup(createElement(page, { data: changed }));
      for (const service of changed.services.filter(
        service => service.arm === "london"
      )) {
        expect(textContent(html)).toContain(service.title);
        expect(textContent(html)).toContain(service.short);
      }
    }
  });


  it("makes plum/white Explore buttons opt-in only on London service panels and preserves other default arrows", () => {
    const original = renderToStaticMarkup(
      createElement(ServicePanels, { services: data.services, arm: "london" })
    );
    const optedIn = renderToStaticMarkup(
      createElement(ServicePanels, {
        services: data.services,
        arm: "london",
        buttonActions: true,
      })
    );
    expect(original).not.toContain("service-panels-buttons");
    expect(original.match(/Explore the service/g)).toHaveLength(3);
    expect(original.match(/lucide-arrow-up-right/g)).toHaveLength(3);
    expect(optedIn).toContain("service-panels-london service-panels-buttons");
    expect(optedIn).not.toContain("lucide-arrow-up-right");
    expect(optedIn).not.toContain("Explore the service");
    for (const buttonActions of [undefined, true]) {
      const studios = renderToStaticMarkup(
        createElement(ServicePanels, {
          services: data.services,
          arm: "studios",
          buttonActions,
        })
      );
      expect(studios).not.toContain("service-panels-buttons");
      expect(studios.match(/Explore the service/g)).toHaveLength(2);
      expect(studios.match(/lucide-arrow-up-right/g)).toHaveLength(2);
      for (const service of data.services.filter(
        service => service.arm === "studios"
      ))
        expect(studios).toContain(`href="/studios/${service.slug}"`);
    }
    expect(
      rule(
        closingCss,
        ".service-panels-london.service-panels-buttons .service-panel-action"
      )
    ).toMatchObject({
      background: "#4e3554",
      color: "#fff",
      border: "0",
      "border-radius": "0",
      "min-height": "44px",
    });
  });
});

describe("brief four: flagship programme anchors, media and corrected curriculum", () => {

  it("passes the identical common programme records into the extracted readonly detail component", async () => {
    const detail = elementsOfType(
      ConsultingServicesPage({ data }),
      FlagshipProgrammeDetails
    );
    const cards = elementsOfType(
      ConsultingHomePage({ data }),
      ProgrammePhotoCard
    );
    expect(detail).toHaveLength(1);
    expect(cards).toHaveLength(4);
    const records = detail[0].props.programmes as readonly Programme[];
    records.forEach((programme, index) =>
      expect(cards[index].props.programme).toBe(programme)
    );
    const before = JSON.stringify(records);
    renderToStaticMarkup(
      createElement(FlagshipProgrammeDetails, { programmes: records })
    );
    expect(JSON.stringify(records)).toBe(before);
    const source = await readFile(
      "components/FlagshipProgrammeDetails.tsx",
      "utf8"
    );
    expect(source).toContain("programmes: readonly Programme[]");
    const types = await readFile("lib/project-implementation.ts", "utf8");
    expect(types).toContain("readonly duration: string");
  });

  it("renders independently pinned approved copy for all four offerings", () => {
    // Fixed pre-editorial-save baseline, including selected feature 9e0cacc.
    const originals = [
      {
        id: "digital-leadership", title: "Digital Project, Product & AI Leadership", duration: "7–14 days",
        promise: "Equip your managers and delivery leads to take digital initiatives from idea to impact, using AI responsibly.",
        challenge: "Digital initiatives fail less often for lack of technology than for lack of clear vision, priorities, stakeholder alignment and delivery discipline. AI is now changing how projects are planned and run, and most teams haven't been shown how to use it safely.",
        benefits: ["Lead digital initiatives and products from concept to delivery", "Set vision and priorities, align stakeholders and manage scope, risk and cost", "Apply Agile and human-centred design in real delivery", "Use AI responsibly for research, planning, communication and decisions", "Measure results and present outcomes with confidence"],
      },
      {
        id: "workflow-pilot", title: "Digital Workflow Pilot", duration: "8–12 weeks",
        promise: "Prove a digital process works in one department before you roll it out everywhere.",
        challenge: "New systems often go live without anyone measuring whether they made things better. Paper approvals, slow sign-offs and duplicated steps carry on, and the investment is hard to justify.",
        benefits: ["Baseline of the current process", "Redesigned process and pilot charter with clear KPIs", "Coordinated platform set-up with your vendor or IT team", "Trained users and adoption support", "Proof-of-value report with a scale, refine or stop recommendation"],
      },
      {
        id: "leadership-lab", title: implementationApproved.title, duration: implementationApproved.duration,
        promise: implementationApproved.cardDescription, challenge: implementationApproved.challenge.join("\n\n"),
        benefits: [...implementationApproved.deliverables],
      },
      {
        id: "ai-governance-review", title: "AI Governance & Readiness Review", duration: "4–6 weeks",
        promise: "Know where AI can help, what could go wrong, and what to put in place first.",
        challenge: "Staff are already using AI tools, leaders are under pressure to show progress, and nobody is sure what is allowed. Without clear rules and priorities, organisations either stall or adopt AI in ways that create risk.",
        benefits: ["AI readiness assessment across data, skills, technology and governance", "Prioritised use-case register, ranked by value, risk and feasibility", "AI acceptable-use policy and governance framework", "AI risk register with proportionate controls", "12-month adoption roadmap and an executive briefing"],
      },
    ].map(record => ({ ...record, image: `/original/${record.id}.jpg`, focal: "50% 50%" }));
    const details = renderToStaticMarkup(createElement(FlagshipProgrammeDetails, { programmes: originals }));
    for (const record of originals) {
      const card = renderToStaticMarkup(createElement(ProgrammePhotoCard, { programme: record }));
      const article = [...details.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)]
        .map(match => match[0]).find(html => html.includes(`id="${record.id}"`))!;
      expect(textContent(card)).toContain(record.title);
      expect(textContent(card)).toContain(record.promise);
      expect(textContent(card)).toContain(record.duration);
      expect(textContent(article)).toContain(record.title);
      // A historical promise differs from today's approved default, and must
      // propagate as a CMS edit rather than silently substitute another subtitle.
      expect(textContent(article)).toContain(record.promise);
      for (const paragraph of record.challenge.split("\n\n")) expect(textContent(article)).toContain(paragraph);
      expect([...article.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(match => textContent(match[1]))).toEqual(record.benefits);
    }
  });

  it("propagates edited titles, copy, images, focal points, benefits and durations to all programme views", () => {
    const revised = expectedProgrammes.map(record => ({
      ...record, title: `Revised ${record.id}`, duration: `Updated ${record.id} duration`,
      promise: `Updated ${record.id} promise`, challenge: `Updated ${record.id} challenge`,
      benefits: [`Updated ${record.id} benefit one`, `Updated ${record.id} benefit two`],
      image: `/images/edited-${record.id}.jpg`, focal: "31% 72%",
    }));
    const html = renderToStaticMarkup(createElement(FlagshipProgrammeDetails, { programmes: revised }));
    const nav = elementWithClass(html, "nav", "programme-jump-nav");
    expect([...nav.matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map(([, href, label]) => [href, textContent(label)]))
      .toEqual(revised.map(record => [`#${approvedSectionIds[record.id]}`, record.title]));
    const comparison = elementWithClass(html, "section", "programme-comparison");
    for (const record of revised) {
      const card = renderToStaticMarkup(createElement(ProgrammePhotoCard, { programme: record }));
      const article = [...html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)]
        .map(match => match[0]).find(item => item.includes(`id="${record.id}"`))!;
      // The exact destinations are independently pinned in the preceding test;
      // still exercise every edited title here even if one destination regresses.
      expect(nav).toContain(`>${record.title}</a>`);
      expect(card).toContain(`href="${approvedSectionHref(record.id)}"`);
      for (const markup of [card, article]) {
        expect(textContent(markup)).toContain(record.title);
        expect(textContent(markup)).toContain(record.promise);
        expect(textContent(markup)).toContain(record.duration);
        expect(markup).toContain(`src="${record.image}"`);
        expect(markup).toContain(`object-position:${record.focal}`);
      }
      expect(textContent(article)).toContain(record.challenge);
      expect([...article.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(match => textContent(match[1]))).toEqual(record.benefits);
      if (["leadership-lab", "digital-leadership"].includes(record.id)) {
        expect(textContent(comparison)).toContain(record.title.toUpperCase());
        expect(textContent(comparison)).toContain(record.duration);
      }
    }
  });





  it("keeps the home plum tint over greyscale photos and detail photos untinted, full-column, square-cornered 4:3 covers", () => {
    const homeOverlay = rule(
      consultingCss,
      ".flagship-strip .programme-photo-card::before"
    );
    expect(homeOverlay.background).toBe(
      "linear-gradient( to bottom, rgba(78, 53, 84, 0.5) 0%, rgba(78, 53, 84, 0.9) 100% )"
    );
    expect(homeOverlay).toMatchObject({
      "pointer-events": "none",
      inset: "0",
      "z-index": "1",
    });
    for (const selector of [
      ".flagship-strip .programme-photo-card",
      ".flagship-strip .programme-duration",
      ".flagship-strip .programme-card-copy h3",
      ".flagship-strip .programme-card-copy p",
    ])
      expect(rule(consultingCss, selector)).toMatchObject({ color: "#fff" });
    expect(consultingCss + programmeCss).not.toMatch(
      /\.programme-detail-photo(?:::(?:before|after)|\s+[^{}]*overlay)/
    );
    const photo = rule(
      programmeCss,
      ".flagship-offers-page .programme-detail-photo"
    );
    expect(photo).toMatchObject({
      overflow: "hidden",
      position: "relative",
      width: "100%",
      "aspect-ratio": "4 / 3",
      "border-radius": "0",
      background: "transparent",
    });
    expect(photo).not.toHaveProperty("filter");
    expect(photo).not.toHaveProperty("background-image");
    expect(
      rule(programmeCss, ".flagship-offers-page .programme-detail-photo img")
    ).toMatchObject({
      width: "100%",
      height: "100%",
      "object-fit": "cover",
      position: "absolute",
    });
    expect(
      rule(
        programmeCss,
        ".flagship-offers-page .programme-detail-photo img",
        true
      )
    ).toEqual({ filter: "grayscale(1) contrast(1.08)" });
    expect(programmeCss).toMatch(
      /@media \(max-width: 959px\)[\s\S]*?\.flagship-offers-page \.flagship-offer\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/
    );
    expect(programmeCss).not.toMatch(/(?:^|[;{])\s*(?:order|grid-area)\s*:/);
    expect(
      rule(programmeCss, ".flagship-offers-page .programme-enquiry-button")
    ).toMatchObject({
      background: "#4e3554",
      color: "#fff",
      border: "0",
      "border-radius": "0",
    });
    for (const pseudo of [":hover", ":focus-visible"])
      expect(
        rule(
          programmeCss,
          `.flagship-offers-page .programme-enquiry-button${pseudo}`
        )
      ).toMatchObject({ background: "#654b70", color: "#fff" });
    expect(programmeCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("applies the identical CSS-only greyscale/contrast filter to only home programme images, detail images and the approved About portrait", () => {
    const greyscaleRules = [
      ...(consultingCss + programmeCss)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ].filter(([, , declarations]) =>
      /filter\s*:[^;]*grayscale/.test(declarations)
    );
    expect(greyscaleRules).toHaveLength(1);
    const selectors = greyscaleRules[0][1]
      .split(",")
      .map(selector => selector.trim());
    expect(selectors).toEqual([
      ".flagship-strip .programme-photo-card > .programme-photo",
      ".flagship-offers-page .programme-detail-photo img",
      ".experience-inline-photo img",
    ]);
    for (const selector of selectors)
      expect(rule(programmeCss, selector, true)).toEqual({
        filter: "grayscale(1) contrast(1.08)",
      });
    expect(
      rule(consultingCss, ".flagship-strip .programme-photo-card")
    ).toMatchObject({
      "aspect-ratio": "16 / 10",
      "min-height": "360px",
      "border-radius": "0",
      transform: "none",
      color: "#fff",
    });
    for (const pseudo of [":hover", ":focus-visible"]) {
      expect(
        rule(
          consultingCss,
          `.flagship-strip .programme-photo-card${pseudo} > .programme-photo`
        )
      ).toEqual({ transform: "scale(1.045)" });
      expect(
        rule(
          consultingCss,
          `.flagship-strip .programme-photo-card${pseudo}::before`
        )
      ).toEqual({ opacity: "0.9" });
    }
    expect(
      rule(programmeCss, ".flagship-offers-page .flagship-offer")[
        "grid-template-columns"
      ]
    ).toBe("minmax(440px, 0.95fr) minmax(0, 1.05fr)");
    expect(home + programmes).not.toMatch(/style="[^"]*(?:filter|grayscale)/);
  });

  it("reduces programme heading type without clipping text or leaking changes into the shared typography", async () => {
    const heading = rule(
      programmeCss,
      ".flagship-offers-page .flagship-offer h2"
    );
    expect(heading["font-size"]).toMatch(/^clamp\(/);
    expect(heading["font-size"]).not.toBe(
      rule(consultingCss, ".flagship-offer h2")["font-size"]
    );
    expect(heading).toMatchObject({
      "white-space": "normal",
      "text-wrap": "balance",
      "overflow-wrap": "normal",
      "word-break": "normal",
    });
    expect(heading).not.toHaveProperty("font-family");
    expect(heading).not.toHaveProperty("font-weight");
    expect(heading).not.toHaveProperty("max-height");
    expect(programmeCss).not.toMatch(/line-clamp|text-overflow:\s*ellipsis/);
    const layout = await readFile("app/website-styles.css", "utf8");
    expect(layout.indexOf('"./programme-details.css"')).toBeGreaterThan(
      layout.indexOf('"./consulting.css"')
    );
    // Actual two-line fitting is a browser visual acceptance check owned by the parent.
  });
});


const defaultClosingTitle = "Let’s illuminate what’s possible.";
const defaultClosingText =
  "A question, an ambition, a new direction. Let’s begin with a conversation.";
const homeClosingTitle = "Let's talk about your next Era.";
const homeClosingText =
  "Book a free 30-minute discovery session. Tell us about your challenge and we'll give you an honest view of where to start, and whether we're the right fit.";
const closingCases = [
  {
    name: "consulting home",
    page: (content: Content) => ConsultingHomePage({ data: content }),
    title: `${homeContent.closingLead} ${homeContent.closingEmphasis}`,
    text: homeContent.closingText,
    label: homeContent.closingLabel,
    href: () => "/contact",
  },
  {
    name: "consulting Services",
    page: (content: Content) => ConsultingServicesPage({ data: content }),
    title: "Not sure where to start?",
    text: "Tell us what you're trying to achieve. In a free 30-minute discovery session, we'll help you work out which service fits, or tell you honestly if none of them do.",
    href: () => "/contact",
  },
  {
    name: "merged Services programmes",
    page: (content: Content) => ConsultingServicesPage({ data: content }),
    title: "Not sure where to start?",
    text: "Tell us what you're trying to achieve. In a free 30-minute discovery session, we'll help you work out which service fits, or tell you honestly if none of them do.",
    href: () => "/contact",
  },
  {
    name: "About",
    page: (content: Content) => ConsultingApproachPage({ data: content }),
    title: homeClosingTitle,
    text: homeClosingText,
    href: () => "/contact",
  },
  {
    name: "Academy",
    page: (content: Content) => AcademyPage({ data: content }),
    title: "Put knowledge to work.",
    text: defaultClosingText,
    href: () => "/contact?type=Individual+Training",
  },
  {
    name: "business About London",
    page: (content: Content) =>
      BusinessAboutPage({ data: content, arm: "london" }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/contact",
  },
  {
    name: "business About Studios",
    page: (content: Content) =>
      BusinessAboutPage({ data: content, arm: "studios" }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/studios/contact",
  },
  {
    name: "business Insights London",
    page: (content: Content) =>
      BusinessInsightsPage({ data: content, arm: "london" }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/contact",
  },
  {
    name: "business Insights Studios",
    page: (content: Content) =>
      BusinessInsightsPage({ data: content, arm: "studios" }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/studios/contact",
  },
  {
    name: "service detail",
    page: (content: Content) => ServicePage({ service: content.services[0] }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: (content: Content) =>
      `/contact?type=Consulting%20Enquiry&service=${encodeURIComponent(content.services[0].title)}`,
  },
  {
    name: "course detail",
    page: (content: Content) => CoursePage({ course: content.courses[0] }),
    title: "What could you learn next?",
    text: defaultClosingText,
    href: (content: Content) =>
      `/contact?type=Individual+Training&programme=${encodeURIComponent(content.courses[0].title)}`,
  },
  {
    name: "article detail",
    page: (content: Content) => ArticlePage({ article: content.articles.find(article => article.isSample)! }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/contact",
  },
  {
    name: "project detail",
    page: (content: Content) => ProjectPage({ project: content.projects[0] }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/studios/contact?type=Creative+Project",
  },
  {
    name: "Story",
    page: (content: Content) => StoryPage({ data: content }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/contact",
  },
  {
    name: "Insights",
    page: (content: Content) => InsightsPage({ data: content }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/contact",
  },
  {
    name: "Portfolio",
    page: (content: Content) => PortfolioPage({ data: content }),
    title: defaultClosingTitle,
    text: defaultClosingText,
    href: () => "/studios/contact?type=Creative+Project",
  },
      ];

describe("brief four: all existing EndCTA call sites keep their own copy and destinations", () => {

  it("retains the homepage closing palette, white/plum button and typography while allowing longer titles to wrap", async () => {
    expect(rule(consultingCss, ".end-cta.dark-section")).toMatchObject({
      background: "#4e3554",
      color: "#fff",
    });
    expect(rule(consultingCss, ".end-cta.end-cta-centred")).toMatchObject({
      "text-align": "center",
    });
    expect(
      rule(consultingCss, ".end-cta.end-cta-centred .end-cta-row")
    ).toMatchObject({ "flex-direction": "column", "align-items": "center" });
    expect(
      rule(consultingCss, ".end-cta.end-cta-centred .action-link")
    ).toMatchObject({
      background: "#fff",
      color: "var(--purple)",
      border: "0",
      "border-radius": "0",
    });
    expect(rule(closingCss, ".end-cta.end-cta-centred h2")).toMatchObject({
      "white-space": "normal",
      "max-width": "100%",
    });
    expect(rule(closingCss, ".end-cta.end-cta-centred h2")).not.toHaveProperty(
      "font-size"
    );
    expect(rule(globals, ".end-cta h2")["font-size"]).toBe(
      "clamp(55px, 5.8vw, 85px)"
    );
    const layout = await readFile("app/website-styles.css", "utf8");
    expect(layout.indexOf('"./closing-refinement.css"')).toBeGreaterThan(
      layout.indexOf('"./consulting.css"')
    );
    const callSites = await Promise.all(
      [
        "ConsultingPages",
        "BusinessPages",
        "BusinessEditorialPages",
        "EditorialPages",
        "DetailPages",
      ].map(name => readFile(`components/${name}.tsx`, "utf8"))
    );
    expect(
      callSites.reduce(
        (count, source) => count + [...source.matchAll(/<EndCTA\b/g)].length,
        0
      )
    ).toBe(13);
  });
});
