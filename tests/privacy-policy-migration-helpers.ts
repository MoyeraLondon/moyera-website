import { readFileSync } from "node:fs";
import { expect } from "vitest";

const privacyCssAddition = readFileSync("tests/fixtures/privacy-policy-css-addition.css", "utf8");

// Strip ONLY the byte-exact approved Privacy suffix. Every old stylesheet byte
// is still checked against the original historical hash; changed/duplicate/
// missing additions fail. This never touches Cookies or any other CSS module.
export function sourceBeforePrivacyWord(source: string, path: string): string {
  if (path !== "app/legal-policy.css") return source;
  expect(source.endsWith(privacyCssAddition), "Exact approved Privacy CSS suffix").toBe(true);
  expect(source.split(privacyCssAddition), "Single approved Privacy CSS suffix").toHaveLength(2);
  return source.slice(0, -privacyCssAddition.length);
}
