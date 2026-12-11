import type { MetadataRoute } from "next";
import { SEO_ICONS } from "@/lib/seo-assets";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MOYERA London",
    short_name: "MOYERA",
    lang: "en-GB",
    start_url: "/",
    scope: "/",
    display: "browser",
    icons: [192, 512].map(size => ({ src: SEO_ICONS[size as 192 | 512], sizes: `${size}x${size}`, type: "image/png", purpose: "any" })),
  };
}
