import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { getContent } from "../lib/content";
import { CONTACT_FAQ_ITEMS } from "../lib/contact-faq";
import { ConsultingServicesPage } from "../components/ConsultingPages";
import { PROGRAMME_BROCHURES } from "../components/FlagshipProgrammeDetails";
import files from "../content/programme-brochures.json";

const data = await getContent();
const html = renderToStaticMarkup(
  createElement(ConsultingServicesPage, { data })
);
const expected = {
  "digital-leadership":
    "b04c5748c8f811f057778e3f2bad256ecf33ece146ee31faa45313147c9f5429",
  "workflow-pilot":
    "57dfb494f16d8ac02ddbca3cd7507e50449d8ad80fd109209b4fd46ef19b6df1",
  "leadership-lab":
    "e533264f08367dd8e95bec79c35aaa8cef78355f7b1a3582443c8148cd56e9bb",
  "ai-governance-review":
    "6a212594195bee046ff29357424c53a47c334b5d9fc6020fd722ff0230d9442b",
};

describe("owner-approved delivery wording and four supplied brochures", () => {
  it("renders the exact English/translation phrase in all four programme Format boxes", () => {
    const boxes =
      html.match(/<div class="offer-at-glance">[\s\S]*?<\/div>/g) ?? [];
    expect(boxes).toHaveLength(4);
    for (const box of boxes)
      expect(box).toContain("English, with translation support available");
    expect(html).not.toMatch(/Portuguese/i);
  });
  it.each(Object.entries(files))(
    "links %s to its supplied PDF with its authoritative hash",
    (id, file) => {
      expect(file.sha256).toBe(expected[id as keyof typeof expected]);
      expect(
        createHash("sha256")
          .update(readFileSync(`public${file.url}`))
          .digest("hex")
      ).toBe(file.sha256);
      expect(PROGRAMME_BROCHURES[id]).toBe(file.url);
      expect(html).toContain(`href="${file.url}"`);
      expect(file.pages).toBe(6);
    }
  );
  it("retains four text-only new-tab brochure buttons with no stale download filename", () => {
    const buttons = (html.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? []).filter(a =>
      /programme-brochure-button/.test(a)
    );
    expect(buttons).toHaveLength(4);
    for (const a of buttons) {
      expect(a).toContain('target="_blank"');
      expect(a).not.toMatch(/<svg|<img|download=/);
      expect(a).toMatch(/download brochure/i);
    }
  });
  it("leaves only the four new programme PDFs and the unrelated Insights PDF", () => {
    expect(
      readdirSync("public/brochures")
        .filter(n => n.endsWith(".pdf"))
        .sort()
    ).toEqual(
      Object.values(files)
        .map(f => f.url.split("/").at(-1)!)
        .sort()
    );
    expect(
      readdirSync("public/manus-storage").filter(n => n.endsWith(".pdf"))
    ).toEqual(["MOYERAInsights-EveryonesusingAI_3d93ee2d.pdf"]);
  });
  it("makes only the authorised language amendment to the eight Contact FAQ items", () => {
    const before = execFileSync("git", ["show", "HEAD:lib/contact-faq.ts"], {
      encoding: "utf8",
    });
    expect(readFileSync("lib/contact-faq.ts", "utf8")).toBe(
      before.replace(
        "English or Portuguese",
        "English, with translation support available"
      )
    );
    expect(CONTACT_FAQ_ITEMS).toHaveLength(8);
  });
  it("removes the advertised Portuguese form choice while preserving the English value and backend schema", () => {
    const source = readFileSync("components/EnquiryForm.tsx", "utf8");
    expect(source).toContain('option value="English"');
    expect(source).toContain("English, with translation support available");
    expect(source).not.toContain("<option>Portuguese</option>");
    expect(readFileSync("lib/enquiry.ts", "utf8")).toBe(
      execFileSync("git", ["show", "HEAD:lib/enquiry.ts"], { encoding: "utf8" })
    );
  });
});
