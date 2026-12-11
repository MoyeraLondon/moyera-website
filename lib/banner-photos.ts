export type PageHeroPhoto = {
  src: string;
  treatment?: "marble";
};

// Contact's later brief explicitly selects natural purple marble, not a handshake.
export const CONTACT_BANNER_PHOTO: PageHeroPhoto = {
  src: "/manus-storage/pexels-didsss-6404196_85041911.webp",
  treatment: "marble",
};

export const INNER_BANNER_PHOTOS: Record<string, PageHeroPhoto> = {
  "services-page-hero": {
    src: "/manus-storage/pexels-canvastudio-3194521_d5eff4ed.webp",
  },
  "about-page-hero": {
    src: "/manus-storage/pexels-thatguy-65-21692974-15500150_730d5ce3.webp",
  },
  "insights-page-hero": {
    src: "/images/moyera-london-insights.jpg",
  },
};
