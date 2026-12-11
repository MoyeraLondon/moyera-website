import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const repository = process.cwd();
const config = readFileSync(join(repository, "netlify.toml"), "utf8");
const ignoreCommand = config.match(/^\s*ignore\s*=\s*"([^"]+)"\s*$/m)?.[1] ?? "";
const privateDirs = ["content/insights-editorial", "content/insights-private-media", "content/flagship-private-media"];
let fixture: string;

beforeEach(() => {
  // Spaces in the checkout path test quoting without installing project deps.
  fixture = mkdtempSync(join(tmpdir(), "moyera ignore fixture "));
  mkdirSync(join(fixture, "scripts"));
  copyFileSync(join(repository, "scripts/netlify-ignore-editorial.sh"), join(fixture, "scripts/netlify-ignore-editorial.sh"));
  for (const dir of privateDirs) mkdirSync(join(fixture, dir), { recursive: true });
});
afterEach(() => rmSync(fixture, { recursive: true, force: true }));

function decision(expected: number, branch?: string, head?: string, extraEnv: Record<string, string | undefined> = {}) {
  const env = { ...process.env };
  for (const key of ["BRANCH", "HEAD", "NETLIFY", "CONTEXT", "PULL_REQUEST", "ENV", "BASH_ENV"]) delete env[key];
  if (branch !== undefined) env.BRANCH = branch;
  if (head !== undefined) env.HEAD = head;
  Object.assign(env, extraEnv);
  // Execute the configured command from the fixture base directory, as Netlify does.
  const result = spawnSync("/bin/sh", ["-c", ignoreCommand], { cwd: fixture, env, encoding: "utf8" });
  expect(result.error).toBeUndefined();
  expect(result.status, "0 skips; 1 proceeds").toBe(expected);
  expect(result.stdout, "guard must not expose private names or content").toBe("");
  expect(result.stderr, "guard must not expose private names or content").toBe("");
}

