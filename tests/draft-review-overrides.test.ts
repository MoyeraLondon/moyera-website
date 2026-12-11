import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { getContent } from "../lib/content";
import { CONTACT_FAQ_ITEMS } from "../lib/contact-faq";
import {
  implementationStructuredData,
  IMPLEMENTATION_PATH,
} from "../lib/project-implementation";
import { ContactFAQSection } from "../components/ContactFAQSection";
import {
  ConsultingHomePage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import { ServicePage, CoursePage } from "../components/DetailPages";

const data = await getContent();
const home = renderToStaticMarkup(createElement(ConsultingHomePage, { data }));
const whatWeDo = renderToStaticMarkup(
  createElement(ConsultingServicesPage, { data })
);
const anchors = (html: string) => html.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? [];

describe("owner review overrides: Contact-only FAQ and brochure actions", () => {
  it("preserves Contact FAQ source byte-for-byte and its eight exact questions/answers", () => {
    expect(readFileSync("components/ContactFAQSection.tsx", "utf8")).toBe(
      execFileSync("git", ["show", "HEAD:components/ContactFAQSection.tsx"], {
        encoding: "utf8",
      })
    );
    expect(CONTACT_FAQ_ITEMS).toHaveLength(8);
    const html = renderToStaticMarkup(createElement(ContactFAQSection));
    expect(html).toContain("contact-faq-section");
    const script = html.match(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
    )?.[1];
    expect(script).toBeDefined();
    expect(JSON.parse(script!).mainEntity).toEqual(
      CONTACT_FAQ_ITEMS.map(item => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      }))
    );
  });
  it.each([
    ["Home", home],
    ["What We Do", whatWeDo],
    [
      "Service",
      renderToStaticMarkup(
        createElement(ServicePage, {
          service: data.services.find(
            item => item.slug === "training-development"
          )!,
        })
      ),
    ],
    [
      "Course",
      renderToStaticMarkup(
        createElement(CoursePage, { course: data.courses[0] })
      ),
    ],
  ])("does not render any FAQ section on %s", (_name, html) => {
    expect(html).not.toMatch(
      /seo-faq-section|implementation-faq-title|contact-faq-section|FAQPage/
    );
  });
  it("removes the separate Implementation FAQ schema but keeps its Service/BreadcrumbList", () => {
    expect(
      implementationStructuredData()["@graph"].map(node => node["@type"])
    ).toEqual(["Service", "BreadcrumbList"]);
  });
  it("keeps Home section 03 Learn more linked to matching What We Do sections in the same tab", () => {
    const cards = anchors(home).filter(a =>
      a.includes('class="offer-card programme-photo-card"')
    );
    expect(cards).toHaveLength(4);
    const implementation = cards.find(a =>
      a.includes('data-programme="leadership-lab"')
    )!;
    expect(implementation).toContain(`href="${IMPLEMENTATION_PATH}"`);
    expect(implementation).toContain("Learn more");
    expect(implementation).toContain("12–28 weeks");
    expect(implementation).not.toMatch(
      /Download Brochure|\bdownload=|\btarget=|PDF, opens/
    );
    for (const [id, section] of [
      ["digital-leadership", "digital-project-product-ai-leadership"],
      ["workflow-pilot", "digital-workflow-pilot"],
      ["ai-governance-review", "ai-governance-readiness-review"],
    ])
      expect(cards.find(a => a.includes(`data-programme="${id}"`))).toContain(
        `href="/what-we-do#${section}"`
      );
  });
  it("keeps all four What We Do brochure URLs and removes every brochure-button icon", () => {
    const buttons = anchors(whatWeDo).filter(a =>
      /class="[^"]*programme-brochure-button/.test(a)
    );
    expect(buttons).toHaveLength(4);
    const expected = [
      "/brochures/MOYERA-Digital-Project-Product-AI-Leadership-b04c5748c8f8.pdf",
      "/brochures/MOYERA-Digital-Workflow-Pilot-57dfb494f16d.pdf",
      "/brochures/MOYERA-Project-Implementation-Change-Adoption-e533264f0836.pdf",
      "/brochures/MOYERA-AI-Governance-Readiness-Review-6a212594195b.pdf",
    ];
    for (const [index, button] of buttons.entries()) {
      expect(button).toContain(`href="${expected[index]}"`);
      expect(button).toMatch(/download brochure/i);
      expect(button).not.toMatch(/<svg\b|<img\b|lucide|<i\b/);
    }
  });
});
