import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Page, { generateMetadata } from "../app/[[...slug]]/page";
import { ArticlePage } from "../components/DetailPages";
import { getContent } from "../lib/content";
import { editorialInsight, insightSlugPattern, publishedInsight } from "../lib/insight-contract.mjs";
import { getPublishedInsights } from "../lib/published-insights";
import { metadataFor } from "../lib/routes";
import { SEO_SHARE_IMAGE } from "../lib/seo-assets";

// Exercise the real loader and route without writing fixtures into production content.
const virtual = vi.hoisted(() => ({ files: {} as Record<string, string> }));
vi.mock("node:fs/promises", async importOriginal => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  const directory = () => `${process.cwd()}/content/insights-published`;
  return {
    ...actual,
    readdir: async (target: unknown, ...args: unknown[]) => {
      if (target === directory()) return Object.keys(virtual.files);
      return Reflect.apply(actual.readdir, undefined, [target, ...args]);
    },
    readFile: async (target: unknown, ...args: unknown[]) => {
      if (typeof target === "string" && target.startsWith(`${directory()}/`)) {
        const name = target.slice(directory().length + 1);
        if (Object.hasOwn(virtual.files, name)) return virtual.files[name];
        throw Object.assign(new Error(`No such virtual file: ${name}`), { code: "ENOENT" });
      }
      return Reflect.apply(actual.readFile, undefined, [target, ...args]);
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/insights",
  notFound: () => { throw new Error("NOT_FOUND"); },
  permanentRedirect: (destination: string) => { throw new Error(`PERMANENT_REDIRECT:${destination}`); },
}));

const slug = "responsible-ai-in-practice";
const origin = "https://moyera.com";
const conflictingOrigin = "https://www.example.test";
const entryId = "123e4567-e89b-42d3-a456-426614174000";
const generatedSlug = `insight-${entryId}`;
const body = [
  "## Responsible decisions",
  "",
  "A **practical** paragraph with [guidance](/approach) and an [external resource](https://example.org/guide).",
  "",
  "### Steps to take",
  "",
  "- Assign an owner",
  "- Review outcomes",
  "",
  "1. Start small",
  "2. Learn and improve",
  "",
  "![A team reviewing a plan](/images/insights/team.png)",
  "",
  "<script>untrustedInlineScript()</script>",
].join("\n");
const record = {
  title: "Responsible AI in practice",
  author: "A. Editor",
  category: "AI Governance",
  date: "2024-02-29",
  summary: "A practical perspective on responsible decisions.",
  featuredImage: "/images/insights/test.png",
  seoTitle: "Responsible AI | MOYERA Insights",
  metaDescription: "Practical guidance for accountable AI decisions.",
  body,
  published: true as const,
};
const props = (path: string) => ({
  params: Promise.resolve({ slug: path.split("/").filter(Boolean) }),
  searchParams: Promise.resolve({}),
});

beforeEach(() => {
  virtual.files = { [`${slug}.json`]: JSON.stringify(record) };
  vi.stubEnv("SITE_URL", `${conflictingOrigin}/`);
  vi.stubEnv("BRAND_IMAGE_URL", `${conflictingOrigin}/brand/social-card.png`);
});
afterEach(() => {
  virtual.files = {};
  vi.unstubAllEnvs();
});

