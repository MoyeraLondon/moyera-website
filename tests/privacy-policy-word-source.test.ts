import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import Page from "../app/[[...slug]]/page";
import { LegalPolicyPage } from "../components/LegalPolicyPages";
import { attributes, cssRules, elementWithClass, visibleText } from "./hero-method-media-helpers";
import { normalizeWordText, privacySections, privacyWordSections, privacyWordSource, tableTextRows, wordHtmlText, type WordParagraph, type WordTable } from "./privacy-policy-word-helpers";
import { sourceBeforePrivacyWord } from "./privacy-policy-migration-helpers";
import { APPROVED_ANALYTICS_GLANCE, APPROVED_PRIVACY_AMENDMENTS, approvedPrivacyText, privacyTextBeforeAmendments } from "./privacy-policy-amendment-helpers";
import { APPROVED_COOKIE_DESCRIPTION, APPROVED_COOKIE_SUBTITLE, APPROVED_COOKIE_TEXT_REPLACEMENTS, cookiesTextBeforeApproval, sourceBeforeCookiesApproval } from "./cookies-policy-amendment-helpers";
import { approvedPublicReleaseAssets, approvedRemovedBrochures, sourceBeforeApprovedRelease } from "./release-source-helpers";

// Source XML + native SSR only. No browser, network, forms, dependencies, env
// changes or release. The expected policy never comes from implementation data.
const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
afterEach(() => { navigation.pathname = "/"; });
const hash = (source: Buffer | string) => createHash("sha256").update(source).digest("hex");
const baseline: { protected: Record<string, string>; public: Record<string, string>; pageText: Record<string, string> } = JSON.parse(readFileSync("tests/fixtures/privacy-policy-protected-baseline.json", "utf8"));
// Independently transcribed from 9e0cacc's content/project-implementation.json,
// ImplementationOfferingDetails.tsx, ConsultingPages.tsx and
// FlagshipProgrammeDetails.tsx, not from the integrated implementation.
const featureOffering = {
  title: "Project Implementation & Change Adoption",
  category: "IMPLEMENTATION",
  durationLabel: "12–24 WEEKS · TYPICAL ENGAGEMENT",
  card: "Deliver your new system or process with clear governance, and make sure people are ready to use it.",
  subtitle: "New systems and processes delivered through coordinated implementation, with people prepared to adopt new ways of working.",
  challenge: [
    "Organisations invest in new technologies, processes and transformation programmes expecting measurable improvements.",
    "But implementation can become difficult when responsibilities are unclear, vendors and internal teams work to different plans, decisions are delayed and employees are not properly prepared for change.",
    "The result can be missed milestones, low adoption, persistent workarounds and benefits that never fully materialise.",
    "MOYERA brings project delivery and change adoption together, helping organisations manage implementation while preparing their people to work differently.",
  ],
  deliverables: [
    "An accountable MOYERA delivery lead coordinating the implementation, with clear responsibilities across your organisation, technical vendors and delivery partners.",
    "An integrated delivery plan covering milestones, dependencies, governance, risks and decision points.",
    "Stakeholder engagement, change impact assessment and a practical communications plan.",
    "Process assessment and redesign to support new systems and ways of working.",
    "Role-based training, quick-reference guides and go-live preparation.",
    "Adoption measurement, issue resolution support and knowledge transfer, as agreed in the project scope.",
  ],
  duration: "Typically 12–24 weeks for a defined implementation engagement; larger or more complex programmes scoped separately.",
  format: "On-site, remote or hybrid; English or Portuguese, subject to delivery-team availability.",
  fee: "Fixed-fee milestones or an agreed delivery retainer, depending on scope and responsibilities.",
  comparisonDuration: "12–24 weeks · typical engagement",
} as const;

// The historical fixture predates the selected feature but already includes
// the superseded Content-20 offering. Replace only its exact visible blocks;
// related-service labels and all text outside these blocks remain protected.
const oldOfferingCard = "IMPLEMENTATION 12–24 weeks Project Implementation & Change Adoption Deliver your new system or process on time, and make sure people actually use it. Learn more";
const oldOfferingSection = [
  "IMPLEMENTATION 12–24 weeks Project Implementation & Change Adoption New systems that are delivered on time, embedded in daily work, and used by the people they were bought for.",
  "The challenge Most digital projects don't fail on technology. They fail because the rollout is poorly governed, users aren't brought along, and adoption fades once the vendor leaves. The result is expensive software that sits half-used while old workarounds carry on.",
  "What you get A dedicated delivery lead running the project from plan to go-live, with clear stage gates and decision points Vendor and stakeholder coordination, so suppliers, IT and the business work to one plan A change and communications plan built around the people affected, with champions in each team Role-based training, quick-reference guides and go-live support Adoption tracking for 90 days after go-live, plus a handover pack so your team owns it from there",
  "Duration 12–24 weeks Format On-site and remote; English or Portuguese Fee Fixed fee, paid by milestone Book a discovery session",
].join(" ");
const oldOfferingComparison = "PROJECT IMPLEMENTATION & CHANGE ADOPTION Deliver your new system or process on time, and make sure people actually use it. 12–24 weeks";
const offeringTextReplacements: Record<string, ReadonlyArray<readonly [string, string]>> = {
  "/": [[oldOfferingCard, `${featureOffering.category} ${featureOffering.durationLabel} ${featureOffering.title} ${featureOffering.card} Learn more`]],
  "/services": [
    [oldOfferingSection, [
      featureOffering.category, featureOffering.durationLabel, featureOffering.title, featureOffering.subtitle,
      "The challenge", ...featureOffering.challenge, "What you get", ...featureOffering.deliverables,
      "Duration", featureOffering.duration, "Format", featureOffering.format, "Fee", featureOffering.fee,
      "Book a discovery session Learn more",
    ].join(" ")],
    [oldOfferingComparison, `${featureOffering.title} ${featureOffering.card} ${featureOffering.comparisonDuration}`],
  ],
};
function withApprovedOfferingText(original: string, path: string): string {
  for (const [before, after] of offeringTextReplacements[path] ?? []) {
    expect(original.split(before), `Exact unique pre-feature offering text on ${path}`).toHaveLength(2);
    original = original.replace(before, after);
  }
  return original;
}

