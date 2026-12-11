import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CONTACT_FAQ_ITEMS } from "../lib/contact-faq";
import { ContactFAQSection } from "../components/ContactFAQSection";

const sectionSource = readFileSync("components/ContactFAQSection.tsx", "utf8");
const accordionSource = readFileSync(
  "components/ContactFAQAccordion.tsx",
  "utf8"
);
const cssSource = readFileSync("app/contact-faq.css", "utf8");

const expectedItems = [
  [
    "What does a digital transformation and implementation consultancy do?",
    "We help organisations work out where digital can improve how they operate, plan the change, and deliver it. At MOYERA London that covers digital strategy, process redesign, project delivery and helping your people adopt new ways of working.",
  ],
  [
    "How can AI consulting help my organisation?",
    "We help you decide where artificial intelligence adds value, which AI tools are safe to use, and what rules and controls you need. The result is a practical AI strategy your team can follow.",
  ],
  [
    "What is AI governance, and do we need it?",
    "AI governance is the set of roles, policies and controls that decide how AI is chosen, approved and used in your organisation. If your staff already use AI tools, you need it, so that data, quality and risk are managed.",
  ],
  [
    "Do you offer AI training for teams and leaders?",
    "Yes. Our AI Foundation course is available now, with Intermediate and Advanced levels coming soon. We also run AI for business and leadership. Sessions are practical and tailored to your organisation.",
  ],
  [
    "What other training courses do you offer?",
    "Digital transformation, digital leadership, project and product management, Agile and human-centred design. Our flagship programme, Digital Project, Product & AI Leadership, brings these together.",
  ],
  [
    "Is your training delivered online or in person?",
    "Both. We deliver on-site, remotely or as a mix, in English, with translation support available.",
  ],
  [
    "What happens in a free discovery session?",
    "It's a 30-minute conversation. You tell us about your challenge, we ask a few questions, and we tell you honestly whether we can help and where we'd start. There's no obligation.",
  ],
  [
    "Are you independent of software vendors?",
    "Yes. We don't resell software, so our recommendations on AI tools and platforms are based only on what fits your organisation and your budget.",
  ],
] as const;

describe("Contact FAQ", () => {
  it("renders exactly the eight supplied pairs with the approved translation-support answer", () => {
    const html = renderToStaticMarkup(createElement(ContactFAQSection));
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    expect(schema.mainEntity.map((item: { name: string; acceptedAnswer: { text: string } }) => [item.name, item.acceptedAnswer.text])).toEqual(expectedItems);
    expect(CONTACT_FAQ_ITEMS.map(item => item.question)).toEqual(expectedItems.map(([question]) => question));
  });

  it("uses the same data array for the accordion and FAQPage JSON-LD", () => {
    expect(sectionSource).toContain('import { CONTACT_FAQ_ITEMS } from "@/lib/contact-faq"');
    expect(sectionSource).toContain("items={CONTACT_FAQ_ITEMS}");
    expect(sectionSource).toContain('"@type": "FAQPage"');
    expect(sectionSource).toContain('"@type": "Question"');
    expect(sectionSource).toContain('"@type": "Answer"');
    expect(sectionSource).toContain("mainEntity: CONTACT_FAQ_ITEMS.map");
    expect(sectionSource).toContain('.replace(/</g, "\\\\u003c")');
  });

  it("renders semantic H3 buttons with stable relationships and all answers in SSR markup", () => {
    expect(accordionSource).toContain("<h3>");
    expect(accordionSource).toContain('<button');
    expect(accordionSource).toContain('type="button"');
    expect(accordionSource).toContain("id={triggerId}");
    expect(accordionSource).toContain("aria-controls={panelId}");
    expect(accordionSource).toContain("aria-expanded={isOpen}");
    expect(accordionSource).toContain('id={panelId}');
    expect(accordionSource).toContain('aria-labelledby={triggerId}');
    expect(accordionSource).toContain('aria-hidden={!isOpen}');
    expect(accordionSource).toContain('inert={!isOpen}');
    expect(accordionSource).toContain("<p>{item.answer}</p>");
    expect(accordionSource).toContain("useState<number | null>(0)");
    expect(accordionSource).toContain("current === index ? null : index");
  });

  it("contains the requested visual, motion, state, and mobile contracts", () => {
    expect(cssSource).toContain(".contact-faq-section {");
    expect(cssSource).toContain("background: #f7f4ef");
    expect(cssSource).toContain("padding: 72px 0");
    expect(cssSource).toContain("color: #4e3554");
    expect(cssSource).toContain("color: #1f1a26");
    expect(cssSource).toContain("border-bottom: 1px solid #cfc3e0");
    expect(cssSource).toContain("grid-template-rows: 0fr");
    expect(cssSource).toContain("grid-template-rows: 1fr");
    expect(cssSource).toContain("250ms ease");
    expect(cssSource).toContain("outline: 2px solid #4e3554");
    expect(cssSource).toContain("@media (max-width: 767.98px)");
    expect(cssSource).toContain("padding-right: 20px");
    expect(cssSource).toContain("padding-left: 20px");
    expect(cssSource).toContain("min-height: 56px");
    expect(cssSource).toContain("font-size: 20px !important");
    expect(cssSource).toContain("text-transform: none");
  });
});
