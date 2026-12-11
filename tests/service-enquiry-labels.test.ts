import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EnquiryForm } from "../components/EnquiryForm";
import { createMailto, enquirySchema, enquiryTypeLabel, enquiryTypes, typesForBusiness } from "../lib/enquiry";

(globalThis as typeof globalThis & { React: typeof React }).React = React;
const labels = [
  ["AI & Digital Leadership Lab", "Project Implementation & Change Adoption"],
  ["Strategy & Advisory", "Digital Transformation & Implementation"],
  ["AI & Technology", "AI Strategy & Governance"],
  ["Training & Capability", "Training & Development"],
] as const;

describe("canonical service names with compatible enquiry values", () => {


  it("keeps the retired value compatible but absent from every rendered dropdown", () => {
    expect(enquiryTypeLabel("Transformation & Implementation")).toBe("Digital Transformation & Implementation");
    expect(typesForBusiness("london")).not.toContain("Transformation & Implementation");
    expect(typesForBusiness()).not.toContain("Transformation & Implementation");
    const parsed = enquirySchema.safeParse({ business: "london", type: "Transformation & Implementation", name: "Example Tester", email: "tester@example.test", message: "A local compatibility test; no message is sent.", consent: true });
    expect(parsed.success).toBe(true);
    expect(enquirySchema.safeParse({ business: "studios", type: "Transformation & Implementation", name: "Example Tester", email: "tester@example.test", message: "A local compatibility test; no message is sent.", consent: true }).success).toBe(false);
  });

  it("preserves the exact original literal value set with no additions, removals or duplicate topics", () => {
    const originalValues = [
      "AI Governance & Readiness Review", "Digital Workflow Pilot",
      "Digital Project, Product & AI Leadership", "AI & Digital Leadership Lab",
      "Strategy & Advisory", "AI & Technology", "Transformation & Implementation",
      "Training & Capability", "Not sure yet", "Consulting Enquiry",
      "Corporate Training", "Individual Training", "Institutional Programmes",
      "Creative Project", "Partnership", "General Enquiry",
    ];
    expect(new Set(enquiryTypes)).toEqual(new Set(originalValues));
    expect(enquiryTypes).toHaveLength(originalValues.length);
    expect(enquirySchema.shape.type.options).toEqual(enquiryTypes);
    expect(typesForBusiness("studios")).toEqual(["Creative Project", "Partnership", "General Enquiry"]);
  });

});
