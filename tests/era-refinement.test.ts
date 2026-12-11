import { deliveredAsset, deliveredImage, deliveredWebpSrcSet, servedImage, servedWebp, servedAlt, imageAsset, restoreImageSource } from "./final-preview-image-helpers";
import { sourceBeforeLegalRedesign } from "./legal-policy-migration-helpers";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActionLink, EndCTA } from "../components/Primitives";
import { Footer } from "../components/Footer";
import { ConsultingApproachPage, ConsultingHomePage } from "../components/ConsultingPages";
import defaultHome from "../content/cms-home.json";
import { getContent, getSite } from "../lib/content";
import { BRAND_CORE_LOGOS } from "../lib/brand";
import { attributes, elementWithClass, visibleText } from "./hero-method-media-helpers";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

beforeEach(() => {
  navigation.pathname = "/";
});

function normaliseWhitespace(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

function cssRules(css: string) {
  return Array.from(
    css.matchAll(/([^{}]+)\{([^{}]+)\}/g),
    ([, selector, declarations]) => ({
      selector: selector.replace(/\/\*[\s\S]*?\*\//g, "").trim(),
      declarations,
    })
  );
}

describe("homepage Era, Why MOYERA and closing refinements", () => {

  it("uses shared tracked plum capital Why headings that wrap within the redesigned cards", async () => {
    const css = await readFile("app/why-redesign.css", "utf8");
    const rules = cssRules(css);
    const heading = rules.find(
      rule => rule.selector === ".why-moyera.why-redesign .why-grid h3"
    );
    expect(heading).toBeDefined();
    const refinement = heading!.declarations;
    expect(refinement).toMatch(/font-size:\s*21px\s*;/);
    expect(refinement).toMatch(/font-family:\s*var\(--sans\)\s*;/);
    expect(refinement).toMatch(/color:\s*#4e3554\s*;/);
    expect(refinement).toMatch(/letter-spacing:\s*0\.045em\s*;/);
    expect(refinement).toMatch(/white-space:\s*normal\s*;/);
    expect(refinement).toMatch(/text-transform:\s*uppercase\s*;/);
  });


  it("retains ActionLink arrows by default and allows explicit suppression without changing link semantics", () => {
    for (const native of [false, true]) {
      const props = {
        href: "/contact",
        children: "Talk to us",
        native,
        light: true,
        className: "test-link",
      };
      const defaultMarkup = renderToStaticMarkup(
        createElement(ActionLink, props)
      );
      const shown = renderToStaticMarkup(
        createElement(ActionLink, { ...props, showArrow: true })
      );
      const hidden = renderToStaticMarkup(
        createElement(ActionLink, { ...props, showArrow: false })
      );
      expect(defaultMarkup).toContain("lucide-arrow-up-right");
      expect(shown).toContain("lucide-arrow-up-right");
      expect(hidden).not.toContain("lucide-arrow-up-right");
      expect(hidden).not.toContain("<svg");
      expect(hidden).toContain('href="/contact"');
      expect(hidden).toContain('class="action-link light test-link"');
      expect(hidden).toContain("<span>Talk to us</span>");
    }
  });

  it("defaults EndCTA to centred and arrow-free while retaining explicit arrows and optional notes", () => {
    const props = { href: "/contact", label: "Book a discovery session" };
    const defaultMarkup = renderToStaticMarkup(createElement(EndCTA, props));
    const shown = renderToStaticMarkup(
      createElement(EndCTA, { ...props, showArrow: true })
    );
    const hidden = renderToStaticMarkup(
      createElement(EndCTA, { ...props, showArrow: false, centred: true })
    );
    expect(defaultMarkup).not.toContain("lucide-arrow-up-right");
    expect(defaultMarkup).toContain("end-cta-centred");
    expect(shown).toContain("lucide-arrow-up-right");
    expect(hidden).not.toContain("lucide-arrow-up-right");
    expect(hidden).toContain("end-cta-centred");
    expect(hidden).toContain('href="/contact"');
    expect(hidden).toContain("<span>Book a discovery session</span>");
    expect(hidden).not.toContain('class="end-cta-note"');
    expect(
      renderToStaticMarkup(
        createElement(EndCTA, { ...props, note: "A retained note" })
      )
    ).toContain('<p class="end-cta-note">A retained note</p>');
  });
});

describe("shared owner-supplied boxed footer logo", () => {
  it("uses the boxed core PNG with intrinsic square dimensions and decorative semantics on /", async () => {
    const source = await readFile("components/Footer.tsx", "utf8");
    expect(sourceBeforeLegalRedesign(source, "components/Footer.tsx")).not.toContain("usePathname");
    const html = renderToStaticMarkup(
      createElement(Footer, { site: await getSite() })
    );
    const brand =
      html.match(/<a\b[^>]*class="footer-brand"[^>]*>([\s\S]*?)<\/a>/)?.[1] ??
      "";
    const image = brand.match(/<img\b[^>]*>/)?.[0] ?? "";
    expect(image).toMatch(/class="wordmark /);
    expect(image).toContain(`src="${deliveredImage(BRAND_CORE_LOGOS.plum)}"`);
    expect(image).toContain('width="512"');
    expect(image).toContain('height="512"');
    expect(image).toContain('alt=""');
    expect(image).toContain('aria-hidden="true"');
    expect(image).not.toContain("footer-horizontal-logo");
    expect(brand.match(/<img\b/g)).toHaveLength(1);
    expect(brand).toContain("MOYERA London</span>");
    expect(html).toContain('aria-label="MOYERA London Consulting home"');
  });

  it.each([
    "/services",
    "/offers",
    "/london",
    "/london/academy/ai-foundations",
  ])("preserves the original boxed core Wordmark on %s", async pathname => {
    navigation.pathname = pathname;
    const html = renderToStaticMarkup(
      createElement(Footer, { site: await getSite() })
    );
    const brand =
      html.match(/<a\b[^>]*class="footer-brand"[^>]*>([\s\S]*?)<\/a>/)?.[1] ??
      "";
    expect(brand).toContain(`src="${deliveredImage(BRAND_CORE_LOGOS.plum)}"`);
    expect(brand).toContain('width="512"');
    expect(brand).toContain('height="512"');
    expect(brand).toContain('alt=""');
    expect(brand).toContain('aria-hidden="true"');
    expect(html).toContain('aria-label="MOYERA London Consulting home"');
    expect(brand).not.toContain("footer-horizontal-logo");
    expect(brand).not.toContain("MOYERA-horizontal-purple_2000px_");
  });

  it("removes the horizontal-only logo override and keeps the original square Wordmark geometry", async () => {
    const css = await readFile("app/footer-refinement.css", "utf8");
    expect(css).not.toContain("footer-horizontal-logo");
    const brand = await readFile("components/Brand.tsx", "utf8");
    expect(brand).toContain("src={src ?? logos[tone]}");
    expect(brand).toContain("width={2000}");
    expect(brand).toContain("height={2000}");
  });
});
