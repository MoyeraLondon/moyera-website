import { z } from "zod";

export const insightSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const insightImagePattern = /^\/images\/insights\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:jpg|jpeg|png|webp|avif)$/i;

const fields = {
  // Pages CMS generates a UUIDv4 for new entries. Optional for older records;
  // filenames, not this field, remain the canonical URL and are never renamed.
  entryId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/).optional(),
  title: z.string().trim().min(1).max(180),
  author: z.string().trim().min(1).max(120),
  category: z.enum(["AI Governance", "Digital Transformation", "Training & Skills"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }),
  summary: z.string().trim().min(1).max(500),
  featuredImage: z.string().regex(insightImagePattern),
  seoTitle: z.string().trim().min(1).max(160),
  metaDescription: z.string().trim().min(1).max(320),
  body: z.string().max(8_000).trim().min(1),
};
export const editorialInsight = z.object({ ...fields, status: z.enum(["draft", "published"]) }).strict();
export const publishedInsight = z.object({ ...fields, published: z.literal(true) }).strict();
