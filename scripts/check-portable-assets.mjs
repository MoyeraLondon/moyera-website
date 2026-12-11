import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

// The Manus preview resolves /manus-storage itself; independent hosting serves
// the identical files from public/manus-storage at the same browser URLs.
const roots = ["app", "components", "content", "lib", "public"];
const sourceExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".css", ".json", ".html", ".svg"]);
const references = new Map();

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      // Asset copies are not source code; avoid scanning nested asset content.
      if (file === path.join("public", "manus-storage")) continue;
      await walk(file);
    } else if (entry.isFile() && sourceExtensions.has(path.extname(file))) {
      const text = await readFile(file, "utf8");
      for (const match of text.matchAll(/\/manus-storage\/[A-Za-z0-9_./-]+/g)) {
        const ref = match[0];
        if (!references.has(ref)) references.set(ref, []);
        references.get(ref).push(file);
      }
    }
  }
}

for (const root of roots) await walk(root);
let missing = 0;
for (const [ref, sources] of [...references].sort()) {
  // Reject traversal rather than checking outside public/.
  const parts = ref.split("/");
  if (parts.includes("..") || parts.includes(".")) {
    console.error(`Unsafe asset path: ${ref} (${sources.join(", ")})`);
    missing++;
    continue;
  }
  const local = path.join("public", ref.slice(1));
  const info = await stat(local).catch(() => null);
  if (!info?.isFile() || info.size === 0) {
    console.error(`Missing or empty: ${local} (referenced by ${sources.join(", ")})`);
    missing++;
  }
}
if (missing) {
  console.error(`${missing} portable asset(s) need to be copied before deploying.`);
  process.exitCode = 1;
} else {
  console.log(`Portable assets: ${references.size} referenced files are present.`);
}
