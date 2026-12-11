import { afterEach, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const project = process.cwd();
const tempRoots: string[] = [];
const privateDirs = ["content/insights-editorial", "content/insights-private-media", "content/flagship-private-media"];
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWP4z8AAAAMBAQCc479ZAAAAAElFTkSuQmCC", "base64");
const png2 = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAD0lEQVQImWNgYPgPRmAKABf2A/38FIMyAAAAAElFTkSuQmCC", "base64");
const unreferencedPng = png2;
const originalArticles = JSON.parse(readFileSync(join(project, "content/articles.json"), "utf8"));
const article = {
  title: "Private test title", author: "Editor", category: "AI Governance", date: "2026-11-10",
  summary: "A test summary", featuredImage: "/images/insights/hero.png", seoTitle: "Test SEO",
  metaDescription: "A test description", body: "## Body\n\n![Alt][diagram]\n\n[diagram]: /images/insights/diagram.png", status: "draft",
};
function command(cwd: string, ...args: string[]) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
function file(root: string, name: string, content: string | Buffer) {
  mkdirSync(join(root, name, ".."), { recursive: true });
  writeFileSync(join(root, name), content);
}
function fixture(change: (editor: string) => void = () => {}, options: { selectedSlug?: string, oldArticles?: unknown[], privateProduction?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), "insight-preview-test-")); tempRoots.push(root);
  const origin = join(root, "origin.git"), production = join(root, "production"), editor = join(root, "editor");
  const selectedPath = `content/insights-editorial/${options.selectedSlug || "chosen"}.json`;
  command(root, "init", "--bare", origin);
  command(origin, "config", "uploadpack.allowFilter", "true");
  command(root, "init", "-b", "main", production);
  command(production, "config", "user.name", "Test"); command(production, "config", "user.email", "test@example.invalid");
  file(production, ".gitignore", "node_modules\n");
  file(production, "scripts/prepare-insight-preview.mjs", readFileSync(join(project, "scripts/prepare-insight-preview.mjs")));
  file(production, "lib/insight-contract.mjs", readFileSync(join(project, "lib/insight-contract.mjs")));
  file(production, "lib/insight-reserved.mjs", readFileSync(join(project, "lib/insight-reserved.mjs")));
  file(production, "lib/editorial-image-validation.mjs", readFileSync(join(project, "lib/editorial-image-validation.mjs")));
  file(production, "content/articles.json", JSON.stringify(options.oldArticles || [{ slug: "existing-article" }]));
  for (const path of ["content/insights-published/.gitkeep", "content/insights-editorial/.gitkeep", "content/insights-private-media/.gitkeep", "content/flagship-private-media/.gitkeep", "public/images/insights/.gitkeep"]) file(production, path, "");
  if (options.privateProduction) file(production, "content/insights-editorial/private.json", "{}");
  command(production, "add", "."); command(production, "commit", "-m", "production");
  command(production, "remote", "add", "origin", origin); command(production, "push", "origin", "main");
  const head = command(production, "rev-parse", "HEAD");
  command(root, "clone", "--branch", "main", origin, editor);
  command(editor, "config", "user.name", "Test"); command(editor, "config", "user.email", "test@example.invalid");
  command(editor, "checkout", "-b", "moyera-editorial");
  file(editor, selectedPath, JSON.stringify(article));
  file(editor, "content/insights-editorial/other.json", JSON.stringify({ ...article, title: "Other secret" }));
  file(editor, "content/insights-private-media/hero.png", png);
  file(editor, "content/insights-private-media/diagram.png", png);
  file(editor, "content/insights-private-media/unreferenced.png", unreferencedPng);
  change(editor);
  command(editor, "add", "."); command(editor, "commit", "-m", "editorial"); command(editor, "push", "origin", "moyera-editorial");
  // Reuse only installed direct dependencies; Next resolves its Sharp dependency normally.
  mkdirSync(join(production, "node_modules"));
  for (const name of ["mdast-util-from-markdown", "zod", "next"]) symlinkSync(join(project, "node_modules", name), join(production, "node_modules", name), "dir");
  const blobSha = command(editor, "rev-parse", `HEAD:${selectedPath}`);
  // Matches entry.tsx -> repo-action-buttons.tsx -> actions/route.ts: the
  // workflow commit is repository.sha, whereas context.data.sha is the file blob.
  const payload: any = {
    source: "pages-cms", action: { name: "preview-insight", label: "Preview", cancelable: true },
    repository: { owner: "Example", repo: "Private", ref: "moyera-editorial", workflowRef: "main", sha: head },
    triggeredAt: "2026-11-10T00:00:00Z", triggeredBy: { userId: "test", name: "Test", email: "test@example.invalid", githubUsername: null, image: null },
    context: { type: "entry", name: "insights", path: selectedPath, data: { label: "Insights", entryName: selectedPath.split("/").at(-1), sha: blobSha, content: article } },
    inputs: {},
  };
  function run(editPayload: (p: any) => void = () => {}, isPrivate = true, extraEnv: Record<string, string> = {}) {
    const p = structuredClone(payload); editPayload(p); const raw = JSON.stringify(p);
    const event = join(root, "event.json"), output = join(root, "output.txt");
    writeFileSync(event, JSON.stringify({ repository: { full_name: "example/private", private: isPrivate }, inputs: { payload: raw } }));
    const result = spawnSync(process.execPath, ["scripts/prepare-insight-preview.mjs"], {
      cwd: production, encoding: "utf8", env: { ...process.env, ...extraEnv, CMS_PAYLOAD: raw, GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_SHA: head, GITHUB_REPOSITORY: "example/private", GITHUB_EVENT_PATH: event, GITHUB_OUTPUT: output },
    });
    return { result, output };
  }
  return { root, origin, production, editor, head, blobSha, run };
}

