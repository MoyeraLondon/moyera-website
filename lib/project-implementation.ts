import type { Metadata } from "next";
import copy from "@/content/project-implementation.json";
import programmes from "@/content/flagship-programmes.json";
import { getImageDelivery, imageDelivery } from "./image-delivery";
import { programmeSectionHref } from "./programme-sections";

export type ImplementationOffer = {
  readonly id: string;
  readonly title: string;
  readonly duration: string;
  readonly promise: string;
  readonly image: string;
  readonly focal: string;
  readonly challenge: string;
  readonly benefits: readonly string[];
};

export const IMPLEMENTATION_ID = "project-implementation-change-adoption";
export const IMPLEMENTATION_PATH = programmeSectionHref("leadership-lab");
export const IMPLEMENTATION_IMAGE_BASE = "/images/moyera-london-project-implementation-change-adoption";
export const IMPLEMENTATION_DEFAULT_IMAGE = `${IMPLEMENTATION_IMAGE_BASE}.webp`;
export const IMPLEMENTATION_IMAGE_ALT = "Team planning a project implementation around a whiteboard, MOYERA London";
export const IMPLEMENTATION_OFFER = programmes.find(offer => offer.id === "leadership-lab")!;
export const IMPLEMENTATION_IMAGE = IMPLEMENTATION_OFFER.image;
export const IMPLEMENTATION_FOCAL = IMPLEMENTATION_OFFER.focal;
export const IMPLEMENTATION_COPY = copy;

// The shared CMS default is the complete approved service-page challenge.
// The detail page keeps its own approved copy until this field is changed.
const defaultChallenge = copy.services.challenge.join("\n\n");
const defaultDuration = "12–28 weeks";
const withDuration = (text: string, duration: string) => text.replace(defaultDuration, () => duration);

export function implementationDuration(duration: string) {
  return `${duration} · typical engagement`;
}

/** Preserve page-specific approved defaults until the corresponding CMS field changes. */
export function implementationContent(offer: ImplementationOffer = IMPLEMENTATION_OFFER) {
  const defaultBenefits = offer.benefits.length === copy.services.deliverables.length &&
    offer.benefits.every((item, index) => item === copy.services.deliverables[index]);
  const defaultPromise = offer.promise === copy.cardDescription;
  const challengeEdited = offer.challenge !== defaultChallenge;
  const challengeParagraphs = offer.challenge.split(/\r?\n(?:[ \t]*\r?\n)*/).filter(paragraph => paragraph.trim().length > 0);
  return {
    ...copy,
    title: offer.title,
    durationLabel: implementationDuration(offer.duration).toUpperCase(),
    cardDescription: offer.promise,
    // Compatibility accessors expose the selected methodology, not the old stages.
    audience: copy.audiences,
    stages: copy.methodology,
    services: {
      ...copy.services,
      subtitle: defaultPromise ? copy.services.subtitle : offer.promise,
      challenge: challengeParagraphs,
      deliverables: offer.benefits,
      engagement: {
        ...copy.services.engagement,
        duration: withDuration(copy.services.engagement.duration, offer.duration),
      },
    },
    hero: { ...copy.hero, subtitle: defaultPromise ? copy.hero.subtitle : offer.promise },
    challenge: {
      ...copy.challenge,
      paragraphs: challengeEdited ? challengeParagraphs : copy.challenge.paragraphs,
    },
    deliverables: defaultBenefits ? copy.deliverables : offer.benefits,
    engagement: {
      ...copy.engagement,
      duration: withDuration(copy.engagement.duration, offer.duration),
    },
  };
}

export const IMPLEMENTATION_SEO = {
  path: IMPLEMENTATION_PATH,
  title: `${IMPLEMENTATION_OFFER.title} | MOYERA London`,
  description: IMPLEMENTATION_OFFER.promise === copy.cardDescription
    ? "MOYERA London helps organisations implement new systems and processes through structured delivery, change adoption and measurable outcomes."
    : IMPLEMENTATION_OFFER.promise,
} as const;

export function offeringCategory(id: string): string {
  return ({
    "digital-leadership": "TRAINING",
    "workflow-pilot": "TRANSFORMATION",
    "leadership-lab": "IMPLEMENTATION",
    "ai-governance-review": "GOVERNANCE",
  } as Record<string, string>)[id] ?? "";
}

function implementationShareImage() {
  if (IMPLEMENTATION_IMAGE === IMPLEMENTATION_DEFAULT_IMAGE) {
    return { url: `https://moyera.com${IMPLEMENTATION_IMAGE_BASE}-social.jpg`, width: 1200, height: 630, alt: IMPLEMENTATION_IMAGE_ALT };
  }
  const asset = getImageDelivery(IMPLEMENTATION_IMAGE);
  const delivery = asset ? imageDelivery(asset, "full") : undefined;
  return {
    url: `https://moyera.com${delivery?.src ?? IMPLEMENTATION_IMAGE}`,
    width: delivery?.width,
    height: delivery?.height,
    alt: asset?.alt,
  };
}

export function implementationMetadata(): Metadata {
  const url = `https://moyera.com${IMPLEMENTATION_PATH}`;
  const image = implementationShareImage();
  return {
    title: { absolute: IMPLEMENTATION_SEO.title },
    description: IMPLEMENTATION_SEO.description,
    metadataBase: new URL("https://moyera.com"),
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title: IMPLEMENTATION_SEO.title,
      description: IMPLEMENTATION_SEO.description,
      url, type: "website", siteName: "MOYERA London", locale: "en_GB",
      images: [image],
    },
    twitter: { card: "summary_large_image", title: IMPLEMENTATION_SEO.title, description: IMPLEMENTATION_SEO.description, images: [image.url] },
  };
}

export function implementationStructuredData() {
  const origin = "https://moyera.com";
  const url = `${origin}${IMPLEMENTATION_PATH}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service", "@id": `${url}-service`, name: IMPLEMENTATION_OFFER.title,
        description: IMPLEMENTATION_SEO.description, url, image: implementationShareImage().url,
        provider: { "@type": "Organization", "@id": `${origin}/#organization`, name: "MOYERA London", url: origin },
        areaServed: "United Kingdom", serviceType: "Project implementation and change management",
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}-breadcrumbs`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: "What We Do", item: `${origin}/what-we-do` },
          { "@type": "ListItem", position: 3, name: IMPLEMENTATION_OFFER.title, item: url },
        ],
      },
    ],
  };
}
