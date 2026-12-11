import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BRAND_MOTTO } from "../lib/brand";
import { getContent } from "../lib/content";
import defaultHome from "../content/cms-home.json";
import { ConsultingHomePage } from "../components/ConsultingPages";
import { LondonPage, StudiosPage } from "../components/BusinessPages";
import { CinematicHero } from "../components/CinematicHero";
import { attributes, elementWithClass, visibleText } from "./hero-method-media-helpers";

describe("15 November homepage hero and preview edits", () => {

  it("uses one shared boxed header identity without replacing menu state", async () => {
    const header = await readFile("components/Header.tsx", "utf8");
    const brand = await readFile("components/Brand.tsx", "utf8");
    expect(header).not.toContain("BRAND_MOTTO");
    expect(header).not.toContain('className="brand-label"');
    expect(header).toContain('<Wordmark decorative tone="plum" lockup="core" priority />');
    expect(header).not.toContain('pathname === "/"');
    expect(header).not.toContain("moyera-logo-owner-nov15.png");
    expect(brand).toContain("src={src ?? logos[tone]}");
    expect(header).toContain("const [open, setOpen] = useState(false)");
    expect(header).toContain('event.key === "Escape"');
    expect(header).toContain("document.body.style.overflow = oldOverflow");
    expect(header).toContain("NAVIGATION_LINKS.map");
  });

  it("uses icon-only controls on the homepage while preserving video preferences and toggle state", async () => {
    const motion = await readFile("components/MotionMedia.tsx", "utf8");
    const hero = await readFile("components/CinematicHero.tsx", "utf8");
    expect(hero).toContain("iconOnly={homepage}");
    expect(motion).toContain("iconOnly = false");
    expect(motion).toMatch(/!iconOnly \?\s*\(\s*<span>/);
    expect(motion).toContain("hasVideo && (!guardedVideo || videoReady)");
    expect(motion).toContain("onClick={toggleMotion}");
    expect(motion).toContain('aria-label={`${playing ? "Pause" : "Play"} ${label} background video`}');
    expect(motion).toContain("if (posterOnly) return;");
    expect(motion).toContain("prefers-reduced-motion: reduce");
    expect(motion).toMatch(/!preference\.matches\s*&&\s*!connection\?\.saveData/);
    expect(motion).toContain("if (playing) setWantsMotion(false)");
    expect(motion).toContain("onPlay={() => setPlaying(true)}");
    expect(motion).toContain("onPause={() => setPlaying(false)}");
  });

  it("scopes the smaller two-line headline and bottom-row CTA to the homepage", async () => {
    const css = await readFile("app/consulting.css", "utf8");
    const scoped = css.slice(css.indexOf("/* Homepage hero:"));
    expect(scoped).toContain("font-size: clamp(46.2px, 5.04vw, 68.6px)");
    expect(scoped).toContain("white-space: nowrap");
    expect(scoped).toContain("container-type: inline-size");
    expect(scoped).toContain("display: flex");
    expect(scoped).toContain("align-items: center");
    expect(scoped).toContain("margin-inline-start: auto");
    expect(scoped).toContain("justify-content: center");
    expect(scoped).toContain("text-align: center");
    expect(scoped).toContain("max(0px, (100% - 1380px) / 2)");
    expect(scoped).not.toContain("grid-row:");
    expect(scoped).toContain("background: #fff");
    expect(scoped).toContain("color: var(--purple)");
    expect(scoped).toContain("font-weight: 700");
    expect(scoped).toContain("padding: 14px 18px");
    expect(scoped).toContain("font-size: 13px");
    expect(scoped).toContain("text-transform: uppercase");
    expect(scoped).toContain("letter-spacing: 0.07em");
    expect(scoped).toContain(".cinematic-homepage .cinematic-action:hover");
    expect(scoped).toContain("background: transparent");
    expect(scoped).toContain("@media (max-width: 800px)");
    expect(scoped).toContain("flex-direction: column");
    expect(scoped).toContain("width: 100%");
    expect(scoped).toContain("prefers-reduced-motion: reduce");
  });
});