// Seven committed feature images, SHA-256 checked against git show 9e0cacc;
// the six integrated content-versioned copies are byte-identical to those
// corresponding feature images. No other additions are permitted.
const featureImageHashes: Record<string, string> = {
  "public/images/moyera-london-project-implementation-change-adoption-768.webp": "41d07677b49908d305cc80e01ac4b13218a6d0ba771a1ee56ab3f31864bf89e2",
  "public/images/moyera-london-project-implementation-change-adoption-768.jpg": "26a3bfa3da8bad1ebb3ef14de97c0a53ac9637cddd0be23e02c2121d2b55f036",
  "public/images/moyera-london-project-implementation-change-adoption-1280.webp": "a7158ca8d9db2847341ddfcf879b817d1cbacc6b2355b2cb1464a7518223b194",
  "public/images/moyera-london-project-implementation-change-adoption-1280.jpg": "9803cf19dde76335fc9fce55ff166131feabfddba14b892ee92077b89206de55",
  "public/images/moyera-london-project-implementation-change-adoption.webp": "7006afc62863d2b3e96ff8078ba660859a6606bce08758ebf98f020022abca75",
  "public/images/moyera-london-project-implementation-change-adoption.jpg": "929f08d99a8331b4bcf39a6f8b15d34d723a6541f44fa8533addc56249e4a094",
  "public/images/moyera-london-project-implementation-change-adoption-social.jpg": "545f4b1db2dc4d519165707a9bea9e201ed4837451901db13c58b78e30cca634",
  "public/images/optimized/moyera-london-project-implementation-change-adoption-768-41d07677b499.webp": "41d07677b49908d305cc80e01ac4b13218a6d0ba771a1ee56ab3f31864bf89e2",
  "public/images/optimized/moyera-london-project-implementation-change-adoption-768-26a3bfa3da8b.jpg": "26a3bfa3da8bad1ebb3ef14de97c0a53ac9637cddd0be23e02c2121d2b55f036",
  "public/images/optimized/moyera-london-project-implementation-change-adoption-1280-a7158ca8d9db.webp": "a7158ca8d9db2847341ddfcf879b817d1cbacc6b2355b2cb1464a7518223b194",
  "public/images/optimized/moyera-london-project-implementation-change-adoption-1280-9803cf19dde7.jpg": "9803cf19dde76335fc9fce55ff166131feabfddba14b892ee92077b89206de55",
  "public/images/optimized/moyera-london-project-implementation-change-adoption-1920-7006afc62863.webp": "7006afc62863d2b3e96ff8078ba660859a6606bce08758ebf98f020022abca75",
  "public/images/optimized/moyera-london-project-implementation-change-adoption-1920-929f08d99a83.jpg": "929f08d99a8331b4bcf39a6f8b15d34d723a6541f44fa8533addc56249e4a094",
};
// Exact reviewed integration hunks from the pre-policy Word baseline to the
// already tested CMS/Resend integration (1017-test run). Each hunk is reversed
// uniquely and the result must hash to the *independent original* Word baseline.
// Thus additions, removals, and unrelated changes are not silently excluded.
// The interpolations below preserve single-space diff context without trailing whitespace.
const reviewedSourcePatches: Record<string, string> = {
  "package.json": `--- word-baseline/package.json
+++ reviewed-integration/package.json
@@ -5,8 +5,9 @@
   "scripts": {
     "dev": "next dev --webpack --hostname 0.0.0.0 --port \${PORT:-3000}",
-    "build": "next build",
+    "build": "node scripts/check-insights-build.mjs && next build",
     "start": "next start --hostname 0.0.0.0 --port \${PORT:-3000}",
     "check": "tsc --noEmit",
     "check:assets": "node scripts/check-portable-assets.mjs",
+    "check:insights": "node scripts/check-insights-build.mjs",
     "test": "vitest run",
     "format": "prettier --write app components lib content tests docs"
@@ -15,8 +16,10 @@
     "@fontsource/source-sans-3": "5.3.1",
     "lucide-react": "^0.453.0",
-    "next": "^16.0.0",
+    "mdast-util-from-markdown": "2.1.0",
+    "next": "^16.4.6",
     "react": "^19.2.1",
     "react-dom": "^19.2.1",
-    "zod": "^4.1.12"
+    "react-markdown": "10.1.0",
+    "zod": "^4.6.7"
   },
   "devDependencies": {
@@ -28,5 +31,9 @@
     "tailwindcss": "^4.1.14",
     "typescript": "5.9.3",
-    "vitest": "^2.1.4"
+    "vite": "8.3.8",
+    "vitest": "^4.1.12"
+  },
+  "engines": {
+    "node": ">=22.23.5 <23"
   },
   "packageManager": "pnpm@10.18.0"
`,
  "next.config.ts": `--- word-baseline/next.config.ts
+++ reviewed-integration/next.config.ts
@@ -6,6 +6,7 @@
   htmlLimitedBots: /.*/,
   allowedDevOrigins: ['*.manus.computer', '127.0.0.1', 'localhost'],
-  // Content is read at request time; preserve it in every server route trace.
-  outputFileTracingIncludes: { '/*': ['./content/*.json'] },
+  // Only published content is bundled; private editorial files stay out of deployment.
+  outputFileTracingIncludes: { '/*': ['./content/*.json', './content/insights-published/*.json'] },
+  outputFileTracingExcludes: { '/*': ['./content/insights-editorial/**', './content/insights-private-media/**', './content/editorial/**', './content/flagship-private-media/**'] },
   redirects: seoRedirects,
   async headers() {
@@ -14,5 +15,6 @@
         { key: 'X-Content-Type-Options', value: 'nosniff' },
         { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
-        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
+        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
+        { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'" }
       ] },
       { source: '/images/seo/:path*', headers: [
`,
  "components/ContactEnquiryForm.tsx": `--- word-baseline/components/ContactEnquiryForm.tsx
+++ reviewed-integration/components/ContactEnquiryForm.tsx
@@ -14,6 +14,12 @@
   const [submitted, setSubmitted] = useState(false);
   const [failed, setFailed] = useState(false);
+  const [hydrated, setHydrated] = useState(false);
   const sending = useRef(false);
+  const retry = useRef<{ body: string; id: string } | null>(null);
   const status = useRef<HTMLParagraphElement>(null);
+
+  useEffect(() => {
+    setHydrated(true);
+  }, []);
${" "}
   useEffect(() => {
@@ -47,8 +53,15 @@
     setPending(true);
     try {
+      const body = JSON.stringify(parsed.data);
+      if (!retry.current || retry.current.body !== body) {
+        retry.current = { body, id: crypto.randomUUID() };
+      }
       const response = await fetch("/api/contact", {
         method: "POST",
-        headers: { "Content-Type": "application/json" },
-        body: JSON.stringify(parsed.data),
+        headers: {
+          "Content-Type": "application/json",
+          "Idempotency-Key": retry.current.id,
+        },
+        body,
       });
       const json: unknown = await response.json();
@@ -99,4 +112,6 @@
           className="contact-enquiry-form"
           onSubmit={onSubmit}
+          method="post"
+          action="/api/contact"
           noValidate
           aria-busy={pending}
@@ -193,5 +208,9 @@
           </label>
           <div className="contact-form-actions full-width">
-            <button className="solid-button" type="submit" disabled={pending}>
+            <button
+              className="solid-button"
+              type="submit"
+              disabled={!hydrated || pending}
+            >
               SEND ENQUIRY
             </button>
@@ -214,4 +233,11 @@
         </form>
       )}
+      <noscript>
+        <p>
+          The form requires JavaScript. Please email{" "}
+          <a href="mailto:info@moyera.com">info@moyera.com</a>{" "}
+          directly.
+        </p>
+      </noscript>
     </div>
   );
`,
  "app/api/contact/route.ts": `--- word-baseline/app/api/contact/route.ts
+++ reviewed-integration/app/api/contact/route.ts
@@ -1,3 +1,4 @@
 import { NextResponse } from "next/server";
+import { isIP } from "node:net";
 import {
   contactEnquirySchema,
@@ -9,4 +10,6 @@
 const MAX_BYTES = 20000;
 const WINDOW_MS = 15 * 60 * 1000;
+const PRODUCTION_ORIGINS = ["https://moyera.com", "https://www.moyera.com"];
+const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const fail = (status: number) =>
   NextResponse.json(
@@ -16,16 +19,6 @@
${" "}
 export async function POST(request: Request) {
-  let destination: URL;
-  try {
-    destination = new URL(process.env.MOYERA_DELIVERY_URL || "");
-    if (
-      destination.protocol !== "https:" ||
-      destination.username ||
-      destination.password
-    )
-      return fail(503);
-  } catch {
-    return fail(503);
-  }
+  const apiKey = process.env.RESEND_API_KEY?.trim();
+  if (!apiKey) return fail(503);
${" "}
   let allowedOrigin: string;
@@ -34,5 +27,5 @@
       process.env.SITE_URL ||
       (await getSite()).publicOrigin ||
-      "https://www.moyera.com";
+      "https://moyera.com";
     const url = new URL(configured);
     if (url.protocol !== "https:" || url.username || url.password)
@@ -42,12 +35,15 @@
     return fail(503);
   }
-  if (request.headers.get("origin") !== allowedOrigin) return fail(403);
-  if (
-    !request.headers
-      .get("content-type")
-      ?.toLowerCase()
-      .startsWith("application/json")
-  )
-    return fail(415);
+  const allowedOrigins = PRODUCTION_ORIGINS.includes(allowedOrigin)
+    ? PRODUCTION_ORIGINS
+    : [allowedOrigin];
+  if (!allowedOrigins.includes(request.headers.get("origin") || ""))
+    return fail(403);
+  const contentType = request.headers
+    .get("content-type")
+    ?.split(";", 1)[0]
+    .trim()
+    .toLowerCase();
+  if (contentType !== "application/json") return fail(415);
   const declaredSize = Number(request.headers.get("content-length") || 0);
   if (
@@ -61,6 +57,17 @@
   for (const [key, value] of requests)
     if (value.until <= now) requests.delete(key);
+  // Netlify supplies its client-connection header; other hosts must sanitize
+  // forwarded headers at their trusted proxy. This is a per-instance limit.
+  const netlifyIp = request.headers.get("x-nf-client-connection-ip")?.trim();
+  const forwardedIp = request.headers
+    .get("x-forwarded-for")
+    ?.split(",")[0]
+    ?.trim();
   const key =
-    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
+    netlifyIp && isIP(netlifyIp)
+      ? netlifyIp
+      : forwardedIp && isIP(forwardedIp)
+        ? forwardedIp
+        : "unknown";
   const recent = requests.get(key);
   if ((recent?.count || 0) >= 5 || (!recent && requests.size >= 10000))
@@ -70,4 +77,7 @@
     until: recent?.until || now + WINDOW_MS,
   });
+
+  const suppliedId = request.headers.get("idempotency-key");
+  if (suppliedId !== null && !UUID_V4.test(suppliedId)) return fail(400);
${" "}
   let data: unknown;
@@ -82,5 +92,5 @@
       length += value.byteLength;
       if (length > MAX_BYTES) {
-        await reader.cancel();
+        void reader.cancel().catch(() => {});
         return fail(413);
       }
@@ -94,6 +104,7 @@
   if (!parsed.success) return fail(400);
   const enquiry = parsed.data;
-  const reference = crypto.randomUUID();
+  const reference = suppliedId ?? crypto.randomUUID();
   const text = [
+    \`Reference: \${reference}\`,
     \`First name: \${enquiry.firstName}\`,
     \`Surname: \${enquiry.surname}\`,
@@ -107,23 +118,17 @@
   ].join("\\n");
   try {
-    const response = await fetch(destination.toString(), {
+    const response = await fetch("https://api.resend.com/emails", {
       method: "POST",
       headers: {
         "Content-Type": "application/json",
-        ...(process.env.MOYERA_DELIVERY_TOKEN
-          ? { Authorization: \`Bearer \${process.env.MOYERA_DELIVERY_TOKEN}\` }
-          : {}),
+        Authorization: \`Bearer \${apiKey}\`,
+        "Idempotency-Key": reference,
       },
       body: JSON.stringify({
-        to: "info@moyera.com",
+        from: "MOYERA <no-reply@send.moyera.com>",
+        to: ["info@moyera.com"],
         subject: \`Website enquiry from \${enquiry.firstName} \${enquiry.surname}\`,
-        replyTo: enquiry.email,
+        reply_to: enquiry.email,
         text,
-        reference,
-        enquiry: {
-          ...enquiry,
-          name: \`\${enquiry.firstName} \${enquiry.surname}\`,
-          type: "General Enquiry",
-        },
       }),
       signal: AbortSignal.timeout(10000),
@@ -131,4 +136,13 @@
     });
     if (!response.ok) return fail(502);
+    const result: unknown = await response.json();
+    if (
+      !result ||
+      typeof result !== "object" ||
+      !("id" in result) ||
+      typeof result.id !== "string" ||
+      !result.id.trim()
+    )
+      return fail(502);
     return NextResponse.json(
       { accepted: true, reference },
`,
  "app/api/enquiries/route.ts": `--- word-baseline/app/api/enquiries/route.ts
+++ reviewed-integration/app/api/enquiries/route.ts
@@ -1,2 +1,3 @@
+import { isIP } from "node:net";
 import { NextResponse } from "next/server";
 import { enquirySchema } from "@/lib/enquiry";
@@ -15,10 +16,28 @@
       { status: 503 }
     );
-  if (!destination.startsWith("https://"))
+  let deliveryUrl: URL;
+  try {
+    deliveryUrl = new URL(destination);
+  } catch {
     return NextResponse.json(
       { error: "The delivery service is not configured correctly." },
       { status: 503 }
     );
-  if (request.headers.get("origin") !== origin.replace(/\\/$/, ""))
+  }
+  if (
+    deliveryUrl.protocol !== "https:" ||
+    deliveryUrl.username ||
+    deliveryUrl.password
+  )
+    return NextResponse.json(
+      { error: "The delivery service is not configured correctly." },
+      { status: 503 }
+    );
+  const configuredOrigin = origin.replace(/\\/$/, "");
+  const productionOrigins = ["https://moyera.com", "https://www.moyera.com"];
+  const allowedOrigins = productionOrigins.includes(configuredOrigin)
+    ? productionOrigins
+    : [configuredOrigin];
+  if (!allowedOrigins.includes(request.headers.get("origin") || ""))
     return NextResponse.json(
       { error: "This request is not authorised." },
@@ -31,6 +50,13 @@
       { status: 413 }
     );
+  const connectionIp = request.headers.get("x-nf-client-connection-ip")?.trim();
+  const forwardedIp = request.headers
+    .get("x-forwarded-for")
+    ?.split(",")[0]
+    ?.trim();
   const key =
-    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
+    (connectionIp && isIP(connectionIp) && connectionIp) ||
+    (forwardedIp && isIP(forwardedIp) && forwardedIp) ||
+    "unknown";
   const now = Date.now();
   for (const [id, value] of requests)
@@ -42,12 +68,41 @@
       { status: 429 }
     );
-  if (requests.size > 10000)
+  if (!recent && requests.size >= 10000)
     return NextResponse.json(
       { error: "Please try again later." },
       { status: 429 }
     );
+  // Reserve the attempt before any await; this limit is per instance, not distributed.
+  requests.set(key, {
+    count: (recent?.count || 0) + 1,
+    until: recent?.until || now + 15 * 60 * 1000,
+  });
   let data: unknown;
   try {
-    const text = await request.text();
+    // Preserve Request.text()'s UTF-8 decoding and the existing character limit,
+    // but reject oversized streams before buffering the entire request.
+    const reader = request.body?.getReader();
+    const decoder = new TextDecoder();
+    let text = "";
+    if (reader) {
+      while (true) {
+        const { value, done } = await reader.read();
+        if (done) break;
+        // A runtime may deliver a very large chunk, so decode it in slices too.
+        for (let offset = 0; offset < value.byteLength; offset += 4096) {
+          text += decoder.decode(value.subarray(offset, offset + 4096), {
+            stream: true,
+          });
+          if (text.length > 20000) {
+            void reader.cancel().catch(() => {});
+            return NextResponse.json(
+              { error: "The enquiry is too large." },
+              { status: 413 }
+            );
+          }
+        }
+      }
+    }
+    text += decoder.decode();
     if (text.length > 20000)
       return NextResponse.json(
@@ -68,8 +123,4 @@
       { status: 400 }
     );
-  requests.set(key, {
-    count: (recent?.count || 0) + 1,
-    until: recent?.until || now + 15 * 60 * 1000,
-  });
   const site = await getSite();
   const reference = crypto.randomUUID();
@@ -77,4 +128,5 @@
     const response = await fetch(destination, {
       method: "POST",
+      redirect: "error",
       headers: {
         "Content-Type": "application/json",
`,
  "lib/structured-data.ts": `--- word-baseline/lib/structured-data.ts
+++ reviewed-integration/lib/structured-data.ts
@@ -6,4 +6,5 @@
 import { LEGAL_POLICY_META, LEGAL_UPDATED_DATE } from "./legal-policy";
 import { IMPLEMENTATION_PATH, implementationStructuredData } from "./project-implementation";
+import programmes from "../content/flagship-programmes.json";
${" "}
 export const ORGANIZATION_ID = \`\${PUBLIC_ORIGIN}/#organization\`;
@@ -60,12 +61,11 @@
   }
   if (route === "/services") {
-    for (const programme of [
-      { id: "digital-leadership", title: "Digital Project, Product & AI Leadership", description: "Equip your managers and delivery leads to take digital initiatives from idea to impact, using AI responsibly." },
-    ]) nodes.push({ "@type": "Course", "@id": \`\${url}#\${programme.id}-course\`, name: programme.title, description: programme.description, url: \`\${url}#\${programme.id}\`, provider: { "@id": ORGANIZATION_ID, "@type": "Organization", name: "MOYERA London", url: \`\${PUBLIC_ORIGIN}/\` } });
+    for (const programme of programmes.filter(item => item.id === "digital-leadership"))
+      nodes.push({ "@type": "Course", "@id": \`\${url}#\${programme.id}-course\`, name: programme.title, description: programme.promise, url: \`\${url}#\${programme.id}\`, provider: { "@id": ORGANIZATION_ID, "@type": "Organization", name: "MOYERA London", url: \`\${PUBLIC_ORIGIN}/\` } });
   }
   if (article) {
     const asset = getImageDelivery(article.image);
     const image = absolutePublicUrl((asset ? imageDelivery(asset, "full").src : undefined) ?? article.image);
-    nodes.push({ "@type": "Article", "@id": \`\${url}#article\`, headline: article.title, description: article.excerpt, datePublished: new Date(article.date).toISOString().slice(0, 10), author: article.author === "MOYERA London" ? { "@id": ORGANIZATION_ID, "@type": "Organization", name: article.author } : { "@type": "Person", name: article.author }, publisher: { "@id": ORGANIZATION_ID }, image, mainEntityOfPage: { "@type": "WebPage", "@id": url }, inLanguage: "en-GB" });
+    nodes.push({ "@type": "Article", "@id": \`\${url}#article\`, headline: article.title, description: article.excerpt, datePublished: article.publicationDate ?? new Date(article.date).toISOString().slice(0, 10), author: article.author === "MOYERA London" ? { "@id": ORGANIZATION_ID, "@type": "Organization", name: article.author } : { "@type": "Person", name: article.author }, publisher: { "@id": ORGANIZATION_ID }, image, mainEntityOfPage: { "@type": "WebPage", "@id": url }, inLanguage: "en-GB" });
   }
   return { "@context": "https://schema.org", "@graph": nodes };
`,
};

