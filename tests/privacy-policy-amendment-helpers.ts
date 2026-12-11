import assert from "node:assert/strict";

// Independently approved by the owner; never derive expected wording from the
// application amendment JSON, renderer constants, or rendered snapshots.
export const APPROVED_PRIVACY_AMENDMENTS = [
  {
    sectionId: "who-we-share-it-with",
    original: "Suppliers who support our business: Microsoft 365 (email, video conference provider and document storage), Netlify (website hosting), Revolut (business banking) ",
    runs: [
      { text: "Suppliers who support our business:", bold: true, italic: false },
      { text: " Microsoft 365 (email, video conference provider and document storage), Netlify (website hosting), Revolut (business banking), Resend (website enquiry email delivery), Google (website analytics and advertising measurement, only with your cookie consent)", bold: false, italic: false },
    ],
  },
  {
    sectionId: "cookies",
    original: "Our website uses strictly necessary cookies to make it work. We use analytics or marketing cookies only with your consent, which you can give or withdraw through the cookie banner. ",
    runs: [
      { text: "Our website uses strictly necessary storage to remember your cookie choice. We use Google analytics and advertising cookies only with your consent, which you can give or withdraw at any time through the cookie banner or “Cookie settings” at the bottom of every page. Our Cookies Policy lists the cookies we use.", bold: false, italic: false },
    ],
  },
] as const;
export const APPROVED_ANALYTICS_GLANCE = {
  title: "Cookies only with consent",
  text: "Google analytics and advertising cookies are used only if you accept them.",
} as const;
export const approvedPrivacyText = (original: string): string => {
  const amendment = APPROVED_PRIVACY_AMENDMENTS.find(entry => entry.original === original);
  return amendment ? amendment.runs.map(run => run.text).join("") : original;
};

export function restoreExactlyOnce(source: string, approved: string, original: string): string {
  assert.equal(source.split(approved).length, 2, `Exactly one approved migration: ${approved}`);
  return source.replace(approved, original);
}

// Used only against historical Privacy snapshots. All other text and every link
// remain protected, and a missing, duplicate, or altered exception must fail.
export function privacyTextBeforeAmendments(text: string): string {
  for (const amendment of APPROVED_PRIVACY_AMENDMENTS) {
    // The historical visibleText snapshot inserts spaces at original Word run
    // boundaries (email / comma and hostin / g). Preserve those exact old
    // snapshot bytes, not a newly normalized baseline. Source checks above
    // still use the untouched full original paragraph/run text.
    const originalSnapshot = amendment.sectionId === "who-we-share-it-with"
      ? "Suppliers who support our business: Microsoft 365 (email , video conference provider and document storage), Netlify (website hostin g), Revolut (business banking)"
      : amendment.original.trim();
    text = restoreExactlyOnce(text, amendment.runs.map(run => run.text).join(""), originalSnapshot);
  }
  return restoreExactlyOnce(text,
    `${APPROVED_ANALYTICS_GLANCE.title} ${APPROVED_ANALYTICS_GLANCE.text}`,
    "Consent for cookies We use analytics or marketing cookies only with your consent, which you can give or withdraw through the cookie banner.");
}
