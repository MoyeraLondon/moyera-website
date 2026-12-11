import { createHash } from "node:crypto";
import { sourceBeforeLegalRedesign } from "./legal-policy-migration-helpers";
import { sourceBeforeImplementation } from "./content20-migration-helpers";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { ServiceScopeAccordion } from "../components/ServiceScopeAccordion";
import { SERVICE_SCOPE_ITEMS } from "../lib/service-scope";

// Bounded source/SSR contracts for this CSS-only polish. These do not claim
// browser-computed geometry, pointer/keyboard focus, or interactive behavior.
const slugs = [
  "digital-transformation",
  "ai-strategy-governance",
  "training-development",
] as const;
const prefix = ".site-footer.footer-london";

function rules(css: string, selector: string) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const layer = clean.trimStart().startsWith("@media")
    ? clean
    : clean.split("@media")[0];
  const matching = [...layer.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
    ([, selectors]) =>
      selectors
        .split(/,(?![^()]*\))/)
        .map(value => value.trim().replace(/\s+/g, " "))
        .includes(selector)
  );
  expect(matching.length, `Missing CSS ${selector}`).toBeGreaterThan(0);
  return Object.fromEntries(
    matching.flatMap(([, , body]) =>
      [...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(
        ([, property, value]) => [property, value.trim().replace(/\s+/g, " ")]
      )
    )
  );
}

function text(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

let scopeCss: string;
let footerCss: string;
beforeAll(async () => {
  [scopeCss, footerCss] = await Promise.all([
    readFile("app/service-scope.css", "utf8"),
    readFile("app/footer-lilac.css", "utf8"),
  ]);
});

describe("CSS-only accordion and footer polish boundaries", () => {

  it.each(slugs)(
    "leaves sentence-case copy, SSR controls, initial state and native hrefs unchanged for %s",
    slug => {
      const items = SERVICE_SCOPE_ITEMS[slug];
      const before = JSON.stringify(items);
      const html = renderToStaticMarkup(
        createElement(ServiceScopeAccordion, { items })
      );
      const titles = [
        ...html.matchAll(
          /<span class="service-scope-title">([\s\S]*?)<\/span>/g
        ),
      ].map(([, copy]) => text(copy).replace(/\s*COMING SOON$/, ""));
      const paragraphs = [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(
        ([, copy]) => text(copy.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, ""))
      );
      expect(titles).toEqual(items.map(item => item.title));
      expect(paragraphs).toEqual(items.map(item => item.paragraph));
      expect(titles.every(title => title !== title.toUpperCase())).toBe(true);
      expect(paragraphs.every(copy => copy !== copy.toUpperCase())).toBe(true);
      expect(
        html.match(/class="service-scope-icon" aria-hidden="true"/g)
      ).toHaveLength(items.length);
      const buttons = [
        ...html.matchAll(/<button\b([^>]*)>[\s\S]*?<\/button>/g),
      ];
      const panels = [
        ...html.matchAll(/<div class="service-scope-panel"([^>]*)>/g),
      ];
      expect(buttons).toHaveLength(items.length);
      expect(panels).toHaveLength(items.length);
      buttons.forEach(([, attrs], index) => {
        expect(attrs).toContain('type="button"');
        expect(attrs).toContain(`aria-expanded="${index === 0}"`);
        const trigger = attrs.match(/\bid="([^"]+)"/)![1];
        const panel = attrs.match(/aria-controls="([^"]+)"/)![1];
        expect(panels[index][1]).toContain(`id="${panel}"`);
        expect(panels[index][1]).toContain(`aria-labelledby="${trigger}"`);
        expect(panels[index][1]).toContain(`aria-hidden="${index !== 0}"`);
        expect(panels[index][1]).toContain(`data-open="${index === 0}"`);
        expect(panels[index][1].includes('inert=""')).toBe(index !== 0);
      });
      const links = [
        ...html.matchAll(/<a href="([^"]+)"([^>]*)>([^<]+)<\/a>/g),
      ];
      expect(links.map(([, href, , label]) => [href, label])).toEqual(
        items.flatMap(item =>
          item.link ? [[item.link.href, item.link.label]] : []
        )
      );
      if (slug === "training-development")
        expect(links[0][2]).toBe(' tabindex="-1"');
      expect(html).not.toMatch(/\sstyle=|\shidden=|role="button"/);
      expect(JSON.stringify(items)).toBe(before);
    }
  );
});

