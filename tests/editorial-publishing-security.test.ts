import { afterEach, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { editorialInsight, publishedInsight } from "../lib/insight-contract.mjs";

const project = process.cwd();
const roots: string[] = [];
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4z8AAAAMBAQCc479ZAAAAAElFTkSuQmCC", "base64");
const png2 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAD0lEQVQImWNgYPgPRmAKABf2A/38FIMyAAAAAElFTkSuQmCC", "base64");
const badCrc = Buffer.from(png); badCrc[badCrc.length - 1] ^= 1;
// Same valid PNG structure and CRCs, but the compressed IDAT payload is broken.
const badPixels = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQAAAAAAAAAAAAAAABKvOYPAAAAAElFTkSuQmCC", "base64");
const article = { title: "Selected", author: "Editor", category: "AI Governance", date: "2026-11-10", summary: "Summary", featuredImage: "/images/insights/hero.png", seoTitle: "SEO", metaDescription: "Description", body: "![Inline][img]\n\n[img]: /images/insights/inline.png", status: "published" };
const liveArticle = { ...article, published: true } as any;
delete liveArticle.status;
const home = JSON.parse(readFileSync(join(project, "content/cms-home.json"), "utf8"));
const originalArticles = JSON.parse(readFileSync(join(project, "content/articles.json"), "utf8"));
const ids = ["digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review"];
const programmes = ids.map(id => ({ id, title: id, duration: "duration", promise: "promise", image: "/manus-storage/demo.png", focal: "center", challenge: "challenge", benefits: ["benefit"] }));
const feature = "/images/moyera-london-project-implementation-change-adoption.webp";
const upload = "/images/flagship/upload.png";
const flagshipPath = "content/editorial/flagship-programmes.json";
const flagshipLive = "content/flagship-programmes.json";
const webp = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", "base64");
const programmesWithPublicImages = programmes.map((p, i) => i === 2 ? { ...p, image: feature } : i === 3 ? { ...p, image: upload } : p);
function file(root: string, path: string, content: string | Buffer) { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), content); }
function git(cwd: string, ...args: string[]) { return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); }
function json(value: unknown) { return JSON.stringify(value, null, 2) + "\n"; }
function linkDependencies(root: string) {
  // Node resolves pnpm's transitive dependencies (including Next's Sharp) from
  // their real package locations. The disposable checkout never installs or writes them.
  mkdirSync(join(root, "node_modules"));
  for (const name of ["mdast-util-from-markdown", "zod", "next"]) symlinkSync(join(project, "node_modules", name), join(root, "node_modules", name), "dir");
}
function fixture(options: { published?: Record<string, unknown>, selected?: string, selectedSlug?: string, oldArticles?: unknown[], publicImages?: boolean, publicFeature?: "file" | "symlink", extraPublicFiles?: Record<string, Buffer>, flagship?: unknown, flagshipRaw?: string } = {}) {
  const root = mkdtempSync(join(tmpdir(), "editorial-security-")); roots.push(root);
  const origin = join(root, "origin.git"), production = join(root, "production"), editor = join(root, "editor"), bin = join(root, "bin");
  const selectedPath = `content/insights-editorial/${options.selectedSlug || "chosen"}.json`;
  git(root, "init", "--bare", origin); git(origin, "config", "uploadpack.allowFilter", "true");
  git(root, "init", "-b", "main", production);
  git(production, "config", "user.name", "Test"); git(production, "config", "user.email", "test@example.invalid");
  file(production, ".gitignore", "node_modules\n");
  for (const path of ["scripts/publish-editorial.mjs", "scripts/prepare-insight-preview.mjs", "scripts/check-insights-build.mjs", "lib/insight-contract.mjs", "lib/insight-reserved.mjs", "lib/editorial-image-validation.mjs"]) file(production, path, readFileSync(join(project, path)));
  file(production, "content/articles.json", json(options.oldArticles || [{ slug: "existing" }]));
  const flagshipContent = options.flagshipRaw ?? json(options.flagship ?? programmes);
  file(production, flagshipLive, flagshipContent); file(production, flagshipPath, flagshipContent);
  file(production, "content/cms-home.json", json(home)); file(production, "content/editorial/cms-home.json", json(home));
  file(production, "public/manus-storage/demo.png", png);
  if (options.publicFeature === "file") file(production, `public${feature}`, webp);
  if (options.publicFeature === "symlink") { mkdirSync(join(production, "public/images"), { recursive: true }); symlinkSync("../manus-storage/demo.png", join(production, `public${feature}`)); }
  for (const [path, bytes] of Object.entries(options.extraPublicFiles || {})) file(production, `public${path}`, bytes);
  for (const path of ["content/insights-published/.gitkeep", "content/insights-editorial/.gitkeep", "content/insights-private-media/.gitkeep", "content/flagship-private-media/.gitkeep", "public/images/insights/.gitkeep"]) file(production, path, "");
  for (const [slug, record] of Object.entries(options.published || {})) file(production, `content/insights-published/${slug}.json`, json(record));
  if (options.publicImages !== false) for (const name of ["hero.png", "inline.png", "shared.png", "unique.png", "legacy.png"]) file(production, `public/images/insights/${name}`, png);
  git(production, "add", "."); git(production, "commit", "-m", "production");
  git(production, "remote", "add", "origin", origin); git(production, "push", "origin", "main");
  git(root, "clone", "--branch", "main", origin, editor); git(editor, "config", "user.name", "Test"); git(editor, "config", "user.email", "test@example.invalid");
  git(editor, "checkout", "-b", "moyera-editorial");
  file(editor, selectedPath, options.selected ?? json(article));
  file(editor, "content/insights-editorial/other.json", json({ ...article, title: "Unselected" }));
  file(editor, "content/insights-private-media/hero.png", png); file(editor, "content/insights-private-media/inline.png", png);
  file(editor, "content/insights-private-media/unused.png", png);
  git(editor, "add", "."); git(editor, "commit", "-m", "editorial"); git(editor, "push", "origin", "moyera-editorial");
  linkDependencies(production);
  mkdirSync(bin);
  const gh = join(bin, "gh");
  writeFileSync(gh, '#!/bin/sh\nn=0\n[ ! -f "$GH_COUNT" ] || n=$(cat "$GH_COUNT")\nn=$((n + 1)); echo "$n" > "$GH_COUNT"\nif [ "${PRIVATE_RESULT:-true}" != true ] || { [ "${FAIL_SECOND:-false}" = true ] && [ "$n" -ge 2 ]; }; then echo false; else echo true; fi\n');
  chmodSync(gh, 0o755);
  function blob(path: string) { return git(editor, "rev-parse", `HEAD:${path}`); }
  const payload: any = { source: "pages-cms", action: { name: "publish-insight" }, repository: { owner: "Example", repo: "Private", ref: "moyera-editorial", workflowRef: "main", sha: "f".repeat(40) }, context: { type: "entry", name: "insights", path: selectedPath, data: { sha: blob(selectedPath), content: { title: "Ignored stale content" } } } };
  function run(p = payload, env: Record<string, string> = {}) {
    return spawnSync(process.execPath, ["scripts/publish-editorial.mjs"], { cwd: production, encoding: "utf8", env: { ...process.env, ...env, PATH: `${bin}:${process.env.PATH}`, GH_TOKEN: "local-test-token", GH_COUNT: join(root, "gh-count"), GITHUB_REPOSITORY: "Example/Private", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", CMS_PAYLOAD: JSON.stringify(p) } });
  }
  function update(path: string, value: string | Buffer) { file(editor, path, value); git(editor, "add", path); git(editor, "commit", "-m", "saved edit"); git(editor, "push", "origin", "moyera-editorial"); }
  return { root, origin, production, editor, bin, payload, run, update, blob };
}
function flagshipPayload(f: ReturnType<typeof fixture>, programme = ids[0]) {
  const request = structuredClone(f.payload);
  request.action.name = "publish-flagship";
  request.inputs = { programme };
  request.context = { type: "file", name: "flagship", path: flagshipPath, data: { sha: f.blob(flagshipPath) } };
  return request;
}
function flagshipRequest(f: ReturnType<typeof fixture>, records: unknown, programme = ids[0]) {
  f.update(flagshipPath, json(records));
  return flagshipPayload(f, programme);
}
function flagshipSnapshot(f: ReturnType<typeof fixture>) {
  return { main: git(f.origin, "rev-parse", "refs/heads/main"), live: readFileSync(join(f.production, flagshipLive)), baseline: readFileSync(join(f.production, flagshipPath)) };
}
function expectFlagshipUnchanged(f: ReturnType<typeof fixture>, before: ReturnType<typeof flagshipSnapshot>) {
  expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before.main);
  expect(readFileSync(join(f.production, flagshipLive))).toEqual(before.live);
  expect(readFileSync(join(f.production, flagshipPath))).toEqual(before.baseline);
  expect(git(f.production, "status", "--porcelain", "--untracked-files=all")).toBe("");
}
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { force: true, recursive: true }); });