// Exercise the real guard with a clean-status Git stub, so even ignored or
// otherwise invisible filesystem entries cannot evade the privacy check. The
// marker records whether the guard reached fetch; no Git state is changed.
function privateGuardFixture() {
  const root = mkdtempSync(join(tmpdir(), "insight-preview-private-guard-")); tempRoots.push(root);
  const production = join(root, "production"), bin = join(root, "bin"), marker = join(root, "fetch-marker");
  mkdirSync(production); mkdirSync(bin);
  for (const name of ["scripts/prepare-insight-preview.mjs", "lib/insight-contract.mjs", "lib/insight-reserved.mjs"]) file(production, name, readFileSync(join(project, name)));
  for (const dir of privateDirs) mkdirSync(join(production, dir), { recursive: true });
  file(production, "content/articles.json", "[]");
  mkdirSync(join(production, "node_modules"));
  for (const name of ["mdast-util-from-markdown", "zod"]) symlinkSync(join(project, "node_modules", name), join(production, "node_modules", name), "dir");
  file(root, "bin/git", `#!/bin/sh
case "$1" in
  rev-parse) printf '%s\\n' "$TEST_HEAD" ;;
  status) exit 0 ;;
  fetch) : > "$TEST_FETCH_MARKER" ;;
  ls-tree) exit 0 ;;
  *) exit 1 ;;
esac
`);
  chmodSync(join(bin, "git"), 0o755);
  const head = "a".repeat(40);
  const payload = JSON.stringify({
    source: "pages-cms", action: { name: "preview-insight" },
    repository: { owner: "example", repo: "private", ref: "moyera-editorial", workflowRef: "main" },
    context: { type: "entry", name: "insights", path: "content/insights-editorial/chosen.json", data: { sha: head } },
  });
  const event = join(root, "event.json"), output = join(root, "output.txt");
  writeFileSync(event, JSON.stringify({ repository: { full_name: "example/private", private: true }, inputs: { payload } }));
  function run() {
    rmSync(marker, { force: true });
    const result = spawnSync(process.execPath, ["scripts/prepare-insight-preview.mjs"], {
      cwd: production, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, TEST_HEAD: head, TEST_FETCH_MARKER: marker, CMS_PAYLOAD: payload, GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_SHA: head, GITHUB_REPOSITORY: "example/private", GITHUB_EVENT_PATH: event, GITHUB_OUTPUT: output },
    });
    return { result, fetched: existsSync(marker), output };
  }
  return { root, production, run };
}
afterEach(() => { for (const path of tempRoots.splice(0)) rmSync(path, { recursive: true, force: true }); });