describe("Insights editorial and published contracts", () => {
  it("accepts a complete published record and trims textual fields", () => {
    const parsed = publishedInsight.parse({ ...record, title: `  ${record.title}  ` });
    expect(parsed).toEqual(record);
    const { published, ...fields } = record;
    expect(published).toBe(true);
    expect(editorialInsight.parse({ ...fields, status: "draft" })).toEqual({ ...fields, status: "draft" });
    expect(editorialInsight.parse({ ...fields, status: "published" }).status).toBe("published");
  });

  it("accepts a generated UUID in both contracts while retaining legacy compatibility", () => {
    const { published: _published, ...fields } = record;
    expect(editorialInsight.parse({ ...fields, entryId, title: "人工智能", status: "published" }))
      .toMatchObject({ entryId, title: "人工智能", date: record.date });
    expect(publishedInsight.parse({ ...record, entryId })).toMatchObject({ entryId });
    expect(editorialInsight.safeParse({ ...fields, status: "draft" }).success).toBe(true);
    expect(publishedInsight.safeParse(record).success).toBe(true);
  });

  it.each(["", "../foo", "123e4567-e89b-12d3-a456-426614174000", "123e4567-e89b-42d3-7456-426614174000", "123E4567-E89B-42D3-A456-426614174000"])(
    "rejects malformed or non-v4 generated IDs: %s", badId => {
      const { published: _published, ...fields } = record;
      expect(editorialInsight.safeParse({ ...fields, entryId: badId, status: "draft" }).success).toBe(false);
      expect(publishedInsight.safeParse({ ...record, entryId: badId }).success).toBe(false);
    }
  );

  it.each(["2025-02-29", "2026-02-30", "2026-13-01", "2026-11-31", "2026-1-01", "not-a-date"])(
    "rejects an impossible or malformed date: %s",
    date => {
      const result = publishedInsight.safeParse({ ...record, date });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.issues).toEqual(expect.arrayContaining([expect.objectContaining({ path: ["date"] })]));
    }
  );

  it.each([
    "https://example.org/test.png",
    "/images/insights/../test.png",
    "/images/insights/nested/test.png",
    "/images/insights/test.svg",
    "/images/insights/test.png?x=1",
    "/images/other/test.png",
  ])("rejects an invalid featured image path: %s", featuredImage => {
    const result = publishedInsight.safeParse({ ...record, featuredImage });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues).toEqual(expect.arrayContaining([expect.objectContaining({ path: ["featuredImage"] })]));
  });

  it("rejects unknown fields, unpublished records, and categories outside the CMS enum", () => {
    const result = publishedInsight.safeParse({ ...record, unexpected: "not allowed" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "unrecognized_keys", keys: ["unexpected"] }),
    ]));
    expect(publishedInsight.safeParse({ ...record, published: false }).success).toBe(false);
    expect(publishedInsight.safeParse({ ...record, category: "Other" }).success).toBe(false);
    expect(publishedInsight.safeParse({ ...record, status: "published" }).success).toBe(false);
    const { published: _published, ...fields } = record;
    expect(editorialInsight.safeParse({ ...fields, status: "draft", extra: true }).success).toBe(false);
    expect(editorialInsight.safeParse({ ...fields, status: "pending" }).success).toBe(false);
  });

  it.each(["ai-governance", "one", "article-2026", generatedSlug, `${generatedSlug}-1`])("accepts URL slug %s", value => {
    expect(insightSlugPattern.test(value)).toBe(true);
  });
  it.each(["Uppercase", "two--words", "-leading", "trailing-", "nested/path"])("rejects URL slug %s", value => {
    expect(insightSlugPattern.test(value)).toBe(false);
  });
});

