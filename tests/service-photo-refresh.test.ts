import homeContent from "../content/cms-home.json";
import { Draft21HomeHero } from "../components/Draft21Ui";
import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { readFile } from "node:fs/promises";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Contours } from "../components/Brand";
import {
  ConsultingApproachPage,
  ConsultingHomePage,
  ConsultingServicesPage,
} from "../components/ConsultingPages";
import { ServicePage } from "../components/DetailPages";
import { InsightsPage } from "../components/EditorialPages";
import { BusinessContactPage } from "../components/BusinessEditorialPages";
import { ActionLink, PageHero } from "../components/Primitives";
import { INNER_BANNER_PHOTOS } from "../lib/banner-photos";
import { getContent, type Content } from "../lib/content";
import { HOME_HERO_MEDIA } from "../lib/home-hero-media";
import {
  getServiceScopePhoto,
  SERVICE_SCOPE_PHOTOS,
} from "../lib/service-scope-photos";
import { attributes } from "./hero-method-media-helpers";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

// Source/SSR contracts, not visual crop or computed-layout claims. Do not open
// the owner's original photographs in this suite. Missing originals stay absent.
const scopeSources = {
  "training-development":
    "/manus-storage/pexels-yankrukov-7794078_fae072cc.webp",
  "digital-transformation":
    "/manus-storage/pexels-yankrukov-7794078_fae072cc.webp",
  "ai-strategy-governance":
    "/manus-storage/pexels-theo-decker-5955023_2be6b62a.webp",
};
const bannerSources = {
  "services-page-hero":
    "/manus-storage/pexels-canvastudio-3194521_d5eff4ed.webp",
  "about-page-hero":
    "/manus-storage/pexels-thatguy-65-21692974-15500150_730d5ce3.webp",
  "insights-page-hero": "/manus-storage/pexels-cottonbro-6334779_4966d113.webp",
};

