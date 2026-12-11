import { LEGAL_IMAGES } from "@/lib/legal-image-data";
import { LEGAL_POLICY_META, LEGAL_UPDATED_LABEL } from "@/lib/legal-policy";
import { getDraftSeo } from "@/lib/seo-draft";
import "../app/legal-policy.css";

export function LegalHero({ cookies = false }: { cookies?: boolean }) {
  const key = cookies ? "cookies" : "privacy";
  const meta = LEGAL_POLICY_META[key];
  const seo = getDraftSeo(meta.path);
  const image = LEGAL_IMAGES[key];
  const avifSrcSet = image.variants
    .map(v => `${v.avif} ${v.width}w`)
    .join(", ");
  const webpSrcSet = image.variants
    .map(v => `${v.webp} ${v.width}w`)
    .join(", ");
  const jpegSrcSet = image.variants.map(v => `${v.jpg} ${v.width}w`).join(", ");
  const full = image.variants[image.variants.length - 1];
  return (
    <section className="legal-hero" aria-labelledby="legal-hero-heading">
      <link
        rel="preload"
        as="image"
        type="image/avif"
        href={image.variants[0].avif}
        imageSrcSet={avifSrcSet}
        imageSizes="100vw"
        fetchPriority="high"
      />
      <picture className="legal-hero-picture">
        <source type="image/avif" srcSet={avifSrcSet} sizes="100vw" />
        <source type="image/webp" srcSet={webpSrcSet} sizes="100vw" />
        <img
          className="legal-hero-photo"
          src={full.jpg}
          srcSet={jpegSrcSet}
          sizes="100vw"
          width={image.width}
          height={image.height}
          alt={meta.alt}
          title={image.title}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <div className="legal-hero-gradient" aria-hidden="true" />
      <div className="legal-hero-frame" aria-hidden="true" />
      <div className="legal-hero-content wrap">
        <p className="legal-eyebrow">{meta.label}</p>
        <h1 className="legal-hero-title" id="legal-hero-heading">
          {seo.primaryKeyword}.<br />
          <em>{seo.h1.slice(seo.primaryKeyword.length + 1).trim()}</em>
        </h1>
        <p className="legal-hero-subtitle">{meta.subtitle}</p>
        <p className="legal-hero-updated">
          LAST UPDATED {LEGAL_UPDATED_LABEL} · MOYERA LTD · COMPANY NO. 17565927
        </p>
      </div>
    </section>
  );
}