describe("private directory placeholder guard without Git mutations", () => {
  it("accepts all three empty regular private placeholders together", () => {
    const f = privateGuardFixture();
    for (const directory of privateDirs) writeFileSync(join(f.production, directory, ".gitkeep"), "");
    const { result, fetched } = f.run();
    expect(fetched, result.stderr).toBe(true);
    expect(result.stderr).toContain("selected editorial file is missing");
  });
  it.each(privateDirs)("checks every placeholder and directory edge case in %s", privateDir => {
    const f = privateGuardFixture(), directory = join(f.production, privateDir), target = join(f.root, "empty-target");
    mkdirSync(target); writeFileSync(join(f.root, "empty-file"), "");
    const cases: [string, boolean, () => void][] = [
      ["absent directory", true, () => rmSync(directory, { recursive: true })],
      ["empty directory", true, () => {}],
      ["empty regular placeholder", true, () => writeFileSync(join(directory, ".gitkeep"), "")],
      ["nonempty placeholder", false, () => writeFileSync(join(directory, ".gitkeep"), "PRIVATE_PLACEHOLDER_SECRET")],
      ["placeholder symlink", false, () => symlinkSync(join(f.root, "empty-file"), join(directory, ".gitkeep"))],
      ["dangling placeholder symlink", false, () => symlinkSync(join(f.root, "missing"), join(directory, ".gitkeep"))],
      ["placeholder directory", false, () => mkdirSync(join(directory, ".gitkeep"))],
      ["unexpected file", false, () => writeFileSync(join(directory, "PRIVATE_DRAFT_FILENAME"), "PRIVATE_DRAFT_CONTENT")],
      ["placeholder plus unexpected file", false, () => { writeFileSync(join(directory, ".gitkeep"), ""); writeFileSync(join(directory, "PRIVATE_DRAFT_FILENAME"), "PRIVATE_DRAFT_CONTENT"); }],
      ["nested directory", false, () => mkdirSync(join(directory, "nested"))],
      ["nested draft", false, () => { mkdirSync(join(directory, "nested")); writeFileSync(join(directory, "nested/PRIVATE_DRAFT_FILENAME"), "PRIVATE_DRAFT_CONTENT"); }],
      ["symlinked directory", false, () => { rmSync(directory, { recursive: true }); symlinkSync(target, directory, "dir"); }],
      ["dangling directory symlink", false, () => { rmSync(directory, { recursive: true }); symlinkSync(join(f.root, "missing"), directory); }],
      ["directory replaced by file", false, () => { rmSync(directory, { recursive: true }); writeFileSync(directory, "PRIVATE_DRAFT_CONTENT"); }],
    ];
    for (const [label, allowed, arrange] of cases) {
      rmSync(directory, { recursive: true, force: true }); mkdirSync(directory);
      arrange();
      const { result, fetched, output } = f.run();
      expect(result.error).toBeUndefined();
      expect(result.status, `${privateDir}: ${label}`).toBe(1);
      expect(fetched, `${privateDir}: ${label}: ${result.stderr}`).toBe(allowed);
      expect(result.stderr).toContain(allowed ? "selected editorial file is missing" : "Private files are present in the production checkout");
      for (const secret of ["PRIVATE_PLACEHOLDER_SECRET", "PRIVATE_DRAFT_FILENAME", "PRIVATE_DRAFT_CONTENT"]) expect(result.stdout + result.stderr).not.toContain(secret);
      expect(existsSync(output)).toBe(false);
      expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    }
  });
  it("rejects a symlinked content parent before any fetch", () => {
    const f = privateGuardFixture();
    renameSync(join(f.production, "content"), join(f.production, "real-content"));
    symlinkSync(join(f.production, "real-content"), join(f.production, "content"), "dir");
    const { result, fetched } = f.run();
    expect(result.status).toBe(1); expect(fetched).toBe(false);
    expect(result.stderr).toContain("Private files are present in the production checkout");
  });
  it.skipIf(process.getuid?.() === 0)("rejects unreadable or untraversable private directories", () => {
    const f = privateGuardFixture();
    for (const privateDir of privateDirs) {
      const directory = join(f.production, privateDir);
      try {
        for (const mode of [0o000, 0o444]) {
          chmodSync(directory, mode);
          const { result, fetched } = f.run();
          expect(result.status).toBe(1); expect(fetched).toBe(false);
          expect(result.stderr).toContain("Private files are present in the production checkout");
        }
      } finally { chmodSync(directory, 0o755); }
    }
  });
});

