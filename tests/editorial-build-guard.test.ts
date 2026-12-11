import { chmodSync, existsSync, mkdtempSync, mkdirSync, cpSync, writeFileSync, symlinkSync, rmSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";

const root = process.cwd();
const fixtures: string[] = [];
const validRecord = {
  title: "A new perspective", author: "Editor", category: "AI Governance", date: "2026-11-10",
  summary: "Summary", featuredImage: "/images/insights/fixture.png", seoTitle: "SEO",
  metaDescription: "Description", body: "A published article.", published: true,
};
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4z8AAAAMBAQCc479ZAAAAAElFTkSuQmCC", "base64");
const badCrc = Buffer.from(png); badCrc[badCrc.length - 1] ^= 1;
// Same valid PNG structure and CRCs, but the compressed IDAT payload is broken.
const badPixels = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQAAAAAAAAAAAAAAABKvOYPAAAAAElFTkSuQmCC", "base64");
const webp = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64");
const feature = "/images/moyera-london-project-implementation-change-adoption.webp";
const ids = ["digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review"];
const privateDirs = ["content/insights-editorial", "content/insights-private-media", "content/flagship-private-media"];
const programmes = ids.map(id => ({ id, title: id, duration: "duration", promise: "promise", image: "/manus-storage/demo.png", focal: "center", challenge: "challenge", benefits: ["benefit"] }));
const home = Object.fromEntries(["heroLine", "heroEmphasis", "heroSummary", "identityTagline", "introTitle", "introEmphasis", "introLead", "introBody", "closingLead", "closingEmphasis", "closingText", "closingLabel"].map(key => [key, key]));
function setFlagshipImage(dir: string, image: string) {
  const content = JSON.stringify(programmes.map((p, i) => i === 2 ? { ...p, image } : p));
  writeFileSync(join(dir, "content/flagship-programmes.json"), content);
  writeFileSync(join(dir, "content/editorial/flagship-programmes.json"), content);
}
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "moyera-editorial-guard-"));
  fixtures.push(dir);
  mkdirSync(join(dir, "scripts")); mkdirSync(join(dir, "lib"));
  cpSync(join(root, "scripts/check-insights-build.mjs"), join(dir, "scripts/check-insights-build.mjs"));
  cpSync(join(root, "lib/insight-contract.mjs"), join(dir, "lib/insight-contract.mjs"));
  cpSync(join(root, "lib/insight-reserved.mjs"), join(dir, "lib/insight-reserved.mjs"));
  cpSync(join(root, "lib/editorial-image-validation.mjs"), join(dir, "lib/editorial-image-validation.mjs"));
  // Follow Node's normal pnpm realpath resolution to Next's Sharp without
  // copying node_modules or allowing the fixture to install into the project.
  mkdirSync(join(dir, "node_modules"));
  for (const name of ["mdast-util-from-markdown", "zod", "next"]) symlinkSync(join(root, "node_modules", name), join(dir, "node_modules", name), "dir");
  for (const path of ["content/editorial", "content/insights-published", "content/insights-editorial", "content/insights-private-media", "content/flagship-private-media", "public/images/insights", "public/manus-storage"]) mkdirSync(join(dir, path), { recursive: true });
  for (const name of ["flagship-programmes.json", "cms-home.json"]) {
    const content = JSON.stringify(name === "cms-home.json" ? home : programmes);
    writeFileSync(join(dir, "content", name), content);
    writeFileSync(join(dir, "content/editorial", name), content);
  }
  writeFileSync(join(dir, "content/articles.json"), JSON.stringify([
    { slug: "ai-governance-before-adoption-public-sector", title: "Why AI Governance Has To Come Before AI Adoption in the Public Sector" },
    { slug: "everyones-using-ai-almost-nobody-can-prove-its-working" },
  ]));
  writeFileSync(join(dir, "public/manus-storage/demo.png"), png);
  writeFileSync(join(dir, "public/images/insights/fixture.png"), png);
  return dir;
}
function check(dir: string) {
  return spawnSync(process.execPath, ["scripts/check-insights-build.mjs"], { cwd: dir, encoding: "utf8" });
}
afterEach(() => { for (const dir of fixtures.splice(0)) rmSync(dir, { recursive: true, force: true }); });
describe("editorial production build guard", () => {
  it("accepts clean production content", () => { const result = check(fixture()); expect(result.status, result.stderr).toBe(0); });
  it("accepts all three empty regular private placeholders together", () => {
    const root = fixture();
    for (const directory of privateDirs) writeFileSync(join(root, directory, ".gitkeep"), "");
    const result = check(root); expect(result.status, result.stderr).toBe(0);
  });
  it("accepts the exact existing feature image alongside legacy and CMS images", () => {
    const dir = fixture();
    writeFileSync(join(dir, "public", feature), webp);
    mkdirSync(join(dir, "public/images/flagship"));
    writeFileSync(join(dir, "public/images/flagship/upload.webp"), webp);
    const records = programmes.map((p, i) => i === 2 ? { ...p, image: feature } : i === 3 ? { ...p, image: "/images/flagship/upload.webp" } : p);
    for (const name of ["content/flagship-programmes.json", "content/editorial/flagship-programmes.json"]) writeFileSync(join(dir, name), JSON.stringify(records));
    const result = check(dir); expect(result.status, result.stderr).toBe(0);
  });
  it("requires the exact feature image to exist as a regular public file", () => {
    const dir = fixture(); setFlagshipImage(dir, feature);
    let result = check(dir); expect(result.status).not.toBe(0); expect(result.stderr).toContain("ENOENT");
    symlinkSync(join(dir, "public/manus-storage/demo.png"), join(dir, "public", feature));
    result = check(dir); expect(result.status).not.toBe(0); expect(result.stderr).toContain("Invalid flagship image");
    rmSync(join(dir, "public", feature)); mkdirSync(join(dir, "public", feature));
    result = check(dir); expect(result.status).not.toBe(0); expect(result.stderr).toContain("Invalid flagship image");
  });
  it.each([
    "/images/moyera-london-project-implementation-change-adoption-copy.webp",
    "/images/moyera-london-project-implementation-change-adoption.webp?size=1",
    "/images/MOYERA-london-project-implementation-change-adoption.webp",
    "/images/untrusted.webp",
    "/images/../manus-storage/demo.png",
    "/images/flagship/../moyera-london-project-implementation-change-adoption.webp",
    "/images/%2e%2e/manus-storage/demo.png",
  ])("rejects other or traversing flagship image paths: %s", image => {
    const dir = fixture();
    writeFileSync(join(dir, "public", feature), webp);
    writeFileSync(join(dir, "public/images/moyera-london-project-implementation-change-adoption-copy.webp"), webp);
    writeFileSync(join(dir, "public/images/untrusted.webp"), webp);
    setFlagshipImage(dir, image);
    const result = check(dir); expect(result.status).not.toBe(0); expect(result.stderr).toContain("Invalid flagship image");
  });
  it("accepts a valid published article with an unreserved slug and present image", () => {
    const dir = fixture();
    writeFileSync(join(dir, "content/insights-published/unique-new-perspective.json"), JSON.stringify(validRecord));
    const result = check(dir); expect(result.status, result.stderr).toBe(0);
  });
  it.each([
    ["wrong signature", Buffer.from("not a PNG")],
    ["signature only", png.subarray(0, 8)],
    ["bad PNG checksum", badCrc],
    ["undecodable pixels with valid checksums", badPixels],
  ].flatMap(([reason, bytes]) => ["featured", "inline"].map(target => ({ reason, bytes: bytes as Buffer, target }))))("rejects $reason in a published article's $target image", ({ bytes, target }) => {
    const dir = fixture();
    writeFileSync(join(dir, "public/images/insights/bad.png"), bytes);
    const record = target === "featured" ? { ...validRecord, featuredImage: "/images/insights/bad.png" } : { ...validRecord, body: "![bad](/images/insights/bad.png)" };
    writeFileSync(join(dir, "content/insights-published/corrupt.json"), JSON.stringify(record));
    const result = check(dir); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Invalid or oversized image: /images/insights/bad.png");
  });
  it.each([["signature only", png.subarray(0, 8)], ["bad checksum", badCrc]])("rejects a published flagship CMS upload with %s", (_reason, bytes) => {
    const dir = fixture(); mkdirSync(join(dir, "public/images/flagship"));
    writeFileSync(join(dir, "public/images/flagship/upload.png"), bytes);
    setFlagshipImage(dir, "/images/flagship/upload.png");
    const result = check(dir); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Invalid or oversized image: /images/flagship/upload.png");
  });
  it("validates flagship CMS paths even when their allowed prefix uses uppercase letters", () => {
    const dir = fixture(); mkdirSync(join(dir, "public/IMAGES/FLAGSHIP"), { recursive: true });
    writeFileSync(join(dir, "public/IMAGES/FLAGSHIP/upload.png"), png.subarray(0, 8));
    setFlagshipImage(dir, "/IMAGES/FLAGSHIP/upload.png");
    const result = check(dir); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Invalid or oversized image: /IMAGES/FLAGSHIP/upload.png");
  });
  it("rejects the approved flagship image when it has a valid WebP signature but is incomplete", () => {
    const dir = fixture(); writeFileSync(join(dir, "public", feature), webp.subarray(0, 12)); setFlagshipImage(dir, feature);
    const result = check(dir); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`Invalid or oversized image: ${feature}`);
  });
  it("rejects a corrupt legacy storage image when it is actually referenced by a flagship", () => {
    const dir = fixture(); writeFileSync(join(dir, "public/manus-storage/demo.png"), png.subarray(0, 8));
    const result = check(dir); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Invalid or oversized image: /manus-storage/demo.png");
  });
  it("does not impose new decoding limits on unrelated legacy storage assets", () => {
    const dir = fixture(); writeFileSync(join(dir, "public/manus-storage/unrelated.png"), "legacy asset");
    const result = check(dir); expect(result.status, result.stderr).toBe(0);
  });
  it.each(["leaf", "parent"])("rejects an Insights image with a symlinked %s", kind => {
    const dir = fixture();
    if (kind === "leaf") {
      rmSync(join(dir, "public/images/insights/fixture.png"));
      symlinkSync(join(dir, "public/manus-storage/demo.png"), join(dir, "public/images/insights/fixture.png"));
    } else {
      rmSync(join(dir, "public/images/insights"), { recursive: true });
      writeFileSync(join(dir, "public/manus-storage/fixture.png"), png);
      symlinkSync(join(dir, "public/manus-storage"), join(dir, "public/images/insights"), "dir");
    }
    writeFileSync(join(dir, "content/insights-published/symlink.json"), JSON.stringify(validRecord));
    const result = check(dir); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Unsafe public image path: /images/insights/fixture.png");
  });
  it("rejects a symlinked flagship image directory", () => {
    const dir = fixture();
    writeFileSync(join(dir, "public/manus-storage/upload.png"), png);
    symlinkSync(join(dir, "public/manus-storage"), join(dir, "public/images/flagship"), "dir");
    setFlagshipImage(dir, "/images/flagship/upload.png");
    const result = check(dir); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Unsafe public image path: /images/flagship/upload.png");
  });
  it.each([
    ["full", "![Photo][HERO IMAGE]"],
    ["collapsed", "![HERO IMAGE][]"],
    ["shortcut", "![HERO IMAGE]"],
  ])("uses the first normalized image definition for a %s reference without requiring an unused duplicate", (_kind, reference) => {
    const dir = fixture();
    cpSync(join(dir, "public/images/insights/fixture.png"), join(dir, "public/images/insights/first.png"));
    const unused = join(dir, "public/images/insights/unused.png");
    expect(existsSync(unused)).toBe(false);
    const body = `${reference}\n\n[Hero   Image]: /images/insights/first.png\n[hero image]: /images/insights/unused.png`;
    writeFileSync(join(dir, "content/insights-published/duplicate-reference.json"), JSON.stringify({ ...validRecord, body }));
    const result = check(dir);
    expect(result.status, result.stderr).toBe(0);
    expect(existsSync(unused)).toBe(false);
  });
  it.each([
    ["full", "![Photo][hero]"],
    ["collapsed", "![hero][]"],
    ["shortcut", "![hero]"],
  ])("requires the first image for a %s reference even when a later duplicate exists", (_kind, reference) => {
    const dir = fixture();
    const body = `${reference}\n\n[hero]: /images/insights/missing-first.png\n[HERO]: /images/insights/fixture.png`;
    writeFileSync(join(dir, "content/insights-published/duplicate-reference.json"), JSON.stringify({ ...validRecord, body }));
    const result = check(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("ENOENT");
    expect(result.stderr).toContain("missing-first.png");
  });
  it.each([
    "https://example.invalid/remote.png",
    "/images/insights/../private.png",
  ])("rejects unsafe first image definition %s even when a later duplicate is safe", unsafe => {
    const dir = fixture();
    const body = `![Photo][hero]\n\n[hero]: ${unsafe}\n[HERO]: /images/insights/fixture.png`;
    writeFileSync(join(dir, "content/insights-published/duplicate-reference.json"), JSON.stringify({ ...validRecord, body }));
    const result = check(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Invalid Insights image in duplicate-reference.json");
  });
  it("does not validate an unsafe but unused later definition", () => {
    const dir = fixture();
    const body = "![Photo][hero]\n\n[hero]: /images/insights/fixture.png\n[HERO]: https://example.invalid/unused.png";
    writeFileSync(join(dir, "content/insights-published/duplicate-reference.json"), JSON.stringify({ ...validRecord, body }));
    const result = check(dir);
    expect(result.status, result.stderr).toBe(0);
  });
  it.each([
    ["an unsafe inline image", "![Photo](https://example.invalid/remote.png)", "Invalid Insights image"],
    ["a missing inline image", "![Photo](/images/insights/missing-inline.png)", "missing-inline.png"],
  ])("continues to reject %s", (_kind, body, message) => {
    const dir = fixture();
    writeFileSync(join(dir, "content/insights-published/image-validation.json"), JSON.stringify({ ...validRecord, body }));
    const result = check(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  });
  it("continues to require the featured image to exist", () => {
    const dir = fixture();
    writeFileSync(join(dir, "content/insights-published/image-validation.json"), JSON.stringify({ ...validRecord, featuredImage: "/images/insights/missing-featured.png" }));
    const result = check(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("missing-featured.png");
  });
  it("continues to reject an unsafe featured image", () => {
    const dir = fixture();
    writeFileSync(join(dir, "content/insights-published/image-validation.json"), JSON.stringify({ ...validRecord, featuredImage: "https://example.invalid/remote.png" }));
    const result = check(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("featuredImage");
  });
  it.each(["content/insights-editorial/draft.json", "content/insights-private-media/private.png", "content/flagship-private-media/private.jpg"])("rejects accidental private content at %s", path => {
    const dir = fixture(); mkdirSync(join(dir, path, ".."), { recursive: true }); writeFileSync(join(dir, path), "private");
    const result = check(dir); expect(result.status).not.toBe(0); expect(result.stderr).toContain("Private editorial content");
  });
  it.each(privateDirs)("enforces the placeholder-only policy in %s", privateDir => {
    const root = fixture(), directory = join(root, privateDir), target = join(root, "empty-target");
    mkdirSync(target);
    writeFileSync(join(root, "empty-file"), "");
    const cases: [string, boolean, () => void][] = [
      ["absent directory", true, () => rmSync(directory, { recursive: true })],
      ["empty directory", true, () => {}],
      ["empty regular placeholder", true, () => writeFileSync(join(directory, ".gitkeep"), "")],
      ["nonempty placeholder", false, () => writeFileSync(join(directory, ".gitkeep"), "PRIVATE_PLACEHOLDER_SECRET")],
      ["placeholder symlink", false, () => symlinkSync(join(root, "empty-file"), join(directory, ".gitkeep"))],
      ["dangling placeholder symlink", false, () => symlinkSync(join(root, "missing"), join(directory, ".gitkeep"))],
      ["placeholder directory", false, () => mkdirSync(join(directory, ".gitkeep"))],
      ["unexpected file", false, () => writeFileSync(join(directory, "PRIVATE_DRAFT_FILENAME"), "PRIVATE_DRAFT_CONTENT")],
      ["placeholder plus unexpected file", false, () => { writeFileSync(join(directory, ".gitkeep"), ""); writeFileSync(join(directory, "PRIVATE_DRAFT_FILENAME"), "PRIVATE_DRAFT_CONTENT"); }],
      ["nested directory", false, () => mkdirSync(join(directory, "nested"))],
      ["nested draft", false, () => { mkdirSync(join(directory, "nested")); writeFileSync(join(directory, "nested/PRIVATE_DRAFT_FILENAME"), "PRIVATE_DRAFT_CONTENT"); }],
      ["symlinked directory", false, () => { rmSync(directory, { recursive: true }); symlinkSync(target, directory, "dir"); }],
      ["dangling directory symlink", false, () => { rmSync(directory, { recursive: true }); symlinkSync(join(root, "missing"), directory); }],
      ["directory replaced by file", false, () => { rmSync(directory, { recursive: true }); writeFileSync(directory, "PRIVATE_DRAFT_CONTENT"); }],
    ];
    for (const [label, allowed, arrange] of cases) {
      rmSync(directory, { recursive: true, force: true }); mkdirSync(directory);
      arrange();
      const result = check(root);
      expect(result.status, `${privateDir}: ${label}: ${result.stderr}`).toBe(allowed ? 0 : 1);
      if (!allowed) expect(result.stderr).toContain("Private editorial content");
      for (const secret of ["PRIVATE_PLACEHOLDER_SECRET", "PRIVATE_DRAFT_FILENAME", "PRIVATE_DRAFT_CONTENT"]) expect(result.stdout + result.stderr).not.toContain(secret);
    }
  });
  it("rejects a symlinked content parent before inspecting private directories", () => {
    const root = fixture();
    renameSync(join(root, "content"), join(root, "real-content"));
    symlinkSync(join(root, "real-content"), join(root, "content"), "dir");
    const result = check(root);
    expect(result.status).toBe(1); expect(result.stderr).toContain("Private editorial content");
  });
  it.skipIf(process.getuid?.() === 0)("rejects unreadable or untraversable private directories", () => {
    const root = fixture();
    for (const privateDir of privateDirs) {
      const directory = join(root, privateDir);
      try {
        for (const mode of [0o000, 0o444]) {
          chmodSync(directory, mode);
          const result = check(root);
          expect(result.status).toBe(1); expect(result.stderr).toContain("Private editorial content");
        }
      } finally { chmodSync(directory, 0o755); }
    }
  });
  it.each(["cms-home.json", "flagship-programmes.json"])("rejects direct main-branch editorial edits to %s", name => {
    const dir = fixture(); writeFileSync(join(dir, "content/editorial", name), "{}\n");
    const result = check(dir); expect(result.status).not.toBe(0); expect(result.stderr).toContain("differs from production");
  });
  it.each([
    ["legacy slug", "ai-governance-before-adoption-public-sector"],
    ["title-derived canonical slug", "why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector"],
    ["real PDF article slug", "everyones-using-ai-almost-nobody-can-prove-its-working"],
    ["retired slug", "digital-transformation-africa-energy-sector"],
  ])("rejects a published file colliding with the %s", (_kind, slug) => {
    const dir = fixture();
    writeFileSync(join(dir, `content/insights-published/${slug}.json`), JSON.stringify(validRecord));
    const result = check(dir);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`Duplicate or reserved Insights URL: ${slug}`);
  });
});