describe("editorial publishing security (local bare Git remotes only)", () => {
  it("publishes only the selected saved file and referenced images", () => {
    const f = fixture({ publicImages: false });
    const result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8")).title).toBe("Selected");
    expect(existsSync(join(f.production, "content/insights-published/other.json"))).toBe(false);
    expect(readFileSync(join(f.production, "public/images/insights/hero.png"))).toEqual(png);
    expect(readFileSync(join(f.production, "public/images/insights/inline.png"))).toEqual(png);
    expect(existsSync(join(f.production, "public/images/insights/unused.png"))).toBe(false);
    expect(existsSync(join(f.production, "content/insights-editorial/chosen.json"))).toBe(false);
    expect(existsSync(join(f.production, "content/insights-private-media/hero.png"))).toBe(false);
    expect(git(f.production, "show", "--format=", "--name-only", "HEAD").split("\n").sort()).toEqual(["content/insights-published/chosen.json", "public/images/insights/hero.png", "public/images/insights/inline.png"]);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(git(f.production, "rev-parse", "HEAD"));
  });
  it.each([
    ["wrong signature", Buffer.from("not a PNG")],
    ["signature only", png.subarray(0, 8)],
    ["bad PNG checksum", badCrc],
    ["undecodable pixels with valid checksums", badPixels],
  ].flatMap(([reason, bytes]) => ["hero.png", "inline.png"].map(name => ({ reason, bytes: bytes as Buffer, name }))))("rejects $reason in selected article upload $name before copying any media", ({ bytes, name }) => {
    const f = fixture({ publicImages: false });
    f.update(`content/insights-private-media/${name}`, bytes);
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const result = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(`Invalid or oversized image: ${name}`);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    for (const image of ["hero.png", "inline.png"]) expect(existsSync(join(f.production, `public/images/insights/${image}`))).toBe(false);
  });
  it("publishes, repeats, previews a same-branch edit, republishes, unpublishes and republishes again", () => {
    const f = fixture({ publicImages: false });
    const path = "content/insights-editorial/chosen.json";
    const destination = "content/insights-published/chosen.json";
    const firstEditor = git(f.editor, "rev-parse", "HEAD");
    let result = f.run(); expect(result.status, result.stderr).toBe(0);
    const firstMain = git(f.origin, "rev-parse", "refs/heads/main");
    expect(git(f.production, "show", "-s", "--format=%B", "HEAD")).toContain(`Editorial-source-commit: ${firstEditor}`);
    result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("No production changes were needed");
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(firstMain);

    f.update("content/insights-private-media/next.png", png);
    const updated = { ...article, title: "Updated on the same branch", featuredImage: "/images/insights/next.png" };
    f.update(path, json(updated)); f.payload.context.data.sha = f.blob(path);
    const editorTip = git(f.editor, "rev-parse", "HEAD");
    // A preview uses its own disposable checkout, just as the separate workflow does.
    const preview = join(f.root, "preview"); git(f.root, "clone", "--branch", "main", f.origin, preview);
    linkDependencies(preview);
    const previewPayload = structuredClone(f.payload); previewPayload.action.name = "preview-insight";
    const raw = JSON.stringify(previewPayload), event = join(f.root, "event.json");
    writeFileSync(event, JSON.stringify({ repository: { private: true, full_name: "Example/Private" }, inputs: { payload: raw } }));
    const previewResult = spawnSync(process.execPath, ["scripts/prepare-insight-preview.mjs"], { cwd: preview, encoding: "utf8", env: { ...process.env, GITHUB_REPOSITORY: "Example/Private", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_SHA: git(preview, "rev-parse", "HEAD"), GITHUB_EVENT_PATH: event, CMS_PAYLOAD: raw } });
    expect(previewResult.status, previewResult.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(preview, destination), "utf8")).title).toBe(updated.title);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(firstMain);
    result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(f.production, destination), "utf8")).title).toBe(updated.title);
    expect(readFileSync(join(f.production, "public/images/insights/next.png"))).toEqual(png);
    expect(git(f.origin, "rev-parse", "refs/heads/moyera-editorial")).toBe(editorTip);

    f.update(path, json({ ...updated, status: "draft" })); f.payload.context.data.sha = f.blob(path);
    f.payload.action.name = "unpublish-insight";
    result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(existsSync(join(f.production, destination))).toBe(false);
    const removed = git(f.origin, "rev-parse", "refs/heads/main");
    result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(removed);
    f.update(path, json({ ...updated, title: "Published again" })); f.payload.context.data.sha = f.blob(path);
    f.payload.action.name = "publish-insight";
    result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(f.production, destination), "utf8")).title).toBe("Published again");
    expect(existsSync(join(f.production, path))).toBe(false);
  }, 20_000);
  it("reconstructs provenance in fresh depth-one production checkouts after later editorial saves", () => {
    const f = fixture({ publicImages: false }); const selected = "content/insights-editorial/chosen.json";
    let result = f.run(); expect(result.status, result.stderr).toBe(0);
    function fresh(name: string) {
      const checkout = join(f.root, name); git(f.root, "clone", "--depth=1", "--branch", "main", `file://${f.origin}`, checkout);
      linkDependencies(checkout);
      expect(git(checkout, "rev-parse", "--is-shallow-repository")).toBe("true");
      return spawnSync(process.execPath, ["scripts/publish-editorial.mjs"], { cwd: checkout, encoding: "utf8", env: { ...process.env, PATH: `${f.bin}:${process.env.PATH}`, GH_TOKEN: "local-test-token", GH_COUNT: join(f.root, `gh-${name}`), GITHUB_REPOSITORY: "Example/Private", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", CMS_PAYLOAD: JSON.stringify(f.payload) } });
    }
    f.update(selected, json({ ...article, title: "Edited later" })); f.payload.context.data.sha = f.blob(selected);
    result = fresh("fresh-update"); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(git(f.origin, "show", "refs/heads/main:content/insights-published/chosen.json")).title).toBe("Edited later");
    f.update(selected, json({ ...article, title: "Edited later", status: "draft" })); f.payload.context.data.sha = f.blob(selected); f.payload.action.name = "unpublish-insight";
    result = fresh("fresh-unpublish"); expect(result.status, result.stderr).toBe(0);
    expect(spawnSync("git", ["cat-file", "-e", "refs/heads/main:content/insights-published/chosen.json"], { cwd: f.origin }).status).not.toBe(0);
  });
  it.each(["publish-insight", "unpublish-insight"])("refuses %s when a matching existing article has no publication provenance", action => {
    const f = fixture({ published: { chosen: liveArticle } }); f.payload.action.name = action;
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const result = f.run(); expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/publication provenance/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8"))).toEqual(liveArticle);
    expect(git(f.production, "status", "--porcelain")).toBe("");
  });
  it.each(["publish-insight", "unpublish-insight"])("rejects %s when publication metadata claims an editorial source that does not match main", action => {
    const f = fixture(); const destination = "content/insights-published/chosen.json";
    const source = git(f.editor, "rev-parse", "HEAD"), parent = git(f.production, "rev-parse", "HEAD");
    file(f.production, destination, json({ ...liveArticle, title: "Not the editorial source" })); git(f.production, "add", destination);
    git(f.production, "commit", "-m", "Publish Insights article chosen", "-m", `Editorial-source-commit: ${source}\nEditorial-source-blob: ${f.payload.context.data.sha}\nEditorial-main-parent: ${parent}`);
    git(f.production, "push", "origin", "main");
    const before = git(f.origin, "rev-parse", "refs/heads/main"); f.payload.action.name = action;
    const result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/provenance does not match/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(JSON.parse(readFileSync(join(f.production, destination), "utf8")).title).toBe("Not the editorial source");
    expect(git(f.production, "status", "--porcelain")).toBe("");
  });
  it("does not overwrite a pre-existing image on the first publication", () => {
    const f = fixture({ publicImages: false, extraPublicFiles: { "/images/insights/hero.png": png2 } });
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/filename already exists/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(readFileSync(join(f.production, "public/images/insights/hero.png"))).toEqual(png2);
    expect(existsSync(join(f.production, "public/images/insights/inline.png"))).toBe(false);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
  });
  it.each(["publish-insight", "unpublish-insight"].flatMap(action => ["edit", "delete", "older editorial version"].map(change => ({ action, change }))))("refuses $action after an independent main article $change", ({ action, change }) => {
    const f = fixture(); const selected = "content/insights-editorial/chosen.json", destination = "content/insights-published/chosen.json";
    let result = f.run(); expect(result.status, result.stderr).toBe(0);
    const first = readFileSync(join(f.production, destination));
    if (change === "older editorial version") {
      f.update(selected, json({ ...article, title: "Second publication" })); f.payload.context.data.sha = f.blob(selected);
      result = f.run(); expect(result.status, result.stderr).toBe(0);
      file(f.production, destination, first);
    } else if (change === "delete") {
      git(f.production, "rm", "--", destination);
    } else {
      file(f.production, destination, json({ ...liveArticle, title: "Independent main edit" }));
    }
    if (change !== "delete") git(f.production, "add", "-A", "--", destination);
    git(f.production, "commit", "-m", "independent main change"); git(f.production, "push", "origin", "main");
    f.update(selected, json({ ...article, title: "Later editorial save", status: action === "unpublish-insight" ? "draft" : "published" }));
    f.payload.context.data.sha = f.blob(selected); f.payload.action.name = action;
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const mainBytes = existsSync(join(f.production, destination)) ? readFileSync(join(f.production, destination)) : undefined;
    result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/production conflict|publication provenance/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(existsSync(join(f.production, destination))).toBe(mainBytes !== undefined);
    if (mainBytes) expect(readFileSync(join(f.production, destination))).toEqual(mainBytes);
    expect(git(f.production, "status", "--porcelain")).toBe("");
  });
  it.each(["publish-insight", "unpublish-insight"].flatMap(action => ["replace", "delete", "symlink"].map(change => ({ action, change }))))("refuses $action after an independent main image $change", ({ action, change }) => {
    const f = fixture({ publicImages: false }); const selected = "content/insights-editorial/chosen.json", image = "public/images/insights/hero.png";
    let result = f.run(); expect(result.status, result.stderr).toBe(0);
    if (change === "replace") file(f.production, image, png2);
    else if (change === "delete") git(f.production, "rm", "--", image);
    else { rmSync(join(f.production, image)); symlinkSync("inline.png", join(f.production, image)); }
    if (change !== "delete") git(f.production, "add", "-A", "--", image);
    git(f.production, "commit", "-m", "independent image change"); git(f.production, "push", "origin", "main");
    f.update("content/insights-private-media/next.png", png);
    f.update(selected, json({ ...article, title: "Later edit", featuredImage: "/images/insights/next.png", status: action === "unpublish-insight" ? "draft" : "published" }));
    f.payload.context.data.sha = f.blob(selected); f.payload.action.name = action;
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/image|regular Git file/i);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(existsSync(join(f.production, "public/images/insights/next.png"))).toBe(false);
    expect(JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8")).title).toBe("Selected");
    expect(git(f.production, "status", "--porcelain")).toBe("");
  });
  it("rejects a copied publication message tied to a different main parent", () => {
    const f = fixture(); const destination = "content/insights-published/chosen.json";
    let result = f.run(); expect(result.status, result.stderr).toBe(0);
    const message = git(f.production, "show", "-s", "--format=%B", "HEAD");
    f.update("content/insights-editorial/chosen.json", json({ ...article, title: "Second publication" }));
    f.payload.context.data.sha = f.blob("content/insights-editorial/chosen.json");
    result = f.run(); expect(result.status, result.stderr).toBe(0);
    file(f.production, destination, json(liveArticle)); git(f.production, "add", destination); git(f.production, "commit", "-m", message); git(f.production, "push", "origin", "main");
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/does not match its main parent/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
  });
  it("does not treat an independently added and deleted article as a first publication", () => {
    const f = fixture(); const destination = "content/insights-published/chosen.json";
    file(f.production, destination, json(liveArticle)); git(f.production, "add", destination); git(f.production, "commit", "-m", "manual addition");
    git(f.production, "rm", destination); git(f.production, "commit", "-m", "manual deletion"); git(f.production, "push", "origin", "main");
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/publication provenance/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(existsSync(join(f.production, destination))).toBe(false);
  });
  it("refuses when the previously published editorial source is no longer in branch history", () => {
    const f = fixture(); const selected = "content/insights-editorial/chosen.json";
    const first = f.run(); expect(first.status, first.stderr).toBe(0);
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    git(f.editor, "reset", "--hard", "HEAD^1");
    file(f.editor, selected, json({ ...article, title: "Rewritten branch" }));
    file(f.editor, "content/insights-private-media/hero.png", png); file(f.editor, "content/insights-private-media/inline.png", png);
    git(f.editor, "add", "."); git(f.editor, "commit", "-m", "unrelated rewritten editorial history");
    git(f.editor, "push", "--force", "origin", "moyera-editorial");
    f.payload.context.data.sha = f.blob(selected);
    const result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/missing from the available editorial history/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8")).title).toBe("Selected");
  });
  it("fails closed if the fetched main history is shallow", () => {
    const f = fixture(); const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    file(f.production, "independent.txt", "another main commit\n");
    git(f.production, "add", "independent.txt"); git(f.production, "commit", "-m", "another main commit"); git(f.production, "push", "origin", "main");
    writeFileSync(join(f.bin, "git"), `#!/bin/sh\nif [ "$1" = fetch ] && [ "$3" = --depth=10000 ] && [ "$6" = '+refs/heads/main:refs/remotes/origin/main' ]; then\n  '${realGit}' update-ref -d refs/remotes/origin/main || exit $?\n  shift 3; exec '${realGit}' fetch --no-tags --depth=1 "$@"\nelse exec '${realGit}' "$@"; fi\n`); chmodSync(join(f.bin, "git"), 0o755);
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const result = f.run(); expect(result.status, result.stderr).not.toBe(0); expect(result.stderr).toMatch(/Main history is incomplete/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
  });
  it("does not overwrite a concurrent main advance when its push is rejected", () => {
    const f = fixture({ publicImages: false }); const concurrent = join(f.root, "concurrent");
    git(f.root, "clone", "--branch", "main", f.origin, concurrent);
    git(concurrent, "config", "user.name", "Test"); git(concurrent, "config", "user.email", "test@example.invalid");
    file(concurrent, "independent.txt", "concurrent main work\n"); git(concurrent, "add", "independent.txt"); git(concurrent, "commit", "-m", "concurrent main work");
    const ahead = git(concurrent, "rev-parse", "HEAD"), realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    writeFileSync(join(f.bin, "git"), `#!/bin/sh\nif [ "$1" = diff ] && [ "$2" = --cached ]; then\n  '${realGit}' "$@"; result=$?\n  '${realGit}' -C '${concurrent}' push origin main >/dev/null 2>&1 || exit 2\n  exit "$result"\nelse exec '${realGit}' "$@"; fi\n`); chmodSync(join(f.bin, "git"), 0o755);
    const result = f.run(); expect(result.status).not.toBe(0);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(ahead);
    expect(git(f.origin, "show", "refs/heads/main:independent.txt")).toBe("concurrent main work");
    expect(spawnSync("git", ["cat-file", "-e", "refs/heads/main:content/insights-published/chosen.json"], { cwd: f.origin }).status).not.toBe(0);
  });
  it("refuses to publish a saved draft without exposing its private images", () => {
    const f = fixture({ selected: json({ ...article, status: "draft" }), publicImages: false });
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const result = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Set Publication choice to Published and save the article first");
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    for (const name of ["hero.png", "inline.png", "unused.png"]) expect(existsSync(join(f.production, `public/images/insights/${name}`))).toBe(false);
  });
  it.each([
    ["legacy slug", "ai-governance-before-adoption-public-sector"],
    ["title-derived canonical slug", "why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector"],
    ["real PDF article slug", "everyones-using-ai-almost-nobody-can-prove-its-working"],
    ["retired slug", "digital-transformation-africa-energy-sector"],
  ])("rejects publishing a collision with the %s", (_kind, slug) => {
    const f = fixture({ selectedSlug: slug, oldArticles: originalArticles, publicImages: false });
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const result = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("That URL is already used by existing website content");
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(existsSync(join(f.production, `content/insights-published/${slug}.json`))).toBe(false);
    for (const name of ["hero.png", "inline.png", "unused.png"]) expect(existsSync(join(f.production, `public/images/insights/${name}`))).toBe(false);
  });
  it("rejects a missing or stale saved blob SHA, without falling back to the workflow SHA", () => {
    const f = fixture(); const noSha = structuredClone(f.payload); delete noSha.context.data.sha;
    let result = f.run(noSha); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/blob SHA is required/);
    f.update("content/insights-editorial/chosen.json", json({ ...article, title: "changed later" }));
    result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/selected saved file changed/);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
  });
  it("rejects an out-of-order older action after a newer save has been published", () => {
    const f = fixture(); const older = structuredClone(f.payload);
    f.update("content/insights-editorial/chosen.json", json({ ...article, title: "Newer publication" }));
    const newer = structuredClone(f.payload); newer.context.data.sha = f.blob("content/insights-editorial/chosen.json");
    const first = f.run(newer); expect(first.status, first.stderr).toBe(0);
    const published = git(f.origin, "rev-parse", "refs/heads/main");
    const later = f.run(older); expect(later.status).not.toBe(0); expect(later.stderr).toMatch(/selected saved file changed/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(published);
    expect(JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8")).title).toBe("Newer publication");
  });
  it("rejects a selected symlink rather than treating it as a file", () => {
    const f = fixture(); const path = join(f.editor, "content/insights-editorial/chosen.json"); rmSync(path); symlinkSync("other.json", path);
    git(f.editor, "add", "content/insights-editorial/chosen.json"); git(f.editor, "commit", "-m", "symlink"); git(f.editor, "push", "origin", "moyera-editorial");
    f.payload.context.data.sha = f.blob("content/insights-editorial/chosen.json");
    const result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/not a regular Git blob/);
  });
  it("uses the same immutable editorial commit for images even if the local ref moves", () => {
    const f = fixture({ publicImages: false });
    git(f.editor, "checkout", "-b", "alternate"); file(f.editor, "content/insights-private-media/inline.png", png2);
    git(f.editor, "add", "."); git(f.editor, "commit", "-m", "changed image"); git(f.editor, "push", "origin", "alternate");
    git(f.production, "fetch", "origin", "refs/heads/alternate");
    const alternate = git(f.editor, "rev-parse", "HEAD"), realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    writeFileSync(join(f.bin, "git"), `#!/bin/sh\nif [ "$1" = rev-parse ] && [ "$2" = 'refs/remotes/origin/moyera-editorial^{commit}' ]; then\n  '${realGit}' "$@" || exit $?\n  '${realGit}' update-ref refs/remotes/origin/moyera-editorial '${alternate}'\nelse exec '${realGit}' "$@"; fi\n`); chmodSync(join(f.bin, "git"), 0o755);
    const result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(f.production, "public/images/insights/inline.png"))).toEqual(png);
  });
  it("rejects when the selected editorial blob changes after the snapshot but before push", () => {
    const f = fixture(); const before = git(f.origin, "rev-parse", "refs/heads/main");
    file(f.editor, "content/insights-editorial/chosen.json", json({ ...article, title: "late change" }));
    git(f.editor, "add", "."); git(f.editor, "commit", "-m", "late change");
    const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    writeFileSync(join(f.bin, "git"), `#!/bin/sh\nif [ "$1" = diff ] && [ "$2" = --cached ]; then\n  '${realGit}' "$@"; result=$?\n  '${realGit}' -C '${f.editor}' push origin moyera-editorial >/dev/null 2>&1 || exit 2\n  exit "$result"\nelse exec '${realGit}' "$@"; fi\n`); chmodSync(join(f.bin, "git"), 0o755);
    const result = f.run(); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/selected saved file changed/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
  });
  it.each(["advance", "rewrite"])("checks provenance when the editorial branch has a late %s with the same saved blob", change => {
    const f = fixture({ publicImages: false }), selected = "content/insights-editorial/chosen.json";
    const before = git(f.origin, "rev-parse", "refs/heads/main"), source = git(f.editor, "rev-parse", "HEAD");
    if (change === "rewrite") {
      git(f.editor, "reset", "--hard", "HEAD^1"); file(f.editor, selected, json(article));
      file(f.editor, "content/insights-private-media/hero.png", png); file(f.editor, "content/insights-private-media/inline.png", png);
    } else file(f.editor, "content/insights-editorial/new-draft.json", json({ ...article, title: "Unrelated draft" }));
    git(f.editor, "add", "."); git(f.editor, "commit", "-m", `late ${change}`);
    expect(f.blob(selected)).toBe(f.payload.context.data.sha);
    const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    writeFileSync(join(f.bin, "git"), `#!/bin/sh\nif [ "$1" = diff ] && [ "$2" = --cached ]; then\n  '${realGit}' "$@"; result=$?\n  '${realGit}' -C '${f.editor}' push ${change === "rewrite" ? "--force " : ""}origin moyera-editorial >/dev/null 2>&1 || exit 2\n  exit "$result"\nelse exec '${realGit}' "$@"; fi\n`); chmodSync(join(f.bin, "git"), 0o755);
    const result = f.run();
    if (change === "rewrite") {
      expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/missing from the available editorial history/);
      expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    } else {
      expect(result.status, result.stderr).toBe(0);
      expect(git(f.production, "show", "-s", "--format=%B", "HEAD")).toContain(`Editorial-source-commit: ${source}`);
      expect(JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8")).title).toBe("Selected");
    }
  });
  it("unpublishes malformed saved JSON, deleting exclusive images and retaining shared and legacy images", () => {
    const removed = { ...liveArticle, featuredImage: "/images/insights/hero.png", body: "![unique](/images/insights/unique.png)\n\n![shared][shared]\n\n[shared]: /images/insights/shared.png\n\n![legacy](/images/insights/legacy.png)" };
    const other = { ...liveArticle, featuredImage: "/images/insights/inline.png", body: "![shared][x]\n\n[x]: /images/insights/shared.png" };
    const { published, ...draft } = removed;
    const f = fixture({ selected: json({ ...draft, status: "published" }), published: { other }, oldArticles: [{ slug: "existing", markdown: "![legacy](/images/insights/legacy.png)" }] });
    for (const name of ["unique.png", "shared.png", "legacy.png"]) f.update(`content/insights-private-media/${name}`, png);
    const first = f.run(); expect(first.status, first.stderr).toBe(0);
    f.update("content/insights-editorial/chosen.json", "{ malformed draft");
    f.payload.context.data.sha = f.blob("content/insights-editorial/chosen.json");
    f.payload.action.name = "unpublish-insight";
    const result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    for (const name of ["hero.png", "unique.png"]) expect(existsSync(join(f.production, `public/images/insights/${name}`))).toBe(false);
    for (const name of ["shared.png", "legacy.png", "inline.png"]) expect(existsSync(join(f.production, `public/images/insights/${name}`))).toBe(true);
    expect(result.stdout).toMatch(/not Git history or old deploys/);
  });
  it("keeps an unpublished article image referenced by another site component", () => {
    const f = fixture();
    const first = f.run(); expect(first.status, first.stderr).toBe(0);
    file(f.production, "components/Reused.tsx", 'export const photo = "/images/insights/hero.png";\n');
    git(f.production, "add", "components/Reused.tsx"); git(f.production, "commit", "-m", "reuse photo"); git(f.production, "push", "origin", "main");
    f.payload.action.name = "unpublish-insight";
    const result = f.run(); expect(result.status, result.stderr).toBe(0);
    expect(existsSync(join(f.production, "public/images/insights/hero.png"))).toBe(true);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
  });
  it("refuses to unpublish unproven content even when its record contains an unsafe image path", () => {
    const removed = { ...liveArticle, body: "![bad](/images/insights/../../outside.png)" };
    const f = fixture({ selected: "not JSON", published: { chosen: removed } }); f.payload.action.name = "unpublish-insight";
    const result = f.run(); expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/without publication provenance/);
    expect(existsSync(join(f.production, "public/images/insights/hero.png"))).toBe(true);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(true);
  });
  it("requires the API to confirm privacy before processing and again before pushing", () => {
    let f = fixture(); let before = git(f.origin, "rev-parse", "refs/heads/main");
    let result = f.run(f.payload, { PRIVATE_RESULT: "false" }); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/requires a private repository/); expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    f = fixture(); before = git(f.origin, "rev-parse", "refs/heads/main");
    result = f.run(f.payload, { FAIL_SECOND: "true" }); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/requires a private repository/); expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
  });
  it.each(ids)("publishes only %s with all pre-existing public image paths and bytes unchanged", programme => {
    const f = fixture({ flagship: programmesWithPublicImages, publicFeature: "file", extraPublicFiles: { [upload]: png2 } });
    // Even an unrelated, valid private upload with the same name must not be copied.
    f.update("content/flagship-private-media/upload.png", png);
    f.update("content/flagship-private-media/unused.png", png);
    const records = programmesWithPublicImages.map(p => p.id === programme ? { ...p, title: `Selected ${programme}`, promise: "Changed promise", benefits: ["New benefit"] } : p);
    const request = flagshipRequest(f, records, programme);
    const result = f.run(request); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(f.production, flagshipLive), "utf8"))).toEqual(records);
    expect(readFileSync(join(f.production, flagshipPath))).toEqual(readFileSync(join(f.production, flagshipLive)));
    expect(readFileSync(join(f.production, `public${feature}`))).toEqual(webp);
    expect(readFileSync(join(f.production, `public${upload}`))).toEqual(png2);
    expect(readFileSync(join(f.production, "public/manus-storage/demo.png"))).toEqual(png);
    expect(existsSync(join(f.production, "public/images/flagship/unused.png"))).toBe(false);
    expect(existsSync(join(f.production, "content/flagship-private-media/upload.png"))).toBe(false);
    expect(existsSync(join(f.production, "content/flagship-private-media/unused.png"))).toBe(false);
    expect(git(f.production, "show", "--format=", "--name-only", "HEAD").split("\n").sort()).toEqual([flagshipPath, flagshipLive]);
  });
  it.each(["missing", "symlink", "directory"] as const)("rejects the feature image when it is %s", kind => {
    const records = programmes.map((p, i) => i === 2 ? { ...p, image: feature } : p);
    const f = fixture({ flagship: records, publicFeature: kind === "symlink" ? "symlink" : undefined });
    if (kind === "directory") mkdirSync(join(f.production, `public${feature}`));
    // Asset validity is enforced by the production build guard, not by copying media.
    const before = flagshipSnapshot(f);
    const result = spawnSync(process.execPath, ["scripts/check-insights-build.mjs"], { cwd: f.production, encoding: "utf8" });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(kind === "missing" ? "ENOENT" : "Invalid flagship image");
    expectFlagshipUnchanged(f, before);
  });
  it.each([
    "/images/moyera-london-project-implementation-change-adoption-copy.webp",
    "/images/moyera-london-project-implementation-change-adoption.webp?size=1",
    "/images/MOYERA-london-project-implementation-change-adoption.webp",
    "/images/untrusted.webp",
    "/images/../manus-storage/demo.png",
    "/images/%2e%2e/manus-storage/demo.png",
    "/images/flagship/../moyera-london-project-implementation-change-adoption.webp",
    "/images/flagship/../../manus-storage/demo.png",
  ])("refuses other or traversing flagship image paths: %s", image => {
    const f = fixture({ publicFeature: "file", extraPublicFiles: { "/images/moyera-london-project-implementation-change-adoption-copy.webp": webp, "/images/untrusted.webp": webp } });
    const request = flagshipRequest(f, programmes.map((p, i) => i === 2 ? { ...p, image } : p), ids[2]);
    const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0); expect(result.stderr).toContain("Flagship image paths are managed in website code");
    expectFlagshipUnchanged(f, before);
  });
  it.each(ids.flatMap((id, index) => ["selected", "unselected"].flatMap(selection => ["existing public", "valid private upload"].map(kind => ({ id, index, selection, kind })))))
  ("refuses a changed $kind image on $selection record $id", ({ index, selection, kind }) => {
    const otherPublic = "/images/flagship/other.png", privateImage = "/images/flagship/private.png";
    const f = fixture({ flagship: programmesWithPublicImages, publicFeature: "file", extraPublicFiles: { [upload]: png2, [otherPublic]: png } });
    f.update("content/flagship-private-media/private.png", png2);
    const selected = selection === "selected" ? index : (index + 1) % ids.length;
    const records = programmesWithPublicImages.map((p, i) => ({ ...p, ...(i === index ? { image: kind === "existing public" ? otherPublic : privateImage } : {}), ...(i === selected ? { title: "Selected edit" } : {}) }));
    const request = flagshipRequest(f, records, ids[selected]);
    const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Flagship image paths are managed in website code");
    expectFlagshipUnchanged(f, before);
    expect(readFileSync(join(f.production, `public${feature}`))).toEqual(webp);
    expect(readFileSync(join(f.production, `public${upload}`))).toEqual(png2);
    expect(readFileSync(join(f.production, `public${otherPublic}`))).toEqual(png);
    expect(existsSync(join(f.production, `public${privateImage}`))).toBe(false);
    expect(existsSync(join(f.production, "content/flagship-private-media/private.png"))).toBe(false);
  });
  it("rejects changing an image even to the exact trusted public feature image", () => {
    const f = fixture({ publicFeature: "file" });
    const request = flagshipRequest(f, programmes.map((p, i) => i === 2 ? { ...p, image: feature } : p), ids[2]);
    const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Flagship image paths are managed in website code");
    expectFlagshipUnchanged(f, before); expect(readFileSync(join(f.production, `public${feature}`))).toEqual(webp);
  });
  it.each([["signature only", png.subarray(0, 8)], ["bad checksum", badCrc]])("still rejects a pre-existing public flagship upload with %s at the build guard", (_reason, bytes) => {
    const f = fixture({ flagship: programmesWithPublicImages, publicFeature: "file", extraPublicFiles: { [upload]: bytes as Buffer } });
    const before = flagshipSnapshot(f);
    const result = spawnSync(process.execPath, ["scripts/check-insights-build.mjs"], { cwd: f.production, encoding: "utf8" });
    expect(result.status).not.toBe(0); expect(result.stderr).toContain(`Invalid or oversized image: ${upload}`);
    expectFlagshipUnchanged(f, before);
  });
  it.each(["invalid image", "existing filename conflict"])("rejects a changed CMS flagship image even with %s", reason => {
    const f = fixture({ publicFeature: "file", extraPublicFiles: reason === "existing filename conflict" ? { [upload]: png2 } : {} });
    f.update("content/flagship-private-media/upload.png", reason === "invalid image" ? Buffer.from("not a PNG") : png);
    const request = flagshipRequest(f, programmes.map((p, i) => i === 3 ? { ...p, image: upload } : p), ids[3]);
    const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Flagship image paths are managed in website code");
    expectFlagshipUnchanged(f, before);
    if (reason === "existing filename conflict") expect(readFileSync(join(f.production, `public${upload}`))).toEqual(png2);
    else expect(existsSync(join(f.production, `public${upload}`))).toBe(false);
    expect(existsSync(join(f.production, "content/flagship-private-media/upload.png"))).toBe(false);
  });
  it.each(ids.flatMap((id, selected) => ids.map((other, index) => ({ id, selected, other, index })).filter(row => row.index !== row.selected)))
  ("blocks unpublished changes to $other when $id is selected", ({ selected, index }) => {
    const f = fixture();
    const records = programmes.map((p, i) => i === selected ? { ...p, title: "Chosen edit" } : i === index ? { ...p, benefits: ["Unselected edit"] } : p);
    const request = flagshipRequest(f, records, ids[selected]);
    const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Other flagship offers have unpublished changes");
    expectFlagshipUnchanged(f, before);
  });
  it.each(ids)("blocks unselected edits even when selected offer %s is unchanged", programme => {
    const f = fixture(), selected = ids.indexOf(programme), other = (selected + 1) % ids.length;
    const records = programmes.map((p, i) => i === other ? { ...p, title: "Unselected edit" } : p);
    const request = flagshipRequest(f, records, programme), before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Other flagship offers have unpublished changes");
    expectFlagshipUnchanged(f, before);
  });
  it("compares unselected records semantically, ignoring object key order", () => {
    const f = fixture();
    const records = programmes.map((p, i) => i === 0 ? { ...p, title: "Selected edit" } : Object.fromEntries(Object.entries(p).reverse()));
    const result = f.run(flagshipRequest(f, records, ids[0])); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(f.production, flagshipLive), "utf8"))).toEqual(records);
  });
  it.each([
    ["missing inputs", undefined], ["missing programme", {}], ["null", { programme: null }],
    ["empty", { programme: "" }], ["whitespace", { programme: " digital-leadership " }],
    ["wrong case", { programme: "Digital-Leadership" }], ["unknown", { programme: "other" }],
    ["label", { programme: "Digital Project, Product & AI Leadership" }], ["number", { programme: 1 }],
    ["array", { programme: ["digital-leadership"] }], ["object", { programme: { id: "digital-leadership" } }],
  ])("requires an exact flagship choice: %s", (_reason, inputs) => {
    const f = fixture(); const request = flagshipRequest(f, programmes.map((p, i) => i === 0 ? { ...p, title: "Edit" } : p));
    if (inputs === undefined) delete request.inputs; else request.inputs = inputs;
    const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Choose a flagship offer to publish");
    expectFlagshipUnchanged(f, before);
  });
  it("publishes sequential choices and repeats without moving main or copying flagship images", () => {
    const f = fixture({ flagship: programmesWithPublicImages, publicFeature: "file", extraPublicFiles: { [upload]: png2 } });
    let records = programmesWithPublicImages.map((p, i) => i === 0 ? { ...p, title: "First" } : p);
    let request = flagshipRequest(f, records, ids[0]);
    let result = f.run(request); expect(result.status, result.stderr).toBe(0);
    const first = flagshipSnapshot(f);
    result = f.run(request); expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("No production changes were needed"); expectFlagshipUnchanged(f, first);
    records = records.map((p, i) => i === 3 ? { ...p, title: "Second" } : p);
    request = flagshipRequest(f, records, ids[3]); result = f.run(request); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(f.production, flagshipLive), "utf8"))).toEqual(records);
    expect(readFileSync(join(f.production, flagshipPath))).toEqual(readFileSync(join(f.production, flagshipLive)));
    const second = flagshipSnapshot(f);
    result = f.run(request); expect(result.status, result.stderr).toBe(0); expectFlagshipUnchanged(f, second);
    expect(readFileSync(join(f.production, `public${feature}`))).toEqual(webp);
    expect(readFileSync(join(f.production, `public${upload}`))).toEqual(png2);
    expect(git(f.production, "show", "--format=", "--name-only", "HEAD").split("\n").sort()).toEqual([flagshipPath, flagshipLive]);
  });
  it.each([
    ["too few", programmes.slice(0, 3)], ["too many", [...programmes, programmes[0]]],
    ["wrong order", [programmes[1], programmes[0], programmes[2], programmes[3]]],
    ["duplicate ID", [programmes[0], programmes[0], programmes[2], programmes[3]]],
    ["unknown ID", programmes.map((p, i) => i === 1 ? { ...p, id: "unexpected" } : p)],
    ["unknown field", programmes.map((p, i) => i === 1 ? { ...p, hidden: "not allowed" } : p)],
    ["invalid field", programmes.map((p, i) => i === 1 ? { ...p, benefits: [] } : p)],
  ])("rejects malformed editorial flagship records: %s", (_reason, records) => {
    const f = fixture(); const request = flagshipRequest(f, records); const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0); expectFlagshipUnchanged(f, before);
  });
  it.each([
    ["too few", programmes.slice(0, 3)], ["too many", [...programmes, programmes[0]]],
    ["wrong order", [programmes[1], programmes[0], programmes[2], programmes[3]]],
    ["duplicate ID", [programmes[0], programmes[0], programmes[2], programmes[3]]],
    ["unknown field", programmes.map((p, i) => i === 1 ? { ...p, hidden: "not allowed" } : p)],
    ["invalid field", programmes.map((p, i) => i === 1 ? { ...p, benefits: [] } : p)],
  ])("fails closed on malformed matching live and baseline flagship records: %s", (_reason, records) => {
    const f = fixture({ flagship: records }); const request = flagshipRequest(f, programmes); const before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0); expectFlagshipUnchanged(f, before);
  });
  it.each(["editorial", "main"])("fails closed on invalid JSON in %s flagship records", which => {
    const f = fixture(which === "main" ? { flagshipRaw: "{ malformed" } : {});
    if (which === "main") f.update(flagshipPath, json(programmes)); else f.update(flagshipPath, "{ malformed");
    const request = flagshipPayload(f), before = flagshipSnapshot(f);
    const result = f.run(request); expect(result.status).not.toBe(0); expectFlagshipUnchanged(f, before);
  });
  it("requires the selected flagship blob SHA and rejects stale or out-of-order requests", () => {
    const f = fixture(); const old = flagshipRequest(f, programmes.map((p, i) => i === 0 ? { ...p, title: "Older" } : p));
    const missing = structuredClone(old); delete missing.context.data.sha;
    const before = flagshipSnapshot(f); let result = f.run(missing); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/blob SHA is required/); expectFlagshipUnchanged(f, before);
    const newer = flagshipRequest(f, programmes.map((p, i) => i === 0 ? { ...p, title: "Newer" } : p));
    result = f.run(old); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/selected saved file changed/); expectFlagshipUnchanged(f, before);
    result = f.run(newer); expect(result.status, result.stderr).toBe(0);
    const published = flagshipSnapshot(f);
    result = f.run(old); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/selected saved file changed/); expectFlagshipUnchanged(f, published);
  });
  it("rejects mismatched live and baseline flagship copies without changing either", () => {
    const f = fixture(); file(f.production, flagshipLive, json(programmes.map((p, i) => i === 0 ? { ...p, title: "Independent main" } : p)));
    git(f.production, "add", flagshipLive); git(f.production, "commit", "-m", "independent live change"); git(f.production, "push", "origin", "main");
    const request = flagshipRequest(f, programmes.map((p, i) => i === 0 ? { ...p, title: "Editorial edit" } : p));
    const before = flagshipSnapshot(f), result = f.run(request); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/differ from their published baseline/); expectFlagshipUnchanged(f, before);
  });
  it("promotes the selected flagship offer and both homepage copies only from validated selected blobs", () => {
    const f = fixture();
    f.update("content/editorial/flagship-programmes.json", json(programmes.map((p, i) => i ? p : { ...p, title: "New flagship" })));
    const flag = flagshipPayload(f);
    let result = f.run(flag); expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(f.production, "content/flagship-programmes.json"))).toEqual(readFileSync(join(f.production, "content/editorial/flagship-programmes.json")));
    expect(JSON.parse(readFileSync(join(f.production, "content/flagship-programmes.json"), "utf8"))[0].title).toBe("New flagship");
    f.update("content/editorial/cms-home.json", json({ ...home, heroLine: "New hero" }));
    const h: any = structuredClone(f.payload); h.action.name = "publish-homepage"; h.context = { type: "file", name: "homepage", path: "content/editorial/cms-home.json", data: { sha: f.blob("content/editorial/cms-home.json") } };
    result = f.run(h); expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(f.production, "content/cms-home.json"))).toEqual(readFileSync(join(f.production, "content/editorial/cms-home.json")));
    expect(JSON.parse(readFileSync(join(f.production, "content/cms-home.json"), "utf8")).heroLine).toBe("New hero");
    expect(git(f.production, "show", "--format=", "--name-only", "HEAD").split("\n").sort()).toEqual(["content/cms-home.json", "content/editorial/cms-home.json"]);
    f.update("content/editorial/flagship-programmes.json", json(programmes.map((p, i) => i ? p : { ...p, title: "Second flagship" })));
    flag.context.data.sha = f.blob("content/editorial/flagship-programmes.json"); result = f.run(flag); expect(result.status, result.stderr).toBe(0);
    f.update("content/editorial/cms-home.json", json({ ...home, heroLine: "  Preserved hero  " }));
    h.context.data.sha = f.blob("content/editorial/cms-home.json"); result = f.run(h); expect(result.status, result.stderr).toBe(0);
    f.update("content/editorial/cms-home.json", json({ ...home, heroLine: "  Preserved hero  ", closingLabel: "Another label" }));
    h.context.data.sha = f.blob("content/editorial/cms-home.json"); result = f.run(h); expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(readFileSync(join(f.production, "content/cms-home.json"), "utf8")).heroLine).toBe("  Preserved hero  ");
  });
  it("fails closed for homepage live-baseline conflicts and malformed homepage fields", () => {
    const f = fixture();
    file(f.production, "content/cms-home.json", json({ ...home, heroLine: "independent main change" })); git(f.production, "add", "."); git(f.production, "commit", "-m", "external edit"); git(f.production, "push", "origin", "main");
    const h: any = structuredClone(f.payload); h.action.name = "publish-homepage"; h.context = { type: "file", name: "homepage", path: "content/editorial/cms-home.json", data: { sha: f.blob("content/editorial/cms-home.json") } };
    let result = f.run(h); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/differs from its published baseline/);
    file(f.production, "content/cms-home.json", json(home)); git(f.production, "add", "."); git(f.production, "commit", "-m", "resolve"); git(f.production, "push", "origin", "main");
    f.update("content/editorial/cms-home.json", json({ ...home, heroLine: "", unexpected: "field" })); h.context.data.sha = f.blob("content/editorial/cms-home.json");
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    result = f.run(h); expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("heroLine"); expect(result.stderr).toMatch(/unrecognized key/i);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
    expect(JSON.parse(readFileSync(join(f.production, "content/cms-home.json"), "utf8")).heroLine).toBe(home.heroLine);
  });
  it.each([
    { name: "homepage", live: "content/cms-home.json", baseline: "content/editorial/cms-home.json", action: "publish-homepage", value: { ...home, heroLine: "Independent main copy" } },
    { name: "flagship", live: "content/flagship-programmes.json", baseline: "content/editorial/flagship-programmes.json", action: "publish-flagship", value: programmes.map((p, i) => i ? p : { ...p, title: "Independent main offer" }) },
  ])("rejects an independent $name main change even if both main copies match", ({ name, live, baseline, action, value }) => {
    const f = fixture();
    file(f.production, live, json(value)); file(f.production, baseline, json(value)); git(f.production, "add", live, baseline); git(f.production, "commit", "-m", "independent main change"); git(f.production, "push", "origin", "main");
    const before = git(f.origin, "rev-parse", "refs/heads/main");
    const p: any = structuredClone(f.payload); p.action.name = action; p.context = { type: "file", name, path: baseline, data: { sha: f.blob(baseline) } };
    if (action === "publish-flagship") p.inputs = { programme: ids[0] };
    const result = f.run(p); expect(result.status).not.toBe(0); expect(result.stderr).toMatch(/not in the available editorial history/);
    expect(git(f.origin, "rev-parse", "refs/heads/main")).toBe(before);
  });
  it("matches historical baseline JSON semantically regardless of object key order", () => {
    const f = fixture(); const reordered = Object.fromEntries(Object.entries(home).reverse());
    file(f.production, "content/cms-home.json", json(reordered)); file(f.production, "content/editorial/cms-home.json", json(reordered));
    git(f.production, "add", "."); git(f.production, "commit", "-m", "reorder only"); git(f.production, "push", "origin", "main");
    f.update("content/editorial/cms-home.json", json({ ...home, heroLine: "Edited" }));
    const p: any = structuredClone(f.payload); p.action.name = "publish-homepage"; p.context = { type: "file", name: "homepage", path: "content/editorial/cms-home.json", data: { sha: f.blob("content/editorial/cms-home.json") } };
    const result = f.run(p); expect(result.status, result.stderr).toBe(0);
  });
  it("enforces the shared 8,000-character body limit", () => {
    expect(editorialInsight.safeParse({ ...article, body: "x".repeat(8000) }).success).toBe(true);
    expect(editorialInsight.safeParse({ ...article, body: "x".repeat(8001) }).success).toBe(false);
    expect(publishedInsight.safeParse({ ...liveArticle, body: "x".repeat(8001) }).success).toBe(false);
    expect(editorialInsight.safeParse({ ...article, body: ` ${"x".repeat(8000)}` }).success).toBe(false);
  });
});
