import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsultingHomePage } from "../components/ConsultingPages";
import { getContent } from "../lib/content";
import programmes from "../content/flagship-programmes.json";
import { releaseProgrammeHref } from "./release-implementation-helpers";

describe("homepage pillars and Flagship Programmes refinement", () => {

  it("renders each editable programme record as a linked card with its image, focal point and copy", async () => {
    const source = await readFile("components/ConsultingPages.tsx", "utf8");
    expect(source).toContain('import offers from "@/content/flagship-programmes.json"');
    const html = renderToStaticMarkup(createElement(ConsultingHomePage, { data: await getContent() }));
    const cards = [...html.matchAll(/<a class="offer-card programme-photo-card"[^>]*>[\s\S]*?<\/a>/g)].map(match => match[0]);
    expect(cards).toHaveLength(programmes.length);
    programmes.forEach((record, index) => {
      const card = cards[index];
      expect(card).toContain(`data-programme="${record.id}"`);
      expect(card).toContain(`href="${releaseProgrammeHref(record.id)}"`);
      expect(card).toContain(`object-position:${record.focal}`);
      const visible = card.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/\s+/g, " ");
      expect(visible).toContain(record.title);
      expect(visible).toContain(record.promise);
      expect(visible).toContain(record.duration);
      expect(record.image).toMatch(/^\//);
    });
    const wrapper = await readFile("components/ProgrammePhotoCard.tsx", "utf8");
    expect(wrapper).toContain('<Draft21ProgrammeCard programme={programme} />');
    const sourceUi = await readFile("components/Draft21Ui.tsx", "utf8");
    const component = sourceUi.slice(sourceUi.indexOf("export function Draft21ProgrammeCard"), sourceUi.indexOf("export function ImplementationBrochureLink"));
    expect(component).toContain('href={programmeSectionHref(programme.id)}');
    expect(component).toContain('style={{ objectPosition: programme.focal }}');
    expect(component).toContain('Learn more <ArrowUpRight size={16}');
    expect(component).not.toContain("BrandSymbol");
    expect(component.match(/<a\s/g)).toHaveLength(1);
    expect(component).not.toContain("<button");
  });

  it("keeps programme naming consistent while retiring the separate programme destination", async () => {
    for (const file of ["components/Header.tsx", "components/Footer.tsx", "lib/business.ts", "lib/routes.ts", "components/ConsultingPages.tsx"]) {
      const text = await readFile(file, "utf8");
      expect(text).not.toContain("Flagship Offers");
      if (file === "components/Header.tsx" || file === "components/Footer.tsx") {
        expect(text).not.toContain('href: "/offers"');
        expect(text).not.toContain('href="/offers"');
      }
      if (file === "components/ConsultingPages.tsx") expect(text).toContain("Flagship Programmes");
    }
    const source = await readFile("components/ConsultingPages.tsx", "utf8");
    expect(source).toContain('href="/what-we-do#programmes">View all programmes');
    expect(source).toContain("<em>Programmes.</em>");
    expect(source).not.toContain("Explore offer");
    const manifest = JSON.parse(await readFile("public/manus-routes.json", "utf8"));
    expect(manifest.routes.some((route: { path: string }) => ["/offers", "/programmes"].includes(route.path))).toBe(false);
  });

  it("uses uniform full-cover photos, a shared purple gradient, aligned CTAs and safe hover effects", async () => {
    const css = await readFile("app/consulting.css", "utf8");
    const scoped = css.slice(css.indexOf("/* Homepage card refinement:"));
    expect(scoped).toContain("margin-top: auto");
    expect(scoped).toContain("background: var(--purple)");
    expect(scoped).toContain("background: #654b70");
    expect(scoped).toContain("object-fit: cover");
    expect(scoped).toContain("rgba(78, 53, 84, 0.5) 0%");
    expect(scoped).toContain("rgba(78, 53, 84, 0.9) 100%");
    expect(scoped).toContain("transform: scale(1.045)");
    expect(scoped).toContain("opacity: 0.9");
    expect(scoped).toContain("grid-auto-rows: 1fr");
    expect(scoped).toContain("border-radius: 0");
    expect(scoped).toContain("prefers-reduced-motion: reduce");
    expect(scoped).toContain("white-space: nowrap");
  });
});
