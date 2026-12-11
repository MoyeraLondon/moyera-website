import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { sourceBeforeLegalRedesign } from "./legal-policy-migration-helpers";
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
import {
  ConsultingApproachPage,
  ConsultingHomePage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import { ServicePage } from "../components/DetailPages";
import { Footer } from "../components/Footer";
import { ServiceDeliverySection } from "../components/ServiceDeliverySection";
import { ServiceScopeAccordion } from "../components/ServiceScopeAccordion";
import { WhyMoyeraBlocks } from "../components/WhyMoyeraBlocks";
import { WhyMoyeraSection } from "../components/WhyMoyeraSection";
import { BRAND_CORE_LOGOS, BRAND_MOTTO } from "../lib/brand";
import { getContent, type Content } from "../lib/content";
import {
  getServiceScopeItems,
  SERVICE_SCOPE_ITEMS,
} from "../lib/service-scope";
import { expandedStylesheetOrder } from "./stylesheet-order";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

// Node SSR/source contracts only. Browser keyboard behavior, actual geometry,
// sticky scrolling, image crop, and computed colors are checked by the parent.
const scopeCopy = {
  "digital-transformation": [
    [
      "Digital transformation strategy",
      "A clear plan for where digital can improve your organisation, what to do first, and how you will measure progress.",
    ],
    [
      "Digital maturity and readiness assessments",
      "A structured review of your people, processes, data and technology, showing where you stand today and what is holding you back.",
    ],
    [
      "Business process improvement and redesign",
      "We map how work gets done now, remove the steps that waste time, and redesign processes before any technology is added.",
    ],
    [
      "Transformation roadmaps",
      "A phased plan with priorities, owners, costs and milestones, so everyone knows what happens when.",
    ],
    [
      "Project and programme management",
      "Hands-on leadership of your projects, keeping scope, budget, risks and suppliers under control from start to finish.",
    ],
    [
      "Product management advisory",
      "Guidance on defining digital products and services around real user needs, with clear priorities your team can deliver.",
    ],
    [
      "Digital implementation leadership",
      "An experienced lead on your side during delivery, coordinating your team and your technology suppliers and keeping decisions moving.",
    ],
    [
      "Stakeholder engagement and organisational change",
      "We involve the people affected early, communicate clearly, and prepare teams so new ways of working are adopted.",
    ],
    [
      "Technology adoption and benefits realisation",
      "We track whether new systems are being used, and whether they deliver the time, cost or service improvements you expected.",
    ],
  ],
  "ai-strategy-governance": [
    [
      "AI readiness and maturity assessments",
      "A review of your data, skills, technology and governance that shows how ready you are for AI and what to put in place first.",
    ],
    [
      "AI strategy and implementation roadmaps",
      "A practical plan for where AI will add value in your organisation, in what order, and with what investment.",
    ],
    [
      "AI governance frameworks",
      "Clear roles, decision rights and controls for how AI is chosen, approved, used and monitored.",
    ],
    [
      "Responsible AI policies",
      "Plain-language rules for staff on which AI tools are allowed, what data can be used, and where human review is required.",
    ],
    [
      "AI use-case identification and prioritisation",
      "We work with your teams to find AI opportunities and rank them by value, risk and feasibility.",
    ],
    [
      "AI risk assessment and advisory",
      "We identify the risks of a planned use of AI, such as data protection, bias, accuracy and security, and recommend proportionate controls.",
    ],
    [
      "Workforce AI enablement",
      "Practical support that helps staff use approved AI tools confidently and safely in their daily work.",
    ],
    [
      "AI adoption and change management",
      "We plan the rollout, prepare teams and track usage, so AI tools become part of how work is done.",
    ],
    [
      "AI literacy and leadership workshops",
      "Short sessions that give leaders and teams a shared understanding of what AI can and cannot do.",
    ],
  ],
  "training-development": [
    [
      "Digital transformation and digital leadership",
      "How to lead digital change: setting direction, choosing priorities and bringing people with you.",
    ],
    [
      "AI Foundation",
      "Three levels of AI training, from core concepts and safe everyday use to applying AI in complex work.",
    ],
    [
      "AI Intermediate",
      "In development. Get in touch to hear when it launches.",
    ],
    [
      "AI Advanced",
      "In development. Get in touch to hear when it launches.",
    ],
    [
      "AI for business and leadership",
      "What leaders need to know to make sound decisions on AI investment, risk and governance.",
    ],
    [
      "Digital Project, Product & AI Leadership (flagship)",
      "Our 10-module programme in project and product management, Agile, human-centred design and applied AI, delivered over 7–14 days.",
    ],
    [
      "Project & Product Management",
      "How to plan, deliver and improve projects and products that meet real user needs.",
    ],
    [
      "Agile ways of working",
      "Practical Agile methods for planning, delivering and improving work in short cycles.",
    ],
    [
      "Change management and digital adoption",
      "How to prepare people for change, and make sure new tools and processes are used.",
    ],
    [
      "Human-centred design",
      "Methods for understanding users and designing services around what they need.",
    ],
  ],
} as const;
const slugs = Object.keys(scopeCopy) as (keyof typeof scopeCopy)[];

function text(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
function element(html: string, tag: string, className: string) {
  const opening = [
    ...html.matchAll(
      new RegExp(`<${tag}\\b[^>]*\\bclass="([^"]*)"[^>]*>`, "g")
    ),
  ].find(match => match[1].split(/\s+/).includes(className));
  expect(opening, `Missing ${tag}.${className}`).toBeDefined();
  const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, "g");
  tags.lastIndex = opening!.index!;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(opening!.index!, tags.lastIndex);
  }
  throw new Error(`Unclosed ${tag}.${className}`);
}
function instances(
  node: ReactNode,
  type: unknown
): ReactElement<Record<string, unknown>>[] {
  return Children.toArray(node).flatMap(child =>
    !isValidElement<Record<string, unknown>>(child)
      ? []
      : [
          ...(child.type === type ? [child] : []),
          ...instances(child.props.children as ReactNode, type),
        ]
  );
}
function rule(css: string, selector: string, latest = false) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  // Aggregate repeated matching rules in the base layer, not phone or
  // reduced-motion overrides. A supplied media-only slice stays intact.
  const layer = clean.trimStart().startsWith("@media")
    ? clean
    : clean.split("@media")[0];
  const rows = [...layer.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
    ([, selectors]) =>
      selectors
        .split(/,(?![^()]*\))/)
        .map(value => value.trim().replace(/\s+/g, " "))
        .includes(selector)
  );
  expect(rows.length, `Missing CSS ${selector}`).toBeGreaterThan(0);
  return Object.fromEntries(
    [
      ...(latest
        ? rows.at(-1)![2]
        : rows.map(row => row[2]).join("\n")
      ).matchAll(/([\w-]+)\s*:\s*([^;]+);/g),
    ].map(([, name, value]) => [name, value.trim().replace(/\s+/g, " ")])
  );
}
let data: Content;
let scopeCss: string;
let whyCss: string;
let deliveryCss: string;
let footerCss: string;
beforeAll(async () => {
  [data, scopeCss, whyCss, deliveryCss, footerCss] = await Promise.all([
    getContent(),
    readFile("app/service-scope.css", "utf8"),
    readFile("app/why-redesign.css", "utf8"),
    readFile("app/delivery-redesign.css", "utf8"),
    readFile("app/footer-lilac.css", "utf8"),
  ]);
});

