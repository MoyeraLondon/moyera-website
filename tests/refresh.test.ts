import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { BRAND_LOGOS, BRAND_CORE_LOGOS, BRAND_PALETTE } from "../lib/brand";
import { getContent } from "../lib/content";

describe("owner identity and human advisory refresh", () => {
  it("uses the supplied full logo everywhere and removes warm palette tokens", async () => {
    expect(BRAND_LOGOS).toEqual(BRAND_CORE_LOGOS);
    for (const path of Object.values(BRAND_LOGOS))
      expect(path).toContain("boxed-supplied");
    expect(BRAND_PALETTE.lightLavender).toBe("#F7F4EF");
    expect(Object.keys(BRAND_PALETTE)).not.toEqual(
      expect.arrayContaining(["ivory", "sand", "blush"])
    );
    for (const file of ["globals.css", "compact.css", "character.css"]) {
      const css = await readFile(`app/${file}`, "utf8");
      expect(css).not.toMatch(
        /--cream|#f5efe5|#ddd0c1|--sand|--blush|245, 239, 229/i
      );
    }
    const exporter = await readFile("scripts/export-brand.py", "utf8");
    expect(exporter).toContain("moyera-boxed-supplied-transparent.png");
    expect(exporter).not.toMatch(/crop\(|ImageDraw|ivory|cream/);
    const layout = await readFile("app/layout.tsx", "utf8");
    expect(layout).toContain("SEO_ICONS.ico");
    expect(layout).toContain("SEO_ICONS[180]");
  });
  it("has different advisory and photography media with stronger owned entry targets", async () => {
    const data = await getContent();
    expect(data.site.businessMedia.london.video).toContain(
      "london-advisory-african-team-v4"
    );
    expect(data.site.businessMedia.london.poster).toContain(
      "london-advisory-african-team-poster-v4"
    );
    expect(data.site.businessMedia.london.image).toContain("consultation-v2");
    expect(data.site.businessMedia.studios.image).toContain(
      "moyera-studios-creative-process-v3"
    );
    expect(data.site.businessMedia.london.alt).not.toMatch(
      /server|government official|client/i
    );
    const css = await readFile("app/character.css", "utf8");
    expect(css).toContain("width: min(440px, 68vw)");
    expect(css).toContain("min-height: 340px");
    expect(css).toContain("min-height: 290px");
    const home = await readFile("components/ConsultingPages.tsx", "utf8");
    expect(home).toContain("<Draft21HomeHero"); // Approved Home-only hero, legacy business hero remains protected.
    expect(home).toContain("businessMedia.london");
    expect(home).toContain('id="services"');
    expect(home).toContain('id="flagship-offers"');
  });
});
