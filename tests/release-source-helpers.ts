import { createHash } from "node:crypto";
import { expect } from "vitest";
import deltas from "./fixtures/release-reviewed-source-deltas.json";

/** Historical immutable-source checks allow ONLY these individually reviewed
 * approved release hunks. This never supplies runtime components or SSR output,
 * and never refreshes the independent original source/Word fixtures.
 * A missing, duplicate, edited or unrelated hunk remains a hard failure. */
export function sourceBeforeApprovedRelease(source: string, path: string): string {
  const delta = (deltas as Record<string, { beforeSha256: string; hunks: Array<{ before: string; after: string }> }>)[path];
  if (!delta) return source;
  for (const hunk of delta.hunks) {
    expect(hunk.after.length, `Nonempty release context for ${path}`).toBeGreaterThan(0);
    expect(source.split(hunk.after), `Exact unique approved release hunk in ${path}`).toHaveLength(2);
    source = source.replace(hunk.after, hunk.before);
  }
  return source;
}
export function approvedReleaseBaselineHash(path: string) {
  return (deltas as Record<string, { beforeSha256: string }>)[path]?.beforeSha256;
}
export function sha256(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

/** Exact artifact hashes from the approved draft, not candidate snapshots.
 * Original public/Word fixtures stay immutable; only eight replaced brochure
 * paths may disappear, and every retained image byte remains checked. */
export const approvedPublicReleaseAssets: Readonly<Record<string, string>> =
  deltas["public/_redirects"].approvedPublicAssets;
export const approvedRemovedBrochures: readonly string[] =
  deltas["public/_redirects"].approvedRemovedBrochures;
