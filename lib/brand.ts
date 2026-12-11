export const BRAND_MOTTO = "A New Era of Understanding.";
export const BRAND_LOGOS = {
  purple: "/brand/moyera-boxed-supplied-transparent.png",
  plum: "/brand/moyera-boxed-supplied-transparent.png",
  lilac: "/brand/moyera-boxed-supplied-lilac-transparent.png",
  white: "/brand/moyera-boxed-supplied-white-transparent.png",
} as const;
/** @deprecated Legacy logo lockups use the same boxed identity. */
export const BRAND_PLAIN_LOGOS = BRAND_LOGOS;
// Both historical lockup names now resolve to the exact owner-supplied identity.
export const BRAND_CORE_LOGOS = BRAND_LOGOS;
export const BRAND_PALETTE = {
  white: "#FFFFFF",
  plum: "#4E3554",
  lilac: "#CFC3E0",
  ivory: "#F7F4EF",
  ink: "#1F1A26",
  mutedPurple: "#5E5470",
  darkPurple: "#4E3554",
  shellPurple: "#4E3554",
  paleLilac: "#CFC3E0",
  pearl: "#F7F4EF",
  lightLavender: "#F7F4EF",
  softLilac: "#CFC3E0",
} as const;
