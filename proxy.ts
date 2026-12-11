import { NextResponse, type NextRequest } from "next/server";
import manifest from "./public/manus-routes.json";
import articles from "./content/articles.json";
import courses from "./content/courses.json";
import { canonicalArticlePath, PUBLIC_ORIGIN, STATIC_REDIRECTS } from "./lib/canonical-paths";

const publicPaths = new Set(manifest.routes.map(route => route.path).filter(path => !path.includes(":")));
const redirects = new Map(Object.entries(STATIC_REDIRECTS));
for (const course of courses) redirects.set(`/london/academy/${course.slug}`, `/academy/${course.slug}`);
for (const slug of ["ai-marketing", "ui-ux", "social-digital-marketing"]) {
  redirects.set(`/academy/${slug}`, "/academy");
  redirects.set(`/london/academy/${slug}`, "/academy");
}
for (const article of articles) {
  const destination = canonicalArticlePath(article);
  for (const source of [`/insights/${article.slug}`, `/london/insights/${article.slug}`, `/london${destination}`]) {
    if (source !== destination) redirects.set(source, destination);
  }
}
// Same syntax as the publishing contract. The dynamic page validates existence/publication.
const insightDetailPath = /^\/insights\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Temporary short links to external tools (302, so the destination can change).
// Each link only forwards inside its live window; outside it, visitors go to the homepage.
// Example entry: "/event": { url: "https://…", from: "2026-01-01T09:00:00Z", until: "2026-01-01T22:00:00Z" },
const SHORT_LINKS: Record<string, { url: string; from: string; until: string }> = {};

function shortLinkTarget(path: string, now = Date.now()): string | undefined {
  const link = SHORT_LINKS[path.replace(/\/$/, "").toLowerCase()];
  if (!link) return undefined;
  const live = now >= Date.parse(link.from) && now < Date.parse(link.until);
  return live ? link.url : "/";
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const shortLink = shortLinkTarget(path);
  if (shortLink) return NextResponse.redirect(new URL(shortLink, request.nextUrl.origin), 302);
  // Do not canonicalize API origins or interfere with providers, POSTs, or asset requests.
  if (/^\/(api(?:\/|$)|_next\/|images\/|brand\/|fonts\/|manus-storage\/)/.test(path) || /\.[^/]+$/.test(path))
    return NextResponse.next();
  let destination = redirects.get(path);
  if (!destination && path.startsWith("/london/")) {
    const target = path.slice("/london".length);
    if (publicPaths.has(target) || insightDetailPath.test(target)) destination = target;
  }
  const host = request.headers.get("host")?.split(":")[0].toLowerCase();
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? request.nextUrl.protocol.replace(":", "");
  const needsCanonicalHost = host === "www.moyera.com" || (host === "moyera.com" && protocol === "http");
  if (destination || needsCanonicalHost) {
    const target = new URL(destination ?? path, needsCanonicalHost ? PUBLIC_ORIGIN : request.nextUrl.origin);
    // URL places the unchanged repeated query before the intended programme fragment.
    // No request fragment is sent over HTTP; absent target fragments are inherited by browsers.
    target.search = request.nextUrl.search;
    return NextResponse.redirect(target, 301);
  }
  if (publicPaths.has(path) || insightDetailPath.test(path)) return NextResponse.next();
  // Rewriting preserves the requested URL and actual not-found status.
  return NextResponse.rewrite(new URL("/404", request.url), { status: 404 });
}

export const config = {
  matcher: ["/((?!api/|_next/|images/|brand/|fonts/|manus-storage/|manus-routes\\.json|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|llms\\.txt|favicon\\.ico|.*\\.[^/]+$).*)"],
};
