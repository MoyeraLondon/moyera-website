import { execFileSync } from "node:child_process";
import { constants } from "node:fs";
import { access, appendFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fromMarkdown } from "mdast-util-from-markdown";
import { editorialInsight, publishedInsight, insightSlugPattern, insightImagePattern } from "../lib/insight-contract.mjs";
import { reservedInsightSlugs } from "../lib/insight-reserved.mjs";

const branch = "moyera-editorial";
const maxImageBytes = 10_000_000;
const maxJsonBytes = 500_000;
const imageName = /^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:jpg|jpeg|png|webp|avif)$/i;
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 2_000_000 }).trim();
const fail = message => { throw new Error(message); };

function parseJson(text, description) {
  try { return JSON.parse(text); }
  catch { fail(`${description} is not valid JSON.`); }
}

function checkImage(bytes, name) {
  const ext = name.split(".").pop().toLowerCase();
  const valid = (ext === "png" && bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) ||
    ((ext === "jpg" || ext === "jpeg") && bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) ||
    (ext === "webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") ||
    (ext === "avif" && bytes.toString("ascii", 4, 8) === "ftyp" && /avif|avis/.test(bytes.toString("ascii", 8, Math.min(bytes.length, 40))));
  if (!valid || bytes.length > maxImageBytes) fail("Invalid or oversized image.");
}

function markdownImages(body) {
  const nodes = [];
  function visit(node) { nodes.push(node); for (const child of node.children || []) visit(child); }
  visit(fromMarkdown(body));
  const definitions = new Map();
  // CommonMark uses the first definition for a given normalized identifier.
  for (const node of nodes.filter(n => n.type === "definition")) {
    const id = node.identifier.toLowerCase();
    if (!definitions.has(id)) definitions.set(id, node.url);
  }
  return nodes.filter(n => n.type === "image" || n.type === "imageReference").map(node => {
    const url = node.type === "image" ? node.url : definitions.get(node.identifier.toLowerCase());
    if (typeof url !== "string" || !insightImagePattern.test(url)) fail("Article images must use the private Insights media picker.");
    return url;
  });
}

function readBlob(commit, path, limit, expectedSha) {
  // No symlinks, trees, submodules, or pathspec expansion: only the selected regular file.
  const entry = git("ls-tree", "--full-tree", commit, "--", path);
  const match = /^(100644|100755) blob ([0-9a-f]{40,64})\t([^\n]+)$/.exec(entry);
  if (!match || match[3] !== path) fail("The selected editorial file is missing or is not a regular Git blob.");
  // Verify the saved entry before downloading or parsing it. The CMS SHA is a
  // blob ID, not a commit ID; its content field can be stale after a save.
  if (expectedSha && match[2] !== expectedSha) fail("The selected article changed on the editorial branch. Reload the saved article in Pages CMS and try again.");
  const size = Number(git("cat-file", "-s", match[2]));
  if (!Number.isSafeInteger(size) || size < 1 || size > limit) fail("The selected editorial file is empty or too large.");
  return execFileSync("git", ["cat-file", "blob", match[2]], { maxBuffer: limit + 1024 });
}