function rules(css: string) {
  return [
    ...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ];
}
function rule(css: string, selector: string) {
  const matches = rules(css).filter(([, selectors]) =>
    selectors
      .split(/,(?![^()]*\))/)
      .map(value => value.trim())
      .includes(selector)
  );
  expect(matches.length, `Missing CSS selector: ${selector}`).toBeGreaterThan(
    0
  );
  return Object.fromEntries(
    [
      ...matches
        .map(match => match[2])
        .join("\n")
        .matchAll(/([\w-]+)\s*:\s*([^;]+);/g),
    ].map(([, property, value]) => [
      property,
      value.trim().replace(/\s+/g, " "),
    ])
  );
}
function firstSection(html: string) {
  const section = html.match(/<section\b[^>]*>[\s\S]*?<\/section>/)?.[0];
  expect(section).toBeDefined();
  return section!;
}
function withoutBannerPhoto(html: string) {
  return html
    .replace(/ page-hero-with-photo(?=")/, "")
    .replace(
      /<div class="page-hero-photo"(?: aria-hidden="true")?>[\s\S]*?<\/div>/,
      ""
    );
}
function serviceBySlug(data: Content, slug: string) {
  const service = data.services.find(
    item => item.arm === "london" && item.slug === slug
  );
  expect(service, `Missing London service ${slug}`).toBeDefined();
  return service!;
}

let data: Content;
let scopeCss: string;
let bannerCss: string;
beforeAll(async () => {
  [data, scopeCss, bannerCss] = await Promise.all([
    getContent(),
    readFile("app/service-scope-photos.css", "utf8"),
    readFile("app/photo-banners.css", "utf8"),
  ]);
});

describe("bounded service scope photo refresh", () => {
  it("maps the approved originals to all four London services with short descriptive alt text", () => {
    expect(Object.keys(SERVICE_SCOPE_PHOTOS).sort()).toEqual(
      Object.keys(scopeSources).sort()
    );
    const descriptions = {
      "training-development": /flipchart.*participants/i,
      "digital-transformation": /flipchart.*colleagues.*table/i,
      "ai-strategy-governance": /colleagues.*tablet.*papers/i,
    };
    for (const [slug, src] of Object.entries(scopeSources)) {
      const photo = getServiceScopePhoto(serviceBySlug(data, slug))!;
      expect(photo).toBe(SERVICE_SCOPE_PHOTOS[slug]);
      expect(photo.src).toBe(src);
      expect(photo.alt).toMatch(
        descriptions[slug as keyof typeof descriptions]
      );
      expect(photo.alt.length).toBeLessThan(160);
      expect(photo.alt).not.toMatch(/placeholder|stock photo|image of/i);
    }
  });

  it("SSR places one accessible, eager scope photo after the heading and before the unchanged accordion, plus one lazy decorative outcomes texture", () => {
    for (const [slug, src] of Object.entries(scopeSources)) {
      const html = renderToStaticMarkup(
        createElement(ServicePage, { service: serviceBySlug(data, slug) })
      );
      const photo = html.match(
        /<div class="service-scope-photo service-scope-photo--[^"]+">([\s\S]*?)<\/div>/
      );
      expect(photo, slug).not.toBeNull();
      expect(photo![1].match(/<img\b/g), slug).toHaveLength(1);
      const images = [...html.matchAll(/<img\b[^>]*>/g)].map(match => attributes(match[0]));
      expect(images, slug).toHaveLength(2);
      expect(images.filter(image => image["aria-hidden"] !== "true"), slug).toHaveLength(1);
      expect(images[1], slug).toMatchObject({
        class: "service-outcomes-texture", src: deliveredImage("brushstroke"),
        alt: "", "aria-hidden": "true", "data-site-image": "brushstroke",
        loading: "lazy", decoding: "async", sizes: "auto, 100vw",
      });
      expect(images[1].fetchPriority, slug).toBeUndefined();
      expect(photo![1]).toContain(`src="${deliveredImage(src, slug)}"`);
      expect(photo![1]).toContain(`alt="${servedAlt(src, slug)}"`);
      expect(photo![1]).toContain('loading="eager"');
      expect(photo![1]).toContain('decoding="async"');
      expect(photo![0]).not.toContain("aria-hidden");
      expect(html.indexOf(photo![0])).toBeGreaterThan(
        html.indexOf("<em>approach.</em></h2>")
      );
      expect(html.indexOf(photo![0])).toBeLessThan(
        html.indexOf('class="service-scope-accordion"')
      );
      expect(html).toContain(
        'class="wrap editorial-split service-scope-with-photo"'
      );
      expect(html).toContain('class="service-scope-intro"');
    }
  });

  it("defines the exact 40px heading gap and full-width square-cornered 4:3 cover crop", () => {
    const prefix = ".editorial-split.service-scope-with-photo";
    expect(
      rule(scopeCss, `${prefix} > .service-scope-intro > h2`)
    ).toMatchObject({ "margin-bottom": "40px" });
    expect(rule(scopeCss, ".service-scope-photo")).toMatchObject({
      width: "100%",
      "aspect-ratio": "4 / 3",
      "border-radius": "0",
      overflow: "hidden",
      margin: "0",
    });
    expect(rule(scopeCss, ".service-scope-photo > img")).toMatchObject({
      width: "100%",
      height: "100%",
      "object-fit": "cover",
    });
  });

  it("uses neutral full greyscale, slight contrast, and brighter Technology documents with page-specific crop controls", () => {
    expect(rule(scopeCss, ".service-scope-photo > img").filter).toBe(
      "grayscale(1) contrast(1.06)"
    );
    const technology = rule(scopeCss, ".service-scope-photo--technology > img");
    expect(technology.filter).toContain("grayscale(1)");
    expect(
      Number(technology.filter.match(/brightness\(([\d.]+)\)/)?.[1])
    ).toBeGreaterThan(1);
    expect(
      Number(technology.filter.match(/contrast\(([\d.]+)\)/)?.[1])
    ).toBeGreaterThan(1);
    expect(technology).toHaveProperty("object-position");
    expect(rule(scopeCss, ".service-scope-photo--ai > img")).toHaveProperty(
      "object-position"
    );
    const training = rule(scopeCss, ".service-scope-photo--training > img");
    expect(training).toEqual({ "object-position": "50% 50%" });
    expect(training).not.toHaveProperty("transform");
    expect(scopeCss).not.toMatch(
      /linear-gradient|mix-blend-mode|sepia\(|hue-rotate\(/
    );
  });

  it("keeps the intro sticky inside its scope grid on desktop and static/full-width above the list on phones", () => {
    const prefix = ".editorial-split.service-scope-with-photo";
    const base = scopeCss.split("@media")[0];
    expect(rule(base, prefix)).toMatchObject({ "align-items": "start" });
    expect(rule(base, `${prefix} > .service-scope-intro`)).toMatchObject({
      "align-self": "start",
    });
    const desktop = scopeCss.slice(
      scopeCss.indexOf("@media (min-width: 768px)"),
      scopeCss.indexOf("@media (max-width: 767.98px)")
    );
    expect(rule(desktop, `${prefix} > .service-scope-intro`)).toMatchObject({
      position: "sticky",
      top: "100px",
    });
    const phone = scopeCss.slice(
      scopeCss.indexOf("@media (max-width: 767.98px)")
    );
    expect(rule(phone, prefix)).toMatchObject({
      "grid-template-columns": "minmax(0, 1fr)",
    });
    expect(rule(phone, `${prefix} > .service-scope-intro`)).toMatchObject({
      position: "static",
      top: "auto",
      width: "100%",
    });
    expect(scopeCss).not.toMatch(
      /position:\s*fixed|overflow:\s*(?:auto|scroll)/
    );
  });

  it("uses the approved Digital workshop while keeping unknown and Studios services out of scope photography", () => {
    expect(getServiceScopePhoto({ arm: "london", slug: "digital-transformation" })).toMatchObject({
      src: scopeSources["digital-transformation"],
      variant: "digital",
    });
    for (const slug of [
      "unknown-service",
      "constructor",
      "toString",
      "__proto__",
    ]) {
      expect(getServiceScopePhoto({ arm: "london", slug })).toBeUndefined();
    }
    for (const slug of Object.keys(scopeSources)) {
      expect(getServiceScopePhoto({ arm: "studios", slug })).toBeUndefined();
    }
    for (const service of data.services.filter(
      item => item.arm === "studios"
    )) {
      const html = renderToStaticMarkup(
        createElement(ServicePage, { service })
      );
      expect(html).not.toContain("service-scope-photo");
      expect(html).not.toContain("service-scope-with-photo");
    }
  });
});

describe("photo-only inner banner opt-in", () => {
  it("SSR maps the three supplied originals as decorative backgrounds, and uses the later approved Contact marble instead of inventing a handshake", () => {
    expect(
      Object.fromEntries(
        Object.entries(INNER_BANNER_PHOTOS).map(([key, photo]) => [
          key,
          deliveredImage(photo.src),
        ])
      )
    ).toEqual(Object.fromEntries(Object.entries(bannerSources).map(([key, src]) => [key, deliveredImage(src)])));
    for (const [Page, className] of [
      [ConsultingServicesPage, "services-page-hero"],
      [ConsultingApproachPage, "about-page-hero"],
      [InsightsPage, "insights-page-hero"],
    ] as const) {
      const hero = firstSection(
        renderToStaticMarkup(createElement(Page, { data }))
      );
      expect(hero).toContain(`${className} page-hero-with-photo`);
      expect(hero).toContain(
        '<div class="page-hero-photo">'
      );
      expect(hero.match(/<img\b/g)).toHaveLength(1);
      expect(hero).toContain(`src="${deliveredImage(bannerSources[className])}"`);
      expect(hero).toContain(`alt="${servedAlt(bannerSources[className])}"`);
    }
    const contact = firstSection(
      renderToStaticMarkup(createElement(BusinessContactPage, { data, arm: "london" }))
    );
    expect(contact).toContain('page-hero-photo page-hero-photo--marble');
    expect(contact).toContain(`src="${deliveredImage("marble")}"`);
    expect(contact).toContain('alt=""');
  });



  it("fills the banner using greyscale cover imagery and the exact left-92/right-60 percent plum overlay on every viewport", () => {
    expect(
      rule(bannerCss, ".page-hero-with-photo > .page-hero-photo")
    ).toMatchObject({
      position: "absolute",
      inset: "0",
      overflow: "hidden",
      "pointer-events": "none",
    });
    expect(rule(bannerCss, ".page-hero-photo > img")).toMatchObject({
      width: "100%",
      height: "100%",
      "object-fit": "cover",
      filter: "grayscale(1)",
    });
    expect(rule(bannerCss, ".page-hero-photo::after")).toMatchObject({
      position: "absolute",
      inset: "0",
      background:
        "linear-gradient(90deg, rgba(78, 53, 84, 0.92) 0%, rgba(78, 53, 84, 0.6) 100%)",
    });
    // No phone override may weaken the overlay or turn greyscale off.
    expect(bannerCss).not.toMatch(/mix-blend-mode|sepia\(|hue-rotate\(/);
    const phone = bannerCss.slice(bannerCss.indexOf("@media"), bannerCss.indexOf("/* Contact"));
    expect(phone).not.toMatch(/(?:background|filter)\s*:/);
    expect(
      rule(
        bannerCss.split("@media")[0],
        ".page-hero-with-photo.about-page-hero .page-hero-photo > img"
      )
    ).toMatchObject({ "object-position": "100% 50%" });
    expect(
      rule(
        phone,
        ".page-hero-with-photo.about-page-hero .page-hero-photo > img"
      )
    ).toMatchObject({ "object-position": "50% 50%" });
  });

  it("adds only photo-scoped CSS and preserves inherited desktop/mobile banner geometry, foreground, button and corner-frame rules", async () => {
    const selectors = rules(bannerCss).flatMap(([, value]) =>
      value.split(/,(?![^()]*\))/).map(value => value.trim())
    );
    expect(
      selectors.every(
        selector =>
          selector.includes("page-hero-photo") ||
          selector.includes("page-hero-with-photo") ||
          selector.includes("contact-page-hero")
      )
    ).toBe(true);
    expect(selectors).not.toEqual(
      expect.arrayContaining([
        ".page-hero",
        ".cinematic-hero",
        ".site-header",
        ".site-footer",
      ])
    );
    const preservedPhotoRules = bannerCss.split("/* Contact")[0];
    expect(preservedPhotoRules).not.toMatch(
      /\bh1\b|\.eyebrow|\.hero-bottom|\.banner-diagnostic-button|font-size|padding-block|min-height/
    );
    expect(bannerCss).not.toMatch(/font-size|padding-block|min-height/);
    const inherited = await readFile("app/inner-page-banners.css", "utf8");
    expect(
      rule(inherited.split("@media")[0], ".page-hero.consulting-page-banner")
    ).toMatchObject({
      height: "300px",
      "min-height": "300px",
      "padding-block": "40px",
      color: "#fff",
    });
    expect(
      rule(
        inherited.slice(inherited.indexOf("@media (max-width: 620px)")),
        ".page-hero.consulting-page-banner"
      )
    ).toMatchObject({ height: "400px", "min-height": "400px" });
    expect(
      rule(
        inherited,
        ".page-hero.consulting-page-banner .banner-diagnostic-button"
      )
    ).toMatchObject({ background: "#fff", color: "#4e3554" });
    const character = await readFile("app/character.css", "utf8");
    expect(rule(character, ".page-hero::after")).toHaveProperty("border-top");
    expect(rule(character, ".page-hero::after")).toHaveProperty("border-right");
  });
});