describe("published Insights loading and server rendering", () => {
  it("keeps the generated filename URL stable as a Unicode title and date change", async () => {
    virtual.files = { [`${generatedSlug}.json`]: JSON.stringify({ ...record, entryId, title: "人工智能", date: "2026-11-18" }) };
    let article = (await getPublishedInsights([]))[0];
    expect(article).toMatchObject({ slug: generatedSlug, title: "人工智能", publicationDate: "2026-11-18" });
    expect((await generateMetadata(props(`/insights/${generatedSlug}`))).alternates)
      .toEqual({ canonical: `${origin}/insights/${generatedSlug}` });
    virtual.files[`${generatedSlug}.json`] = JSON.stringify({ ...record, entryId, title: "Updated title", date: "2027-01-10" });
    article = (await getPublishedInsights([]))[0];
    expect(article).toMatchObject({ slug: generatedSlug, title: "Updated title", publicationDate: "2027-01-10" });
    expect((await generateMetadata(props(`/insights/${generatedSlug}`))).alternates)
      .toEqual({ canonical: `${origin}/insights/${generatedSlug}` });
    await expect(getPublishedInsights([generatedSlug])).rejects.toThrow(`Duplicate or reserved Insights URL: ${generatedSlug}`);
  });

  it("maps a published JSON record into the Article fields consumed by the site", async () => {
    expect(await getPublishedInsights([])).toEqual([{
      slug,
      title: record.title,
      category: record.category,
      excerpt: record.summary,
      label: "Perspective",
      image: record.featuredImage,
      body: [],
      author: record.author,
      date: "29 February 2024",
      readingTime: "1 min read",
      isSample: false,
      markdown: record.body,
      seoTitle: record.seoTitle,
      metaDescription: record.metaDescription,
      publicationDate: record.date,
    }]);
  });

  it("prevents a published slug colliding with an existing or retired article", async () => {
    await expect(getPublishedInsights([slug])).rejects.toThrow(`Duplicate or reserved Insights URL: ${slug}`);
    virtual.files = { "digital-transformation-africa-energy-sector.json": JSON.stringify(record) };
    await expect(getPublishedInsights([])).rejects.toThrow("Duplicate or reserved Insights URL: digital-transformation-africa-energy-sector");
  });

  it.each([
    ["legacy slug", "ai-governance-before-adoption-public-sector"],
    ["title-derived canonical slug", "why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector"],
    ["real PDF article slug", "everyones-using-ai-almost-nobody-can-prove-its-working"],
    ["retired slug", "digital-transformation-africa-energy-sector"],
  ])("rejects a published file colliding with the %s during content loading", async (_kind, reservedSlug) => {
    virtual.files = { [`${reservedSlug}.json`]: JSON.stringify(record) };
    await expect(getContent()).rejects.toThrow(`Duplicate or reserved Insights URL: ${reservedSlug}`);
  });

  it("renders headings, paragraphs, links, lists and image alt text in the published route without sample notices", async () => {
    const html = renderToStaticMarkup(await Page(props(`/insights/${slug}`)));
    const article = html.match(/<article class="prose">([\s\S]*?)<\/article>/)?.[1];
    expect(article).toBeDefined();
    expect(html).toContain(`<h1>${record.title}</h1>`);
    expect(html).toContain(record.summary);
    expect(html).toContain(record.author);
    expect(article).toContain("<h2>Responsible decisions</h2>");
    expect(article).toContain("<h3>Steps to take</h3>");
    expect(article).toContain("A <strong>practical</strong> paragraph");
    expect(article).toContain('<a href="/approach">guidance</a>');
    expect(article).toContain('<a href="https://example.org/guide">external resource</a>');
    expect(article).toMatch(/<ul>\s*<li>Assign an owner<\/li>\s*<li>Review outcomes<\/li>\s*<\/ul>/);
    expect(article).toMatch(/<ol>\s*<li>Start small<\/li>\s*<li>Learn and improve<\/li>\s*<\/ol>/);
    const images = [...(article?.matchAll(/<img\b[^>]*>/g) ?? [])].map(match => match[0]);
    const cover = images.find(image => image.includes(`src="${record.featuredImage}"`));
    const inline = images.find(image => image.includes('src="/images/insights/team.png"'));
    expect(cover).toContain(`alt="${record.title}"`);
    expect(inline).toContain('alt="A team reviewing a plan"');
    expect(article).not.toContain("untrustedInlineScript");
    expect(html).not.toMatch(/sample-label|sample-notice|Sample article|Sample editorial copy/);
  });

  it("still renders a disclaimer for an existing sample article", async () => {
    const sample = (await getContent()).articles.find(article => article.isSample);
    expect(sample).toBeDefined();
    const html = renderToStaticMarkup(createElement(ArticlePage, { article: sample! }));
    expect(html).toContain("Sample article");
    expect(html).toContain("Sample editorial copy for this website preview.");
  });
});