type ReviewedHunk = { before: string; after: string };
function reviewedHunks(patch: string): ReviewedHunk[] {
  const hunks: Array<{ before: string[]; after: string[] }> = [];
  for (const line of patch.split("\n").slice(2)) {
    if (line.startsWith("@@ ")) {
      hunks.push({ before: [], after: [] });
    } else if (line !== "") {
      const hunk = hunks.at(-1);
      if (!hunk || ![" ", "+", "-"].includes(line[0])) throw new Error("Invalid reviewed source patch");
      if (line[0] !== "+") hunk.before.push(line.slice(1));
      if (line[0] !== "-") hunk.after.push(line.slice(1));
    }
  }
  expect(hunks.length, "Reviewed patch must contain hunks").toBeGreaterThan(0);
  return hunks.map(hunk => ({ before: hunk.before.join("\n") + "\n", after: hunk.after.join("\n") + "\n" }));
}
function sourceBeforeIntegration(source: string, patch: string, path: string): string {
  for (const hunk of reviewedHunks(patch)) {
    expect(source.split(hunk.after), `Exact unique integration hunk in ${path}`).toHaveLength(2);
    source = source.replace(hunk.after, hunk.before);
  }
  return source;
}

const cmsManifestAddition = `,
    {
      "path": "/insights/:slug",
      "title": "Published Insight"
    }`;
