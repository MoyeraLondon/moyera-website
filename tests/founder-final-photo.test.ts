import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConsultingApproachPage } from "../components/ConsultingPages";
import { getContent } from "../lib/content";
import { deliveredAsset } from "./final-preview-image-helpers";

const css = readFileSync("app/about-introduction.css", "utf8");
const source = readFileSync("components/ConsultingPages.tsx", "utf8");
function declarations(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const body = css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1];
  expect(body).toBeDefined();
  return Object.fromEntries(body!.split(";").filter(value => value.includes(":")).map(value => {
    const colon = value.indexOf(":");
    return [value.slice(0, colon).trim(), value.slice(colon + 1).trim()];
  }));
}
describe("final About founder photograph", () => {
  it("retains the existing column width in a square-corner 4:5 frame without inherited minimum height", () => {
    expect(declarations(".approach-page .experience-inline-photo")).toMatchObject({
      width: "100%", "min-height": "0", height: "auto", "aspect-ratio": "4 / 5", "align-self": "start", "border-radius": "0",
    });
  });
  it("fills that same frame without stretching, using the approved CSS-only black-and-white treatment", () => {
    expect(declarations(".approach-page .experience-inline-photo img")).toMatchObject({
      width: "100%", height: "100%", "min-height": "0", "object-fit": "cover", "object-position": "center", "border-radius": "0", filter: "none",
    });
    const bridge = readFileSync("app/site-images.css", "utf8");
    expect(bridge).toMatch(/\.experience-inline-photo[^{}]*img\[data-site-image="founder"\]\s*\{\s*filter: grayscale\(1\);/);
  });
});