async function regularDirectory(path) {
  await mkdir(path, { recursive: true });
  const item = await lstat(path);
  if (!item.isDirectory() || item.isSymbolicLink()) fail("Unsafe production output directory.");
}
async function existingRegularFile(path) {
  try {
    const item = await lstat(path);
    if (!item.isFile() || item.isSymbolicLink()) fail("Unsafe production output file.");
    return await readFile(path);
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
}
async function ensurePrivateDirectoriesEmpty() {
  // Handle filesystem errors with a fixed message rather than private paths.
  try {
    let content;
    try { content = await lstat("content"); }
    catch (error) { if (error.code === "ENOENT") return; throw error; }
    if (!content.isDirectory() || content.isSymbolicLink()) throw new Error();
    await access("content", constants.R_OK | constants.X_OK);
    for (const path of ["content/insights-editorial", "content/insights-private-media", "content/flagship-private-media"]) {
      let dir;
      try { dir = await lstat(path); }
      catch (error) { if (error.code === "ENOENT") continue; throw error; }
      if (!dir.isDirectory() || dir.isSymbolicLink()) throw new Error();
      await access(path, constants.R_OK | constants.X_OK);
      const entries = await readdir(path);
      if (entries.length === 0) continue;
      if (entries.length !== 1 || entries[0] !== ".gitkeep") throw new Error();
      const keep = await lstat(`${path}/.gitkeep`);
      if (!keep.isFile() || keep.isSymbolicLink() || keep.size !== 0) throw new Error();
    }
  } catch {
    fail("Private files are present in the production checkout or a private directory is unsafe.");
  }
}

async function main() {
  const raw = process.env.CMS_PAYLOAD || "";
  const repo = process.env.GITHUB_REPOSITORY || "";
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) fail("Invalid GitHub repository context.");
  if (process.env.GITHUB_EVENT_NAME !== "workflow_dispatch" || process.env.GITHUB_REF !== "refs/heads/main") fail("Dispatch the preview workflow on main.");
  const event = parseJson(await readFile(process.env.GITHUB_EVENT_PATH, "utf8"), "GitHub event");
  if (event.repository?.private !== true || typeof event.repository?.full_name !== "string" || event.repository.full_name.toLowerCase() !== repo.toLowerCase()) fail("Previews require the matching private GitHub repository.");
  if (event.inputs?.payload !== raw) fail("The dispatch input does not match the GitHub event.");
  const payload = parseJson(raw, "Pages CMS payload");
  if (payload.source !== "pages-cms" || typeof payload.repository?.owner !== "string" || typeof payload.repository?.repo !== "string" || `${payload.repository.owner}/${payload.repository.repo}`.toLowerCase() !== repo.toLowerCase() || payload.repository.ref !== branch) fail("Invalid Pages CMS source or editorial repository context.");
  if (payload.repository.workflowRef !== undefined && payload.repository.workflowRef !== "main") fail("The workflow must be dispatched on main.");
  if (payload.action?.name !== "preview-insight") fail("Invalid preview action.");
  const path = payload.context?.path;
  const match = typeof path === "string" && /^content\/insights-editorial\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(path);
  if (payload.context?.type !== "entry" || payload.context?.name !== "insights" || !match || !insightSlugPattern.test(match[1])) fail("Invalid Insights article context.");
  const slug = match[1];
  // GitHub's Pages CMS entry payload supplies the full SHA-1 of the saved file.
  // repository.sha is the workflow-ref commit and must not be used here.
  const selectedSha = payload.context?.data?.sha;
  if (typeof selectedSha !== "string" || !/^[0-9a-f]{40}$/.test(selectedSha)) fail("A valid saved article blob SHA is required. Reload the article in Pages CMS and try again.");
  if (!/^[0-9a-f]{40,64}$/.test(process.env.GITHUB_SHA || "") || git("rev-parse", "HEAD") !== process.env.GITHUB_SHA) fail("The checkout is not the dispatched main commit.");
  if (git("status", "--porcelain", "--untracked-files=all")) fail("The production checkout must be clean.");
  await ensurePrivateDirectoriesEmpty();
  const originalArticles = JSON.parse(await readFile("content/articles.json", "utf8"));
  if (reservedInsightSlugs(originalArticles).has(slug)) fail("The article slug is reserved by existing website content.");

  // GitHub supports blobless shallow fetches. Git lazily retrieves each selected
  // blob by object ID; unrelated draft and media blobs are not checked out.
  git("fetch", "--no-tags", "--depth=1", "--filter=blob:none", "origin", `+refs/heads/${branch}:refs/remotes/origin/${branch}`);
  // Resolve the branch once, then require the selected saved blob in that tree.
  // Every image is taken from this same immutable commit even if the ref moves.
  const commit = git("rev-parse", `refs/remotes/origin/${branch}^{commit}`);
  const sourceRecord = parseJson(readBlob(commit, path, maxJsonBytes, selectedSha).toString("utf8"), "Selected article");
  let record;
  try { record = editorialInsight.parse(sourceRecord); }
  catch { fail("The selected article does not match the editorial contract."); }
  const urls = [...new Set([record.featuredImage, ...markdownImages(record.body)])];
  if (urls.length > 50) fail("A preview may contain at most 50 distinct images.");
  let totalBytes = 0;
  const images = [];
  for (const url of urls) {
    if (!insightImagePattern.test(url) || !url.startsWith("/images/insights/")) fail("Invalid image path.");
    const name = url.slice("/images/insights/".length);
    if (!imageName.test(name)) fail("Invalid image filename.");
    const bytes = readBlob(commit, `content/insights-private-media/${name}`, maxImageBytes);
    checkImage(bytes, name);
    totalBytes += bytes.length;
    if (totalBytes > 100_000_000) fail("Selected preview images exceed the 100 MB total limit.");
    const previous = await existingRegularFile(`public/images/insights/${name}`);
    if (previous && !previous.equals(bytes)) fail("An image with that filename already exists; upload a new image instead.");
    images.push({ name, bytes });
  }
  const { status, ...article } = record;
  const published = publishedInsight.parse({ ...article, published: true });
  for (const dir of ["content", "content/insights-published", "public", "public/images", "public/images/insights"]) await regularDirectory(dir);
  const destination = `content/insights-published/${slug}.json`;
  await existingRegularFile(destination);
  for (const { name, bytes } of images) await writeFile(`public/images/insights/${name}`, bytes);
  await writeFile(destination, `${JSON.stringify(published, null, 2)}\n`);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `slug=${slug}\n`);
  console.log("Selected article and its referenced images prepared in this temporary checkout only.");
}

main().catch(error => { console.error(`Preview preparation failed: ${error.message}`); process.exitCode = 1; });