describe("uniform service accordion CSS polish", () => {
  it("sets CSS-only 15px uppercase plum titles with slight spacing, 400 closed and 500 open", () => {
    expect(rules(scopeCss, ".service-scope-trigger")).toMatchObject({
      color: "#4e3554",
      "font-size": "15px",
      "font-weight": "400",
      "letter-spacing": "0.04em",
      "text-transform": "uppercase",
    });
    expect(
      rules(scopeCss, '.service-scope-trigger[aria-expanded="true"]')
    ).toMatchObject({ color: "#4e3554", "font-weight": "500" });
    expect(rules(scopeCss, ".service-scope-copy > p")).toMatchObject({
      color: "#1f1a26",
      "font-size": "1rem",
      "max-width": "60ch",
    });
    expect(
      rules(scopeCss, ".service-scope-copy > p")["text-transform"]
    ).toBeUndefined();
    expect(scopeCss).not.toMatch(new RegExp(slugs.join("|")));
  });

  it("removes the generic focus box and limits the plum 2px indicator to focus-visible", () => {
    expect(rules(scopeCss, ".service-scope-trigger:focus")).toMatchObject({
      outline: "none",
      "box-shadow": "none",
    });
    expect(
      rules(scopeCss, ".service-scope-trigger:focus-visible")
    ).toMatchObject({ outline: "2px solid #4e3554", "box-shadow": "none" });
    const css = scopeCss.replace(/\/\*[\s\S]*?\*\//g, "");
    const visibleOutlines = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      ([, , body]) =>
        [...body.matchAll(/outline\s*:\s*([^;]+);/g)].some(
          ([, value]) => value.trim() !== "none"
        )
    );
    expect(visibleOutlines).toHaveLength(1);
    expect(visibleOutlines[0][1].trim()).toBe(
      ".service-scope-trigger:focus-visible"
    );
  });

  it("keeps one plum 16×16 icon shared by every row, with only its vertical bar changing state", () => {
    expect(rules(scopeCss, ".service-scope-icon")).toMatchObject({
      flex: "0 0 16px",
      width: "16px",
      height: "16px",
      color: "#4e3554",
    });
    expect(rules(scopeCss, ".service-scope-icon::before")).toMatchObject({
      height: "2px",
      background: "currentColor",
    });
    expect(rules(scopeCss, ".service-scope-icon::after")).toMatchObject({
      width: "2px",
      height: "16px",
      background: "currentColor",
      transform: "scaleY(1)",
    });
    expect(
      rules(
        scopeCss,
        '.service-scope-trigger[aria-expanded="true"] .service-scope-icon::after'
      )
    ).toMatchObject({ transform: "scaleY(0)" });
  });
});