function sourceBeforeCmsManifest(source: string): string {
  expect(source.split(cmsManifestAddition), "Single exact CMS manifest addition").toHaveLength(2);
  const manifest = JSON.parse(source);
  expect(manifest.routes.filter((route: { path: string }) => route.path === "/insights/:slug")).toEqual([{ path: "/insights/:slug", title: "Published Insight" }]);
  return source.replace(cmsManifestAddition, "");
}
const paragraphs = privacyWordSource.blocks.filter((block): block is WordParagraph => block.type === "paragraph");
const sourceTables = privacyWordSource.blocks.filter((block): block is WordTable => block.type === "table");
const boldLeadingEntries = paragraphs.filter(paragraph => paragraph.runs[0].bold && paragraph.runs.length > 1);
let privacyHtml: string;
let sections: string[];
async function renderRoute(path: string) {
  navigation.pathname = path;
  return renderToString(await Page({ params: Promise.resolve({ slug: path.split("/").filter(Boolean) }), searchParams: Promise.resolve({}) }));
}
beforeAll(async () => {
  privacyHtml = await renderRoute("/privacy-policy");
  sections = privacySections(privacyHtml);
});

function paragraphElements(html: string) {
  return [...html.matchAll(/<(p|h[1-6])\b[^>]*>([^]*?)<\/\1>/g)].map(match => ({ html: match[0], text: wordHtmlText(match[2]) }));
}
function renderedTableRows(html: string) {
  return [...html.matchAll(/<tr\b[^>]*>([^]*?)<\/tr>/g)].map(row =>
    [...row[1].matchAll(/<(th|td)\b[^>]*>([^]*?)<\/\1>/g)].map(cell => wordHtmlText(cell[2])),
  );
}

