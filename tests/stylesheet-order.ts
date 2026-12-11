import { readFileSync } from "node:fs";
import { resolve, relative, dirname, normalize } from "node:path";

export const LEGACY_STYLESHEET_ORDER = [
  "./font-delivery.css",
  "./globals.css",
  "./compact.css",
  "./character.css",
  "./consulting.css",
  "./footer-refinement.css",
  "./header-refinement.css",
  "./inner-page-banners.css",
  "./programme-details.css",
  "./closing-refinement.css",
  "./services-refinement.css",
  "./programme-comparison.css",
  "./responsive.css",
  "./square-lists.css",
  "./service-scope.css",
  "./why-redesign.css",
  "./delivery-redesign.css",
  "./footer-lilac.css",
  "./services-merged.css",
  "./our-values.css",
  "./about-introduction.css",
  "./brand-media-refinement.css",
  "./section-spacing.css",
  "./three-services.css",
  "./site-images.css",
  "./home-hero-media.css",
  "../components/seo-heading-reset.css",
  "./phone-tablet.css",
] as const;

function cssImports(source: string) {
  return [...source.matchAll(/@import\s+["']([^"']+\.css)["']\s*;/g)].map(
    match => match[1]
  );
}

function expandCss(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const base = dirname(file);
  return cssImports(source).flatMap(importPath => {
    const imported = resolve(base, importPath);
    const relativePath = normalize(relative(resolve(process.cwd(), "app"), imported));
    const displayPath = relativePath.startsWith("../")
      ? relativePath
      : `./${relativePath}`;
    return imported.endsWith("website-styles.css")
      ? expandCss(imported)
      : [displayPath];
  });
}

export function expandedStylesheetOrder() {
  const layout = readFileSync(resolve(process.cwd(), "app/layout.tsx"), "utf8");
  const directImports = [
    ...layout.matchAll(/import\s+["']([^"']+\.css)["'];?/g),
  ].map(match => match[1]);
  return directImports.flatMap(importPath => {
    const imported = resolve(process.cwd(), "app", importPath);
    return imported.endsWith("website-styles.css")
      ? expandCss(imported)
      : [importPath];
  });
}
