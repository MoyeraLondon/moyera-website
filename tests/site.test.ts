import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConsultingHomePage } from "../components/ConsultingPages";
import { visibleText } from "./hero-method-media-helpers";
import { getContent } from "../lib/content";
import {
  allRoutes,
  metadataFor,
  legacyDestination,
  staticRoutes,
} from "../lib/routes";
import {
  createMailto,
  enquirySchema,
  enquiryTypes,
  typesForBusiness,
} from "../lib/enquiry";
import { POST } from "../app/api/enquiries/route";
import robots from "../app/robots";
import {
  BRAND_LOGOS,
  BRAND_CORE_LOGOS,
  BRAND_MOTTO,
  BRAND_PALETTE,
} from "../lib/brand";
import { readFile } from "node:fs/promises";
import {
  businessForPath,
  businessNavigation,
  articleBusiness,
  articlePath,
} from "../lib/business";
import { expandedStylesheetOrder } from "./stylesheet-order";
import { SEO_ARTICLE_PATHS } from "./seo-migration-helpers";
import approvedPdf from "./fixtures/pdf-insight-record-approved.json";

const example = {
  type: "Creative Project",
  name: "Example Name",
  email: "example@example.com",
  organisation: "Example",
  interest: "Branding",
  message: "A sufficiently detailed project enquiry for a validation test.",
  budget: "To discuss",
  timeline: "To discuss",
  consent: true,
  website: "",
};
describe("complete content and routes", () => {
  it("uses white as the main canvas with dark and light purples supporting", async () => {
    expect(BRAND_PALETTE.white).toBe("#FFFFFF");
    expect(BRAND_PALETTE.shellPurple).toBe("#4E3554");
    expect(BRAND_PALETTE.paleLilac).toBe("#CFC3E0");
    expect(BRAND_PALETTE.lightLavender).toBe("#F7F4EF");
    const css = await readFile("app/globals.css", "utf8");
    for (const selector of [
      "body",
      ".site-header",
      ".site-footer",
      ".hero-wordmark",
    ]) {
      const rule = css.match(
        new RegExp(
          `(?:^|\\n)${selector.replace(/[.*]/g, "\\$&")} \\{([^}]+)\\}`
        )
      );
      expect(rule?.[1]).toContain("background: var(--white)");
    }
    expect(css).toMatch(/\.dark-section \{[^}]*background: var\(--purple\)/);
    expect(css).toMatch(/\.page-hero \{[^}]*background: var\(--purple\)/);
    expect(css).toContain("--muted: #5e5470;");
    expect(css).toMatch(/\.end-cta \{[^}]*background: var\(--light-lavender\)/);
    expect(css).toMatch(
      /\.hero-links \.action-link:first-child \{[^}]*color: var\(--white\)/
    );
    expect(css).not.toMatch(/#392445|rgba\(57, 36, 69/);
  });
  it("uses the supplied business email and all requested service areas", async () => {
    const content = await getContent();
    expect(content.site.email).toBe("info@moyera.com");
    expect(content.services).toHaveLength(5);
    expect(JSON.stringify(content.services)).not.toMatch(
      /identity and access management/i
    );
    expect(content.services.filter(s => s.arm === "london")).toHaveLength(3);
    expect(content.courses).toHaveLength(13);
    expect(new Set(content.courses.map(c => c.category)).size).toBe(4);
  });
  it("uses the approved apex origin and indexes public pages even without a content origin", async () => {
    const content = await getContent();
    const unconfigured = {
      ...content,
      site: { ...content.site, publicOrigin: "" },
    };
    const metadata = metadataFor(
      "/london/academy/ai-foundations",
      unconfigured
    );
    expect(metadata.title).toEqual({ absolute: "AI Foundation Skills Course | MOYERA London" });
    expect(metadata.alternates).toEqual({ canonical: "https://moyera.com/academy/ai-foundations", languages: { "en-GB": "https://moyera.com/academy/ai-foundations" } });
    expect(metadata.robots).toMatchObject({ index: true, follow: true });
    expect(metadataFor("/does-not-exist", content).robots).toMatchObject({
      index: false,
      follow: true,
    });
  });
  it("keeps samples noindex and the approved published article indexable despite a conflicting origin", async () => {
    const previous = process.env.SITE_URL;
    try {
      process.env.SITE_URL = "https://example.com";
      // Approved crawler-specific rules retain API/private/error exclusions.
      expect((await robots()).rules).toEqual(["*", "GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "OAI-SearchBot"].map(userAgent => ({ userAgent, allow: "/", disallow: ["/api/", "/admin", "/test", "/tests", "/thank-you", "/404"] })));
      const content = await getContent();
      for (const article of content.articles.filter(article => article.isSample)) {
        expect(metadataFor(SEO_ARTICLE_PATHS[article.slug], content).robots).toMatchObject({ index: false, follow: true });
        expect(metadataFor(`/insights/${article.slug}`, content).robots).toMatchObject({ index: false, follow: true });
      }
      expect(metadataFor(SEO_ARTICLE_PATHS[approvedPdf.slug], content).robots).toMatchObject({ index: true, follow: true });
    } finally {
      if (previous === undefined) delete process.env.SITE_URL;
      else process.env.SITE_URL = previous;
    }
  });
});
describe("secure truthful enquiries", () => {
  it("accepts valid enquiries and rejects invalid input, consent and spam", () => {
    expect(enquirySchema.safeParse(example).success).toBe(true);
    expect(
      enquirySchema.safeParse({ ...example, email: "invalid" }).success
    ).toBe(false);
    expect(
      enquirySchema.safeParse({ ...example, message: "short" }).success
    ).toBe(false);
    expect(
      enquirySchema.safeParse({ ...example, consent: false }).success
    ).toBe(false);
    expect(
      enquirySchema.safeParse({ ...example, website: "spam" }).success
    ).toBe(false);
    for (const type of enquiryTypes)
      expect(enquirySchema.safeParse({ ...example, type }).success).toBe(true);
  });
  it("creates an encoded draft, not a fabricated delivery confirmation", () => {
    const data = enquirySchema.parse(example);
    const draft = createMailto("info@moyera.com", data);
    expect(draft.href).toMatch(/^mailto:info@moyera.com\?subject=/);
    expect(draft.body).toContain("Indicative budget: To discuss");
    expect(decodeURIComponent(draft.href)).toContain("Creative Project");
  });
  it("explicitly returns unavailable when delivery is not connected", async () => {
    const response = await POST(
      new Request("https://example.com/api/enquiries", {
        method: "POST",
        body: JSON.stringify(example),
      })
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/not connected/),
    });
  });
});

describe("consulting-first experience", () => {
  it("keeps public navigation and detail routes on the short canonical paths", async () => {
    const content = await getContent();
    const links = businessNavigation("london");
    expect(
      links.every(link =>
        [
          "/",
          "/what-we-do",
          "/what-we-do#programmes",
          "/about",
          "/insights",
          "/contact",
        ].includes(link.href)
      )
    ).toBe(true);
    for (const suffix of ["about", "contact", "insights"])
      expect(
        allRoutes(content).some(route => route.path === `/${suffix}`)
      ).toBe(true);
    expect(
      allRoutes(content).some(route => route.path.startsWith("/studios"))
    ).toBe(false);
    expect(businessForPath("/london/academy/ai-foundations")).toBe("london");
    expect(businessForPath("/")).toBeNull();
  });
  it("redirects older London Academy URLs to their short canonical owner", async () => {
    const content = await getContent();
    expect(legacyDestination("/london/academy", content)).toBe("/academy");
    expect(legacyDestination("/london/academy/ai-foundations", content)).toBe(
      "/academy/ai-foundations"
    );
    expect(
      legacyDestination(
        "/london/insights/ai-governance-before-adoption-public-sector",
        content
      )
    ).toBe("/insights/why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector");
    expect(legacyDestination("/academy/not-real", content)).toBeUndefined();
  });
  it("restricts enquiry choices to the London offering", async () => {
    expect(typesForBusiness("london")).not.toContain("Creative Project");
    expect(
      enquirySchema.safeParse({ ...example, business: "london" }).success
    ).toBe(false);
  });
});

describe("clear cinematic business identities", () => {
  it("keeps advisory and photography stock media separate and editable", async () => {
    const content = await getContent();
    const london = content.site.businessMedia.london;
    const studios = content.site.businessMedia.studios;
    expect(london.video).toMatch(/\.mp4$/);
    expect(studios.video).toMatch(/\.mp4$/);
    expect(london.video).not.toEqual(studios.video);
    expect(london.alt).toMatch(/professional group|conference table/i);
    expect(studios.alt).toMatch(/photography|camera|creative process/i);
    expect(london.credit).toContain("Unsplash");
    expect(london.videoCredit).toContain("Pexels");
    expect(studios.credit).toContain("Owner-supplied");
    const pages = await readFile("components/BusinessPages.tsx", "utf8");
    expect(pages).toContain('<CinematicHero arm="london"');
    expect(pages).toContain('<CinematicHero arm="studios"');
    expect(pages).not.toContain("AI-generated artwork");
  });
  it("provides motion controls, mute, viewport pausing and preference-safe poster fallback", async () => {
    const media = await readFile("components/MotionMedia.tsx", "utf8");
    expect(media).toContain("prefers-reduced-motion: reduce");
    expect(media).toContain("saveData");
    expect(media).toContain("IntersectionObserver");
    expect(media).toContain("element.pause()");
    expect(media).toContain("motion-poster");
    expect(media).toContain("muted");
    expect(media).toContain("playsInline");
    expect(media).toContain("Pause motion");
    expect(media).toContain("Play motion");
    expect(media).toContain("setFailed(true)");
  });
});

describe("compact professional refinement", () => {
  it("uses existing offerings and owned sample perspectives rather than invented proof points", async () => {
    const source = await readFile("components/BusinessOverview.tsx", "utf8");
    const pages = await readFile("components/BusinessPages.tsx", "utf8");
    expect(source).toContain("service.arm === arm");
    expect(source).toContain("service.offerings.slice(0, 3)");
    expect(source).toContain("articleBusiness(article) === arm");
    expect(source).toContain("href={articlePath(article)}");
    expect(source.replace(/\s+/g, " ")).toContain(
      "not published research or verified studies"
    );
    expect(source).toContain("{article.label}");
    expect(source).toContain('href="/academy"');
    for (const arm of ["london", "studios"]) {
      expect(pages).toContain(`<BusinessShortcuts arm="${arm}"`);
      expect(pages).toContain(
        `<ServicePanels services={data.services} arm="${arm}"`
      );
      expect(pages).toContain(`business-home business-${arm}`);
    }
    for (const id of ["services", "creative-work"])
      expect(pages).toContain(`id="${id}"`);
    expect(pages).toContain(
      '<PerspectivePreview articles={data.articles} arm="london"'
    );
    expect(pages.match(/<EnquiryForm/g)).toHaveLength(2);
    expect(pages).toContain("<StudioApproach />");
    expect(pages).toContain("<ConsultancyApproach />");
    expect(await readFile("components/StudioApproach.tsx", "utf8")).toContain(
      'id="approach"'
    );
    expect(await readFile("components/StudioApproach.tsx", "utf8")).toContain(
      'id="creative-approach"'
    );
  });
});

describe("professional character and Studios creative direction", () => {
  it("has controlled accessible creative-process buttons and honest descriptions", async () => {
    const source = await readFile("components/StudioApproach.tsx", "utf8");
    expect(source).toContain("useId()");
    expect(source).toContain("useState<number | null>(0)");
    expect(source).toContain("aria-expanded={expanded}");
    expect(source).toContain("aria-controls=");
    expect(source).toContain("hidden={!expanded}");
    expect(source).toContain('role="region"');
    expect(source).toContain("aria-labelledby=");
    expect(source).toContain("setActive(expanded ? null : index)");
    expect(source).toContain('href="/studios/contact"');
    expect(source).not.toMatch(
      /testimonial|award|clients|accredited|setInterval/
    );
  });
});

describe("shared sleek editorial business design", () => {
  it("keeps matching visual language with different media and all owned services", async () => {
    const css = await readFile("app/character.css", "utf8");
    const pages = await readFile("components/BusinessPages.tsx", "utf8");
    const hero = await readFile("components/CinematicHero.tsx", "utf8");
    expect(css).toContain("--editorial-serif");
    expect(css).toContain(".consultancy-light-table");
    expect(css).toMatch(
      /\.cinematic-london h1 \{[^}]*font-family: var\(--serif\)/
    );
    expect(css).toContain(".business-home .service-panel::before");
    expect(css).toContain("content: none;");
    expect(pages).toContain("<ConsultancyApproach />");
    expect(pages).toContain("<StudioApproach />");
    expect(pages).toContain("businessMedia.london.image");
    expect(pages).toContain("businessMedia.studios.image");
    expect(hero).toContain("visualiser={london && !homepage}");
    expect(hero).toContain("STRATEGY / TECHNOLOGY / CHANGE");
  });
  it("preserves the three-part methodology and independent business destinations", async () => {
    const source = await readFile("components/StudioApproach.tsx", "utf8");
    expect(source).toContain("function EditorialApproach");
    expect(source).toContain("stages={studioStages}");
    expect(source).toContain("stages={consultancyStages}");
    expect(source).toContain('href="/contact"');
    expect(source).toContain('href="/studios/contact"');
    expect(source).toContain('id="approach"');
    expect(source).toContain('id="creative-approach"');
    for (const title of ["Enable", "Implement", "Embed"])
      expect(source).toContain(`title: "${title}"`);
    expect(source).toContain(
      "Create the conditions for change through leadership alignment, readiness assessment, stakeholder engagement and capability building."
    );
    expect(source).toContain(
      "Make change sustainable through coaching, capability transfer, benefits realisation, performance monitoring and continuous improvement."
    );
    expect(source).toContain("String(stages.length).padStart");
  });
});
