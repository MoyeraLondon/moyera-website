import { getSiteImage } from "../lib/site-images";
import { getImageDelivery, imageDelivery, type ImagePlacement } from "../lib/image-delivery";

/** Served responsive attributes are separate from the protected original manifest. */
export function deliveredAsset(src: string, role?: string, placement: ImagePlacement = "full") {
  const asset = getImageDelivery(src, role);
  if (!asset) throw new Error(`Missing responsive asset ${role ?? src}`);
  return { ...asset, ...imageDelivery(asset, placement) };
}
export function deliveredImage(src: string, role?: string, placement: ImagePlacement = "full") {
  return deliveredAsset(src, role, placement).src;
}
export function deliveredWebpSrcSet(src: string, role?: string, placement: ImagePlacement = "full") {
  return deliveredAsset(src, role, placement).webpSrcSet;
}

/** Expected served path is resolved from the generated manifest, not an old hash. */
export function servedImage(src: string, role?: string) {
  const asset = getSiteImage(src, role);
  return asset?.jpeg ?? asset?.png ?? src;
}
export function servedWebp(src: string, role?: string) {
  return getSiteImage(src, role)?.webp ?? src;
}
export function servedAlt(src: string, role?: string) {
  return getSiteImage(src, role)?.alt;
}
export function imageAsset(src: string, role?: string) {
  const asset = getSiteImage(src, role);
  if (!asset) throw new Error(`Missing mapped asset ${role ?? src}`);
  return asset;
}

/** Undo only the owner-approved drop-in native-image SEO substitutions.
 * State, handlers, keyboard/focus, links, video and every other line remain hashed.
 */
export function restoreImageSource(source: string) {
  return source
    .replace('import { SiteImage } from "./SiteImage";\n', "")
    .replace(/<SiteImage\b/g, "<img");
}
