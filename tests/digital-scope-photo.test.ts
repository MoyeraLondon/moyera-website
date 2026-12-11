import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getServiceScopePhoto } from "../lib/service-scope-photos";

const css = readFileSync("app/service-scope-photos.css", "utf8");

describe("Digital Transformation scope workshop", () => {
  it("reuses the approved original with a short accurate accessible description and isolated crop variant", () => {
    expect(getServiceScopePhoto({ arm: "london", slug: "digital-transformation" })).toEqual({
      src: "/manus-storage/pexels-yankrukov-7794078_fae072cc.webp",
      alt: "Facilitator writing on a flipchart as colleagues watch from a meeting table.",
      variant: "digital",
    });
  });

  it("crops toward the flipchart and seated colleagues, leaving the Training crop and shared frame untouched", () => {
    const digital = css.match(/\.service-scope-photo--digital > img\s*\{([^}]+)\}/)?.[1];
    expect(digital).toBeDefined();
    for (const declaration of ["width: 165%", "height: 165%", "top: 65%", "object-position: 100% 50%", "transform: translateY(-50%)"])
      expect(digital).toContain(declaration);
    const training = css.match(/\.service-scope-photo--training > img\s*\{([^}]+)\}/)?.[1];
    expect(training).toContain("object-position: 50% 50%");
    expect(training).not.toMatch(/width:|height:|transform:/);
    expect(digital).not.toMatch(/filter:|background:|border-radius:/);
  });
});
