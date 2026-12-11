import { constants } from "node:fs";
import { readdir, readFile, access, lstat } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fromMarkdown } from "mdast-util-from-markdown";
import { z } from "zod";
import { insightImagePattern, insightSlugPattern, publishedInsight } from "../lib/insight-contract.mjs";
import { reservedInsightSlugs } from "../lib/insight-reserved.mjs";
import { validateEditorialImageFile } from "../lib/editorial-image-validation.mjs";

async function list(folder) {
  try { return await readdir(folder, { withFileTypes: true }); }
  catch (e) { if (e.code === "ENOENT") return []; throw e; }
}
const root = process.cwd();
const publicRoot = path.resolve(root, "public");
const validatedImages = new Set();
async function validatePublicImage(image) {
  const fullPath = path.resolve(publicRoot, `.${image}`);
  const relative = path.relative(publicRoot, fullPath);
  if (!relative || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error(`Unsafe public image path: ${image}`);
  if (validatedImages.has(fullPath)) return;
  // The helper safely opens the leaf; reject symlinked parent directories too.
  let current = publicRoot;
  const publicDirectory = await lstat(current);
  if (!publicDirectory.isDirectory() || publicDirectory.isSymbolicLink()) throw new Error(`Unsafe public image path: ${image}`);
  const parts = relative.split(path.sep);
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const entry = await lstat(current);
    if (entry.isSymbolicLink() || (index === parts.length - 1 ? !entry.isFile() : !entry.isDirectory())) throw new Error(`Unsafe public image path: ${image}`);
  }
  await validateEditorialImageFile(fullPath, image);
  validatedImages.add(fullPath);
}
async function checkPrivateDirectories() {
  // Report a fixed message: never expose private entry names or file contents.
  try {
    let content;
    try { content = await lstat("content"); }
    catch (error) { if (error.code === "ENOENT") return; throw error; }
    if (!content.isDirectory() || content.isSymbolicLink()) throw new Error();
    await access("content", constants.R_OK | constants.X_OK);
    for (const directory of ["content/insights-editorial", "content/insights-private-media", "content/flagship-private-media"]) {
      let dir;
      try { dir = await lstat(directory); }
      catch (error) { if (error.code === "ENOENT") continue; throw error; }
      if (!dir.isDirectory() || dir.isSymbolicLink()) throw new Error();
      await access(directory, constants.R_OK | constants.X_OK);
      const entries = await readdir(directory);
      if (entries.length === 0) continue;
      if (entries.length !== 1 || entries[0] !== ".gitkeep") throw new Error();
      const keep = await lstat(path.join(directory, ".gitkeep"));
      if (!keep.isFile() || keep.isSymbolicLink() || keep.size !== 0) throw new Error();
    }
  } catch {
    throw new Error("Private editorial content or an unsafe private directory is present. Never deploy the editorial branch.");
  }
}
await checkPrivateDirectories();
for (const name of ["flagship-programmes.json", "cms-home.json"]) {
  const live = JSON.parse(await readFile(`content/${name}`, "utf8"));
  const baseline = JSON.parse(await readFile(`content/editorial/${name}`, "utf8"));
  if (!isDeepStrictEqual(live, baseline)) throw new Error(`The editorial-only ${name} differs from production. Publish from the private editorial branch instead.`);
}
const text = max => z.string().max(max).refine(value => value.trim().length > 0);
const home = z.object({
  heroLine: text(180), heroEmphasis: text(180), heroSummary: text(500),
  identityTagline: text(180), introTitle: text(180), introEmphasis: text(180),
  introLead: text(500), introBody: text(1000), closingLead: text(180),
  closingEmphasis: text(180), closingText: text(500), closingLabel: text(180),
}).strict();
home.parse(JSON.parse(await readFile("content/cms-home.json", "utf8")));
const programme = z.object({ id: text(60), title: text(120), duration: text(60), promise: text(350), image: text(300), focal: text(50), challenge: text(1000), benefits: z.array(text(200)).min(1).max(6) }).strict();
const programmes = z.array(programme).length(4).parse(JSON.parse(await readFile("content/flagship-programmes.json", "utf8")));
const ids = ["digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review"];
// This one existing public asset is trusted; other /images paths remain restricted.
const trustedFlagshipImage = "/images/moyera-london-project-implementation-change-adoption.webp";
if (programmes.some((p, i) => p.id !== ids[i])) throw new Error("Flagship programme IDs and order must be preserved.");
for (const p of programmes) {
  if (p.image !== trustedFlagshipImage && !/^\/(?:manus-storage|images\/flagship)\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:jpg|jpeg|png|webp|avif)$/i.test(p.image)) throw new Error(`Invalid flagship image for ${p.id}`);
  if (p.image === trustedFlagshipImage && !(await lstat(path.join(root, "public", p.image))).isFile()) throw new Error(`Invalid flagship image for ${p.id}`);
  await access(path.join(root, "public", p.image));
  // Decode only images actually referenced by these records, not the other
  // legacy assets in public/manus-storage.
  await validatePublicImage(p.image);
}
const old = JSON.parse(await readFile("content/articles.json", "utf8"));
const reserved = reservedInsightSlugs(old);
const files = await list("content/insights-published");
for (const f of files) {
  if (f.name === ".gitkeep") continue;
  if (!f.isFile() || !f.name.endsWith(".json") || !insightSlugPattern.test(f.name.slice(0, -5))) throw new Error(`Invalid published Insights file: ${f.name}`);
  const slug = f.name.slice(0, -5);
  if (reserved.has(slug)) throw new Error(`Duplicate or reserved Insights URL: ${slug}`);
  reserved.add(slug);
  const a = publishedInsight.parse(JSON.parse(await readFile(`content/insights-published/${f.name}`, "utf8")));
  const nodes = [];
  function visit(node) { nodes.push(node); for (const c of node.children || []) visit(c); }
  visit(fromMarkdown(a.body));
  const defs = new Map();
  // CommonMark uses the first definition for a given normalized identifier.
  for (const node of nodes.filter(n => n.type === "definition")) {
    const id = node.identifier.toLowerCase();
    if (!defs.has(id)) defs.set(id, node.url);
  }
  const images = [a.featuredImage, ...nodes.filter(n => n.type === "image" || n.type === "imageReference").map(n => n.type === "image" ? n.url : defs.get(n.identifier.toLowerCase()))];
  for (const image of images) {
    if (typeof image !== "string" || !insightImagePattern.test(image)) throw new Error(`Invalid Insights image in ${f.name}`);
    await access(path.join(root, "public", image));
    await validatePublicImage(image);
  }
}
console.log(`Editorial safety: 4 flagship programmes and ${files.filter(f => f.name.endsWith('.json')).length} published articles validated; private drafts excluded.`);
