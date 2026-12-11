import { expect } from "vitest";

function replaceExactlyOnce(source: string, current: string, previous: string): string {
  expect(source.split(current), `Authorized legal source hook: ${current}`).toHaveLength(2);
  return source.replace(current, previous);
}

// Restore only the exact brief-17 edits. Original unrelated byte guards stay
// unchanged; a missing, duplicated or differently edited hook fails explicitly.
export function sourceBeforeLegalRedesign(source: string, path: string): string {
  if (path === "lib/routes.ts") {
    source = replaceExactlyOnce(source, 'import { LEGAL_POLICY_META } from "./legal-policy";\n', "");
    source = replaceExactlyOnce(source,
      '  { path: LEGAL_POLICY_META.privacy.path, title: LEGAL_POLICY_META.privacy.title, description: LEGAL_POLICY_META.privacy.description },',
      '  { path: "/privacy", title: "Privacy Policy | MOYERA London", description: "Information about contact details, enquiry forms and the current preview. Owner review is required before launch." },');
    source = replaceExactlyOnce(source,
      '  { path: LEGAL_POLICY_META.cookies.path, title: LEGAL_POLICY_META.cookies.title, description: LEGAL_POLICY_META.cookies.description },',
      '  { path: "/cookies", title: "Cookies | MOYERA London", description: "Read how this website handles essential preferences and optional analytics. No optional tracking is enabled in this implementation." },');
  }
  if (path === "app/[[...slug]]/page.tsx") {
    source = replaceExactlyOnce(source,
      '  if (route === "/privacy-policy" || route === "/cookies") return <PrivacyPage data={data} cookies={route === "/cookies"} />;',
      '  if (route === "/privacy" || route === "/cookies") return <PrivacyPage data={data} cookies={route === "/cookies"} />;');
  }
  if (path === "public/manus-routes.json") {
    source = replaceExactlyOnce(source, '"path": "/privacy-policy"', '"path": "/privacy"');
    source = replaceExactlyOnce(source, '"title": "Cookies Policy | MOYERA London"', '"title": "Cookies | MOYERA London"');
  }
  if (path === "components/Footer.tsx") {
    // Footer already had its client directive before this redesign.
    source = replaceExactlyOnce(source, 'import { usePathname } from "next/navigation";\n', "");
    source = replaceExactlyOnce(source, '  const pathname = usePathname();\n', "");
    source = replaceExactlyOnce(source,
      '<Link href="/privacy-policy" aria-current={pathname === "/privacy-policy" ? "page" : undefined}>Privacy Policy</Link>',
      '<Link href="/privacy">Privacy Policy</Link>');
    source = replaceExactlyOnce(source,
      '<Link href="/cookies" aria-current={pathname === "/cookies" ? "page" : undefined}>Cookies</Link>',
      '<Link href="/cookies">Cookies</Link>');
  }
  return source;
}

// Unlike main-content consent links, the old privacy route itself now redirects.
// Do not change canonicalFixtureLink: /privacy consent hrefs remain untouched.
export function legalFixtureRoute(path: string): string {
  return path === "/privacy" || path === "/london/privacy" ? "/privacy-policy" : path;
}