describe("requested three retained service scope accordions", () => {
  it.each(slugs)(
    "keeps the exact ordered title and paragraph array for actual slug %s",
    slug => {
      expect(
        SERVICE_SCOPE_ITEMS[slug].map(item => [item.title, item.paragraph])
      ).toEqual(scopeCopy[slug]);
      const service = data.services.find(
        item => item.slug === slug && item.arm === "london"
      )!;
      expect(service).toBeDefined();
      expect(getServiceScopeItems(service)).toBe(SERVICE_SCOPE_ITEMS[slug]);
    }
  );

  it.each(slugs)(
    "SSR renders every paragraph including closed ones, native controls, linked IDs, and only the first expanded row: %s",
    slug => {
      const service = data.services.find(
        item => item.slug === slug && item.arm === "london"
      )!;
      const html = renderToStaticMarkup(
        createElement(ServicePage, { service })
      );
      const accordion = element(html, "ul", "service-scope-accordion");
      const titles = [
        ...accordion.matchAll(
          /<span class="service-scope-title">([\s\S]*?)<\/span>/g
        ),
      ].map(([, copy]) => text(copy).replace(/\s*COMING SOON$/, ""));
      const paragraphs = [...accordion.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(
        ([, copy]) => text(copy.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, ""))
      );
      expect(titles).toEqual(scopeCopy[slug].map(([title]) => title));
      expect(paragraphs).toEqual(
        scopeCopy[slug].map(([, paragraph]) => paragraph)
      );
      const buttons = [
        ...accordion.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g),
      ];
      const panels = [
        ...accordion.matchAll(/<div class="service-scope-panel"([^>]*)>/g),
      ];
      expect(buttons).toHaveLength(scopeCopy[slug].length);
      expect(panels).toHaveLength(buttons.length);
      expect(accordion.match(/aria-expanded="true"/g)).toHaveLength(1);
      const ids: string[] = [];
      buttons.forEach(([, attrs, body], index) => {
        expect(attrs).toContain('type="button"');
        expect(attrs).toContain(`aria-expanded="${index === 0}"`);
        expect(body).toContain('class="service-scope-icon" aria-hidden="true"');
        const trigger = attrs.match(/\bid="([^"]+)"/)![1];
        const controlled = attrs.match(/aria-controls="([^"]+)"/)![1];
        ids.push(trigger, controlled);
        expect(panels[index][1]).toContain(`id="${controlled}"`);
        expect(panels[index][1]).toContain(`aria-labelledby="${trigger}"`);
        expect(panels[index][1]).toContain(`aria-hidden="${index !== 0}"`);
        expect(panels[index][1]).toContain(`data-open="${index === 0}"`);
        expect(panels[index][1].includes('inert=""')).toBe(index !== 0);
      });
      expect(new Set(ids).size).toBe(ids.length);
      expect(accordion).not.toMatch(/\shidden="|display:\s*none|role="button"/);
    }
  );

  it.each(slugs)(
    "keeps all non-scope service wording and existing encoded enquiry URLs unchanged: %s",
    slug => {
      const service = data.services.find(
        item => item.slug === slug && item.arm === "london"
      )!;
      const before = JSON.stringify(service);
      const html = renderToStaticMarkup(
        createElement(ServicePage, { service })
      );
      expect(JSON.stringify(service)).toBe(before);
      const content = text(html);
      for (const copy of [
        service.title,
        service.short,
        service.overview,
        service.audience,
        ...service.outcomes,
      ])
        expect(content).toContain(copy);
      for (const copy of [
        "The scope of our work",
        "A considered approach.",
        "What we work towards",
        "Clarity you can act on.",
        "Who this is for",
        "Built around your context.",
        "Engagement scope and deliverables are agreed for each project; these are intended outcomes, not guaranteed results.",
        "Back to MOYERA",
      ])
        expect(content).toContain(copy);
      const url =
        `/contact?type=Consulting%20Enquiry&service=${encodeURIComponent(service.title)}`.replace(
          /&/g,
          "&amp;"
        );
      expect(html.split(`href="${url}"`)).toHaveLength(3);
      const back = [...html.split("Who this is for")[1].matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(match => match[0]).find(anchor => text(anchor) === "Back to MOYERA")!;
      expect(back).toContain('href="/"');
    }
  );

  it("keeps a single nullable first-open state, toggles the clicked item, and leaves keyboard activation to native buttons", async () => {
    const source = await readFile(
      "components/ServiceScopeAccordion.tsx",
      "utf8"
    );
    expect(source).toContain("useState<number | null>(0)");
    expect(source).toContain("openIndex === index");
    expect(source).toContain(
      "setOpenIndex(current => (current === index ? null : index))"
    );
    expect(source).toContain("useId()");
    expect(source).not.toMatch(
      /onKeyDown|dangerouslySetInnerHTML|window\.|document\.|localStorage|setInterval|isOpen\s*&&/
    );
    const detail = await readFile("components/DetailPages.tsx", "utf8");
    expect(detail).toContain(
      "<ServiceScopeAccordion key={service.slug} items={scopeItems} />"
    );
  });

  it("keeps the native flagship link in the closed paragraph and targets the existing programme ID", () => {
    const items = SERVICE_SCOPE_ITEMS["training-development"];
    expect(items.filter(item => item.link)).toHaveLength(1);
    expect(items[5].link).toEqual({
      href: "/what-we-do#digital-project-product-ai-leadership",
      label: "View the programme",
    });
    const html = renderToStaticMarkup(
      createElement(ServiceScopeAccordion, { items })
    );
    expect(html).toContain(
      '<a href="/what-we-do#digital-project-product-ai-leadership" tabindex="-1">View the programme</a>'
    );
    expect(renderToStaticMarkup(createElement(ConsultingServicesPage, { data }))).toContain(
      'id="digital-leadership"'
    );
  });

  it("opts into only the four London detail pages and keeps other service offerings as original plain lists", () => {
    expect(Object.keys(SERVICE_SCOPE_ITEMS).sort()).toEqual([...slugs].sort());
    for (const service of data.services.filter(
      item => item.arm === "studios"
    )) {
      expect(getServiceScopeItems(service)).toBeUndefined();
      const html = renderToStaticMarkup(
        createElement(ServicePage, { service })
      );
      const plain = element(html, "ul", "audience-list");
      expect(
        [...plain.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, copy]) =>
          text(copy)
        )
      ).toEqual(service.offerings);
      expect(html).not.toContain("service-scope-accordion");
    }
    expect(
      getServiceScopeItems({ arm: "london", slug: "not-a-target" })
    ).toBeUndefined();
    expect(
      getServiceScopeItems({ arm: "studios", slug: slugs[0] })
    ).toBeUndefined();
  });

  it("provides ink body copy at 60ch, plum open titles, ivory hover, focus visibility, and 250ms open/close plus-to-minus transitions", () => {
    expect(rule(scopeCss, ".service-scope-copy > p")).toMatchObject({
      "max-width": "60ch",
      color: "#1f1a26",
      "font-size": "1rem",
    });
    expect(rule(scopeCss, ".service-scope-trigger")).toMatchObject({
      display: "flex",
      "justify-content": "space-between",
      width: "100%",
      cursor: "pointer",
      "text-align": "left",
      "min-height": "56px",
    });
    expect(
      rule(scopeCss, '.service-scope-trigger[aria-expanded="true"]')
    ).toMatchObject({ color: "#4e3554" });
    expect(rule(scopeCss, ".service-scope-trigger:hover")).toMatchObject({
      background: "#f7f4ef",
    });
    expect(
      rule(scopeCss, ".service-scope-trigger:focus-visible")
    ).toHaveProperty("outline");
    expect(rule(scopeCss, ".service-scope-panel")).toMatchObject({
      "grid-template-rows": "0fr",
      transition: "grid-template-rows 250ms ease",
    });
    expect(
      rule(scopeCss, '.service-scope-panel[data-open="true"]')
    ).toMatchObject({ "grid-template-rows": "1fr" });
    expect(rule(scopeCss, ".service-scope-icon::after")).toMatchObject({
      transform: "scaleY(1)",
      transition: "transform 250ms ease",
    });
    expect(
      rule(
        scopeCss,
        '.service-scope-trigger[aria-expanded="true"] .service-scope-icon::after'
      )
    ).toMatchObject({ transform: "scaleY(0)" });
    expect(scopeCss).toContain("prefers-reduced-motion: reduce");
  });
});

