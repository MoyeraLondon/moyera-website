import type { Metadata } from "next";
import NotFound from "../not-found";
import { absolutePublicUrl } from "@/lib/canonical-paths";
import { SEO_SHARE_IMAGE } from "@/lib/seo-assets";
import { SEO_BRAND, SEO_SHARE_IMAGE_ALT } from "@/lib/seo-draft";

const title = `Page not found | ${SEO_BRAND}`;
const description = "This page has moved or no longer exists. Return to Home, What We Do or Contact to find your next step.";
export const metadata: Metadata = {
  title: { absolute: title }, description,
  robots: { index: false, follow: true },
  openGraph: { title, description, url: absolutePublicUrl("/404"), siteName: SEO_BRAND, locale: "en_GB", type: "website", images: [{ url: absolutePublicUrl(SEO_SHARE_IMAGE), width: 1200, height: 630, alt: SEO_SHARE_IMAGE_ALT }] },
  twitter: { card: "summary_large_image", title, description, images: [absolutePublicUrl(SEO_SHARE_IMAGE)] },
};
export default function MissingPage() { return <NotFound />; }
