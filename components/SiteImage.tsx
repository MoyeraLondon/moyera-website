import type { ComponentProps } from "react";
import { getImageDelivery, imageDelivery, imageDeliverySizes, type ImagePlacement } from "@/lib/image-delivery";
import "../app/site-images.css";

export type SiteImageProps = ComponentProps<"img"> & {
  /** Select the approved role when one source is reused in different contexts. */
  imageRole?: string;
  decorative?: boolean;
  /** Hero/LCP images are always eager and high priority, never lazy. */
  priority?: boolean;
  /** Limit actual card/thumbnail placements to at most 900px. */
  imageVariant?: ImagePlacement;
};

function imageTitle(subject: string) {
  return `MOYERA London Consulting – ${subject}`;
}

/** Native picture keeps classes, intrinsic dimensions, refs and handlers on img. */
export function SiteImage({
  src, alt, imageRole, decorative, priority, imageVariant = "full",
  loading, decoding, fetchPriority, width, height, srcSet, sizes, title, ...imgProps
}: SiteImageProps) {
  const asset = getImageDelivery(typeof src === "string" ? src : undefined, imageRole);
  const isPriority = priority || fetchPriority === "high";
  const resolvedLoading = isPriority ? "eager" : loading ?? "lazy";
  const resolvedPriority = isPriority ? "high" : fetchPriority;
  if (!asset) {
    const resolvedAlt = decorative ? "" : alt;
    return <img {...imgProps} src={src} alt={resolvedAlt}
      title={imageTitle(decorative ? "Decorative artwork" : resolvedAlt || title || "Image")}
      width={width} height={height} srcSet={srcSet} sizes={sizes}
      loading={resolvedLoading} decoding={decoding ?? "async"}
      fetchPriority={resolvedPriority} aria-hidden={decorative ? true : imgProps["aria-hidden"]} />;
  }
  const delivered = imageDelivery(asset, imageVariant);
  const fallbackSizes = imageDeliverySizes(asset, imageVariant);
  const useAutoSizes = resolvedLoading === "lazy" && asset.role !== "founder";
  const resolvedSizes = sizes ?? `${useAutoSizes ? "auto, " : ""}${fallbackSizes}`;
  const hiddenByCaller = imgProps["aria-hidden"] === true || imgProps["aria-hidden"] === "true";
  const isDecorative = decorative ?? (hiddenByCaller || asset.decorative);
  // Manifest descriptions correct legacy inaccuracies; caller alt names an
  // explicitly non-decorative placement of an otherwise decorative source.
  const resolvedAlt = isDecorative ? "" :
    (decorative === false && asset.decorative ? alt ?? asset.alt : asset.alt);
  const decorativeSubject = asset.role.includes("method-") ? "Decorative method icon" :
    asset.role === "marble" ? "Decorative marble texture" :
    asset.role === "brushstroke" ? "Decorative brushstroke texture" :
    asset.role === "shell" ? "Decorative shell artwork" : "Decorative artwork";
  const sharedProps = {
    ...imgProps,
    alt: resolvedAlt,
    title: imageTitle(isDecorative ? decorativeSubject : resolvedAlt || "Image"),
    width: delivered.width,
    height: delivered.height,
    loading: resolvedLoading,
    decoding: decoding ?? "async",
    fetchPriority: resolvedPriority,
    sizes: resolvedSizes,
    "data-site-image": asset.role,
    "aria-hidden": isDecorative ? true : imgProps["aria-hidden"],
  } satisfies ComponentProps<"img"> & { "data-site-image": string };
  // Transparent approved artwork stays lossless PNG, not a fake raster SVG.
  if (asset.kind === "png") {
    return <img {...sharedProps} src={delivered.src} srcSet={srcSet ?? delivered.pngSrcSet} />;
  }
  const preferredSrcSet = delivered.avifSrcSet || delivered.webpSrcSet;
  const preferredType = delivered.avifSrcSet ? "image/avif" : "image/webp";
  return (
    <>
      {isPriority && preferredSrcSet && (
        <link rel="preload" as="image" type={preferredType}
          href={preferredSrcSet.split(",")[0].trim().split(" ")[0]}
          imageSrcSet={preferredSrcSet} imageSizes={resolvedSizes}
          fetchPriority="high" />
      )}
      <picture className="site-image-picture" data-site-image-role={asset.role}>
        {delivered.avifSrcSet && <source type="image/avif" srcSet={delivered.avifSrcSet} sizes={resolvedSizes} />}
        <source type="image/webp" srcSet={delivered.webpSrcSet} sizes={resolvedSizes} />
        <img {...sharedProps} src={delivered.src} srcSet={srcSet ?? delivered.jpegSrcSet} />
      </picture>
    </>
  );
}

export default SiteImage;
