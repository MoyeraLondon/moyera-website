import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const workflows = join(process.cwd(), ".github/workflows");
const editorial = readFileSync(join(workflows, "moyera-editorial.yml"), "utf8");

describe("temporarily disabled CMS publishing", () => {
  it("skips the only publishing job on every dispatch and grants no write access", () => {
    const permissions = editorial.match(/^permissions:\s*\n([\s\S]*?)(?=^[a-z][\w-]*:)/m)?.[1] ?? "";
    expect(permissions).toMatch(/^  contents: read\s*$/m);
    expect(permissions).not.toMatch(/\bwrite(?:-all)?\b/);

    const jobs = editorial.split(/^jobs:\s*$/m)[1] ?? "";
    expect([...jobs.matchAll(/^  ([\w-]+):\s*$/gm)].map(match => match[1])).toEqual(["publish"]);
    expect(jobs).toMatch(/^  publish:\s*\n(?:    #[^\n]*\n)*    if: \$\{\{ false \}\}\s*$/m);
    expect(jobs).not.toMatch(/^    permissions:/m);
  });

  it("does not invoke the editorial publisher from another GitHub workflow", () => {
    for (const name of readdirSync(workflows).filter(name => /\.ya?ml$/.test(name))) {
      if (name === "moyera-editorial.yml") continue;
      expect(readFileSync(join(workflows, name), "utf8"), name).not.toContain("scripts/publish-editorial.mjs");
    }
  });
});
