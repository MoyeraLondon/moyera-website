import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { enquirySchema } from "@/lib/enquiry";
import { getSite } from "@/lib/content";

const requests = new Map<string, { count: number; until: number }>();
export async function POST(request: Request) {
  const destination = process.env.MOYERA_DELIVERY_URL;
  const origin = process.env.SITE_URL;
  if (!destination || !origin)
    return NextResponse.json(
      {
        error:
          "Automated enquiry delivery is not connected. Please use the email draft or email MOYERA directly.",
      },
      { status: 503 }
    );
  let deliveryUrl: URL;
  try {
    deliveryUrl = new URL(destination);
  } catch {
    return NextResponse.json(
      { error: "The delivery service is not configured correctly." },
      { status: 503 }
    );
  }
  if (
    deliveryUrl.protocol !== "https:" ||
    deliveryUrl.username ||
    deliveryUrl.password
  )
    return NextResponse.json(
      { error: "The delivery service is not configured correctly." },
      { status: 503 }
    );
  const configuredOrigin = origin.replace(/\/$/, "");
  const productionOrigins = ["https://moyera.com", "https://www.moyera.com"];
  const allowedOrigins = productionOrigins.includes(configuredOrigin)
    ? productionOrigins
    : [configuredOrigin];
  if (!allowedOrigins.includes(request.headers.get("origin") || ""))
    return NextResponse.json(
      { error: "This request is not authorised." },
      { status: 403 }
    );
  const size = Number(request.headers.get("content-length") || 0);
  if (size > 20000)
    return NextResponse.json(
      { error: "The enquiry is too large." },
      { status: 413 }
    );
  const connectionIp = request.headers.get("x-nf-client-connection-ip")?.trim();
  const forwardedIp = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const key =
    (connectionIp && isIP(connectionIp) && connectionIp) ||
    (forwardedIp && isIP(forwardedIp) && forwardedIp) ||
    "unknown";
  const now = Date.now();
  for (const [id, value] of requests)
    if (value.until < now) requests.delete(id);
  const recent = requests.get(key);
  if (recent && recent.count >= 5)
    return NextResponse.json(
      { error: "Please wait before sending another enquiry." },
      { status: 429 }
    );
  if (!recent && requests.size >= 10000)
    return NextResponse.json(
      { error: "Please try again later." },
      { status: 429 }
    );
  // Reserve the attempt before any await; this limit is per instance, not distributed.
  requests.set(key, {
    count: (recent?.count || 0) + 1,
    until: recent?.until || now + 15 * 60 * 1000,
  });
  let data: unknown;
  try {
    // Preserve Request.text()'s UTF-8 decoding and the existing character limit,
    // but reject oversized streams before buffering the entire request.
    const reader = request.body?.getReader();
    const decoder = new TextDecoder();
    let text = "";
    if (reader) {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        // A runtime may deliver a very large chunk, so decode it in slices too.
        for (let offset = 0; offset < value.byteLength; offset += 4096) {
          text += decoder.decode(value.subarray(offset, offset + 4096), {
            stream: true,
          });
          if (text.length > 20000) {
            void reader.cancel().catch(() => {});
            return NextResponse.json(
              { error: "The enquiry is too large." },
              { status: 413 }
            );
          }
        }
      }
    }
    text += decoder.decode();
    if (text.length > 20000)
      return NextResponse.json(
        { error: "The enquiry is too large." },
        { status: 413 }
      );
    data = JSON.parse(text);
  } catch {
    return NextResponse.json(
      { error: "Invalid enquiry format." },
      { status: 400 }
    );
  }
  const parsed = enquirySchema.safeParse(data);
  if (!parsed.success)
    return NextResponse.json(
      { error: "Please check your enquiry details and consent." },
      { status: 400 }
    );
  const site = await getSite();
  const reference = crypto.randomUUID();
  try {
    const response = await fetch(destination, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.MOYERA_DELIVERY_TOKEN
          ? { Authorization: `Bearer ${process.env.MOYERA_DELIVERY_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({ to: site.email, reference, enquiry: parsed.data }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("Delivery rejected");
    return NextResponse.json({ accepted: true, reference });
  } catch {
    return NextResponse.json(
      {
        error:
          "The enquiry could not be delivered. Please email MOYERA directly.",
      },
      { status: 502 }
    );
  }
}
