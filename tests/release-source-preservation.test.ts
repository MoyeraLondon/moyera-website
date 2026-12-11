import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import deltas from "./fixtures/release-reviewed-source-deltas.json";
import { sha256, sourceBeforeApprovedRelease } from "./release-source-helpers";

const fixtureHash = "add64f97327bc4dd7ed0a471165d560c536870cafede8e1e1b0b042400ed97b1";
describe("approved release deltas preserve independent production source safeguards", () => {
  it("pins the individually traced release delta fixture without refreshing the historical originals", async () => {
    expect(sha256(await readFile("tests/fixtures/release-reviewed-source-deltas.json"))).toBe(fixtureHash);
    expect(Object.keys(deltas)).toHaveLength(25);
    expect(Object.keys(deltas["public/_redirects"].approvedPublicAssets)).toHaveLength(575);
    expect(deltas["public/_redirects"].approvedRemovedBrochures).toHaveLength(8);
  });
});
