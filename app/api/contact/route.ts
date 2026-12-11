import { NextResponse } from "next/server";
import { isIP } from "node:net";
import {
  contactEnquirySchema,
  CONTACT_DELIVERY_ERROR,
} from "@/lib/contact-enquiry";
import { getSite } from "@/lib/content";

const requests = new Map<string, { count: number; until: number }>();
const MAX_BYTES = 20000;
const WINDOW_MS = 15 * 60 * 1000;
const PRODUCTION_ORIGINS = ["https://moyera.com", "https://www.moyera.com"];
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail = (status: number) =>
  NextResponse.json(
    { error: CONTACT_DELIVERY_ERROR },
    { status, headers: { "Cache-Control": "no-store" } }
  );

export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return fail(503);

  let allowedOrigin: string;
  try {
    const configured =
      process.env.SITE_URL ||
      (await getSite()).publicOrigin ||
      "https://moyera.com";
    const url = new URL(configured);
    if (url.protocol !== "https:" || url.username || url.password)
      return fail(503);
    allowedOrigin = url.origin;
  } catch {
    return fail(503);
  }
  const allowedOrigins = PRODUCTION_ORIGINS.includes(allowedOrigin)
    ? PRODUCTION_ORIGINS
    : [allowedOrigin];
  if (!allowedOrigins.includes(request.headers.get("origin") || ""))
    return fail(403);
  const contentType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") return fail(415);
  const declaredSize = Number(request.headers.get("content-length") || 0);
  if (
    !Number.isFinite(declaredSize) ||
    declaredSize < 0 ||
    declaredSize > MAX_BYTES
  )
    return fail(413);

  const now = Date.now();
  for (const [key, value] of requests)
    if (value.until <= now) requests.delete(key);
  // Netlify supplies its client-connection header; other hosts must sanitize
  // forwarded headers at their trusted proxy. This is a per-instance limit.
  const netlifyIp = request.headers.get("x-nf-client-connection-ip")?.trim();
  const forwardedIp = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const key =
    netlifyIp && isIP(netlifyIp)
      ? netlifyIp
      : forwardedIp && isIP(forwardedIp)
        ? forwardedIp
        : "unknown";
  const recent = requests.get(key);
  if ((recent?.count || 0) >= 5 || (!recent && requests.size >= 10000))
    return fail(429);
  requests.set(key, {
    count: (recent?.count || 0) + 1,
    until: recent?.until || now + WINDOW_MS,
  });

  const suppliedId = request.headers.get("idempotency-key");
  if (suppliedId !== null && !UUID_V4.test(suppliedId)) return fail(400);

  let data: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return fail(400);
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BYTES) {
        void reader.cancel().catch(() => {});
        return fail(413);
      }
      chunks.push(value);
    }
    data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return fail(400);
  }
  const parsed = contactEnquirySchema.safeParse(data);
  if (!parsed.success) return fail(400);
  const enquiry = parsed.data;
  const reference = suppliedId ?? crypto.randomUUID();
  const text = [
    `Reference: ${reference}`,
    `First name: ${enquiry.firstName}`,
    `Surname: ${enquiry.surname}`,
    `Email address: ${enquiry.email}`,
    `Phone: ${enquiry.phone || "Not provided"}`,
    `Organisation: ${enquiry.organisation || "Not provided"}`,
    "Consent: Agreed to MOYERA using these details to reply to this enquiry.",
    "",
    "How can we help?",
    enquiry.message,
  ].join("\n");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "Idempotency-Key": reference,
      },
      body: JSON.stringify({
        from: "MOYERA <no-reply@send.moyera.com>",
        to: ["info@moyera.com"],
        subject: `Website enquiry from ${enquiry.firstName} ${enquiry.surname}`,
        reply_to: enquiry.email,
        text,
      }),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) return fail(502);
    const result: unknown = await response.json();
    if (
      !result ||
      typeof result !== "object" ||
      !("id" in result) ||
      typeof result.id !== "string" ||
      !result.id.trim()
    )
      return fail(502);
    return NextResponse.json(
      { accepted: true, reference },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return fail(502);
  }
}
