import { restoreExactlyOnce } from "./privacy-policy-amendment-helpers";

// Text inspected in the parent's final approved Cookies implementation. These
// are the entire exception list; original fixture hashes remain unchanged.
export const APPROVED_COOKIE_DESCRIPTION = "Read MOYERA London's current cookie observations and plans for Google Analytics, which is not currently enabled, and how to manage cookies.";
export const ORIGINAL_COOKIE_DESCRIPTION = "MOYERA London uses only essential cookies. No analytics, no advertising and no tracking. Find out which cookies we use and how to manage them.";
export const APPROVED_COOKIE_SUBTITLE = "Google Analytics is planned but is not currently enabled. This page explains our current cookie observations and how this will change.";
export const ORIGINAL_COOKIE_SUBTITLE = "This website only uses the cookies it needs to work. No advertising, no analytics and no tracking across other sites.";
export const APPROVED_COOKIE_TEXT_REPLACEMENTS = [
  [APPROVED_COOKIE_SUBTITLE, ORIGINAL_COOKIE_SUBTITLE],
  ["Analytics and marketing cookies are not currently enabled. Google Analytics is planned, and the required privacy and consent controls will be in place before it is switched on.", "Because we only use essential cookies, you will not see a cookie banner."],
  ["NONE OBSERVED Strictly necessary No application cookies were observed in the limited website check. This is not a complete audit of every visitor interaction.", "IN USE Strictly necessary Needed for the website to load, stay secure and send your enquiry. They cannot be switched off."],
  ["PLANNED Analytics Google Analytics is planned but is not currently enabled.", "NOT USED Analytics We do not measure visits with tools such as Google Analytics."],
  ["No application cookies were observed in the limited website check. This does not establish that every visitor interaction or hosting feature is cookie-free.", "[Cookies text to follow]"],
  ["Current cookie observations", "Essential cookies in detail"],
  ["Cookie observations: name, purpose, provider and expiry", "Observed essential cookies: name, purpose, provider and expiry"],
  ["You can block or delete cookies in your browser settings.", "You can block or delete cookies in your browser settings. If you block essential cookies, parts of this website, such as the contact form, may not work."],
  ["Planned Google Analytics Before enabling Google Analytics, we will update this page with the actual technologies, purposes, providers and durations, and put the required privacy and consent controls in place.", "If this changes If we ever add analytics or other optional cookies, we will update this page and ask for your consent before they are switched on."],
] as const;

export function cookiesTextBeforeApproval(text: string): string {
  for (const [approved, original] of APPROVED_COOKIE_TEXT_REPLACEMENTS) text = restoreExactlyOnce(text, approved, original);
  return text;
}

// Restore only exact description/subtitle strings. Hashing this reconstructed
// file still protects every Privacy field, all other Cookies fields, dates,
// types, comments, the empty inventory, whitespace, and any global additions.
export function sourceBeforeCookiesApproval(source: string, path: string): string {
  if (path !== "lib/legal-policy.ts") return source;
  source = restoreExactlyOnce(source, `description: "${APPROVED_COOKIE_DESCRIPTION}"`, `description: "${ORIGINAL_COOKIE_DESCRIPTION}"`);
  return restoreExactlyOnce(source, `subtitle: "${APPROVED_COOKIE_SUBTITLE}"`, `subtitle: "${ORIGINAL_COOKIE_SUBTITLE}"`);
}
