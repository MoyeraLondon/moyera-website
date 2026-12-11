import { execFileSync, spawnSync } from "node:child_process";
import { access, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fromMarkdown } from "mdast-util-from-markdown";
import { z } from "zod";
import { editorialInsight, insightSlugPattern, insightImagePattern } from "../lib/insight-contract.mjs";
import { reservedInsightSlugs } from "../lib/insight-reserved.mjs";
import { validateEditorialImage } from "../lib/editorial-image-validation.mjs";

const editorialBranch = "moyera-editorial";
const flagshipPath = "content/editorial/flagship-programmes.json";
const homepagePath = "content/editorial/cms-home.json";
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 2_000_000 }).trim();
const imageName = /^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:jpg|jpeg|png|webp|avif)$/i;
const flagshipIds = ["digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review"];
// This one existing public asset is trusted; CMS uploads still use private media.
const trustedFlagshipImage = "/images/moyera-london-project-implementation-change-adoption.webp";
// Preserve saved string values exactly so a published value can be found in
// editorial history on the next promotion; JSON formatting is normalized.
const homeText = max => z.string().max(max).refine(value => value.trim().length > 0);
const flagshipRecord = z.object({ id: homeText(60), title: homeText(120), duration: homeText(60), promise: homeText(350), image: homeText(300), focal: homeText(50), challenge: homeText(1000), benefits: z.array(homeText(200)).min(1).max(6) }).strict();
const homepageRecord = z.object({
  heroLine: homeText(180), heroEmphasis: homeText(180), heroSummary: homeText(500),
  identityTagline: homeText(180), introTitle: homeText(180), introEmphasis: homeText(180),
  introLead: homeText(500), introBody: homeText(1000), closingLead: homeText(180),
  closingEmphasis: homeText(180), closingText: homeText(500), closingLabel: homeText(180),
}).strict();

