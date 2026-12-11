import { servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";

type StyleRule = {
  selectors: string[];
  declarations: Record<string, string>;
};

function styleRules(css: string): StyleRule[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...withoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(match => ({
    selectors: match[1].split(",").map(selector => selector.trim()),
    declarations: Object.fromEntries(
      [...match[2].matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(declaration => [
        declaration[1],
        declaration[2].trim().replace(/\s+/g, " "),
      ])
    ),
  }));
}

function rule(css: string, selector: string, latest = false) {
  const matches = styleRules(css).filter(item =>
    item.selectors.includes(selector)
  );
  expect(matches.length, `Missing CSS selector: ${selector}`).toBeGreaterThan(
    0
  );
  return matches[latest ? matches.length - 1 : 0].declarations;
}

describe("homepage light Method palette", () => {
  let component: string;
  let pages: string;
  let sharedSection: string;
  let css: string;
  let squareCss: string;
  let lightCss: string;

  beforeAll(async () => {
    [component, pages, sharedSection, css, squareCss] = await Promise.all([
      readFile("components/MethodInteractive.tsx", "utf8"),
      readFile("components/ConsultingPages.tsx", "utf8"),
      readFile("components/ConsultingMethodSection.tsx", "utf8"),
      readFile("app/consulting.css", "utf8"),
      readFile("app/square-lists.css", "utf8"),
    ]);
    const marker =
      "/* Homepage Method: natural marble and lilac selected-step palette. */";
    expect(css).toContain(marker);
    const aboutMarker =
      "/* About page editorial sections; its banner uses the shared fabric treatment. */";
    const nextSection = css.indexOf(aboutMarker, css.indexOf(marker));
    lightCss = css.slice(
      css.indexOf(marker),
      nextSection < 0 ? undefined : nextSection
    );
  });

  it("makes light styling opt-in without changing state, tab controls or icon step selection", () => {
    expect(component).toContain("light = false");
    expect(component).toContain("light?: boolean");
    expect(component).toContain(
      'className={`london-method${light ? " method-light" : ""}`}'
    );
    expect(component).toContain("const [active, setActive] = useState(0)");
    expect(component).toContain("const current = steps[active]");
    expect(component).toContain("const selected = active === index");
    expect(component).toContain("onClick={() => setActive(index)}");
    expect(component).toContain(
      "<MethodIcon step={index} white={!light && selected} />"
    );
    expect(component).toContain("<MethodIcon step={active} white={!light} />");
    for (const attribute of [
      'role="tablist"',
      'aria-label="The MOYERA Method"',
      'role="tab"',
      "aria-selected={selected}",
      "aria-controls={`method-panel-${index}`}",
      "id={`method-panel-${active}`}",
      'role="tabpanel"',
      'aria-live="polite"',
      "data-active-step={active + 1}",
    ])
      expect(component).toContain(attribute);
  });

  it("opts in the preserved Home section, removing only About Method and excludes Method from merged Services", () => {
    const homepage = pages.slice(
      pages.indexOf("export function ConsultingHomePage"),
      pages.indexOf("export function ConsultingServicesPage")
    );
    const services = pages.slice(
      pages.indexOf("export function ConsultingServicesPage"),
      pages.indexOf("export function ConsultingApproachPage")
    );
    const approach = pages.slice(
      pages.indexOf("export function ConsultingApproachPage")
    );
    const sharedCalls = [
      ...sharedSection.matchAll(/<MethodInteractive\b([\s\S]*?)\/>/g),
    ];
    const approachCalls = [
      ...approach.matchAll(/<MethodInteractive\b([\s\S]*?)\/>/g),
    ];
    for (const page of [homepage]) {
      expect(
        page.match(/<ConsultingMethodSection steps=\{methodSteps\} \/>/g)
      ).toHaveLength(1);
      expect(page).not.toContain("<MethodInteractive");
    }
    expect(sharedCalls).toHaveLength(1);
    expect(approachCalls).toHaveLength(0);
    expect(services).not.toContain("<ConsultingMethodSection");
    expect(sharedCalls[0][1]).toMatch(/^\s+light\s+steps=\{steps\}/);
    expect(pages).toContain(
      "const methodSteps = method.map(([title, detail, summary, delivers, tone]) => ({"
    );
    expect(approach).not.toContain("<ConsultingMethodSection");
  });


  it("preserves the five steps, their wording and deliverables, and the existing Method headings and link", () => {
    const method = pages.slice(
      pages.indexOf("const method ="),
      pages.indexOf("export function ConsultingHomePage")
    );
    expect([...method.matchAll(/"([^"\n]+)"/g)].map(match => match[1])).toEqual(
      [
        "LISTEN",
        "Understand the real problem and the people living with it. Interviews, observation, process and technology review, baseline data. We move on when you agree the problem and the baseline.",
        "Start with a shared view of the current reality.",
        "Stakeholder listening map",
        "Current-state baseline",
        "Problem statement",
        "plum",
        "ALIGN",
        "Agree direction, scope, owners and success measures. Co-design workshops, options appraisal, governance, legal and language requirements. We move on when your sponsor signs off scope and ownership.",
        "Turn insight into an owned direction.",
        "Decision log",
        "Prioritised roadmap",
        "Named owners and measures",
        "lilac",
        "BUILD",
        "Co-create and deliver the solution, training or advice with your team, coordinating any vendors or partners. We move on when the deliverable meets the agreed requirements.",
        "Make the agreed change useful in practice.",
        "Working deliverable",
        "Adoption support",
        "Delivery governance",
        "purple",
        "PROVE",
        "Measure what changed against the baseline, honestly, including what did not work. We move on when the evidence has been reviewed with your sponsor.",
        "Show what changed and what still needs attention.",
        "Evidence review",
        "Outcome readout",
        "Refine / scale recommendation",
        "white",
        "SUSTAIN",
        "Hand over knowledge, ownership, support and an improvement plan so the benefits last. We finish when named owners accept responsibility.",
        "Leave capability, not dependency.",
        "Handover pack",
        "Named capability owners",
        "Improvement plan",
        "plum",
      ]
    );
    const section = sharedSection.replace(/\s+/g, " ");
    expect(section).toContain('index="04">The MOYERA Method</SectionLabel>');
    expect(section).toContain('How we{" "} <em>work.</em>');
    expect(section).toContain(
      "A consistent, proportionate approach for every engagement, from a two-day workshop to a six-month programme."
    );
    expect(section).toContain(
      '<ActionLink href="/about">See our approach</ActionLink>'
    );
    for (const wording of [
      "THE MOYERA METHOD / 0{active + 1}",
      "What this delivers",
      "{step.title}",
      "{current.title}",
      "{current.summary}",
      "{current.detail}",
      "{current.delivers.map(item => (",
    ])
      expect(component).toContain(wording);
  });

  it("uses a scoped lilac selected tab with a non-geometric plum top line and unfiltered purple icon", () => {
    expect(
      rule(lightCss, ".method-light .london-method-tabs button.is-active")
    ).toEqual({
      background: "#cfc3e0",
      color: "#4e3554",
      "box-shadow": "inset 0 3px 0 #4e3554",
    });
    expect(
      rule(
        lightCss,
        ".method-light .london-method-tabs button.is-active .method-icon"
      )
    ).toEqual({ filter: "none" });
    expect(
      rule(
        lightCss,
        ".method-light .london-method-tabs button.is-active .method-tab-index"
      )
    ).toEqual({ opacity: "1" });
    const paletteProperties = [
      "background",
      "color",
      "box-shadow",
      "filter",
      "opacity",
      "border-top-color",
    ];
    for (const entry of styleRules(lightCss)) {
      for (const selector of entry.selectors)
        expect(selector).toMatch(/^\.method-light\s/);
      for (const property of Object.keys(entry.declarations))
        expect(paletteProperties).toContain(property);
    }
  });

  it("uses ink body copy with plum headings, labels, mark, divider and arrows on the lilac panel", () => {
    expect(rule(lightCss, ".method-light .london-method-panel")).toEqual({
      background: "#cfc3e0",
      color: "#1f1a26",
    });
    for (const selector of [
      ".method-light .method-panel-mark",
      ".method-light .method-panel-copy .eyebrow",
      ".method-light .method-panel-copy h3",
      ".method-light .method-deliverables strong",
      ".method-light .method-panel-arrow",
      ".method-light .method-deliverables li::before",
    ])
      expect(rule(lightCss, selector)).toEqual({ color: "#4e3554" });
    for (const selector of [
      ".method-light .method-panel-copy > p:not(.eyebrow)",
      ".method-light .method-deliverables li",
    ])
      expect(rule(lightCss, selector)).toEqual({ color: "#1f1a26" });
    expect(rule(lightCss, ".method-light .method-deliverables")).toEqual({
      "border-top-color": "rgba(78, 53, 84, 0.22)",
    });
    expect(rule(lightCss, ".method-light .method-panel-arrow", true)).toEqual({
      opacity: "1",
    });
    expect(rule(squareCss, "body ul.square-list > li::before")).toMatchObject({
      content: '"" !important',
      background: "#4e3554",
      width: "6px",
      height: "6px",
    });
  });

  it("preserves desktop geometry, ivory/plum unselected tabs, white hover icons and shared dark Method defaults", () => {
    expect(rule(css, ".method-preview").background).toBe("#f7f4ef");
    expect(rule(css, ".london-method-tabs")).toMatchObject({
      "grid-template-columns": "repeat(5, minmax(0, 1fr))",
    });
    expect(rule(css, ".london-method-tabs button")).toMatchObject({
      background: "transparent",
      color: "#4e3554",
      "min-height": "120px",
      padding: "1rem",
      gap: "0.6rem",
      "grid-template-columns": "auto 1fr auto",
    });
    for (const selector of [
      ".london-method-tabs button:hover",
      ".london-method-tabs button:focus-visible",
      ".london-method-tabs button.is-active",
    ])
      expect(rule(css, selector)).toMatchObject({
        background: "#4e3554",
        color: "#fff",
        transform: "translateY(-3px)",
      });
    for (const selector of [
      ".london-method-tabs button:hover .method-icon",
      ".london-method-tabs button:focus-visible .method-icon",
    ])
      expect(rule(css, selector)).toEqual({
        filter: "brightness(0) invert(1)",
      });
    expect(rule(css, ".london-method-panel")).toMatchObject({
      background: "#4e3554",
      color: "#fff",
      "min-height": "310px",
      gap: "2rem",
      "grid-template-columns": "0.7fr 1.5fr auto",
      padding: "clamp(1.5rem, 4vw, 3rem)",
      "margin-top": "1rem",
    });
    expect(rule(css, ".london-method-tabs .method-icon")).toMatchObject({
      width: "38px",
      height: "38px",
      opacity: "1",
    });
    expect(rule(css, ".method-panel-mark .method-icon")).toMatchObject({
      width: "88px",
      height: "88px",
      opacity: "1",
    });
    expect(rule(css, ".method-panel-copy > p").color).toBe("#fff");
    expect(rule(css, ".method-tab-index").opacity).toBe("0.65");
    expect(rule(css, ".method-panel-arrow").opacity).toBe("0.65");
  });
});
