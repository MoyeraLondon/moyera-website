import { readFile } from "node:fs/promises";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import Page from "../app/[[...slug]]/page";
import { BusinessContactPage } from "../components/BusinessEditorialPages";
import { ContactContent } from "../components/ContactContent";
import { PageHero } from "../components/Primitives";
import { legacyDestination } from "../lib/routes";
import { getContent, type Content } from "../lib/content";
import { CONTACT_BANNER_PHOTO } from "../lib/banner-photos";
vi.mock("next/navigation", () => ({ usePathname: () => "/contact", permanentRedirect: (to: string) => { throw new Error(`REDIRECT:${to}`); }, notFound: () => { throw new Error("NOT_FOUND"); } }));
// Source and SSR only: no browser, image opening, network or actual email delivery.
const plain = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
function rule(css: string, selector: string) {
  const blocks = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s.split(/,(?![^()]*\))/).map(v => v.trim()).includes(selector));
  expect(blocks.length, selector).toBeGreaterThan(0);
  return Object.fromEntries([...blocks[0][2].matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim().replace(/\s+/g, " ")]));
}
let data: Content;
let html: string;
let css: string;
let photoCss: string;
beforeAll(async () => {
  [data, css, photoCss] = await Promise.all([getContent(), readFile("app/contact-redesign.css", "utf8"), readFile("app/photo-banners.css", "utf8")]);
  html = renderToStaticMarkup(createElement(BusinessContactPage, { data, arm: "london" }));
});
describe("bounded London Contact redesign", () => {
  it("requires the exact privacy consent, retains the hidden honeypot and has one plain SEND ENQUIRY button", () => {
    const consent = html.match(/<label class="contact-form-consent full-width">[\s\S]*?<\/label>/)![0];
    expect(plain(consent)).toBe("I agree to MOYERA using these details to reply to my enquiry. See our Privacy Policy .");
    expect(consent).toContain('<a href="/privacy">Privacy Policy</a>');
    expect(consent).toMatch(/<input(?=[^>]*type="checkbox")(?=[^>]*name="consent")(?=[^>]*required="")[^>]*>/);
    expect(html).toMatch(/<div class="honeypot" hidden="" aria-hidden="true">[\s\S]*?<input(?=[^>]*name="website")(?=[^>]*tabindex="-1")[^>]*/);
    const formMarkup = html.match(/<form\b[\s\S]*?<\/form>/)![0];
    const buttons = [...formMarkup.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)];
    expect(buttons).toHaveLength(1);
    expect(buttons[0][1]).toBe("SEND ENQUIRY");
    expect(buttons[0][0]).not.toMatch(/<svg|↗|→|square-marker/);
  });
  it("defines the ivory 40/60 layout, full-height plum panel, white corner and exact square 44px card", () => {
    const desktop = css.split("@media")[0];
    expect(rule(desktop, ".contact-redesign-section").background).toBe("#f7f4ef");
    expect(rule(desktop, ".contact-redesign-grid")).toMatchObject({ display: "grid", "grid-template-columns": "minmax(0, 2fr) minmax(0, 3fr)", "align-items": "stretch" });
    expect(rule(desktop, ".contact-conversation")).toMatchObject({ background: "#4e3554", color: "#fff", display: "flex", "flex-direction": "column" });
    const corner = rule(desktop, ".contact-conversation::after");
    expect(corner["border-top"]).toMatch(/^1px solid rgba\(255, 255, 255,/);
    expect(corner["border-right"]).toBe(corner["border-top"]);
    expect(rule(desktop, ".contact-conversation .contact-panel-motto").margin).toBe("auto 0 0");
    expect(rule(desktop, ".contact-message-card")).toMatchObject({ padding: "44px", background: "#fff", border: "1px solid #cfc3e0", "border-top": "3px solid #4e3554", "border-radius": "0" });
    expect(rule(desktop, '.contact-enquiry-form input:not([type="checkbox"]):not([name="website"])')).toMatchObject({ height: "52px", background: "#fff", border: "1px solid #cfc3e0", "border-radius": "0" });
    expect(rule(desktop, ".contact-enquiry-form input:focus").outline).toBe("2px solid #4e3554");
    expect(rule(desktop, ".contact-form-actions button")).toMatchObject({ background: "#4e3554", color: "#fff", "text-transform": "uppercase" });
    expect(rule(css.slice(css.indexOf("@media")), ".contact-redesign-grid")["grid-template-columns"]).toBe("minmax(0, 1fr)");
    expect(rule(css.slice(css.indexOf("@media")), ".contact-enquiry-form")["grid-template-columns"]).toBe("minmax(0, 1fr)");
  });
  it("leaves Studios on the legacy form and banner rather than opting other businesses into the redesign", () => {
    const studios = renderToStaticMarkup(createElement(BusinessContactPage, { data, arm: "studios" }));
    expect(studios).toContain('class="enquiry-form"');
    expect(studios).toContain('name="type"');
    expect(studios).toContain("An idea worth<br/><em>bringing to life?</em>");
    expect(studios).not.toMatch(/contact-redesign|contact-message-card|page-hero-photo--marble/);
    expect(renderToStaticMarkup(createElement(ContactContent))).toContain('class="contact-enquiry-form"');
  });
});
