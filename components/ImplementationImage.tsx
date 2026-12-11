import type { CSSProperties } from "react";
import {
  IMPLEMENTATION_DEFAULT_IMAGE,
  IMPLEMENTATION_IMAGE_ALT,
  IMPLEMENTATION_IMAGE_BASE,
} from "@/lib/project-implementation";
import { SiteImage } from "./SiteImage";

type Props = {
  src: string;
  className?: string;
  priority?: boolean;
  decorative?: boolean;
  style?: CSSProperties;
  sizes?: string;
  imageVariant?: "full" | "card";
};

/** Use the selected feature's original derivatives; CMS replacements remain editable. */
export function ImplementationImage({
  src,
  className,
  priority = false,
  decorative = false,
  style,
  sizes = "(max-width: 767px) 100vw, 50vw",
  imageVariant = "full",
}: Props) {
  if (src !== IMPLEMENTATION_DEFAULT_IMAGE) {
    // Unknown CMS uploads have no intrinsic metadata; their CSS frames reserve space.
    return (
      <SiteImage
        src={src}
        className={className}
        priority={priority}
        decorative={decorative}
        imageVariant={imageVariant}
        alt="Project implementation and change adoption"
        style={style}
        sizes={sizes}
      />
    );
  }
  const sourceSet = (format: "webp" | "jpg") =>
    imageVariant === "card"
      ? `${IMPLEMENTATION_IMAGE_BASE}-768.${format} 768w`
      : `${IMPLEMENTATION_IMAGE_BASE}-768.${format} 768w, ${IMPLEMENTATION_IMAGE_BASE}-1280.${format} 1280w, ${IMPLEMENTATION_IMAGE_BASE}.${format} 1920w`;
  return (
    <picture className="implementation-picture">
      <source type="image/webp" srcSet={sourceSet("webp")} sizes={sizes} />
      <img
        className={className}
        src={`${IMPLEMENTATION_IMAGE_BASE}${imageVariant === "card" ? "-768" : ""}.jpg`}
        srcSet={sourceSet("jpg")}
        sizes={sizes}
        alt={decorative ? "" : IMPLEMENTATION_IMAGE_ALT}
        aria-hidden={decorative || undefined}
        width={1920}
        height={1280}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        style={style}
      />
    </picture>
  );
}