describe("shared Why MOYERA redesign integration", () => {
  it("keeps the shared numbered Home section, complete principle cards and About CTA, without the removed About section", () => {
    const shared = renderToStaticMarkup(createElement(WhyMoyeraBlocks));
    expect(instances(ConsultingApproachPage({ data }), WhyMoyeraSection)).toHaveLength(0);
    expect(renderToStaticMarkup(createElement(ConsultingApproachPage, { data }))).not.toContain("why-redesign");
    for (const [page, index, showLink] of [
      [ConsultingHomePage, "05", true],
    ] as const) {
      const nodes = instances(page({ data }), WhyMoyeraSection);
      expect(nodes).toHaveLength(1);
      const why = element(
        renderToStaticMarkup(createElement(page, { data })),
        "section",
        "why-redesign"
      );
      expect(why).toContain(`<span>${index}</span><span>Why MOYERA</span>`);
      expect(why).toContain(
        "<h2>Why organisations <em>choose MOYERA.</em></h2>"
      );
      expect(text(element(why, "p", "why-intro"))).toBe(
        "MOYERA London is a digital transformation and AI consultancy. Four principles shape every consulting engagement and training programme we deliver."
      );
      expect(element(why, "div", "why-grid")).toBe(shared);
      expect(why.includes("ABOUT MOYERA")).toBe(showLink);
      if (showLink)
        expect(element(why, "a", "why-about-link")).toContain(
          'href="/about"'
        );
      expect(why.indexOf("why-sticky-intro")).toBeLessThan(
        why.indexOf("why-grid")
      );
    }
    expect(
      [
        ...shared.matchAll(
          /class="why-card-number" aria-hidden="true">(\d+)<\/span>/g
        ),
      ].map(([, number]) => number)
    ).toEqual(["01", "02", "03", "04"]);
    expect(shared.match(/class="why-card"/g)).toHaveLength(4);
    expect(
      shared.match(
        /class="why-card-number"[^>]*>\d+<\/span><h3>[^<]+<\/h3><p>/g
      )
    ).toHaveLength(4);
  });

  it("declares full-width ivory, one-third/two-thirds desktop columns, sticky intro, equal square 2×2 cards, exact colors and still hover", () => {
    const prefix = ".why-moyera.why-redesign";
    expect(rule(whyCss, prefix)).toMatchObject({
      width: "100%",
      background: "#f7f4ef",
      color: "#1f1a26",
      overflow: "visible",
    });
    expect(rule(whyCss, `${prefix} > .why-layout`)).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr) minmax(0, 2fr)",
    });
    expect(rule(whyCss, `${prefix} .why-sticky-intro`)).toMatchObject({
      position: "sticky",
    });
    expect(rule(whyCss, `${prefix} .why-grid`)).toMatchObject({
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
      "grid-auto-rows": "1fr",
      gap: "24px",
      "align-items": "stretch",
    });
    expect(rule(whyCss, `${prefix} .why-grid > .why-card`)).toMatchObject({
      height: "100%",
      padding: "32px",
      background: "#fff",
      border: "1px solid #cfc3e0",
      "border-top": "3px solid #4e3554",
      "border-radius": "0",
      "box-shadow": "none",
      transform: "none",
      transition: "border-color 250ms ease",
    });
    expect(rule(whyCss, `${prefix} .why-grid > .why-card:hover`)).toMatchObject(
      { "border-color": "#4e3554", "box-shadow": "none", transform: "none" }
    );
    expect(rule(whyCss, `${prefix} .why-card-number`)).toMatchObject({
      color: "#cfc3e0",
      "font-size": "56px",
    });
    expect(rule(whyCss, `${prefix} .why-grid h3`)).toMatchObject({
      color: "#4e3554",
      "text-transform": "uppercase",
      "letter-spacing": "0.045em",
    });
    expect(rule(whyCss, `${prefix} .why-grid p`)).toMatchObject({
      color: "#1f1a26",
    });
    expect(rule(whyCss, `${prefix} .why-about-link`)).toMatchObject({
      background: "#4e3554",
      color: "#fff",
    });
  });

  it("stacks the intro before full-width equal cards on phones and explicitly disables desktop stickiness", () => {
    const phone = whyCss.slice(whyCss.indexOf("@media (max-width: 767.98px)"));
    const prefix = ".why-moyera.why-redesign";
    expect(rule(phone, `${prefix} > .why-layout`)).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
    });
    expect(rule(phone, `${prefix} .why-sticky-intro`)).toMatchObject({
      position: "static",
      top: "auto",
    });
    expect(rule(phone, `${prefix} .why-grid`)).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
      "grid-auto-rows": "1fr",
      gap: "24px",
    });
    expect(rule(phone, `${prefix} .why-grid > .why-card`)).toMatchObject({
      width: "100%",
      padding: "32px",
    });
  });
});