describe("private Insights preview", () => {
  it("copies only the selected draft and referenced blobs from one editorial commit", () => {
    const f = fixture(); const { result, output } = f.run();
    expect(result.status, result.stderr).toBe(0);
    const prepared = JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8"));
    expect(prepared.published).toBe(true); expect(prepared.status).toBeUndefined(); expect(prepared.title).toBe(article.title);
    expect(readFileSync(join(f.production, "public/images/insights/hero.png"))).toEqual(png);
    expect(readFileSync(join(f.production, "public/images/insights/diagram.png"))).toEqual(png);
    expect(existsSync(join(f.production, "public/images/insights/unreferenced.png"))).toBe(false);
    expect(existsSync(join(f.production, "content/insights-editorial/chosen.json"))).toBe(false);
    expect(existsSync(join(f.production, "content/insights-editorial/other.json"))).toBe(false);
    expect(existsSync(join(f.production, "content/insights-private-media/hero.png"))).toBe(false);
    expect(readFileSync(output, "utf8")).toBe("slug=chosen\n");
    expect(command(f.production, "rev-parse", "HEAD")).toBe(f.head);
    const unrelatedBlob = command(f.editor, "rev-parse", "moyera-editorial:content/insights-editorial/other.json");
    const unreferencedBlob = command(f.editor, "rev-parse", "moyera-editorial:content/insights-private-media/unreferenced.png");
    const localObjects = command(f.production, "cat-file", "--batch-all-objects", "--batch-check=%(objectname)").split("\n");
    expect(localObjects).not.toContain(unrelatedBlob);
    expect(localObjects).not.toContain(unreferencedBlob);
    expect(command(f.production, "ls-remote", "origin", "refs/heads/main").split("\t")[0]).toBe(f.head);
  });
  it("uses the saved blob, not possibly stale content embedded in the action payload", () => {
    const f = fixture();
    const { result } = f.run(p => { p.context.data.content = { ...article, title: "A different payload title", body: "Wrong content" }; });
    expect(result.status, result.stderr).toBe(0);
    const prepared = JSON.parse(readFileSync(join(f.production, "content/insights-published/chosen.json"), "utf8"));
    expect(prepared.title).toBe(article.title);
    expect(prepared.body).toBe(article.body);
  });
  it("rejects a saved blob superseded before the branch is fetched, without downloading it", () => {
    const f = fixture();
    file(f.editor, "content/insights-editorial/chosen.json", JSON.stringify({ ...article, title: "New saved version" }));
    command(f.editor, "add", "."); command(f.editor, "commit", "-m", "new article version"); command(f.editor, "push", "origin", "moyera-editorial");
    const newerBlob = command(f.editor, "rev-parse", "HEAD:content/insights-editorial/chosen.json");
    expect(newerBlob).not.toBe(f.blobSha);
    const { result, output } = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("selected article changed");
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    expect(existsSync(join(f.production, "public/images/insights/hero.png"))).toBe(false);
    expect(existsSync(output)).toBe(false);
    const localObjects = command(f.production, "cat-file", "--batch-all-objects", "--batch-check=%(objectname)").split("\n");
    expect(localObjects).not.toContain(newerBlob);
  });
  it("accepts an advanced branch with the same saved article and uses that commit's media", () => {
    const f = fixture();
    const newerImage = png2;
    file(f.editor, "content/insights-private-media/hero.png", newerImage);
    command(f.editor, "add", "."); command(f.editor, "commit", "-m", "change media only"); command(f.editor, "push", "origin", "moyera-editorial");
    expect(command(f.editor, "rev-parse", "HEAD:content/insights-editorial/chosen.json")).toBe(f.blobSha);
    const { result } = f.run();
    expect(result.status, result.stderr).toBe(0);
    expect(readFileSync(join(f.production, "public/images/insights/hero.png"))).toEqual(newerImage);
    expect(readFileSync(join(f.production, "public/images/insights/diagram.png"))).toEqual(png);
  });
  it("keeps every media read on the original commit even if the branch and tracking ref move between images", () => {
    const f = fixture();
    const firstCommit = command(f.editor, "rev-parse", "HEAD");
    const newerImage = png2;
    file(f.editor, "content/insights-private-media/hero.png", newerImage);
    file(f.editor, "content/insights-private-media/diagram.png", newerImage);
    command(f.editor, "add", "."); command(f.editor, "commit", "-m", "next media snapshot"); command(f.editor, "push", "origin", "moyera-editorial");
    const nextCommit = command(f.editor, "rev-parse", "HEAD");
    // Make both commits available locally but initially advertise the old one.
    command(f.origin, "update-ref", "refs/heads/moyera-editorial", firstCommit);
    const bin = join(f.root, "bin"); mkdirSync(bin);
    const wrapper = join(bin, "git");
    file(f.root, "bin/git", `#!/bin/sh
if [ "$1" = ls-tree ] && [ "$5" = content/insights-private-media/hero.png ]; then
  "$REAL_GIT" "$@" || exit $?
  "$REAL_GIT" --git-dir="$TEST_ORIGIN" update-ref refs/heads/moyera-editorial "$TEST_NEXT_COMMIT" || exit $?
  "$REAL_GIT" fetch --no-tags --depth=1 --filter=blob:none origin +refs/heads/moyera-editorial:refs/remotes/origin/moyera-editorial >/dev/null 2>&1 || exit $?
else
  exec "$REAL_GIT" "$@"
fi
`);
    chmodSync(wrapper, 0o755);
    const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    const { result } = f.run(() => {}, true, { PATH: `${bin}:${process.env.PATH}`, REAL_GIT: realGit, TEST_ORIGIN: f.origin, TEST_NEXT_COMMIT: nextCommit });
    expect(result.status, result.stderr).toBe(0);
    expect(command(f.production, "rev-parse", "refs/remotes/origin/moyera-editorial")).toBe(nextCommit);
    expect(readFileSync(join(f.production, "public/images/insights/hero.png"))).toEqual(png);
    expect(readFileSync(join(f.production, "public/images/insights/diagram.png"))).toEqual(png);
  });
  it("rejects a workflow commit SHA in place of the entry blob SHA", () => {
    const f = fixture();
    const { result } = f.run(p => { p.context.data.sha = p.repository.sha; });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("selected article changed");
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
  });
  it.each([
    ["deleted", (path: string) => { rmSync(path); }],
    ["replaced with a symlink", (path: string) => { rmSync(path); symlinkSync("other.json", path); }],
  ])("rejects when the selected article is %s after selection", (_description, change) => {
    const f = fixture();
    change(join(f.editor, "content/insights-editorial/chosen.json"));
    command(f.editor, "add", "-A"); command(f.editor, "commit", "-m", "remove or replace article"); command(f.editor, "push", "origin", "moyera-editorial");
    const { result } = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("missing or is not a regular Git blob");
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
  });
  it.each([
    ["public repository", (p: any) => {}, false, "Previews require the matching private GitHub repository"],
    ["wrong source", (p: any) => { p.source = "other"; }, true, "Invalid Pages CMS source or editorial repository context"],
    ["wrong repository", (p: any) => { p.repository.repo = "other"; }, true, "Invalid Pages CMS source or editorial repository context"],
    ["wrong editorial ref", (p: any) => { p.repository.ref = "main"; }, true, "Invalid Pages CMS source or editorial repository context"],
    ["wrong workflow ref", (p: any) => { p.repository.workflowRef = "moyera-editorial"; }, true, "The workflow must be dispatched on main"],
    ["wrong action", (p: any) => { p.action.name = "publish-insight"; }, true, "Invalid preview action"],
    ["wrong context type", (p: any) => { p.context.type = "collection"; }, true, "Invalid Insights article context"],
    ["wrong context name", (p: any) => { p.context.name = "other"; }, true, "Invalid Insights article context"],
    ["path traversal", (p: any) => { p.context.path = "content/insights-editorial/../chosen.json"; }, true, "Invalid Insights article context"],
    ["unsafe slug", (p: any) => { p.context.path = "content/insights-editorial/Chosen.json"; }, true, "Invalid Insights article context"],
    ["reserved slug", (p: any) => { p.context.path = "content/insights-editorial/existing-article.json"; }, true, "The article slug is reserved by existing website content"],
    ["missing entry data", (p: any) => { delete p.context.data; }, true, "A valid saved article blob SHA is required"],
    ["missing entry blob SHA", (p: any) => { delete p.context.data.sha; }, true, "A valid saved article blob SHA is required"],
    ["null entry blob SHA", (p: any) => { p.context.data.sha = null; }, true, "A valid saved article blob SHA is required"],
    ["non-string entry blob SHA", (p: any) => { p.context.data.sha = 123; }, true, "A valid saved article blob SHA is required"],
    ["abbreviated entry blob SHA", (p: any) => { p.context.data.sha = "0123456789"; }, true, "A valid saved article blob SHA is required"],
    ["non-hex entry blob SHA", (p: any) => { p.context.data.sha = "g".repeat(40); }, true, "A valid saved article blob SHA is required"],
    ["revision expression instead of a blob SHA", (p: any) => { p.context.data.sha = "a".repeat(39) + "^"; }, true, "A valid saved article blob SHA is required"],
    ["mismatching entry blob SHA", (p: any) => { p.context.data.sha = "0".repeat(40); }, true, "The selected article changed on the editorial branch"],
  ])("rejects %s before writing preview files", (_name, mutate, isPrivate, reason) => {
    const f = fixture(); const { result, output } = f.run(mutate, isPrivate);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(reason);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    expect(existsSync(join(f.production, "public/images/insights/hero.png"))).toBe(false);
    expect(existsSync(output)).toBe(false);
    expect(command(f.production, "rev-parse", "HEAD")).toBe(f.head);
  });
  it.each([
    ["legacy slug", "ai-governance-before-adoption-public-sector"],
    ["title-derived canonical slug", "why-ai-governance-has-to-come-before-ai-adoption-in-the-public-sector"],
    ["real PDF article slug", "everyones-using-ai-almost-nobody-can-prove-its-working"],
    ["retired slug", "digital-transformation-africa-energy-sector"],
  ])("rejects previewing a selected file colliding with the %s", (_kind, slug) => {
    const f = fixture(() => {}, { selectedSlug: slug, oldArticles: originalArticles });
    const { result, output } = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("The article slug is reserved by existing website content");
    expect(existsSync(join(f.production, `content/insights-published/${slug}.json`))).toBe(false);
    for (const name of ["hero.png", "diagram.png", "unreferenced.png"]) expect(existsSync(join(f.production, `public/images/insights/${name}`))).toBe(false);
    expect(existsSync(output)).toBe(false);
    expect(command(f.production, "ls-remote", "origin", "refs/heads/main").split("\t")[0]).toBe(f.head);
  });
  it.each([
    ["unknown JSON field", (root: string) => file(root, "content/insights-editorial/chosen.json", JSON.stringify({ ...article, unexpected: true })), "The selected article does not match the editorial contract"],
    ["invalid JSON", (root: string) => file(root, "content/insights-editorial/chosen.json", "not json"), "Selected article is not valid JSON"],
    ["remote Markdown image", (root: string) => file(root, "content/insights-editorial/chosen.json", JSON.stringify({ ...article, body: "![remote](https://example.com/image.png)" })), "Article images must use the private Insights media picker"],
    ["mismatched image signature", (root: string) => file(root, "content/insights-private-media/hero.png", "not a png"), "Invalid or oversized image"],
    ["oversized image", (root: string) => file(root, "content/insights-private-media/hero.png", Buffer.alloc(10_000_001)), "The selected editorial file is empty or too large"],
    ["symlink media", (root: string) => { rmSync(join(root, "content/insights-private-media/hero.png")); symlinkSync("diagram.png", join(root, "content/insights-private-media/hero.png")); }, "missing or is not a regular Git blob"],
  ])("rejects %s", (_name, change, reason) => {
    const f = fixture(change); const { result, output } = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(reason);
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    expect(existsSync(join(f.production, "public/images/insights/hero.png"))).toBe(false);
    expect(existsSync(output)).toBe(false);
  });
  it("refuses a dirty production checkout", () => {
    const f = fixture(); file(f.production, "content/insights-editorial/private.json", "{}");
    const { result } = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("The production checkout must be clean");
  });
  it("refuses private files even in a clean production checkout", () => {
    const f = fixture(() => {}, { privateProduction: true });
    const { result, output } = f.run();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Private files are present in the production checkout");
    expect(existsSync(join(f.production, "content/insights-published/chosen.json"))).toBe(false);
    expect(existsSync(join(f.production, "public/images/insights/hero.png"))).toBe(false);
    expect(existsSync(output)).toBe(false);
  });
  it("keeps the private-repository guards and uploads only short-lived screenshots", () => {
    const workflow = readFileSync(resolve(project, ".github/workflows/moyera-preview.yml"), "utf8");
    expect(workflow).toContain("contents: read");
    expect(workflow).toContain('if [ "$REPOSITORY_PRIVATE" != "true" ]');
    const recheck = workflow.indexOf("name: Recheck repository privacy before upload");
    const upload = workflow.indexOf("name: Upload private screenshots");
    expect(recheck).toBeGreaterThan(0);
    expect(upload).toBeGreaterThan(recheck);
    expect(workflow.slice(recheck, upload)).toContain("repository.private !== true");
    expect(workflow.slice(upload)).toContain("moyera-insight-preview/desktop.png");
    expect(workflow.slice(upload)).toContain("moyera-insight-preview/mobile.png");
    expect(workflow.slice(upload)).toContain("retention-days: 1");
    expect(workflow.slice(upload)).toContain("if-no-files-found: error");
    expect(workflow.slice(upload)).not.toContain(".json");
  });
  it("checks privacy before checkout, uses the dispatched commit and masks the payload before use", () => {
    const workflow = readFileSync(resolve(project, ".github/workflows/moyera-preview.yml"), "utf8");
    const privacy = workflow.indexOf("name: Verify repository privacy before checkout");
    const checkout = workflow.indexOf("name: Check out the dispatched production commit");
    const mask = workflow.indexOf("name: Mask dispatched preview payload");
    const prepare = workflow.indexOf("name: Prepare only the selected article");
    expect(privacy).toBeGreaterThan(0);
    expect(checkout).toBeGreaterThan(privacy);
    expect(mask).toBeGreaterThan(privacy);
    expect(prepare).toBeGreaterThan(mask);
    expect(workflow.slice(privacy, checkout)).toContain("repository.private !== true");
    expect(workflow).toContain("ref: ${{ github.sha }}");
    expect(workflow).not.toContain("PREVIEW_SOURCE_SHA");
    expect(workflow).not.toMatch(/GITHUB_SHA\s*=/);
    expect(workflow.slice(mask, checkout)).toContain("::add-mask::");
    expect(workflow.slice(mask, checkout)).not.toContain("${{ inputs.payload }}");
  });
});