function requirePrivateRepository(repo) {
  if (!process.env.GH_TOKEN) throw new Error("The GitHub Actions token is required to verify repository privacy.");
  let result;
  try {
    // Never print the response, error output, or token. Fail closed on API errors.
    result = execFileSync("gh", ["api", `repos/${repo}`, "--jq", '.private == true and .visibility == "private"'], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch {
    throw new Error("Could not verify repository privacy via the GitHub API.");
  }
  if (result !== "true") throw new Error("Editorial publishing requires a private repository.");
}

function blobId(commit, path, expectedSha) {
  // Match the exact, regular file; never follow Git symlinks or pathspec aliases.
  const entry = git("ls-tree", "--full-tree", commit, "--", path);
  const match = /^(100644|100755) blob ([0-9a-f]{40})\t([^\n]+)$/.exec(entry);
  if (!match || match[3] !== path) throw new Error("The selected editorial file is missing or is not a regular Git blob.");
  if (expectedSha && match[2] !== expectedSha) throw new Error("The selected saved file changed on the editorial branch. Reload it in Pages CMS and try again.");
  return match[2];
}

function readBlob(commit, path, limit, expectedSha) {
  const id = blobId(commit, path, expectedSha);
  const size = Number(git("cat-file", "-s", id));
  if (!Number.isSafeInteger(size) || size < 1 || size > limit) throw new Error("An editorial file is empty or too large.");
  return execFileSync("git", ["cat-file", "blob", id], { maxBuffer: limit + 1024 });
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

function requireBaselineInHistory(commit, path, baseline) {
  let wanted;
  try { wanted = canonical(JSON.parse(baseline.toString("utf8"))); }
  catch { throw new Error("The published baseline is invalid JSON. Refresh and reconcile before publishing."); }
  // The initial fetch is shallow and bounded to 10,000 commits. The explicit
  // snapshot is included even if its last path change predates that boundary.
  let commits;
  try {
    const log = git("rev-list", "--max-count=200", commit, "--", path);
    commits = [...new Set([commit, ...log.split("\n").filter(Boolean)])];
    for (const revision of commits) {
      if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error("Invalid history");
      const entry = git("ls-tree", "--full-tree", revision, "--", path);
      const match = /^(100644|100755) blob ([0-9a-f]{40})\t([^\n]+)$/.exec(entry);
      if (!match || match[3] !== path) continue; // file absent or not regular at this revision
      const size = Number(git("cat-file", "-s", match[2]));
      if (!Number.isSafeInteger(size) || size < 1 || size > 500_000) continue;
      const bytes = execFileSync("git", ["cat-file", "blob", match[2]], { maxBuffer: 501_024 });
      let candidate;
      try { candidate = canonical(JSON.parse(bytes.toString("utf8"))); } catch { continue; }
      if (candidate === wanted) return;
    }
  } catch {
    throw new Error("Could not verify editorial history. Refresh and reconcile before publishing.");
  }
  throw new Error("The current published baseline is not in the available editorial history. Refresh and reconcile before publishing.");
}

async function directory(path) {
  // Validate each component before traversing it, including existing parents.
  let current = "";
  for (const part of path.split("/")) {
    current = current ? `${current}/${part}` : part;
    try { await mkdir(current); } catch (error) { if (error.code !== "EEXIST") throw error; }
    const item = await lstat(current);
    if (!item.isDirectory() || item.isSymbolicLink()) throw new Error("Unsafe production output directory.");
  }
}

async function existing(path) {
  try {
    const item = await lstat(path);
    if (!item.isFile() || item.isSymbolicLink()) throw new Error("Unsafe production output file.");
    return await readFile(path);
  } catch (error) { if (error.code === "ENOENT") return undefined; throw error; }
}

function markdownImages(body) {
  const tree = fromMarkdown(body); const nodes = [];
  function visit(node) { nodes.push(node); for (const child of node.children || []) visit(child); }
  visit(tree);
  const definitions = new Map();
  // CommonMark resolves duplicate definitions to the first definition.
  for (const node of nodes.filter(n => n.type === "definition")) {
    const id = node.identifier.toLowerCase();
    if (!definitions.has(id)) definitions.set(id, node.url);
  }
  return nodes.filter(n => n.type === "image" || n.type === "imageReference").map(n => {
    const url = n.type === "image" ? n.url : definitions.get(n.identifier.toLowerCase());
    if (typeof url !== "string" || !insightImagePattern.test(url)) throw new Error("Article images must be uploaded through the Insights media picker.");
    return url;
  });
}

function treeEntry(commit, path) {
  const entry = git("ls-tree", "--full-tree", commit, "--", path);
  if (!entry) return undefined;
  const match = /^(100644|100755) blob ([0-9a-f]{40})\t([^\n]+)$/.exec(entry);
  if (!match || match[3] !== path) throw new Error("An article or its image is not a regular Git file. Reconcile the production conflict.");
  return `${match[1]} ${match[2]}`;
}

function lastArticleChange(revision, destination) {
  return git("log", "--first-parent", "-1", "--format=%H", revision, "--", destination);
}

function publicationMetadata(revision, slug, action) {
  const message = git("show", "-s", "--format=%B", revision);
  const prefix = action === "publish" ? "Publish" : "Unpublish";
  const match = new RegExp(`^${prefix} Insights article ${slug}\\n\\nEditorial-source-commit: ([0-9a-f]{40})\\nEditorial-source-blob: ([0-9a-f]{40})\\nEditorial-main-parent: ([0-9a-f]{40})$`).exec(message);
  if (!match) throw new Error("The article has a main-branch change without publication provenance. Reconcile the production conflict.");
  if (git("show", "-s", "--format=%P", revision) !== match[3]) throw new Error("The article's publication provenance does not match its main parent. Reconcile the production conflict.");
  return { commit: match[1], blob: match[2] };
}

function verifySource(metadata, editorialCommit, selectedPath) {
  const ancestor = spawnSync("git", ["merge-base", "--is-ancestor", metadata.commit, editorialCommit], { stdio: "ignore" });
  if (ancestor.status !== 0) throw new Error("The article's publication provenance is missing from the available editorial history. Reconcile before publishing.");
  blobId(metadata.commit, selectedPath, metadata.blob);
}

async function requireCompleteMainHistory() {
  // A missing path at a shallow boundary is not proof of a first publication.
  // Fail closed rather than confusing a prior deletion with a new article.
  let shallow;
  try { shallow = await readFile(git("rev-parse", "--git-path", "shallow"), "utf8"); }
  catch (error) { if (error.code === "ENOENT") return; throw error; }
  const boundaries = new Set(shallow.split("\n").filter(Boolean));
  const mainHistory = git("rev-list", "--first-parent", "HEAD").split("\n");
  if (mainHistory.some(revision => boundaries.has(revision))) throw new Error("Main history is incomplete; cannot establish article publication provenance. Reconcile before publishing.");
}

async function verifyPublishedArticle(revision, publication, editorialCommit, selectedPath, destination, slug, checkWorktree) {
  const metadata = publicationMetadata(publication, slug, "publish");
  verifySource(metadata, editorialCommit, selectedPath);
  let record;
  try { record = editorialInsight.parse(JSON.parse(readBlob(metadata.commit, selectedPath, 500_000, metadata.blob).toString("utf8"))); }
  catch { throw new Error("The article's publication provenance cannot be verified. Reconcile before publishing."); }
  if (record.status !== "published") throw new Error("The article's publication provenance is not a published editorial record.");
  const { status, ...article } = record;
  const expected = Buffer.from(JSON.stringify({ ...article, published: true }, null, 2) + "\n");
  const publishedEntry = treeEntry(publication, destination);
  if (!publishedEntry || !readBlob(publication, destination, 500_000).equals(expected)) throw new Error("The article's publication provenance does not match the published article. Reconcile before publishing.");
  if (treeEntry(revision, destination) !== publishedEntry || (checkWorktree && !(await existing(destination))?.equals(expected))) throw new Error("The live article differs from its published baseline. Reconcile the production conflict.");

  const urls = [...new Set([record.featuredImage, ...markdownImages(record.body)])];
  if (urls.length > 50) throw new Error("The article's publication provenance contains too many images.");
  let total = 0;
  for (const url of urls) {
    const name = url.slice("/images/insights/".length);
    if (!insightImagePattern.test(url) || !imageName.test(name)) throw new Error("The article's publication provenance contains an invalid image path.");
    const path = `public${url}`;
    const source = readBlob(metadata.commit, `content/insights-private-media/${name}`, 10_000_000);
    await validateEditorialImage(source, name);
    total += source.length;
    if (total > 100_000_000) throw new Error("The article's publication provenance exceeds the image size limit.");
    const entry = treeEntry(publication, path);
    if (!entry || !readBlob(publication, path, 10_000_000).equals(source)) throw new Error("The article's image publication provenance is missing or does not match. Reconcile before publishing.");
    if (treeEntry(revision, path) !== entry || (checkWorktree && !(await existing(path))?.equals(source))) throw new Error("A live article image differs from its published baseline. Reconcile the production conflict.");
  }
}

async function articleBaseline(editorialCommit, selectedPath, destination, slug) {
  await requireCompleteMainHistory();
  const latest = lastArticleChange("HEAD", destination);
  const live = await existing(destination);
  if (!latest) {
    if (live || treeEntry("HEAD", destination)) throw new Error("The article has no publication provenance. Reconcile before publishing.");
    return "new";
  }
  const message = git("show", "-s", "--format=%s", latest);
  if (message === `Publish Insights article ${slug}`) {
    await verifyPublishedArticle("HEAD", latest, editorialCommit, selectedPath, destination, slug, true);
    return "published";
  }
  if (message === `Unpublish Insights article ${slug}`) {
    const metadata = publicationMetadata(latest, slug, "unpublish");
    verifySource(metadata, editorialCommit, selectedPath);
    if (live || treeEntry("HEAD", destination) || treeEntry(latest, destination)) throw new Error("The live article differs from its unpublished baseline. Reconcile the production conflict.");
    // Verify the state actually removed, not merely a deletion-shaped commit.
    const parent = git("rev-parse", `${latest}^1`);
    const previous = lastArticleChange(parent, destination);
    if (!previous) throw new Error("The removed article has no publication provenance. Reconcile before publishing.");
    await verifyPublishedArticle(parent, previous, editorialCommit, selectedPath, destination, slug, false);
    return "unpublished";
  }
  throw new Error("The article has a main-branch change without publication provenance. Reconcile the production conflict.");
}

async function copyImages(commit, urls, kind) {
  const privateDir = kind === "insights" ? "content/insights-private-media" : "content/flagship-private-media";
  const prefix = `/images/${kind}/`;
  const unique = [...new Set(urls)];
  if (unique.length > 50) throw new Error("A publication may contain at most 50 distinct images.");
  const images = []; let total = 0;
  await directory(`public/images/${kind}`);
  for (const url of unique) {
    if (!url.startsWith(prefix)) throw new Error(`Invalid ${kind} image path.`);
    const name = url.slice(prefix.length);
    if (!imageName.test(name)) throw new Error("Invalid image filename.");
    const dest = `public/images/${kind}/${name}`;
    const fromEditor = readBlob(commit, `${privateDir}/${name}`, 10_000_000);
    await validateEditorialImage(fromEditor, name);
    total += fromEditor.length;
    if (total > 100_000_000) throw new Error("Selected images exceed the 100 MB total limit.");
    const previous = await existing(dest);
    if (previous && !previous.equals(fromEditor)) throw new Error("An image with that filename already exists; upload a new image instead.");
    if (!previous) images.push({ dest, fromEditor });
  }
  for (const image of images) await writeFile(image.dest, image.fromEditor, { flag: "wx" });
  return images.map(image => image.dest);
}

async function unpublishImages(destination, reservedArticles) {
  // Only files actually referenced by the removed article are candidates.
  // When its old JSON is damaged, unpublish still succeeds but keeps its media.
  let removed;
  try { removed = JSON.parse((await existing(destination)).toString("utf8")); }
  catch { console.warn("Could not inspect the removed article's images; retaining them."); return; }
  let candidates;
  try {
    if (typeof removed.featuredImage !== "string" || !insightImagePattern.test(removed.featuredImage) || typeof removed.body !== "string") throw new Error("Invalid references");
    candidates = new Set([removed.featuredImage, ...markdownImages(removed.body)]);
  } catch { console.warn("Could not safely inspect the removed article's images; retaining them."); return; }

  // Do not delete anything if any remaining article cannot be inspected.
  const remaining = new Set();
  const otherText = [];
  try {
    for (const entry of await readdir("content/insights-published", { withFileTypes: true })) {
      if (entry.name === ".gitkeep" || `content/insights-published/${entry.name}` === destination) continue;
      if (!entry.isFile() || !/^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(entry.name)) throw new Error("Unsafe published article");
      const bytes = await existing(`content/insights-published/${entry.name}`);
      const record = JSON.parse(bytes.toString("utf8"));
      if (typeof record.featuredImage !== "string" || !insightImagePattern.test(record.featuredImage) || typeof record.body !== "string") throw new Error("Invalid references");
      remaining.add(record.featuredImage);
      for (const url of markdownImages(record.body)) remaining.add(url);
      // Conservative: keep an image mentioned anywhere else in an article.
      otherText.push(bytes.toString("utf8"));
    }
    // Older live articles have a different structure; conservatively keep any
    // candidate mentioned anywhere in them, including their Markdown strings.
    otherText.push(JSON.stringify(reservedArticles));
  } catch { console.warn("Could not inspect all other live article images; retaining the removed article's media."); return; }

  await directory("public/images/insights");
  for (const url of candidates) {
    if (remaining.has(url) || otherText.some(text => text.includes(url))) continue;
    // Images can also be reused by ordinary tracked site files. Keep them if
    // any non-article file refers to the URL, or if the search cannot run.
    const references = spawnSync("git", ["grep", "-I", "-F", "-l", "--", url, "--", ".", ":(exclude)content/insights-published/**"], { stdio: "ignore" });
    if (references.status !== 1) continue;
    // The strict URL pattern above makes this a single filename below insights.
    const path = `public${url}`;
    if (!(await existing(path))) continue;
    const tracked = spawnSync("git", ["ls-files", "--error-unmatch", "--", path], { stdio: "ignore" });
    if (tracked.status === 0) git("rm", "--", path);
  }
}

async function main() {
  const payload = JSON.parse(process.env.CMS_PAYLOAD || "{}");
  const repo = process.env.GITHUB_REPOSITORY || "";
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) throw new Error("Invalid repository context.");
  if (process.env.GITHUB_EVENT_NAME !== "workflow_dispatch" || process.env.GITHUB_REF !== "refs/heads/main") throw new Error("Dispatch the publishing workflow on main.");
  if (payload.source !== "pages-cms" || `${payload.repository?.owner}/${payload.repository?.repo}`.toLowerCase() !== repo.toLowerCase() || payload.repository?.ref !== editorialBranch || (payload.repository?.workflowRef !== undefined && payload.repository.workflowRef !== "main")) throw new Error("Run this action from the private moyera-editorial branch.");
  const action = payload.action?.name;
  if (!new Set(["publish-insight", "unpublish-insight", "publish-flagship", "publish-homepage"]).has(action)) throw new Error("Invalid editorial action.");
  const selectedSha = payload.context?.data?.sha;
  // Pages CMS entry.tsx supplies this saved *blob* ID; repository.sha is the workflow commit.
  if (typeof selectedSha !== "string" || !/^[0-9a-f]{40}$/.test(selectedSha)) throw new Error("A valid saved file blob SHA is required. Reload the file in Pages CMS and try again.");
  let selectedPath; let slug;
  if (action === "publish-flagship") {
    if (payload.context?.type !== "file" || payload.context?.name !== "flagship" || payload.context?.path !== flagshipPath) throw new Error("Invalid flagship context.");
    selectedPath = flagshipPath;
  } else if (action === "publish-homepage") {
    if (payload.context?.type !== "file" || payload.context?.name !== "homepage" || payload.context?.path !== homepagePath) throw new Error("Invalid homepage context.");
    selectedPath = homepagePath;
  } else {
    selectedPath = payload.context?.path;
    const match = typeof selectedPath === "string" && selectedPath.match(/^content\/insights-editorial\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/);
    if (payload.context?.type !== "entry" || payload.context?.name !== "insights" || !match || !insightSlugPattern.test(match[1])) throw new Error("Invalid Insights article path.");
    slug = match[1];
  }
  requirePrivateRepository(repo);
  if (git("status", "--porcelain", "--untracked-files=all")) throw new Error("Production checkout is not clean.");
  // With a depth-one Actions checkout, fetching both refs at once can leave an
  // already-current main shallow while fetching the new editorial ref. Fetch
  // main separately so its bounded history is actually deepened.
  git("fetch", "--no-tags", "--depth=10000", "--filter=blob:none", "origin", "+refs/heads/main:refs/remotes/origin/main");
  git("fetch", "--no-tags", "--depth=10000", "--filter=blob:none", "origin", `+refs/heads/${editorialBranch}:refs/remotes/origin/${editorialBranch}`);
  if (git("rev-parse", "HEAD") !== git("rev-parse", "refs/remotes/origin/main")) throw new Error("Production changed while this action was starting. Please try again.");
  // Snapshot once: the selected article and every selected image use this commit.
  const commit = git("rev-parse", `refs/remotes/origin/${editorialBranch}^{commit}`);
  blobId(commit, selectedPath, selectedSha);
  let paths = []; let message = ""; let provenance;
  if (action === "publish-homepage") {
    await directory("content/editorial");
    const live = await existing("content/cms-home.json");
    const baseline = await existing(homepagePath);
    if (!live || !baseline || !live.equals(baseline)) throw new Error("The live homepage differs from its published baseline. Resolve the conflict before publishing.");
    requireBaselineInHistory(commit, selectedPath, baseline);
    const record = homepageRecord.parse(JSON.parse(readBlob(commit, selectedPath, 500_000, selectedSha).toString("utf8")));
    const content = JSON.stringify(record, null, 2) + "\n";
    await writeFile("content/cms-home.json", content);
    await writeFile(homepagePath, content);
    paths = ["content/cms-home.json", homepagePath]; message = "Publish MOYERA homepage copy";
  } else if (action === "publish-flagship") {
    const selectedProgramme = payload.inputs?.programme;
    if (typeof selectedProgramme !== "string" || !flagshipIds.includes(selectedProgramme)) throw new Error("Choose a flagship offer to publish.");
    await directory("content/editorial");
    const live = await existing("content/flagship-programmes.json");
    const baseline = await existing(flagshipPath);
    if (!live || !baseline || !live.equals(baseline)) throw new Error("The live flagship offers differ from their published baseline. Resolve the conflict before publishing all four offers.");
    requireBaselineInHistory(commit, selectedPath, baseline);
    const published = z.array(flagshipRecord).length(4).parse(JSON.parse(live.toString("utf8")));
    const records = z.array(flagshipRecord).length(4).parse(JSON.parse(readBlob(commit, selectedPath, 500_000, selectedSha).toString("utf8")));
    if ([published, records].some(items => items.some((item, index) => item.id !== flagshipIds[index]))) throw new Error("The four existing programme IDs and their order must be preserved.");
    if (records.some((item, index) => item.image !== published[index].image)) throw new Error("Flagship image paths are managed in website code. Reconcile the image paths before publishing.");
    if (records.some((item, index) => item.id !== selectedProgramme && canonical(item) !== canonical(published[index]))) throw new Error("Other flagship offers have unpublished changes. Reconcile them before publishing the selected offer.");
    for (const item of records) {
      if (item.image.startsWith("/images/flagship/")) continue;
      if (item.image !== trustedFlagshipImage && !/^\/manus-storage\/[a-zA-Z0-9._-]+$/.test(item.image)) throw new Error("Unsupported flagship image path.");
      if (item.image === trustedFlagshipImage && !(await lstat(`public${item.image}`)).isFile()) throw new Error("Unsupported flagship image path.");
      await access(`public${item.image}`);
    }
    // Images are managed in production code. Never promote editorial media for
    // flagship offers; the build guard validates the unchanged public files.
    const content = JSON.stringify(records, null, 2) + "\n";
    await writeFile("content/flagship-programmes.json", content);
    await writeFile(flagshipPath, content);
    paths = ["content/flagship-programmes.json", flagshipPath]; message = `Publish MOYERA flagship offer ${selectedProgramme}`;
  } else {
    const originalArticles = JSON.parse(await readFile("content/articles.json", "utf8"));
    const reserved = reservedInsightSlugs(originalArticles);
    if (action === "publish-insight" && reserved.has(slug)) throw new Error("That URL is already used by existing website content.");
    const destination = `content/insights-published/${slug}.json`;
    const baseline = await articleBaseline(commit, selectedPath, destination, slug);
    provenance = `Editorial-source-commit: ${commit}\nEditorial-source-blob: ${selectedSha}\nEditorial-main-parent: ${git("rev-parse", "HEAD")}`;
    if (action === "publish-insight") {
      const record = editorialInsight.parse(JSON.parse(readBlob(commit, selectedPath, 500_000, selectedSha).toString("utf8")));
      if (record.status !== "published") throw new Error("Set Publication choice to Published and save the article first.");
      await directory("content/insights-published");
      paths = await copyImages(commit, [record.featuredImage, ...markdownImages(record.body)], "insights");
      const { status, ...article } = record;
      await writeFile(destination, JSON.stringify({ ...article, published: true }, null, 2) + "\n");
      paths.push(destination); message = `Publish Insights article ${slug}`;
    } else {
      // Explicit unpublish is sufficient; draft fields (or even JSON) may be broken.
      if (baseline === "new") throw new Error("This article is not currently published.");
      if (baseline === "unpublished") { console.log("No production changes were needed."); return; }
      await unpublishImages(destination, originalArticles);
      git("rm", "--", destination); message = `Unpublish Insights article ${slug}`;
      console.log("Unpublished images are removed only from the current tree, not Git history or old deploys.");
    }
  }
  execFileSync(process.execPath, ["scripts/check-insights-build.mjs"], { stdio: "inherit" });
  if (paths.length) git("add", "--", ...paths);
  const diff = spawnSync("git", ["diff", "--cached", "--quiet"]);
  if (diff.status === 0) { console.log("No production changes were needed."); return; }
  if (diff.status !== 1) throw new Error("Could not verify the staged production changes.");
  // Recheck only for conflicts. Never source content or images from this later tip.
  // Article provenance must remain reachable even if the blob is unchanged.
  git("fetch", "--no-tags", provenance ? "--depth=10000" : "--depth=1", "--filter=blob:none", "origin", `+refs/heads/${editorialBranch}:refs/remotes/origin/${editorialBranch}`);
  const latest = git("rev-parse", `refs/remotes/origin/${editorialBranch}^{commit}`);
  blobId(latest, selectedPath, selectedSha);
  if (provenance) verifySource({ commit, blob: selectedSha }, latest, selectedPath);
  git("config", "user.name", "github-actions[bot]");
  git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com");
  git("commit", "-m", message, ...(provenance ? ["-m", provenance] : []));
  // A queued run may have waited, and visibility may have changed during work.
  requirePrivateRepository(repo);
  git("push", "origin", "HEAD:refs/heads/main");
  console.log("The selected editorial change was committed to main. Check Netlify for the resulting build and deploy.");
}

main().catch(error => { console.error(`Editorial action failed: ${error.message}`); process.exitCode = 1; });