describe("contained Services delivery redesign", () => {
  it("owns a separate section after programmes and before the closing CTA, using unchanged delivery copy, role lists, and accessible image/heading", () => {
    const html = renderToStaticMarkup(
      createElement(ConsultingServicesPage, { data })
    );
    const delivery = element(html, "section", "delivery-redesign");
    expect(
      instances(ConsultingServicesPage({ data }), ServiceDeliverySection)
    ).toHaveLength(1);
    expect(element(html, "section", "services-refinement")).not.toContain(
      delivery
    );
    expect(html.indexOf(delivery)).toBeGreaterThan(
      html.indexOf("consulting-service-groups")
    );
    expect(html.indexOf(delivery) + delivery.length).toBeLessThanOrEqual(
      html.indexOf('class="end-cta dark-section end-cta-centred services-closing"')
    );
    expect(delivery).toContain('aria-labelledby="delivery-heading"');
    expect(delivery).toContain(
      '<h2 id="delivery-heading">How delivery <em>works.</em></h2>'
    );
    expect(text(element(delivery, "p", "delivery-opener"))).toBe(
      "You always know who is doing the work, and who is accountable for it."
    );
    expect(text(element(delivery, "p", "delivery-accountability"))).toBe(
      "We stay accountable for governance, quality and adoption throughout. Every proposal shows exactly who does what."
    );
    const roles = [
      ...delivery.matchAll(
        /<h3>([^<]+)<\/h3><ul class="square-list">([\s\S]*?)<\/ul>/g
      ),
    ].map(([, title, list]) => [
      title,
      [...list.matchAll(/<li>([^<]+)<\/li>/g)].map(([, item]) => item),
    ]);
    expect(roles).toEqual([
      [
        "WE LEAD",
        [
          "Strategy and governance",
          "Programme delivery",
          "Change and adoption",
          "Training",
        ],
      ],
      [
        "SPECIALIST PARTNERS",
        ["Software build", "Systems integration", "Data platforms"],
      ],
    ]);
    expect(delivery).toContain(
      `src="${deliveredImage("delivery")}"`
    );
    expect(delivery).toContain(
      `alt="${servedAlt("delivery")}"`
    );
    expect(delivery.match(/<img\b/g)).toHaveLength(1);
    expect(delivery).not.toContain("delivery-note");
  });

  it("uses a contained 40/60 split without stretch or tint, and styles equal role boxes, white/plum squares, and lilac closing divider", () => {
    expect(rule(deliveryCss, ".delivery-redesign")).toMatchObject({
      margin: "0",
      padding: "0",
    });
    expect(deliveryCss).not.toMatch(
      /border-left|linear-gradient|mix-blend-mode/
    );
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-photo img")
    ).toMatchObject({
      width: "100%",
      height: "100%",
      "object-fit": "cover",
      "object-position": "50% 38%",
      filter: "none",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-content")
    ).toMatchObject({ background: "#f7f4ef" });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-role-grid")
    ).toMatchObject({
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
      "grid-auto-rows": "1fr",
      gap: "clamp(12px, 1.25vw, 16px)",
    });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-role")
    ).toMatchObject({ border: "1px solid #4e3554", "border-radius": "0" });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-lead")
    ).toMatchObject({ background: "#4e3554", color: "#fff" });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-partners")
    ).toMatchObject({ background: "#fff", color: "#1f1a26" });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-lead h3")
    ).toMatchObject({ color: "#fff" });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-role h3")
    ).toMatchObject({ color: "#4e3554" });
    expect(
      rule(
        deliveryCss,
        "body .delivery-redesign .delivery-lead ul.square-list > li::before"
      )
    ).toMatchObject({ background: "#fff" });
    expect(
      rule(
        deliveryCss,
        "body .delivery-redesign .delivery-partners ul.square-list > li::before"
      )
    ).toMatchObject({ background: "#4e3554" });
    expect(
      rule(deliveryCss, ".delivery-redesign .delivery-accountability")
    ).toMatchObject({
      "border-top": "1px solid #cfc3e0",
      color: "#4e3554",
      "font-size": "18px",
    });
  });

  it("uses the 240px top photo and single-column role boxes on phones", () => {
    const phone = deliveryCss.slice(
      deliveryCss.indexOf("@media (max-width: 767.98px)")
    );
    expect(rule(phone, ".delivery-redesign .delivery-grid")).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
    });
    expect(rule(phone, ".delivery-redesign .delivery-photo")).toMatchObject({
      height: "240px",
      "min-height": "0",
    });
    expect(rule(phone, ".delivery-redesign .delivery-role-grid")).toMatchObject(
      { "grid-template-columns": "minmax(0, 1fr)" }
    );
  });
});

