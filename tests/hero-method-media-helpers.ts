import { expect } from "vitest";

export const METHOD_VIDEO_LABEL = "MOYERA Method animation: Listen, Align, Build, Prove, Sustain";
export const HOME_MEDIA_PREFIX = ".cinematic-hero.cinematic-homepage > .motion-media";
export const HOME_OVERRIDE_PREFIX = `#main > ${HOME_MEDIA_PREFIX}`;

export function cssRules(css: string) {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, declarations]) => ({
    selectors: selectors.trim().split(/,(?![^()]*\))/).map(value => value.trim()),
    declarations: Object.fromEntries([...declarations.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim().replace(/\s+/g, " ")])),
  }));
}

export function cssDeclarations(css: string, selector: string) {
  return Object.assign({}, ...cssRules(css).filter(rule => rule.selectors.includes(selector)).map(rule => rule.declarations)) as Record<string, string>;
}

export function attributes(tag: string) {
  return Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, decodeHtml(value)]));
}

export function decodeHtml(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
}

export function visibleText(html: string) {
  return decodeHtml(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

export function elementWithClass(html: string, tag: string, className: string) {
  const opening = [...html.matchAll(new RegExp(`<${tag}\\b[^>]*\\bclass="([^"]*)"[^>]*>`, "g"))].find(match => match[1].split(/\s+/).includes(className));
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
