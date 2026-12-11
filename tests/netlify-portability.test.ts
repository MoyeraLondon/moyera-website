import { afterEach, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import sitemap from "../app/sitemap";
import { getContent } from "../lib/content";
import { legacyDestination, metadataFor } from "../lib/routes";
import { SEO_SHARE_IMAGE } from "../lib/seo-assets";
import { pageStructuredData } from "../lib/structured-data";

const socialUrl = (metadata: ReturnType<typeof metadataFor>) => {
  const images = metadata.openGraph?.images;
  if (!Array.isArray(images) || !images[0] || typeof images[0] !== "object" || !("url" in images[0])) {
    throw new Error("Expected the site's approved Open Graph image");
  }
  return images[0].url;
};

afterEach(() => vi.unstubAllEnvs());

describe("independent hosting with approved fixed SEO identity", () => {
  it("keeps About on the exact apex identity and the old route as a local 301 alias", async () => {
    const data = await getContent();
    const metadata = metadataFor("/about", data);
    expect(metadata.alternates).toEqual({ canonical: "https://moyera.com/about", languages: { "en-GB": "https://moyera.com/about" } });
    expect(metadata.openGraph?.url).toBe("https://moyera.com/about");
    const breadcrumb = pageStructuredData("/about", data)["@graph"].find(node => (node as { "@type"?: string })["@type"] === "BreadcrumbList") as { itemListElement: Array<{ item: string }> } | undefined;
    expect(breadcrumb?.itemListElement.at(-1)?.item).toBe("https://moyera.com/about");
    expect((await sitemap()).find(entry => entry.url.includes("/about"))?.url).toBe("https://moyera.com/about");
    expect((await sitemap()).some(entry => new URL(entry.url).pathname === "/approach")).toBe(false);
    expect(legacyDestination("/approach", data)).toBe("/about");
  });

  it("publishes the approved direct Netlify legacy/host migration while retaining the exact About alias", async () => {
    // Approved draft public/_redirects expands the former single About rule.
    const rules = (await readFile("public/_redirects", "utf8")).split("\n").filter(line => line.trim() && !line.startsWith("#")).map(line => line.trim().split(/\s+/));
    expect(new Set(rules.map(([source]) => source)).size).toBe(rules.length);
    const targets = new Map(rules.map(([source, target]) => [source, target]));
    for (const rule of rules) {
      expect(rule).toHaveLength(3);
      expect(rule[2]).toBe("301!");
      expect(rule[1]).not.toMatch(/^https?:\/\/(?!moyera\.com\/)/);
      const path = rule[1].startsWith("https:") ? new URL(rule[1]).pathname : rule[1].split(/[?#]/)[0];
      expect(targets.has(path), `no redirect chain from ${rule[0]}`).toBe(false);
    }
    for (const [source, target] of [["/approach", "/about"], ["/services", "/what-we-do"], ["/offers", "/what-we-do#programmes"], ["/programmes", "/what-we-do#programmes"]]) {
      expect(rules).toContainEqual([source, target, "301!"]);
      for (const origin of ["https://www.moyera.com", "http://www.moyera.com", "http://moyera.com"])
        expect(rules).toContainEqual([`${origin}${source}`, `https://moyera.com${target}`, "301!"]);
    }
  });


  it("keeps the owner-approved default image rather than accepting an environment-derived sharing override", async () => {
    vi.stubEnv("BRAND_IMAGE_URL", "https://assets.example.test/social.png");
    expect(socialUrl(metadataFor("/", await getContent()))).toBe(`https://moyera.com${SEO_SHARE_IMAGE}`);
  });
});