describe("Netlify editorial build-ignore guard", () => {
  it("preserves the build command and wires the ignore script", () => {
    expect(config).toMatch(/^\s*command\s*=\s*"pnpm check:assets && pnpm build"\s*$/m);
    expect(config).toMatch(/^\s*publish\s*=\s*"\.next"\s*$/m);
    expect(ignoreCommand).toBe("sh ./scripts/netlify-ignore-editorial.sh");
  });

  it("skips direct editorial branch builds", () => {
    for (const ref of ["moyera-editorial", "refs/heads/moyera-editorial", "origin/moyera-editorial", "refs/remotes/origin/moyera-editorial"]) decision(0, ref);
  });

  it("skips editorial PRs when either BRANCH or HEAD identifies the branch", () => {
    for (const ref of ["moyera-editorial", "refs/heads/moyera-editorial"]) decision(0, "main", ref);
    decision(0, "moyera-editorial", "feature");
  });

  it("proceeds for clean main, release, other PRs, and unset refs", () => {
    decision(1, "main");
    decision(1, "release");
    decision(1, "release", "feature/update");
    decision(1);
  });

  it("skips hosted builds when essential branch metadata is missing", () => {
    decision(0, undefined, undefined, { NETLIFY: "true" });
    decision(0, "pull/123/head", undefined, { PULL_REQUEST: "true" });
    decision(0, "pull/123/head", undefined, { CONTEXT: "deploy-preview" });
    decision(1, "main", undefined, { NETLIFY: "true", CONTEXT: "production" });
    decision(1, "pull/123/head", "feature/update", { NETLIFY: "true", CONTEXT: "deploy-preview" });
  });

  it("skips private homepage and flagship changes until published", () => {
    mkdirSync(join(fixture, "content/editorial"));
    for (const name of ["flagship-programmes.json", "cms-home.json"]) {
      const live = join(fixture, "content", name);
      const editor = join(fixture, "content/editorial", name);
      writeFileSync(live, '{"value":"original"}');
      writeFileSync(editor, '{"value":"original"}');
      decision(1, "release");
      writeFileSync(editor, '{"value":"private draft"}');
      decision(0, "release");
      rmSync(editor);
      decision(0, "release");
      rmSync(live);
    }
  });

  it("does not match unrelated branch-name substrings", () => {
    for (const ref of ["moyera-editorial-fix", "feature/moyera-editorial", "refs/heads/feature/moyera-editorial", "Moyera-editorial"]) {
      decision(1, ref, "main");
      decision(1, "main", ref);
    }
  });

  it("proceeds when all private directories contain only empty regular .gitkeep files", () => {
    for (const dir of privateDirs) writeFileSync(join(fixture, dir, ".gitkeep"), "");
    decision(1, "release");
  });

  it("proceeds when the private directories or content directory are missing", () => {
    for (const dir of privateDirs) rmSync(join(fixture, dir), { recursive: true });
    decision(1, "main");
    rmSync(join(fixture, "content"), { recursive: true });
    decision(1, "release");
  });

  it("skips accidental drafts in any private directory without logging their names or content", () => {
    for (const dir of privateDirs) {
      writeFileSync(join(fixture, dir, ".gitkeep"), "");
      for (const filename of ["private draft with spaces.json", ".hidden", "line\nbreak", ".gitkeep.bak"]) {
        const draft = join(fixture, dir, filename);
        writeFileSync(draft, "SECRET DRAFT CONTENT");
        decision(0, "release");
        rmSync(draft);
      }
    }
  });

  it("skips a nested directory or nested draft in every private directory", () => {
    for (const dir of privateDirs) {
      const nested = join(fixture, dir, "private folder");
      mkdirSync(nested);
      decision(0, "release");
      writeFileSync(join(nested, "SECRET PRIVATE NAME"), "SECRET DRAFT CONTENT");
      decision(0, "release");
      rmSync(nested, { recursive: true });
    }
  });

  it("skips private directory and content-parent symlinks and non-directory paths", () => {
    for (const dir of privateDirs) {
      const target = join(fixture, dir);
      rmSync(target, { recursive: true });
      symlinkSync(join(fixture, "missing"), target);
      decision(0, "release");
      rmSync(target);
      symlinkSync(join(fixture, "scripts"), target);
      decision(0, "release");
      rmSync(target);
      writeFileSync(target, "SECRET");
      decision(0, "release");
      rmSync(target);
      mkdirSync(target);
    }
    const content = join(fixture, "content");
    rmSync(content, { recursive: true });
    symlinkSync(join(fixture, "missing"), content);
    decision(0, "release");
  });

  it("skips a nonempty .gitkeep in every private directory", () => {
    for (const dir of privateDirs) {
      const keep = join(fixture, dir, ".gitkeep");
      writeFileSync(keep, "SECRET DRAFT CONTENT");
      decision(0, "release");
      writeFileSync(keep, "");
      decision(1, "release");
      rmSync(keep);
    }
  });

  it("skips .gitkeep symlinks and directories in every private directory", () => {
    const empty = join(fixture, "empty"); writeFileSync(empty, "");
    for (const dir of privateDirs) {
      const keep = join(fixture, dir, ".gitkeep");
      symlinkSync(empty, keep);
      decision(0, "release");
      rmSync(keep);
      symlinkSync(join(fixture, "missing"), keep);
      decision(0, "release");
      rmSync(keep);
      mkdirSync(keep);
      decision(0, "release");
      rmSync(keep, { recursive: true });
    }
  });

  it.skipIf(process.getuid?.() === 0)("skips unreadable or untraversable private directories", () => {
    for (const dir of privateDirs) {
      const directory = join(fixture, dir);
      try {
        for (const mode of [0o000, 0o444]) { chmodSync(directory, mode); decision(0, "release"); }
      } finally { chmodSync(directory, 0o755); }
    }
  });

  it("skips silently if find fails, without pipeline status masking", () => {
    const bin = join(fixture, "bin");
    mkdirSync(bin);
    const find = join(bin, "find");
    writeFileSync(find, "#!/bin/sh\nprintf 'SECRET PRIVATE NAME\\n' >&2\nexit 7\n", { mode: 0o755 });
    decision(0, "release", undefined, { PATH: `${bin}:${process.env.PATH ?? "/usr/bin:/bin"}` });
  });

  it("captures find output instead of logging private names", () => {
    const bin = join(fixture, "bin");
    mkdirSync(bin);
    const find = join(bin, "find");
    writeFileSync(find, "#!/bin/sh\nprintf 'SECRET PRIVATE NAME\\n'\nexit 0\n", { mode: 0o755 });
    decision(0, "release", undefined, { PATH: `${bin}:${process.env.PATH ?? "/usr/bin:/bin"}` });
  });
});
