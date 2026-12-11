import React from "react";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FlagshipProgrammeDetails, PROGRAMME_BROCHURES } from "../components/FlagshipProgrammeDetails";

// Independent user-supplied PDF identities, not derived from the app mapping.
const programmes = [
  { id: "ai-governance-review", title: "AI Governance & Readiness Review", file: "MOYERA-AI-Governance-Readiness-Review-6a212594195b.pdf", sha256: "6a212594195bee046ff29357424c53a47c334b5d9fc6020fd722ff0230d9442b" },
  { id: "workflow-pilot", title: "Digital Workflow Pilot", file: "MOYERA-Digital-Workflow-Pilot-57dfb494f16d.pdf", sha256: "57dfb494f16d8ac02ddbca3cd7507e50449d8ad80fd109209b4fd46ef19b6df1" },
  { id: "digital-leadership", title: "Digital Project, Product & AI Leadership", file: "MOYERA-Digital-Project-Product-AI-Leadership-b04c5748c8f8.pdf", sha256: "b04c5748c8f811f057778e3f2bad256ecf33ece146ee31faa45313147c9f5429" },
  { id: "leadership-lab", title: "Project Implementation & Change Adoption", file: "MOYERA-Project-Implementation-Change-Adoption-e533264f0836.pdf", sha256: "e533264f08367dd8e95bec79c35aaa8cef78355f7b1a3582443c8148cd56e9bb" },
] as const;

describe("approved programme brochure actions", () => {
  for (const programme of programmes) {
  }
  it("exposes all four approved mappings and removes the obsolete Lab PDF files", () => {
    expect(Object.keys(PROGRAMME_BROCHURES).sort()).toEqual(["ai-governance-review", "digital-leadership", "leadership-lab", "workflow-pilot"]);
    expect(existsSync("public/brochures/ai-digital-leadership-lab.pdf")).toBe(false);
    expect(existsSync("public/manus-storage/ai-digital-leadership-lab_76ecb5d0.pdf")).toBe(false);
  });
  it("keeps a 16px matching button row and outline inversion, stacking full-width only on phones", () => {
    const css = readFileSync("app/programme-details.css", "utf8");
    expect(css).toMatch(/\.programme-actions\s*\{[^}]*display:\s*flex;[^}]*gap:\s*16px/s);
    expect(css).toMatch(/\.programme-brochure-button\s*\{[^}]*background:\s*#fff;[^}]*border:\s*1px solid #4e3554;[^}]*color:\s*#4e3554/si);
    expect(css).toMatch(/\.programme-brochure-button:focus-visible\s*\{[^}]*background:\s*#4e3554;[^}]*color:\s*#fff/si);
    expect(css).toMatch(/@media\s*\(max-width:\s*767\.98px\)\s*\{[^]*?\.programme-actions\s*\{[^}]*flex-direction:\s*column/);
    expect(css).toMatch(/\.programme-actions\s*>\s*\.programme-enquiry-button\s*\{[^}]*width:\s*100%/);
  });
});
