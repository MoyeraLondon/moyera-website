import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Footer } from "../components/Footer";
import { getSite } from "../lib/content";
import { BRAND_MOTTO } from "../lib/brand";
import { expandedStylesheetOrder } from "./stylesheet-order";

async function renderFooter() {
  return renderToStaticMarkup(createElement(Footer, { site: await getSite() }));
}

function linkRows(markup: string) {
  return Array.from(
    markup.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g),
    ([, href, label]) => [href, label]
  );
}

describe("footer refinement", () => {


  it("places labelled social icons below contact details with the exact supplied destinations", async () => {
    const site = await getSite();
    const html = await renderFooter();
    const socials =
      html.match(/<div class="footer-social-links">([\s\S]*?)<\/div>/)?.[1] ??
      "";
    expect(html.indexOf('class="footer-socials"')).toBeGreaterThan(
      html.indexOf(site.location)
    );
    expect(html).toContain('class="eyebrow">Follow us</h2>');
    const links = Array.from(
      socials.matchAll(/<a\b([^>]+)>[\s\S]*?<\/a>/g),
      ([, attributes]) => attributes
    );
    expect(links).toHaveLength(2);
    expect(links[0]).toContain(
      'href="https://www.linkedin.com/company/moyera-london/?viewAsMember=true"'
    );
    expect(links[1]).toContain(
      'href="https://www.instagram.com/moyeralondon/"'
    );
    for (const [index, platform] of ["LinkedIn", "Instagram"].entries()) {
      expect(links[index]).toContain('target="_blank"');
      expect(links[index]).toContain('rel="noopener noreferrer"');
      expect(links[index]).toContain(
        `aria-label="MOYERA London on ${platform} (opens in a new tab)"`
      );
    }
    expect(socials.match(/aria-hidden="true"/g)).toHaveLength(2);
    expect(socials).toContain("lucide-linkedin");
    expect(socials).toContain("lucide-instagram");
  });


});