describe("Insights route metadata", () => {
  it("keeps the sample route noindex and canonicalizes its legacy slug on the fixed origin", async () => {
    const sample = (await getContent()).articles.find(article => article.slug === "ai-governance-before-adoption-public-sector")!;
    expect(sample.isSample).toBe(true);
    const path = `/insights/${sample.slug}`;
    const metadata = await generateMetadata(props(path));
    expect(metadata.robots).toMatchObject({ index: false, follow: true });
    expect(metadata.alternates).toEqual({ canonical: `${origin}/insights/why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector` });
    expect(metadata.openGraph).toMatchObject({ type: "article", images: [{ url: `${origin}${SEO_SHARE_IMAGE}` }] });
  });

  it("shares an article document's own hero photo instead of the brand image", async () => {
    for (const slug of ["ai-training-for-employees", "ai-register-atrs", "african-union-ai-strategy"]) {
      const metadata = await generateMetadata(props(`/insights/${slug}`));
      expect(metadata.openGraph).toMatchObject({ type: "article", images: [{ url: `${origin}/images/insights/${slug}-share.jpg`, width: 1200, height: 630 }] });
      expect(metadata.twitter).toMatchObject({ images: [`${origin}/images/insights/${slug}-share.jpg`] });
      expect(existsSync(`public/images/insights/${slug}-share.jpg`)).toBe(true);
    }
  });

  it("uses the canonical URL, SEO fields and featured image for a published article", async () => {
    const path = `/insights/${slug}`;
    const metadata = await generateMetadata(props(path));
    const title = metadata.title;
    expect(typeof title === "string" ? title : title && "absolute" in title ? title.absolute : undefined).toBe(record.seoTitle);
    expect(metadata.description).toBe(record.metaDescription);
    expect(metadata.alternates).toEqual({ canonical: `${origin}${path}` });
    expect(metadata.robots).toMatchObject({ index: true, follow: true });
    expect(metadata.openGraph).toMatchObject({
      type: "article", title: record.seoTitle, description: record.metaDescription,
      url: `${origin}${path}`, images: [{ url: `${origin}${record.featuredImage}`, alt: record.title }],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image", title: record.seoTitle, description: record.metaDescription,
      images: [`${origin}${record.featuredImage}`],
    });
  });

  it("indexes published pages on the fixed public origin even without configured origins", async () => {
    vi.stubEnv("SITE_URL", "");
    const data = await getContent();
    const metadata = metadataFor(`/insights/${slug}`, { ...data, site: { ...data.site, publicOrigin: "" } });
    expect(metadata.robots).toMatchObject({ index: true, follow: true });
    expect(metadata.alternates).toEqual({ canonical: `${origin}/insights/${slug}` });
  });
});

