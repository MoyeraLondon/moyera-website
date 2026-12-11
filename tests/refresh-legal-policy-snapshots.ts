import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { LegalPolicyPage } from "../components/LegalPolicyPages";
import { cookiesTextBeforeApproval, sourceBeforeCookiesApproval } from "./cookies-policy-amendment-helpers";
import { APPROVED_PRIVACY_AMENDMENTS, privacyTextBeforeAmendments } from "./privacy-policy-amendment-helpers";

// Existing transitive vite-node only; no dependencies or application writes:
// node "$(find node_modules/.pnpm -path '*/vite-node/vite-node.mjs' -print -quit)" --config vitest.config.ts tests/refresh-legal-policy-snapshots.ts
// Only the two owner-approved Privacy amendments/glance and the exact approved
// Cookies wording may migrate. Original Word, imported JSON, old source/page
// baselines, Privacy metadata, cookie inventory and all links stay protected.
const hash = (source: Buffer | string) => createHash("sha256").update(source).digest("hex");
const decode = (value: string) => value.replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
function snapshot(cookies: boolean) {
  const html = renderToString(createElement(LegalPolicyPage, { cookies }));
  assert.doesNotMatch(html, /legal-policy-placeholder|text to follow|<script\b|googletagmanager\.com|google-analytics\.com|gtag\s*\(|dataLayer/i);
  return {
    text: decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim(),
    links: [...html.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map(match => decode(match[1])),
  };
}
const path = "tests/fixtures/legal-policy-content.json";
const stored = JSON.parse(await readFile(path, "utf8"));
assert.deepEqual(Object.keys(stored).sort(), ["/cookies", "/privacy-policy"]);
assert.equal(hash(await readFile("content/privacy-policy.json")), "832f23ada6fc3e287c050d7563fcc6ad60f2b0168abc1e4105225daf6bcd3ede");
assert.equal(hash(await readFile("tests/fixtures/privacy-policy-word-source.json")), "5be765e774cb9ecb1f6358e44c091ff09bd8b31120a7451f67e73cb227aa2b49");
assert.deepEqual(JSON.parse(await readFile("content/privacy-policy-amendments.json", "utf8")), { authorisedOn: "2026-11-18", sourceVersion: "0.5", paragraphs: APPROVED_PRIVACY_AMENDMENTS });
assert.equal(hash(sourceBeforeCookiesApproval(await readFile("lib/legal-policy.ts", "utf8"), "lib/legal-policy.ts")), "dbf144b70d27926865a882e9897373c5f1833e97cc7f50c4a730469bcc55dc86");
const updated = { "/privacy-policy": snapshot(false), "/cookies": snapshot(true) };
for (const route of Object.keys(updated) as Array<keyof typeof updated>) assert.deepEqual(updated[route].links, stored[route].links, `${route}: all historical links unchanged`);
const restored = {
  "/privacy-policy": { ...updated["/privacy-policy"], text: privacyTextBeforeAmendments(updated["/privacy-policy"].text) },
  "/cookies": { ...updated["/cookies"], text: cookiesTextBeforeApproval(updated["/cookies"].text) },
};
// This is the immutable pre-follow-up snapshot SHA, not a fresh expected hash.
// Every previous paragraph/link remains checked after the narrow reversals.
assert.equal(hash(`${JSON.stringify(restored, null, 2)}\n`), "f82e5e561331a98b93df7d9bc401045c38e1dee8edda7b148dcb3e26d96047bf", "Exact original legal snapshot reconstructed; refuse unrelated changes");
for (const route of Object.keys(updated) as Array<keyof typeof updated>) {
  assert.ok(JSON.stringify(stored[route]) === JSON.stringify(restored[route]) || JSON.stringify(stored[route]) === JSON.stringify(updated[route]), `${route}: stored baseline must be exactly original or already approved`);
}
await writeFile(path, `${JSON.stringify(updated, null, 2)}\n`);
console.log("Refreshed only approved Privacy/Cookies wording; original combined snapshot SHA reconstructed, all historical links and source hashes protected.");