describe("approved Word Privacy policy: independent full-wording regression", () => {
  it("locks the original SHA, 76 nonempty body paragraphs, 13 headings, 3 tables and 22 bold leading entries", () => {
    expect(privacyWordSource.sourceFilename).toBe("MOYERA_Privacy_Policy_v0.5.docx");
    expect(privacyWordSource.sourceSha256).toBe("2870cb67cf9774c4126b4010ed5c3ad7bae393152bab0661aa12c0a999c7aaeb");
    expect(paragraphs).toHaveLength(76);
    expect(privacyWordSource.headings).toHaveLength(13);
    expect(sourceTables.map(table => table.rows.length)).toEqual([5, 7, 8]);
    expect(boldLeadingEntries).toHaveLength(22);
    // Verify extraction directly while the supplied upload is available. The
    // committed fixture remains portable if the sandbox upload is later absent.
    const original = "/home/ubuntu/upload/MOYERA_Privacy_Policy_v0.5.docx";
    if (existsSync(original)) {
      expect(hash(readFileSync(original))).toBe(privacyWordSource.sourceSha256);
      const xmlFixture = execFileSync("python3", ["-c", "import json,runpy,sys; extractor=runpy.run_path('tests/extract-privacy-word-source.py'); print(json.dumps(extractor['extract'](sys.argv[1]),ensure_ascii=False))", original], { encoding: "utf8" });
      expect(JSON.parse(xmlFixture)).toEqual(privacyWordSource);
    }
  });

  it("renders every source body paragraph in its own correct section without placeholders or hidden policy content", () => {
    expect(sections).toHaveLength(13);
    expect(privacyHtml).not.toMatch(/Policy text to follow|legal-policy-placeholder|owner review required|policy text pending/i);
    const firstHeading = privacyWordSource.blocks.findIndex(block => block.type === "paragraph" && block.style === "Heading1");
    const introduction = elementWithClass(privacyHtml, "div", "legal-privacy-introduction");
    const introParagraphs = paragraphElements(introduction).filter(element => element.html.startsWith("<p"));
    const expectedIntro = privacyWordSource.blocks.slice(0, firstHeading).filter((block): block is WordParagraph => block.type === "paragraph");
    expect(introParagraphs.map(element => element.text)).toEqual(expectedIntro.map(paragraph => normalizeWordText(paragraph.text)));
    expect(introduction).not.toMatch(/\bhidden(?:=|\s|>)|aria-hidden="true"|display:\s*none|visibility:\s*hidden/i);
    let renderedBodyCount = introParagraphs.length;
    privacyWordSections.forEach((source, index) => {
      const actualParagraphs = paragraphElements(sections[index]);
      const expectedParagraphs = source.blocks.filter((block): block is WordParagraph => block.type === "paragraph");
      // Exclude table-cell paragraphs (verified cell by cell below), and include
      // each section heading separately in the 76 nonempty body paragraphs.
      const body = paragraphElements(sections[index].replace(/<table\b[^>]*>[^]*?<\/table>/g, "")).filter(element => element.html.startsWith("<p"));
      expect(body.map(element => element.text), `Section ${source.number} paragraph order/count`).toEqual(expectedParagraphs.map(paragraph => normalizeWordText(approvedPrivacyText(paragraph.text))));
      expect([...sections[index].matchAll(/<h[1-6]\b/g)]).toHaveLength(1);
      renderedBodyCount += body.length + 1;
      for (const paragraph of expectedParagraphs) {
        const match = actualParagraphs.filter(actual => actual.text === normalizeWordText(approvedPrivacyText(paragraph.text)));
        expect(match, `Section ${source.number}: ${paragraph.text}`).toHaveLength(1);
        expect(match[0].html).not.toMatch(/\bhidden(?:=|\s|>)|aria-hidden="true"|display:\s*none|visibility:\s*hidden/i);
      }
      expect(sections[index]).not.toMatch(/\bhidden(?:=|\s|>)|aria-hidden="true"/i);
    });
    expect(renderedBodyCount).toBe(76);
  });

  it("includes the original company label, policy title, version, effective date and complete introduction", () => {
    const firstHeading = privacyWordSource.blocks.findIndex(block => block.type === "paragraph" && block.style === "Heading1");
    const rendered = paragraphElements(privacyHtml).map(element => element.text);
    for (const block of privacyWordSource.blocks.slice(0, firstHeading)) {
      if (block.type === "paragraph") expect(rendered, block.text).toContain(normalizeWordText(block.text));
    }
    expect(rendered).toContain("Version 0.5 · 18 November 2026");
    expect(rendered.some(text => text.endsWith("It applies from 18 Nov. 26."))).toBe(true);
  });

  it("uses 3 real accessible tables with every exact source header, row and cell in sections 01, 04 and 08", () => {
    const tables = [...privacyHtml.matchAll(/<table\b[^>]*>[^]*?<\/table>/g)].map(match => match[0]);
    expect(tables).toHaveLength(3);
    const tableSections = privacyWordSections.flatMap((section, index) => section.blocks.some(block => block.type === "table") ? [index] : []);
    expect(tableSections).toEqual([0, 3, 7]);
    sourceTables.forEach((source, index) => {
      const table = tables[index];
      expect(renderedTableRows(table)).toEqual(tableTextRows(source));
      expect(sections[tableSections[index]]).toContain(table);
      expect(table).not.toMatch(/\bhidden(?:=|\s|>)|aria-hidden="true"|display:\s*none|visibility:\s*hidden/i);
      expect(table).toMatch(/<thead\b/);
      expect(table).toMatch(/<tbody\b/);
      expect(table).toMatch(/<caption\b|aria-label=/);
      for (const header of table.matchAll(/<th\b[^>]*>/g)) expect(attributes(header[0]).scope).toBe("col");
      const headers = tableTextRows(source)[0];
      const cells = [...table.matchAll(/<td\b[^>]*>/g)];
      cells.forEach((cell, cellIndex) => expect(attributes(cell[0])["data-label"]).toBe(headers[cellIndex % headers.length]));
    });
  });

  it.each(boldLeadingEntries)("retains the exact bold lead and full wording: $text", source => {
    const rendered = sections.flatMap(section => paragraphElements(section)).filter(paragraph => paragraph.text === normalizeWordText(approvedPrivacyText(source.text)));
    expect(rendered).toHaveLength(1);
    const strong = [...rendered[0].html.matchAll(/<(strong|b)\b[^>]*>([^]*?)<\/\1>/g)].map(match => wordHtmlText(match[2]));
    expect(strong).toContain(normalizeWordText(source.runs[0].text));
  });

  it("retains exactly 01–13 in both indices, correct source heading titles and unique real anchor targets", () => {
    const ids = sections.map(section => attributes(section.slice(0, section.indexOf(">") + 1)).id);
    expect(new Set(ids).size).toBe(13);
    expect(ids.every(Boolean)).toBe(true);
    sections.forEach((html, index) => {
      const heading = html.match(/<h2\b[^>]*>([^]*?)<\/h2>/)![0];
      expect(attributes(heading.slice(0, heading.indexOf(">") + 1)).id).toBe(`${ids[index]}-heading`);
      expect(attributes(html.slice(0, html.indexOf(">") + 1))["aria-labelledby"]).toBe(`${ids[index]}-heading`);
      expect(visibleText(heading)).toBe(privacyWordSource.headings[index]);
    });
    const aside = elementWithClass(privacyHtml, "aside", "legal-policy-index");
    for (const [tag, className] of [["nav", "legal-index-desktop"], ["details", "legal-index-mobile"]]) {
      const menu = elementWithClass(aside, tag, className);
      const links = [...menu.matchAll(/<a\b[^>]*class="legal-index-link"[^>]*>[^]*?<\/a>/g)].map(match => match[0]);
      expect(links).toHaveLength(13);
      expect(links.map(link => attributes(link.slice(0, link.indexOf(">") + 1)).href)).toEqual(ids.map(id => `#${id}`));
      expect(links.map(link => visibleText(link))).toEqual(privacyWordSections.map(section => `${section.number} ${section.title}`));
    }
  });

  it("applies only the approved section 11 consent-based cookies replacement and retains section 12 response timing verbatim", () => {
    expect(paragraphElements(sections[10]).map(element => element.text)).toContain(APPROVED_PRIVACY_AMENDMENTS[1].runs[0].text);
    expect(paragraphElements(sections[11]).map(element => element.text)).toContain("Some of these rights apply only in certain circumstances. To use any of them, email info@moyera.com. We will respond within one month. We may extend this by up to two further months for complex or numerous requests, and will tell you if we do. There is normally no fee.");
    expect(visibleText(privacyHtml)).not.toMatch(/acknowledge your complaint within 30 days|always within one month/i);
    expect(paragraphElements(sections[12]).map(element => element.text)).toContain("Please contact us first so we can try to resolve your concern. You also have the right to complain to the Information Commissioner's Office (ICO) at ico.org.uk or on 0303 123 1113.");
  });

  it("keeps the imported JSON and independent Word fixture byte-immutable, including all 124 original paragraph/run records", () => {
    const originalJson = readFileSync("content/privacy-policy.json");
    expect(hash(originalJson)).toBe("832f23ada6fc3e287c050d7563fcc6ad60f2b0168abc1e4105225daf6bcd3ede");
    expect(hash(readFileSync("tests/fixtures/privacy-policy-word-source.json"))).toBe("5be765e774cb9ecb1f6358e44c091ff09bd8b31120a7451f67e73cb227aa2b49");
    const source = "/home/ubuntu/upload/MOYERA_Privacy_Policy_v0.5.docx";
    if (existsSync(source)) {
      // Call prepare(), never main(): verify source paragraphs, runs and tables
      // in memory without rewriting content or the immutable fixture.
      const prepared = execFileSync("python3", ["-c", "import contextlib,io,json,runpy,sys; importer=runpy.run_path('scripts/prepare-privacy-policy.py'); capture=io.StringIO();\nwith contextlib.redirect_stdout(capture): policy=importer['prepare'](sys.argv[1])\nassert 'Verified 124 exact paragraphs' in capture.getvalue(); print(json.dumps(policy,ensure_ascii=False))", source], { encoding: "utf8" });
      expect(JSON.parse(prepared)).toEqual(JSON.parse(originalJson.toString("utf8")));
    }
  });

  it("records exactly the two test-owned approved amendments, with the original supplier label bold", () => {
    const actual = JSON.parse(readFileSync("content/privacy-policy-amendments.json", "utf8"));
    expect(actual).toEqual({ authorisedOn: "2026-12-08", sourceVersion: "0.5", paragraphs: APPROVED_PRIVACY_AMENDMENTS });
    expect(actual.paragraphs).toHaveLength(2);
    const suppliers = paragraphElements(sections[5]).find(paragraph => paragraph.text === approvedPrivacyText(APPROVED_PRIVACY_AMENDMENTS[0].original));
    expect(suppliers).toBeDefined();
    expect(suppliers!.html).toContain("<strong>Suppliers who support our business:</strong>");
    expect(suppliers!.text).toContain("Resend (website enquiry email delivery)");
    expect(suppliers!.text).toContain("Google (website analytics and advertising measurement");
    for (const entry of APPROVED_PRIVACY_AMENDMENTS) {
      expect(paragraphs.filter(paragraph => paragraph.text === entry.original)).toHaveLength(1);
      expect(paragraphElements(sections.join(""))).not.toContainEqual(expect.objectContaining({ text: entry.original.trim() }));
    }
  });

  it("compares every original nonempty paragraph in order, including headings and all table cells, with only two exceptions", () => {
    const introduction = elementWithClass(privacyHtml, "div", "legal-privacy-introduction");
    const rendered = paragraphElements(introduction + sections.join("" )).filter(paragraph => paragraph.text);
    const originals = privacyWordSource.blocks.flatMap(block => block.type === "paragraph" ? [block] : block.rows.flatMap(row => row.flatMap(cell => cell)));
    // 124 importer records = 123 nonempty Word-fixture records + the preserved
    // empty company-table header. Only two nonempty records may be replaced.
    expect(originals).toHaveLength(123);
    expect(originals.filter(paragraph => approvedPrivacyText(paragraph.text) !== paragraph.text)).toHaveLength(2);
    expect(rendered.map(paragraph => paragraph.text)).toEqual(originals.map(paragraph => normalizeWordText(approvedPrivacyText(paragraph.text))));
    originals.forEach((paragraph, index) => {
      const actualBold = [...rendered[index].html.matchAll(/<(strong|b)\b[^>]*>([^]*?)<\/\1>/g)].map(match => wordHtmlText(match[2]));
      expect(actualBold, paragraph.text).toEqual(paragraph.runs.filter(run => run.bold).map(run => normalizeWordText(run.text)));
    });
    const allRendered = paragraphElements(introduction + sections.join(""));
    expect(allRendered).toHaveLength(124);
    expect(allRendered.filter(paragraph => !paragraph.text)).toHaveLength(1);
  });

  it("shows consent-based cookies at a glance and keeps tracking code out of the policy page itself (Dec 2026)", async () => {
    const glance = elementWithClass(privacyHtml, "div", "legal-glance-grid");
    expect(visibleText(glance)).toContain(`${APPROVED_ANALYTICS_GLANCE.title} ${APPROVED_ANALYTICS_GLANCE.text}`);
    expect(wordHtmlText(privacyHtml)).not.toMatch(/Google Analytics is planned|not currently enabled/i);
    for (const path of ["components/PrivacyPolicyContent.tsx", "components/LegalPolicyPages.tsx", "content/privacy-policy-amendments.json"]) {
      expect(await readFile(path, "utf8"), path).not.toMatch(/googletagmanager\.com|google-analytics\.com|gtag\s*\(|fbq\s*\(|document\.cookie/);
    }
  });
});

describe("Privacy insertion immutable non-Privacy boundaries", () => {





  it("rejects missing, duplicate or edited old offering blocks without masking unrelated page text", () => {
    for (const [path, replacements] of Object.entries(offeringTextReplacements)) {
      const original = baseline.pageText[path];
      const approved = withApprovedOfferingText(original, path);
      for (const [before] of replacements) {
        expect(() => withApprovedOfferingText(original.replace(before, "unapproved"), path)).toThrow();
        expect(() => withApprovedOfferingText(`${original} ${before}`, path)).toThrow();
      }
      expect(withApprovedOfferingText(`${original} Unrelated mutation`, path)).not.toBe(approved);
    }
  });

  it("classifies all 19 original protected paths, including exactly seven reviewed integrations", () => {
    expect(Object.keys(baseline.protected)).toHaveLength(19);
    expect([...Object.keys(reviewedSourcePatches), "pnpm-lock.yaml"].sort()).toEqual([
      "package.json", "pnpm-lock.yaml", "next.config.ts", "components/ContactEnquiryForm.tsx",
      "app/api/contact/route.ts", "app/api/enquiries/route.ts", "lib/structured-data.ts",
    ].sort());
    for (const path of [...Object.keys(reviewedSourcePatches), "pnpm-lock.yaml"]) expect(baseline.protected).toHaveProperty(path);
    expect(baseline.protected).toHaveProperty("lib/legal-policy.ts");
    expect(reviewedSourcePatches).not.toHaveProperty("lib/legal-policy.ts");
  });




});
