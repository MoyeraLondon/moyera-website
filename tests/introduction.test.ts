import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsultingHomePage } from "../components/ConsultingPages";
import defaultHome from "../content/cms-home.json";
import { getContent } from "../lib/content";
import { elementWithClass, visibleText } from "./hero-method-media-helpers";

describe("homepage section 01 Who We Are", () => {
  it("uses the exact requested paragraphs while preserving the existing heading and layout", async () => {
    const data = await getContent();
    const original = {
      ...defaultHome,
      introTitle: "A New Era",
      introEmphasis: "of Understanding.",
      introLead: "We help organisations see what needs to change, make it happen, and build the skills to keep improving.",
      introBody: "From strategy and AI adoption to project delivery and training, we work alongside your team at every step, bringing in trusted specialist partners when the work calls for it.",
    };
    const edited = { ...original, introTitle: "Edited title", introEmphasis: "Edited emphasis", introLead: "Edited lead", introBody: "Edited body & details" };
    const renderIntro = (homeContent?: typeof defaultHome) => elementWithClass(
      renderToStaticMarkup(createElement(ConsultingHomePage, { data, ...(homeContent ? { homeContent } : {}) })),
      "section", "consulting-intro"
    );
    const assertIntro = (section: string, content: typeof defaultHome) => {
      expect(section).toContain('id="introduction"');
      expect(section).toContain('class="wrap editorial-split"');
      expect(visibleText(elementWithClass(section, "div", "section-label"))).toBe("01 WHO WE ARE");
      const heading = section.match(/<h2>[\s\S]*?<\/h2>/)?.[0] ?? "";
      expect(visibleText(heading)).toBe(`${content.introTitle} ${content.introEmphasis}`);
      expect(heading).toContain("<br/>");
      expect(visibleText(heading.match(/<em>[\s\S]*?<\/em>/)?.[0] ?? "")).toBe(content.introEmphasis);
      expect(visibleText(elementWithClass(section, "p", "large-copy"))).toBe(content.introLead);
      expect(visibleText(section.match(/<p>[\s\S]*?<\/p>/)?.[0] ?? "")).toBe(content.introBody);
    };
    // Keep the approved copy as a render fixture, not a prohibition on CMS edits.
    assertIntro(renderIntro(original), original);
    assertIntro(renderIntro(), defaultHome);
    const editedSection = renderIntro(edited);
    assertIntro(editedSection, edited);
    expect(editedSection).toContain("Edited body &amp; details");
  });

  it("reuses the existing arrow-link style and targets the same-page Method section", async () => {
    const source = await readFile("components/ConsultingPages.tsx", "utf8");
    expect(source).toContain(
      '<ActionLink href="#method" native>See how we work</ActionLink>'
    );
    expect(source).toContain("<ConsultingMethodSection steps={methodSteps} />");
    const method = await readFile(
      "components/ConsultingMethodSection.tsx",
      "utf8"
    );
    expect(method).toContain(
      '<section className="section method-preview" id="method">'
    );
    expect(method).toContain(
      '<SectionLabel index="04">The MOYERA Method</SectionLabel>'
    );
    expect(method).toContain(
      '<ActionLink href="/about">See our approach</ActionLink>'
    );
    const primitive = await readFile("components/Primitives.tsx", "utf8");
    expect(primitive).toContain('const Component = native ? "a" : Link');
    expect(primitive).toContain("native = false");
    expect(primitive).toContain(
      '<ArrowUpRight size={18} aria-hidden="true" />'
    );
    const css = await readFile("app/globals.css", "utf8");
    expect(css).toContain("scroll-behavior: smooth");
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[\s\S]*scroll-behavior: auto/
    );
  });
});
