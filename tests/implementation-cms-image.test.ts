import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ImplementationImage } from "../components/ImplementationImage";
import { ImplementationOfferingSection } from "../components/ImplementationOfferingSection";
import { ProgrammePhotoCard } from "../components/ProgrammePhotoCard";
import { getImageDelivery, imageDelivery } from "../lib/image-delivery";
import { IMPLEMENTATION_DEFAULT_IMAGE, IMPLEMENTATION_IMAGE_ALT, IMPLEMENTATION_IMAGE_BASE, IMPLEMENTATION_OFFER } from "../lib/project-implementation";
import { attributes } from "./hero-method-media-helpers";

const portrait = "/images/flagship/arbitrary-portrait.jpg";

function surfaces(image: string) {
  const offer = { ...IMPLEMENTATION_OFFER, image, focal: "41% 22%" };
  return [
    { name: "home card", priority: false, placement: "card" as const, html: renderToStaticMarkup(createElement(ProgrammePhotoCard, { programme: offer })) },
    { name: "inline What We Do offering", priority: false, placement: "full" as const, html: renderToStaticMarkup(createElement(ImplementationOfferingSection, { offer })) },
  ];
}

function imageWithSource(html: string, src: string) {
  const tag = [...html.matchAll(/<img\b[^>]*>/g)].map(match => match[0]).find(value => attributes(value).src === src);
  expect(tag, `image ${src}`).toBeDefined();
  return attributes(tag!);
}

describe("implementation image CMS replacements", () => {
  it("retains the selected whiteboard alt, actual dimensions and exact responsive derivatives on all surfaces", () => {
    const asset = getImageDelivery(IMPLEMENTATION_DEFAULT_IMAGE)!;
    expect(asset).toMatchObject({ width: 1920, height: 1280, alt: IMPLEMENTATION_IMAGE_ALT });
    for (const { html, priority, placement } of surfaces(IMPLEMENTATION_DEFAULT_IMAGE)) {
      // The retained feature renderer uses its original URLs, not SiteImage's optimized aliases.
      const card = placement === "card";
      const sourceSet = (format: string) => card
        ? `${IMPLEMENTATION_IMAGE_BASE}-768.${format} 768w`
        : `${IMPLEMENTATION_IMAGE_BASE}-768.${format} 768w, ${IMPLEMENTATION_IMAGE_BASE}-1280.${format} 1280w, ${IMPLEMENTATION_IMAGE_BASE}.${format} 1920w`;
      const image = imageWithSource(html, `${IMPLEMENTATION_IMAGE_BASE}${card ? "-768" : ""}.jpg`);
      expect(image).toMatchObject({ alt: IMPLEMENTATION_IMAGE_ALT, width: "1920", height: "1280", style: "object-position:41% 22%", loading: priority ? "eager" : "lazy" });
      expect(image.fetchPriority).toBe(priority ? "high" : undefined);
      expect(html).toContain(sourceSet("webp"));
      expect(image.srcSet).toBe(sourceSet("jpg"));
      expect([...image.srcSet.matchAll(/ (\d+)w/g)].map(([, width]) => Number(width))).toEqual(card ? [768] : [768, 1280, 1920]);
      if (card) expect(html).not.toMatch(/(?:1280|1920)w/);
    }
  });

  it("renders arbitrary uploads with a contextual alt, no invented dimensions or default derivatives, and unchanged loading and focal position", () => {
    expect(getImageDelivery(portrait)).toBeUndefined();
    for (const { html, priority } of surfaces(portrait)) {
      const image = imageWithSource(html, portrait);
      expect(image).toMatchObject({ alt: "Project implementation and change adoption", style: "object-position:41% 22%", loading: priority ? "eager" : "lazy", decoding: "async" });
      expect(image.fetchPriority).toBe(priority ? "high" : undefined);
      expect(image.width).toBeUndefined();
      expect(image.height).toBeUndefined();
      expect(image.srcSet).toBeUndefined();
      expect(image["aria-hidden"]).toBeUndefined();
      expect(html).not.toContain(IMPLEMENTATION_IMAGE_ALT);
      expect(html).not.toContain(IMPLEMENTATION_IMAGE_BASE);
    }
  });

  it("keeps truthful registered-image dimensions and delivery variants for a known replacement", () => {
    const src = "/images/moyera-london-digital-project-product-ai-leadership.webp";
    const asset = getImageDelivery(src)!;
    const delivery = imageDelivery(asset);
    const html = renderToStaticMarkup(createElement(ImplementationImage, { src, sizes: "42vw" }));
    const image = imageWithSource(html, delivery.src!);
    expect(image).toMatchObject({ alt: asset.alt, width: String(delivery.width), height: String(delivery.height), sizes: "42vw", "data-site-image": asset.role });
    expect(html).toContain(delivery.webpSrcSet);
    expect(image.srcSet).toBe(delivery.jpegSrcSet);
    expect(image.alt).not.toBe(IMPLEMENTATION_IMAGE_ALT);
  });

  it("preserves decorative behavior and caller-supplied presentation for unknown uploads", () => {
    const html = renderToStaticMarkup(createElement(ImplementationImage, { src: portrait, className: "test-photo", decorative: true, priority: true, sizes: "42vw", style: { objectPosition: "25% 75%" } }));
    const image = imageWithSource(html, portrait);
    expect(image).toMatchObject({ alt: "", class: "test-photo", style: "object-position:25% 75%", sizes: "42vw", loading: "eager", fetchPriority: "high", decoding: "async" });
    expect(image.width).toBeUndefined();
    expect(image.height).toBeUndefined();
  });
});
