import { z } from "zod";

export const CONTACT_DELIVERY_ERROR =
  "Sorry, something went wrong. Please email us at info@moyera.com.";
export const CONTACT_SUCCESS =
  "Thank you. We've received your enquiry and will reply within two working days.";

const singleLine = (limit: number) =>
  z
    .string()
    .trim()
    .max(limit)
    .refine(value => !/[\r\n\u0000]/.test(value), {
      message: "Please enter a single line of text.",
    });

export const contactEnquirySchema = z.object({
  firstName: singleLine(120).refine(value => value.length > 0, {
    message: "Please enter your first name.",
  }),
  surname: singleLine(120).refine(value => value.length > 0, {
    message: "Please enter your surname.",
  }),
  email: z
    .string()
    .trim()
    .pipe(z.email("Please enter a valid email address.").max(254)),
  phone: singleLine(80).default(""),
  organisation: singleLine(160).default(""),
  message: z.string().trim().min(1, "Please describe your enquiry.").max(5000),
  consent: z.literal(true, {
    error: "Please agree to the enquiry privacy notice.",
  }),
  website: z.string().max(0, "Unable to process this enquiry.").default(""),
});

export type ContactEnquiry = z.infer<typeof contactEnquirySchema>;