describe("Pages CMS Insights configuration", () => {
  it("keeps editorial content and uploads private, with required fields matching the editorial contract", async () => {
    const config = await readFile(".pages.yml", "utf8");
    const media = config.match(/^media:\n([\s\S]*?)(?=^content:)/m)?.[1];
    expect(media).toBeDefined();
    expect([...media!.matchAll(/^  - name: (.+)$/gm)].map(match => match[1])).toEqual(["insights_images"]);
    expect(media).toMatch(/input: content\/insights-private-media/);
    expect(media).toMatch(/output: \/images\/insights/);
    expect(media).toMatch(/extensions: \[jpg, jpeg, png, webp, avif\]/);
    expect(media).toMatch(/rename: random/);
    const insight = config.match(/  - name: insights\n[\s\S]*?(?=\n  - name: flagship\n)/)?.[0];
    expect(insight).toBeDefined();
    expect(insight).toMatch(/path: content\/insights-editorial/);
    expect(insight).toMatch(/format: json/);
    expect(insight).toMatch(/operations:\s*\n\s*rename: false\s*\n\s*delete: false/);
    expect(insight).toMatch(/template: "insight-\{entryId\}\.json"\s*\n\s*field: false/);
    expect(insight).toMatch(/- name: entryId\s*\n\s*type: uuid\s*\n\s*hidden: true\s*\n\s*readonly: true\s*\n\s*required: true/);
    expect(insight).toMatch(/primary: title/);
    const fields = [...insight!.matchAll(/^      - name: (\w+)$/gm)].map(match => match[1]);
    expect(fields).toEqual(["entryId", "title", "author", "category", "date", "summary", "featuredImage", "seoTitle", "metaDescription", "body", "status"]);
    for (const field of fields) {
      const section = insight!.match(new RegExp(`      - name: ${field}\\n([\\s\\S]*?)(?=\\n      - name: |\\n    actions:)`))?.[1];
      expect(section, field).toMatch(/required: true/);
    }
    expect(insight).toMatch(/values: \[AI Governance, Digital Transformation, Training & Skills\]/);
    expect(insight).toMatch(/format: yyyy-MM-dd/);
    const featuredImage = insight!.match(/      - name: featuredImage\n([\s\S]*?)(?=\n      - name: )/)?.[1];
    expect(featuredImage).toMatch(/type: image/);
    expect(featuredImage).toMatch(/required: true/);
    expect(featuredImage).toMatch(/media: insights_images/);
    const articleBody = insight!.match(/      - name: body\n([\s\S]*?)(?=\n      - name: )/)?.[1];
    expect(articleBody).toMatch(/type: rich-text/);
    expect(articleBody).toMatch(/format: markdown/);
    expect(articleBody).toMatch(/media: insights_images/);
    expect(articleBody).toMatch(/maxlength: 8000/);
    expect(insight).toMatch(/default: draft/);
    expect(insight).toMatch(/description: Saving remains private on the editorial branch\. Publication and unpublication are temporarily disabled, regardless of the selected status\./);
    expect(insight).toMatch(/- name: draft\s*\n\s*label: Draft\s*\n\s*- name: published\s*\n\s*label: Published/);
  });

  it("preserves only the private article preview action and disables publication for every collection", async () => {
    const config = await readFile(".pages.yml", "utf8");
    const insight = config.match(/  - name: insights\n[\s\S]*?(?=\n  - name: flagship\n)/)?.[0];
    const flagship = config.match(/  - name: flagship\n[\s\S]*?(?=\n  - name: homepage\n)/)?.[0];
    const homepage = config.match(/  - name: homepage\n[\s\S]*$/)?.[0];
    expect(insight).toBeDefined();
    expect(flagship).toBeDefined();
    expect(homepage).toBeDefined();

    expect([...insight!.matchAll(/^    actions:$/gm)]).toHaveLength(1);
    const insightActions = insight!.split("    actions:\n")[1];
    expect(insightActions).toBeDefined();
    expect(insightActions.trimEnd()).toBe([
      "      - name: preview-insight",
      "        label: Preview article",
      "        workflow: moyera-preview.yml",
      "        ref: main",
      "        scope: entry",
      "        cancelable: false",
      "        confirm:",
      "          title: Create a private preview?",
      "          message: After saving, this prepares desktop and mobile previews in a private GitHub Actions artifact. It does not publish.",
      "          button: Create preview",
    ].join("\n"));
    expect(flagship).not.toMatch(/^    actions:/m);
    expect(homepage).not.toMatch(/^    actions:/m);
  });

  it("keeps flagship images and their position read-only", async () => {
    const config = await readFile(".pages.yml", "utf8");
    const flagship = config.match(/  - name: flagship\n[\s\S]*?(?=\n  - name: homepage\n)/)?.[0];
    expect(flagship).toBeDefined();
    expect(flagship).toMatch(/type: file/);
    expect(flagship).toMatch(/path: content\/editorial\/flagship-programmes\.json/);
    expect(flagship).toMatch(/list: true/);

    const image = flagship!.match(/      - name: image\n([\s\S]*?)(?=\n      - name: )/)?.[1];
    expect(image).toMatch(/type: string/);
    expect(image).toMatch(/readonly: true/);
    expect(image).toMatch(/required: true/);
    expect(image).toMatch(/not shown as thumbnails/i);
    expect(image).not.toMatch(/type: image|\bmedia:/);
    const focal = flagship!.match(/      - name: focal\n([\s\S]*?)(?=\n      - name: )/)?.[1];
    expect(focal).toMatch(/type: string/);
    expect(focal).toMatch(/readonly: true/);
    expect(focal).toMatch(/required: true/);
  });
});
