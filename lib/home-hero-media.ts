import type { BusinessMedia } from "./content";

/** Owner-supplied Method animation; legacy business media remain unchanged. */
export const HOME_HERO_MEDIA = {
  video: "/manus-storage/moyera-london-hero-marble.mp4",
  poster: "/manus-storage/moyera-london-hero-marble-poster.jpg",
} as const satisfies Pick<BusinessMedia, "video" | "poster">;

export const HOME_HERO_VIDEO_LABEL =
  "Slowly moving purple marble background";
