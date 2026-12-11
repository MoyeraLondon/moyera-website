import { z } from "zod";
import { flagshipProgrammeTitle } from "./service-programme-links";

export const enquiryTypes = [
  "Digital Project, Product & AI Leadership",
  "Digital Workflow Pilot",
  "AI & Digital Leadership Lab",
  "AI Governance & Readiness Review",
  "Training & Capability",
  "Strategy & Advisory",
  "AI & Technology",
  "Transformation & Implementation",
  "Not sure yet",
  "Consulting Enquiry",
  "Corporate Training",
  "Individual Training",
  "Institutional Programmes",
  "Creative Project",
  "Partnership",
  "General Enquiry",
] as const;

// Preserve existing form values/integrations while using the current service names.
const serviceTypeLabels: Partial<Record<(typeof enquiryTypes)[number], string>> = {
  "Digital Project, Product & AI Leadership": flagshipProgrammeTitle("digital-leadership", "Digital Project, Product & AI Leadership"),
  "Digital Workflow Pilot": flagshipProgrammeTitle("workflow-pilot", "Digital Workflow Pilot"),
  "AI & Digital Leadership Lab": flagshipProgrammeTitle("leadership-lab", "Project Implementation & Change Adoption"),
  "AI Governance & Readiness Review": flagshipProgrammeTitle("ai-governance-review", "AI Governance & Readiness Review"),
  "Strategy & Advisory": "Digital Transformation & Implementation",
  "AI & Technology": "AI Strategy, Enablement & Adoption",
  "Transformation & Implementation": "Digital Transformation & Implementation",
  "Training & Capability": "Training & Development",
};
export function enquiryTypeLabel(type: (typeof enquiryTypes)[number]) {
  return serviceTypeLabels[type] ?? type;
}

// Keep the retired literal valid for older integrations, but never display it.
const visibleEnquiryTypes: readonly (typeof enquiryTypes)[number][] =
  enquiryTypes.filter(type => type !== "Transformation & Implementation");

export function typesForBusiness(business?: "london" | "studios") {
  if (business === "london")
    return visibleEnquiryTypes.filter(type =>
      [
        "Digital Project, Product & AI Leadership",
        "Digital Workflow Pilot",
        "AI & Digital Leadership Lab",
        "AI Governance & Readiness Review",
        "Training & Capability",
        "Strategy & Advisory",
        "AI & Technology",
        "Not sure yet",
      ].includes(type)
    );
  return visibleEnquiryTypes.filter(type =>
    business === "studios"
      ? ["Creative Project", "Partnership", "General Enquiry"].includes(type)
      : true
  );
}
export const enquirySchema = z
  .object({
    business: z.enum(["london", "studios"]).optional(),
    type: z.enum(enquiryTypes),
    name: z.string().trim().min(2, "Please enter your name.").max(120),
    email: z.email("Please enter a valid email address.").max(254),
    organisation: z.string().trim().max(160).default(""),
    role: z.string().trim().max(160).default(""),
    phone: z.string().trim().max(80).default(""),
    country: z.string().trim().max(100).default(""),
    language: z.enum(["English", "Portuguese"]).default("English"),
    interest: z.string().trim().max(160).default(""),
    message: z
      .string()
      .trim()
      .min(20, "Please describe your enquiry in at least 20 characters.")
      .max(5000),
    budget: z.string().trim().max(120).default(""),
    timeline: z.string().trim().max(120).default(""),
    consent: z.literal(true, {
      error: "Please agree to the enquiry privacy notice.",
    }),
    website: z.string().max(0, "Unable to process this enquiry.").default(""),
  })
  .superRefine((data, ctx) => {
    const legacyType =
      data.type === "Transformation & Implementation" &&
      data.business !== "studios";
    if (!legacyType && !typesForBusiness(data.business).includes(data.type))
      ctx.addIssue({
        code: "custom",
        path: ["type"],
        message: "Please choose an enquiry relevant to this business.",
      });
  });
export type Enquiry = z.infer<typeof enquirySchema>;
export function createMailto(to: string, data: Enquiry) {
  const businessName =
    data.business === "london"
      ? "MOYERA London"
      : data.business === "studios"
        ? "MOYERA Studios"
        : "MOYERA";
  const body = [
    `Business: ${businessName}`,
    `Enquiry: ${enquiryTypeLabel(data.type)}`,
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    data.organisation && `Organisation: ${data.organisation}`,
    data.role && `Role: ${data.role}`,
    data.phone && `Phone: ${data.phone}`,
    data.country && `Country: ${data.country}`,
    `Preferred language: ${data.language}`,
    data.interest && `Interest / programme: ${data.interest}`,
    data.budget && `Indicative budget: ${data.budget}`,
    data.timeline && `Desired timeline: ${data.timeline}`,
    "",
    data.message,
  ].join("\n");
  return {
    href: `mailto:${to}?subject=${encodeURIComponent(`${businessName} — ${enquiryTypeLabel(data.type)}`)}&body=${encodeURIComponent(body)}`,
    body,
  };
}