describe("shared lilac footer and last-loaded redesign styles", () => {

  it("provides a continuous full-width lilac surface, ink links/details, plum titles/tagline/icons, two 25%-plum dividers and 3×2 Explore grid beside Legal", () => {
    const prefix = ".site-footer.footer-london";
    expect(rule(footerCss, prefix)).toMatchObject({
      width: "100%",
      background: "#e7e1ef",
      color: "#1f1a26",
    });
    for (const selector of [
      "> .wrap",
      ".footer-top",
      ".footer-contact",
      ".footer-bottom",
      ".footer-sitemap",
      ".footer-colophon",
      ".footer-brand",
      ".footer-brand .wordmark",
    ])
      expect(rule(footerCss, `${prefix} ${selector}`)).toMatchObject({
        background: "transparent",
      });
    for (const selector of ["a", ".footer-contact > p", ".footer-registration"])
      expect(rule(footerCss, `${prefix} ${selector}`)).toMatchObject({
        color: "#1f1a26",
      });
    for (const selector of [
      ".eyebrow",
      ".footer-top > p",
      ".footer-social-links a",
      ".footer-social-links svg",
    ])
      expect(rule(footerCss, `${prefix} ${selector}`)).toMatchObject({
        color: "#4e3554",
      });
    for (const selector of [
      ".footer-bottom",
      ".footer-bottom > .footer-colophon",
    ])
      expect(rule(footerCss, `${prefix} ${selector}`)).toMatchObject({
        "border-top": "1px solid rgba(78, 53, 84, 0.25)",
      });
    expect(rule(footerCss, `${prefix} a:hover`)).toMatchObject({
      color: "#4e3554",
      "text-decoration-line": "underline",
      "text-decoration-color": "#4e3554",
    });
    expect(
      rule(footerCss, `${prefix} .footer-bottom > .footer-sitemap`)
    ).toMatchObject({
      "grid-template-columns": "var(--footer-column-tracks)",
    });
    expect(
      rule(
        footerCss,
        `${prefix} .footer-sitemap nav[aria-labelledby="footer-explore-heading"] ul`
      )
    ).toMatchObject({
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
      "grid-template-rows": "repeat(3, auto)",
      "grid-auto-flow": "column",
    });
    expect(
      [...footerCss.matchAll(/background:\s*([^;]+);/g)]
        .map(([, value]) => value.trim())
        .every(value => ["#e7e1ef", "transparent"].includes(value))
    ).toBe(true);
  });

});
