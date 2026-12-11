import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { insightSlugPattern } from "../lib/insight-contract.mjs";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const port = 4317;
const origin = `http://127.0.0.1:${port}`;
const slug = process.env.PREVIEW_SLUG || "";
if (!insightSlugPattern.test(slug)) throw new Error("Invalid prepared article slug.");
const output = process.env.PREVIEW_OUTPUT_DIR;
if (!output || !process.env.CHROME_PATH) throw new Error("PREVIEW_OUTPUT_DIR and CHROME_PATH are required.");
const expected = JSON.parse(await readFile(`content/insights-published/${slug}.json`, "utf8"));
const articleUrl = `${origin}/insights/${slug}`;

async function assertPortFree() {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}
async function waitForHttp(url, processToWatch, milliseconds) {
  const end = Date.now() + milliseconds;
  while (Date.now() < end) {
    if (processToWatch.exitCode !== null) throw new Error("A preview process exited prematurely.");
    try {
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(1500) });
      if (response.ok) return response;
      // Once the server answers, errors or redirects are not valid article previews.
      throw new Error(`Preview article returned HTTP ${response.status}.`);
    } catch (error) {
      if (error.message.startsWith("Preview article returned")) throw error;
      await sleep(300);
    }
  }
  throw new Error("Preview server did not start in time.");
}
async function waitForChrome(profile, chrome) {
  const end = Date.now() + 30_000;
  while (Date.now() < end) {
    if (chrome.exitCode !== null) throw new Error("Chrome exited before opening its local debugging port.");
    try {
      const lines = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).trim().split("\n");
      const debugPort = Number(lines[0]);
      if (Number.isInteger(debugPort) && debugPort > 0 && debugPort < 65536) return debugPort;
    } catch {}
    await sleep(200);
  }
  throw new Error("Chrome did not start in time.");
}

class CDP {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    this.handlers = new Map();
    socket.addEventListener("message", event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`Chrome protocol error in ${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result || {});
      } else {
        for (const handler of this.handlers.get(message.method) || []) handler(message.params || {});
      }
    });
    socket.addEventListener("close", () => {
      for (const pending of this.pending.values()) pending.reject(new Error("Chrome closed its debugging connection."));
      this.pending.clear();
    });
  }
  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", () => reject(new Error("Cannot connect to local Chrome.")), { once: true });
    });
    return new CDP(socket);
  }
  call(method, params = {}) {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, new Set());
    this.handlers.get(method).add(handler);
    return () => this.handlers.get(method).delete(handler);
  }
  event(method, timeout = 30_000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { off(); reject(new Error(`Chrome timed out waiting for ${method}.`)); }, timeout);
      const off = this.on(method, value => { clearTimeout(timer); off(); resolve(value); });
    });
  }
  close() { this.socket.close(); }
}
async function evaluate(cdp, expression) {
  const result = await cdp.call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error("Could not prepare the rendered article for capture.");
  return result.result.value;
}
async function capture(cdp, width, height, filename) {
  await cdp.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  const loaded = cdp.event("Page.loadEventFired");
  const navigation = await cdp.call("Page.navigate", { url: articleUrl });
  if (navigation.errorText) throw new Error("Chrome could not navigate to the local article.");
  await loaded;
  const rendered = await evaluate(cdp, `(async () => {
    await document.fonts.ready;
    const title = document.querySelector('h1')?.textContent?.trim();
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    if (document.documentElement.scrollHeight > 30000) throw new Error('Article too tall');
    // Trigger off-screen lazy images and scroll-reveal effects, then return to the top.
    for (let y = 0; y < document.documentElement.scrollHeight; y += Math.max(300, innerHeight - 100)) {
      window.scrollTo(0, y); await pause(90);
    }
    for (const image of document.images) {
      if (image.loading === 'lazy') image.loading = 'eager';
    }
    await Promise.race([Promise.all(Array.from(document.images, image => image.decode().catch(() => {}))), pause(10000)]);
    if (Array.from(document.querySelectorAll('article.prose img')).some(image => !image.complete || !image.naturalWidth)) throw new Error('Article image failed to load');
    window.scrollTo(0, 0); await pause(500);
    return { title, article: Boolean(document.querySelector('article.prose')), height: document.documentElement.scrollHeight };
  })()`);
  if (rendered?.title !== expected.title || !rendered.article || rendered.height > 30000) throw new Error("Rendered page is not the selected article, or is too tall to capture safely.");
  const metrics = await cdp.call("Page.getLayoutMetrics");
  const size = metrics.cssContentSize || metrics.contentSize;
  if (!size || size.height > 30000 || size.width > 10000) throw new Error("Article dimensions exceed the screenshot limit.");
  const screenshot = await cdp.call("Page.captureScreenshot", {
    format: "png", captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height: Math.ceil(size.height), scale: 1 },
  });
  await writeFile(join(output, filename), Buffer.from(screenshot.data, "base64"));
}

let server, chrome, cdp, profile;
try {
  await assertPortFree();
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  profile = await mkdtemp(join(tmpdir(), "moyera-preview-chrome-"));
  server = spawn("pnpm", ["start", "--hostname", "127.0.0.1"], {
    detached: true, stdio: "ignore", env: { ...process.env, PORT: String(port), NEXT_TELEMETRY_DISABLED: "1" },
  });
  await waitForHttp(articleUrl, server, 60_000);
  chrome = spawn(process.env.CHROME_PATH, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--disable-background-networking", "--disable-default-apps", "--no-first-run", "--no-proxy-server",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
  ], { detached: true, stdio: "ignore" });
  const debugPort = await waitForChrome(profile, chrome);
  const targetResponse = await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: "PUT", signal: AbortSignal.timeout(5000) });
  if (!targetResponse.ok) throw new Error("Could not create a local Chrome target.");
  const target = await targetResponse.json();
  cdp = await CDP.connect(target.webSocketDebuggerUrl);
  await cdp.call("Page.enable");
  await cdp.call("Runtime.enable");
  await cdp.call("Network.enable");
  await cdp.call("Network.setBypassServiceWorker", { bypass: true });
  await cdp.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  // Block all page-initiated network requests except the single local server.
  cdp.on("Fetch.requestPaused", ({ requestId, request }) => {
    let allowed = false;
    try { allowed = new URL(request.url).origin === origin; } catch {}
    cdp.call(allowed ? "Fetch.continueRequest" : "Fetch.failRequest", allowed ? { requestId } : { requestId, errorReason: "BlockedByClient" }).catch(() => {});
  });
  await cdp.call("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
  await capture(cdp, 1440, 900, "desktop.png");
  await capture(cdp, 390, 844, "mobile.png");
  console.log("Captured desktop and mobile full-page screenshots from the local production server.");
} finally {
  cdp?.close();
  for (const processToKill of [chrome, server]) {
    if (processToKill?.pid) { try { process.kill(-processToKill.pid, "SIGKILL"); } catch {} }
  }
  if (profile) await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