describe("shared footer CSS polish", () => {
  it("gives both Explore and Legal list rows an explicit 12px gap", () => {
    expect(rules(footerCss, `${prefix} .footer-sitemap ul`)).toMatchObject({
      "row-gap": "12px",
    });
    expect(
      rules(
        footerCss,
        `${prefix} .footer-sitemap nav[aria-labelledby="footer-explore-heading"] ul`
      )
    ).toMatchObject({
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
      "grid-template-rows": "repeat(3, auto)",
      "grid-auto-flow": "column",
    });
  });

  it("shares three equal desktop tracks and gutters between the logo/tagline/contact and Home/About/Legal columns", () => {
    const desktop = footerCss.slice(
      footerCss.indexOf("@media (min-width: 801px)"),
      footerCss.indexOf("@supports (grid-template-columns: subgrid)")
    );
    expect(rules(footerCss, prefix)).toMatchObject({
      "--footer-column-tracks": "repeat(3, minmax(0, 1fr))",
      "--footer-column-gap": "36px",
    });
    for (const [css, selector] of [
      [desktop, `${prefix} .footer-top`],
      [footerCss, `${prefix} .footer-bottom > .footer-sitemap`],
    ])
      expect(rules(css, selector)).toMatchObject({
        "grid-template-columns": "var(--footer-column-tracks)",
        "column-gap": "var(--footer-column-gap)",
      });
    expect(
      rules(
        desktop,
        `${prefix} .footer-sitemap nav[aria-labelledby="footer-explore-heading"]`
      )
    ).toMatchObject({
      display: "grid",
      "grid-column": "1 / span 2",
      "grid-template-columns": "repeat(2, minmax(0, 1fr))",
      "column-gap": "var(--footer-column-gap)",
    });
    expect(
      rules(
        desktop,
        `${prefix} .footer-sitemap nav[aria-labelledby="footer-legal-heading"]`
      )
    ).toMatchObject({ "grid-column": "3" });
    expect(
      rules(
        footerCss,
        `${prefix} .footer-sitemap nav[aria-labelledby="footer-explore-heading"] ul`
      )
    ).toMatchObject({ "column-gap": "var(--footer-column-gap)" });
    const subgrid = footerCss.slice(
      footerCss.indexOf("@supports (grid-template-columns: subgrid)"),
      footerCss.indexOf("@media (max-width: 800px)")
    );
    expect(
      rules(
        subgrid,
        `${prefix} .footer-sitemap nav[aria-labelledby="footer-explore-heading"]`
      )
    ).toMatchObject({ "grid-template-columns": "subgrid" });
    expect(
      rules(
        subgrid,
        `${prefix} .footer-sitemap nav[aria-labelledby="footer-explore-heading"] > ul`
      )
    ).toMatchObject({ "grid-template-columns": "subgrid" });
  });

  it("removes default decoration from all footer anchors including Privacy, and underlines only on hover", () => {
    expect(rules(footerCss, `${prefix} a`)).toMatchObject({
      color: "#1f1a26",
      "text-decoration": "none",
    });
    expect(rules(footerCss, `${prefix} a:hover`)).toMatchObject({
      color: "#4e3554",
      "text-decoration-line": "underline",
      "text-decoration-color": "#4e3554",
    });
    const decorated = [
      ...footerCss
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ].filter(([, , body]) =>
      /text-decoration(?:-line)?\s*:\s*underline/.test(body)
    );
    expect(decorated).toHaveLength(1);
    expect(decorated[0][1].trim()).toBe(`${prefix} a:hover`);
    expect(rules(footerCss, `${prefix} a:focus-visible`)).toMatchObject({
      outline: "2px solid #4e3554",
      "outline-offset": "4px",
    });
  });

  it("preserves the continuous lilac and original ink/plum colors, exactly two dividers, and compact two-thirds spacing", () => {
    expect(rules(footerCss, prefix)).toMatchObject({
      background: "#e7e1ef",
      color: "#1f1a26",
      "border-top": "0",
    });
    for (const selector of [
      ".footer-bottom",
      ".footer-bottom > .footer-colophon",
    ])
      expect(rules(footerCss, `${prefix} ${selector}`)).toMatchObject({
        "border-top": "1px solid rgba(78, 53, 84, 0.25)",
      });
    expect(
      footerCss.match(/border-top:\s*1px solid rgba\(78, 53, 84, 0\.25\);/g)
    ).toHaveLength(1); // One grouped rule applies to the two divider owners.
    expect(rules(footerCss, `${prefix} .footer-top`)).toMatchObject({
      "padding-bottom": "20px",
    });
    expect(rules(footerCss, `${prefix} .footer-bottom`)).toMatchObject({
      "padding-top": "12px",
      "row-gap": "calc(32px * 2 / 3)",
    });
    expect(
      rules(footerCss, `${prefix} .footer-bottom > .footer-colophon`)
    ).toMatchObject({ "padding-top": "12px" });
    expect(
      [...footerCss.matchAll(/background:\s*([^;]+);/g)].every(([, value]) =>
        ["#e7e1ef", "transparent"].includes(value.trim())
      )
    ).toBe(true);
    expect(
      [...footerCss.matchAll(/\bcolor:\s*([^;]+);/g)].every(([, value]) =>
        ["#1f1a26", "#4e3554"].includes(value.trim())
      )
    ).toBe(true);
  });

  it("retains 44px phone targets and single-column real boxes while reducing phone divider spacing", () => {
    const tablet = footerCss.slice(
      footerCss.indexOf("@media (max-width: 800px)"),
      footerCss.indexOf("@media (max-width: 767.98px)")
    );
    const phone = footerCss.slice(
      footerCss.indexOf("@media (max-width: 767.98px)")
    );
    expect(rules(footerCss, `${prefix} .footer-sitemap a`)).toMatchObject({
      "min-height": "44px",
      "padding-block": "8px",
    });
    expect(rules(footerCss, `${prefix} .footer-social-links a`)).toMatchObject({
      "min-width": "44px",
      "min-height": "44px",
    });
    expect(`${tablet}\n${phone}`).not.toMatch(
      /min-height:\s*(?:0|[0-3]?\dpx);/
    );
    expect(
      rules(tablet, `${prefix} .footer-bottom > .footer-sitemap`)
    ).toMatchObject({ "grid-template-columns": "minmax(0, 1fr)" });
    for (const selector of [".footer-top", ".footer-bottom"])
      expect(rules(phone, `${prefix} ${selector}`)).toMatchObject({
        display: "grid",
        "grid-template-columns": "minmax(0, 1fr)",
      });
    expect(rules(phone, `${prefix} > .wrap`)).toMatchObject({
      "row-gap": "calc(28px * 2 / 3)",
    });
    expect(rules(phone, `${prefix} .footer-bottom`)).toMatchObject({
      "padding-top": "calc(28px * 2 / 3)",
      "row-gap": "calc(28px * 2 / 3)",
    });
    expect(
      rules(phone, `${prefix} .footer-bottom > .footer-colophon`)
    ).toMatchObject({ "padding-top": "12px" });
  });
});
