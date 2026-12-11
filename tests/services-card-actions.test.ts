import { SEO_SERVICE_PATHS, SEO_ARTICLE_PATHS, SEO_ORIGIN, canonicalFixtureLink, speedMarkupBeforeSeo } from "./seo-migration-helpers";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { ServicePanels } from "../components/BusinessOverview";
import { getContent, type Content } from "../lib/content";

function rules(css: string, selector: string) {
  return Object.fromEntries(
    [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selectors]) =>
        selectors
          .split(/,(?![^()]*\))/)
          .map(value => value.trim())
          .includes(selector)
      )
      .flatMap(([, , declarations]) =>
        [...declarations.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(
          ([, property, value]) => [property, value.trim().replace(/\s+/g, " ")]
        )
      )
  );
}

function htmlText(value: string) {
  return value.replace(/&amp;/g, "&");
}

let data: Content;
let css: string;
beforeAll(async () => {
  [data, css] = await Promise.all([
    getContent(),
    readFile("app/services-refinement.css", "utf8"),
  ]);
});

describe("opt-in Services card actions", () => {
  it("SSR renders exactly three buttonless Explore actions with preserved wording, destinations, and numbering", () => {
    const services = data.services.filter(service => service.arm === "london");
    const html = renderToStaticMarkup(
      createElement(ServicePanels, { services, arm: "london", buttonActions: true })
    );

    expect(html.match(/class="service-panel(?: service-panel-academy)?"/g)).toHaveLength(3);
    expect(html.match(/class="service-panel-action"/g)).toHaveLength(3);
    expect(html.match(/>Explore<\/span>/g)).toHaveLength(3);
    expect(html).not.toMatch(/service-panel-action[\s\S]*?<svg/);

    expect(
      [...html.matchAll(/<a class="service-panel" id="([^"]+)" href="([^"]+)">[\s\S]*?<span>(0[1-3])<\/span>[\s\S]*?<h3>([^<]+)<\/h3><p>([^<]+)<\/p>/g)].map(
        ([, slug, href, number, title, short]) => ({
          slug,
          href,
          number,
          title: htmlText(title),
          short: htmlText(short),
        })
      )
    ).toEqual(
      services.map((service, index) => ({
        slug: service.slug,
        href: SEO_SERVICE_PATHS[service.slug],
        number: `0${index + 1}`,
        title: service.title,
        short: service.short,
      }))
    );
    for (const service of services) {
      for (const offering of service.offerings.slice(0, 3)) expect(html).toContain(`<li>${offering}</li>`);
    }
  });

  it("uses equal desktop grid rows and scoped flex-pinned actions without changing the shared panel variant", () => {
    const desktop = css.slice(0, css.indexOf("@media (max-width: 767.98px)"));
    const panel = rules(
      desktop,
      ".service-panels-london.service-panels-buttons .service-panel"
    );
    expect(panel).toMatchObject({ display: "flex", "flex-direction": "column" });
    expect(
      rules(
        desktop,
        ".service-panels-london.service-panels-buttons .service-panel-action"
      )
    ).toMatchObject({
      "align-self": "flex-end",
      "margin-top": "auto",
      "letter-spacing": "0.07em",
      "text-transform": "uppercase",
    });
    expect(rules(desktop, ".service-panels-london.service-panels-buttons")).toMatchObject({
      "align-items": "stretch",
    });
    expect(desktop).toContain("grid-auto-rows: 1fr;");
    expect(css).not.toMatch(/\.service-panels\s+\.service-panel-action\s*\{/);
  });

  it("makes only the opt-in actions full-width on phones", () => {
    const phone = css.slice(css.indexOf("@media (max-width: 767.98px)"));
    expect(
      rules(
        phone,
        ".service-panels-london.service-panels-buttons .service-panel-action"
      )
    ).toMatchObject({ "align-self": "stretch", width: "100%" });
  });
});
