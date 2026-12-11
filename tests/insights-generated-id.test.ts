import { afterEach, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// This exercises the real publisher with local bare Git repositories and a fake
// privacy check. CMS UUID generation/serialization are checked upstream separately.
const project = process.cwd();
const roots: string[] = [];
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4z8AAAAMBAQCc479ZAAAAAElFTkSuQmCC", "base64");
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
function file(root: string, path: string, value: string | Buffer) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), value);
}
function git(cwd: string, ...args: string[]) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
function article(entryId: string, title = "人工智能", date = "2026-11-18") {
  return { entryId, title, author: "Editor", category: "AI Governance", date, summary: "Summary", featuredImage: "/images/insights/hero.png", seoTitle: "SEO", metaDescription: "Description", body: "Text", status: "published" };
}
function fixture(reservedSlugs: string[] = []) {
  const root = mkdtempSync(join(tmpdir(), "insight-id-"));
  roots.push(root);
  const origin = join(root, "origin.git"), main = join(root, "main"), editor = join(root, "editor"), bin = join(root, "bin");
  git(root, "init", "--bare", origin);
  git(origin, "config", "uploadpack.allowFilter", "true");
  git(root, "init", "-b", "main", main);
  git(main, "config", "user.name", "Test");
  git(main, "config", "user.email", "test@example.invalid");
  file(main, ".gitignore", "node_modules\n");
  for (const name of ["scripts/publish-editorial.mjs", "scripts/check-insights-build.mjs", "lib/insight-contract.mjs", "lib/insight-reserved.mjs", "lib/editorial-image-validation.mjs"]) {
    file(main, name, readFileSync(join(project, name)));
  }
  file(main, "content/articles.json", json(reservedSlugs.map(slug => ({ slug }))));
  const home = readFileSync(join(project, "content/cms-home.json"));
  file(main, "content/cms-home.json", home);
  file(main, "content/editorial/cms-home.json", home);
  const programmes = ["digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review"].map(id => ({ id, title: id, duration: "duration", promise: "promise", image: "/manus-storage/demo.png", focal: "center", challenge: "challenge", benefits: ["benefit"] }));
  file(main, "content/flagship-programmes.json", json(programmes));
  file(main, "content/editorial/flagship-programmes.json", json(programmes));
  file(main, "public/manus-storage/demo.png", png);
  for (const name of ["content/insights-published/.gitkeep", "content/insights-editorial/.gitkeep", "content/insights-private-media/.gitkeep", "content/flagship-private-media/.gitkeep", "public/images/insights/.gitkeep"]) file(main, name, "");
  git(main, "add", "."); git(main, "commit", "-m", "production");
  git(main, "remote", "add", "origin", origin); git(main, "push", "origin", "main");
  git(root, "clone", "--branch", "main", origin, editor);
  git(editor, "config", "user.name", "Test"); git(editor, "config", "user.email", "test@example.invalid");
  git(editor, "checkout", "-b", "moyera-editorial");
  file(editor, "content/insights-private-media/hero.png", png);
  // Link direct dependencies only; pnpm resolves Next's Sharp from Next's real package location.
  mkdirSync(join(main, "node_modules"));
  for (const name of ["mdast-util-from-markdown", "zod", "next"]) symlinkSync(join(project, "node_modules", name), join(main, "node_modules", name), "dir");
  mkdirSync(bin);
  file(bin, "gh", "#!/bin/sh\necho true\n"); chmodSync(join(bin, "gh"), 0o755);
  function save(slug: string, value: ReturnType<typeof article>) {
    file(editor, `content/insights-editorial/${slug}.json`, json(value));
    git(editor, "add", "."); git(editor, "commit", "-m", "editorial save"); git(editor, "push", "origin", "moyera-editorial");
  }
  function publish(slug: string) {
    const path = `content/insights-editorial/${slug}.json`;
    const sha = git(editor, "rev-parse", `HEAD:${path}`);
    const payload = { source: "pages-cms", action: { name: "publish-insight" }, repository: { owner: "Example", repo: "Private", ref: "moyera-editorial", workflowRef: "main" }, context: { type: "entry", name: "insights", path, data: { sha } } };
    return spawnSync(process.execPath, ["scripts/publish-editorial.mjs"], { cwd: main, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GH_TOKEN: "offline", GITHUB_REPOSITORY: "Example/Private", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", CMS_PAYLOAD: JSON.stringify(payload) } });
  }
  return { main, save, publish };
}
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { force: true, recursive: true }); });

describe("generated Insight IDs through the publishing contract", () => {
  it("publishes duplicate Unicode titles separately, including a conflict suffix, and keeps the original URL on edit", () => {
    const f = fixture();
    const id1 = randomUUID(), id2 = randomUUID();
    const first = `insight-${id1}`, second = `insight-${id2}`, fallback = `${first}-1`;
    for (const [slug, id] of [[first, id1], [second, id2], [fallback, id1]]) {
      f.save(slug, article(id));
      const result = f.publish(slug);
      expect(result.status, result.stderr).toBe(0);
    }
    f.save(first, article(id1, "更新后的标题", "2027-02-03"));
    const updated = f.publish(first);
    expect(updated.status, updated.stderr).toBe(0);
    const load = (slug: string) => JSON.parse(readFileSync(join(f.main, `content/insights-published/${slug}.json`), "utf8"));
    expect(load(first)).toMatchObject({ entryId: id1, title: "更新后的标题", date: "2027-02-03", published: true });
    expect(load(second)).toMatchObject({ entryId: id2, title: "人工智能", date: "2026-11-18" });
    expect(load(fallback)).toMatchObject({ entryId: id1, title: "人工智能", date: "2026-11-18" });
  }, 20_000);

  it("still rejects a reserved URL even if it looks like a generated identifier", () => {
    const id = randomUUID(), slug = `insight-${id}`;
    const f = fixture([slug]);
    f.save(slug, article(id));
    const result = f.publish(slug);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("That URL is already used by existing website content");
    expect(existsSync(join(f.main, `content/insights-published/${slug}.json`))).toBe(false);
  }, 20_000);
});
