export const LEGAL_UPDATED_DATE = "2026-12-08";
export const LEGAL_UPDATED_LABEL = "8 DECEMBER 2026";
export const LEGAL_POLICY_META = {
  privacy: {
    path: "/privacy-policy",
    title: "Privacy Policy | MOYERA London",
    description: "How MOYERA London collects, uses and protects your personal information, your rights under UK GDPR, and how to contact us about your data.",
    label: "LEGAL · PRIVACY POLICY",
    firstLine: "Your information.",
    secondLine: "Handled with intention.",
    subtitle: "How MOYERA London collects, uses and protects personal information when you visit our website or get in touch with us.",
    alt: "Close-up of a laptop keyboard, MOYERA London privacy policy",
  },
  cookies: {
    path: "/cookies",
    title: "Cookies Policy | MOYERA London",
    description: "Which cookies MOYERA London uses, why we use Google analytics and advertising cookies only with your consent, and how to change your choice.",
    label: "LEGAL · COOKIES",
    firstLine: "Privacy, without",
    secondLine: "unnecessary tracking.",
    subtitle: "We use Google analytics and advertising cookies only if you accept them. This page explains what they do and how to change your choice at any time.",
    alt: "Computer workstation in a server room, MOYERA London cookies policy",
  },
} as const;

export interface LegalCookie {
  name: string;
  purpose: string;
  provider: string;
  expiry: string;
}
/** What the website stores. Google cookies are set only after the visitor accepts them in the cookie banner. */
export const COOKIE_INVENTORY: readonly LegalCookie[] = [
  {
    name: "moyera-cookie-consent",
    purpose: "Remembers whether you accepted or rejected optional cookies, so we do not ask again on every page. Stored in your browser, not sent to anyone. Strictly necessary.",
    provider: "MOYERA (this website)",
    expiry: "Until you clear your browser data",
  },
  {
    name: "_ga, _ga_*",
    purpose: "Google Analytics: tells visits apart so we can see how the website is used. Only set if you accept.",
    provider: "Google",
    expiry: "Up to 2 years",
  },
  {
    name: "_gcl_au and other Google Ads cookies",
    purpose: "Google Ads: measures whether our adverts lead to visits and enquiries. Only set if you accept.",
    provider: "Google",
    expiry: "Up to 13 months",
  },
];
