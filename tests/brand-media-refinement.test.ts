import { servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cssDeclarations, HOME_OVERRIDE_PREFIX } from "./hero-method-media-helpers";
import { expandedStylesheetOrder } from "./stylesheet-order";

const css = readFileSync("app/brand-media-refinement.css", "utf8");
const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = Array.from(source.matchAll(/([^{}]+)\{([^{}]*)\}/g), match => ({
  selectors: match[1].trim().split(/,\s*/),
  declarations: match[2].trim(),
}));
const mediaRoot = ".cinematic-hero.cinematic-homepage > .motion-media > ";
const outcomesSelector = ".section.muted-section:has(> .editorial-split .outcome-row)";

function declarationsFor(selector: string) {
  const rule = rules.find(entry => entry.selectors.includes(selector));
  expect(rule, `Missing scoped rule: ${selector}`).toBeDefined();
  return rule!.declarations;
}

describe("Brand media refinement (brief items 2 and 8 only)", () => {
  it("retains the legacy scoped desaturation defaults but supersedes them only for the approved Home method media", () => {
    expect(declarationsFor(`${mediaRoot}.motion-video`)).toBe("filter: grayscale(100%);");
    expect(declarationsFor(`${mediaRoot}.motion-poster`)).toBe("filter: grayscale(100%);");
    const filteredSelectors = rules
      .filter(rule => /\bfilter\s*:/.test(rule.declarations))
      .flatMap(rule => rule.selectors);
    expect(filteredSelectors).toEqual([
      `${mediaRoot}.motion-video`,
      `${mediaRoot}.motion-poster`,
    ]);
    const homeCss = readFileSync("app/home-hero-media.css", "utf8");
    for (const child of ["motion-video", "motion-poster"])
      expect(cssDeclarations(homeCss, `${HOME_OVERRIDE_PREFIX} > .${child}`).filter).toBe("none");
  });


  it("adds the durable, unfiltered brushstroke with a 78% plum wash and ratio-preserving cover", () => {
    const outcomes = declarationsFor(outcomesSelector);
    expect(outcomes).toContain("background-color: #4e3554;");
    expect(outcomes).toContain(
      "linear-gradient(rgba(78, 53, 84, 0.78), rgba(78, 53, 84, 0.78))"
    );
    expect(outcomes).toContain(
      `url("${servedWebp("brushstroke")}") type("image/webp")`
    );
    expect(outcomes).toContain("background-size: cover;");
    expect(outcomes).toContain("background-position: center;");
    expect(outcomes).toContain("background-repeat: no-repeat;");
    expect(outcomes).not.toMatch(/\b(?:filter|opacity|background-blend-mode)\s*:/);
  });

  it("uses existing shared component hooks without selecting unrelated muted sections", () => {
    const detail = readFileSync("components/DetailPages.tsx", "utf8");
    const hero = readFileSync("components/CinematicHero.tsx", "utf8");
    const media = readFileSync("components/MotionMedia.tsx", "utf8");
    expect(detail).toMatch(
      /<section className="section muted-section service-outcomes-section">\s*<div className="wrap editorial-split">[\s\S]*?What we work towards[\s\S]*?className="outcome-row"[\s\S]*?<\/section>/
    );
    expect(detail.replace(/\s+/g, " ")).toContain('<SiteImage className="service-outcomes-texture" src="/images/moyera-london-brushstroke-texture.jpg" decorative loading="lazy" sizes="auto, 100vw" />');
    expect(hero).toContain('homepage ? " cinematic-homepage"');
    expect(media).toContain('className={`motion-video ${playing || (posterFirst && videoReady) ? "is-playing" : ""}`}');
    expect(media).toContain('className="motion-poster"');
    expect(media).toContain('className="motion-shade"');
    expect(rules.flatMap(rule => rule.selectors)).toEqual([
      `${mediaRoot}.motion-video`,
      `${mediaRoot}.motion-poster`,
      `${mediaRoot}.motion-shade`,
      outcomesSelector,
    ]);
  });

  it("does not alter foreground, dividers, crop, geometry, or video playback states", () => {
    const properties = rules.flatMap(rule =>
      Array.from(rule.declarations.matchAll(/(?:^|;)\s*([a-z-]+)\s*:/g), match => match[1])
    );
    expect(properties).toEqual([
      "filter",
      "background",
      "background-color",
      "background-image",
      "background-size",
      "background-position",
      "background-repeat",
    ]);
    expect(source).not.toMatch(/!important|is-playing|data-motion-playing|@media/);
  });
});
