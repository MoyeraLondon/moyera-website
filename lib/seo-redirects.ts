import { getContent } from "./content";
import { articlePath } from "./business";
import { PUBLIC_ORIGIN, STATIC_REDIRECTS } from "./canonical-paths";

export async function seoRedirects() {
  const data = await getContent();
  const destinations = new Map(Object.entries(STATIC_REDIRECTS));
  for (const course of data.courses) destinations.set(`/london/academy/${course.slug}`, `/academy/${course.slug}`);
  for (const slug of ["ai-marketing", "ui-ux", "social-digital-marketing"]) {
    destinations.set(`/london/academy/${slug}`, "/academy");
    destinations.set(`/academy/${slug}`, "/academy");
  }
  for (const article of data.articles) {
    const destination = articlePath(article);
    for (const source of [`/insights/${article.slug}`, `/london/insights/${article.slug}`, `/london${destination}`]) {
      if (source !== destination) destinations.set(source, destination);
    }
  }
  const pathRedirects = [...destinations].filter(([source, destination]) => source !== destination.split("#")[0])
    .map(([source, destination]) => ({ source, destination, statusCode: 301 as const }));
  const www = [{ type: "host" as const, value: "www\\.moyera\\.com" }];
  const httpApex = [{ type: "host" as const, value: "moyera\\.com" }, { type: "header" as const, key: "x-forwarded-proto", value: "http" }];
  return [
    // Host+legacy rules precede host catch-all and path aliases: exactly one hop.
    ...pathRedirects.flatMap(rule => [
      { ...rule, destination: PUBLIC_ORIGIN + rule.destination, has: www },
      { ...rule, destination: PUBLIC_ORIGIN + rule.destination, has: httpApex },
    ]),
    { source: "/:path*", destination: `${PUBLIC_ORIGIN}/:path*`, statusCode: 301 as const, has: www },
    { source: "/:path*", destination: `${PUBLIC_ORIGIN}/:path*`, statusCode: 301 as const, has: httpApex },
    ...pathRedirects,
    { source: "/london/academy/:slug", destination: "/academy/:slug", statusCode: 301 as const },
    { source: "/london/:path*", destination: "/:path*", statusCode: 301 as const },
  ];
}
