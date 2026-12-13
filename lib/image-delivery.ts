import {
  IMAGE_DELIVERY_ASSETS,
  type ImageDeliveryAsset,
  type ImageVariant,
} from "./image-delivery-data";
import { PDF_INSIGHT_IMAGE } from "./pdf-insight-image-data";
import { INSIGHT_HERO_IMAGES } from "./insight-hero-image-data";

export type ImagePlacement = "full" | "card";
export type ImageFormat = "avif" | "webp" | "jpg" | "png";
const byRole = new Map<string, ImageDeliveryAsset>();
const bySource = new Map<string, ImageDeliveryAsset>();

export function imageVariantUrl(asset: ImageDeliveryAsset, variant: ImageVariant, format: ImageFormat) {
  const index = format === "webp" ? 2 : format === "jpg" ? 3 : format === "png" ? 4 : 5;
  const token = variant[index];
  return token ? `/images/optimized/${asset.basename}-${variant[0]}-${token}.${format}` : undefined;
}

for (const asset of [...IMAGE_DELIVERY_ASSETS, PDF_INSIGHT_IMAGE, ...INSIGHT_HERO_IMAGES]) {
  byRole.set(asset.role, asset);
  for (const source of asset.aliases) {
    if (!bySource.has(source)) bySource.set(source, asset);
  }
  for (const variant of asset.variants) {
    for (const format of ["avif", "webp", "jpg", "png"] as const) {
      const url = imageVariantUrl(asset, variant, format);
      if (url) bySource.set(url, asset);
    }
  }
}

export function getImageDelivery(source?: string, role?: string): ImageDeliveryAsset | undefined {
  const key = source?.split(/[?#]/, 1)[0];
  return (role ? byRole.get(role) : undefined) ?? (key ? bySource.get(key) : undefined);
}

export function imageDelivery(asset: ImageDeliveryAsset, placement: ImagePlacement = "full") {
  const limit = placement === "card" && asset.kind === "photo" ? 900 : asset.width;
  const variants = asset.variants.filter(variant => variant[0] <= limit);
  const full = variants[variants.length - 1] ?? asset.variants[0];
  const srcSet = (format: ImageFormat) => variants
    .map(variant => {
      const url = imageVariantUrl(asset, variant, format);
      return url ? `${url} ${variant[0]}w` : undefined;
    })
    .filter(Boolean)
    .join(", ");
  const fallbackSrc = imageVariantUrl(asset, full, asset.kind === "png" ? "png" : "jpg");
  if (!fallbackSrc) throw new Error(`Missing native fallback for image role ${asset.role}`);
  return {
    width: full[0],
    height: full[1],
    src: fallbackSrc,
    avifSrcSet: srcSet("avif"),
    webpSrcSet: srcSet("webp"),
    jpegSrcSet: srcSet("jpg"),
    pngSrcSet: srcSet("png"),
  };
}

/** Widths describe CSS layout slots, not DPR; the browser selects density. */
export function imageDeliverySizes(asset: ImageDeliveryAsset, placement: ImagePlacement = "full") {
  if (asset.kind === "png") return asset.role.startsWith("method-") ? "64px" : "220px";
  if (asset.role === "founder") return "(max-width: 767.98px) calc(100vw - 40px), (max-width: 1100px) 44vw, 480px";
  if (asset.banner) return "100vw";
  if (placement === "card") {
    return "(max-width: 767.98px) calc(100vw - 40px), (max-width: 1100px) 44vw, 32vw";
  }
  return "(max-width: 767.98px) calc(100vw - 40px), (max-width: 1100px) 80vw, 640px";
}
