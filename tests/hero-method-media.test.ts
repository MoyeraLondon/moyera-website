import { deliveredAsset, deliveredImage } from "./final-preview-image-helpers";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { CinematicHero } from "../components/CinematicHero";
import { ConsultingHomePage } from "../components/ConsultingPages";
import { LondonPage } from "../components/BusinessPages";
import { MotionMedia } from "../components/MotionMedia";
import { BUSINESS_NAMES } from "../lib/business";
import { getContent, type Content } from "../lib/content";
import { HOME_HERO_MEDIA, HOME_HERO_VIDEO_LABEL } from "../lib/home-hero-media";
import {
  attributes,
  cssDeclarations,
  cssRules,
  elementWithClass,
  HOME_OVERRIDE_PREFIX,
  METHOD_VIDEO_LABEL,
  visibleText,
} from "./hero-method-media-helpers";
import { expandedStylesheetOrder } from "./stylesheet-order";

// Encoded bytes, JSX source and real React SSR only: no browser or image viewing.
// These contracts supersede the authorized hero fingerprints, not contact/API,
// package/lock, other image mappings, foreground or legacy business media guards.
let data: Content;
let homeHero: string;
let homeMarkup: string;
let motionSource: string;
let heroSource: string;
let homeCss: string;
beforeAll(async () => {
  data = await getContent();
  homeMarkup = renderToStaticMarkup(createElement(ConsultingHomePage, { data }));
  homeHero = elementWithClass(homeMarkup, "section", "cinematic-homepage");
  [motionSource, heroSource, homeCss] = await Promise.all([
    readFile("components/MotionMedia.tsx", "utf8"),
    readFile("components/CinematicHero.tsx", "utf8"),
    readFile("app/home-hero-media.css", "utf8"),
  ]);
});

describe("Home Method hero: supplied media and unchanged foreground", () => {



  it("retains the icon-only 18px pause treatment and prevents its poster-only state bypassing policy", () => {
    // Approved draft hides controls until a permitted video is ready; no inert SSR control.
    expect(homeHero).not.toMatch(/<button\b|motion-toggle/);
    expect(motionSource).toContain('{hasVideo && (!guardedVideo || videoReady) ? (');
    expect(motionSource).toContain('aria-label={`${playing ? "Pause" : "Play"} ${label} background video`}');
    expect(motionSource).toContain('<Pause size={iconOnly ? 18 : 13} aria-hidden="true" />');
    expect(motionSource).toContain('<Play size={iconOnly ? 18 : 13} aria-hidden="true" />');
    expect(motionSource).toContain('if (!guardedVideo) setPermitted(true)');
    expect(motionSource).toContain("if (posterOnly) return;");
    expect(motionSource).toContain("if (playing) setWantsMotion(false)");
    expect(motionSource).toContain('className={`motion-toggle${iconOnly ? " motion-toggle-icon" : ""}`}');
  });

  it("applies the new URLs only at Home's media override, never mutating legacy site business media", async () => {
    const pages = await readFile("components/ConsultingPages.tsx", "utf8");
    expect(pages).toContain('media={{ ...data.site.businessMedia.london, ...HOME_HERO_MEDIA }}');
    expect(pages.match(/\.\.\.HOME_HERO_MEDIA/g)).toHaveLength(1);
    expect(await readFile("components/BusinessPages.tsx", "utf8")).not.toContain("HOME_HERO_MEDIA");
    expect(data.site.businessMedia.london.video).toBe("/manus-storage/london-advisory-african-team-v4_f41a71a5.mp4");
    expect(data.site.businessMedia.london.poster).toBe("/manus-storage/london-advisory-african-team-poster-v4_e82359b0.webp");
    expect(await readFile("content/site.json", "utf8")).not.toContain(HOME_HERO_MEDIA.video);
    expect(await readFile("content/site.json", "utf8")).not.toContain(HOME_HERO_MEDIA.poster);
  });
});

describe("shared MotionMedia: Home opts in, legacy defaults remain", () => {
  it("opts in to the phone policy, exact accessible label and intrinsic poster dimensions only for Home", () => {
    expect(heroSource).toContain("posterOnlyOnMobile={homepage}");
    expect(heroSource).toContain("videoLabel={homepage ? HOME_HERO_VIDEO_LABEL : undefined}");
    expect(heroSource).toContain("posterSize={homepage ? { width: 1920, height: 1080 } : undefined}");
    expect(heroSource).toContain("visualiser={london && !homepage}");
    expect(motionSource).toContain("posterOnlyOnMobile = false");
    expect(motionSource).toContain("posterOnlyOnMobile?: boolean");
    expect(motionSource).toContain("videoLabel?: string");
    expect(motionSource).toContain("posterSize?: { width: number; height: number }");
  });

  it("preserves the old London hero video, hidden poster, non-autoplay preload and text control", () => {
    const html = elementWithClass(renderToStaticMarkup(createElement(LondonPage, { data })), "section", "cinematic-london");
    const media = elementWithClass(html, "div", "motion-media");
    const videoTag = media.match(/<video\b[^>]*>/)![0];
    expect(attributes(videoTag)).toMatchObject({
      src: data.site.businessMedia.london.video,
      muted: "", loop: "", playsInline: "", preload: "none", "aria-hidden": "true", tabindex: "-1",
    });
    // SSR has no image ref/currentSrc yet; hydration reuses the selected cached candidate.
    expect(attributes(videoTag).poster).toBeUndefined();
    expect(videoTag).not.toMatch(/autoPlay|controls|aria-label=/);
    expect(attributes(media.match(/<img\b[^>]*>/)![0])).toMatchObject({ src: deliveredImage(data.site.businessMedia.london.poster), alt: "", "aria-hidden": "true" });
    expect(media).not.toContain("data-poster-only");
    expect(media).toContain(`aria-label="Play ${BUSINESS_NAMES.london} background video"`);
    expect(media).toContain("<span>Play transformation film</span>");
    expect(media).not.toContain("motion-toggle-icon");
    expect(media).toContain('<canvas class="signal-visualiser" aria-hidden="true"></canvas>');
    expect(html).not.toContain(HOME_HERO_MEDIA.poster);
    expect(html).not.toContain(METHOD_VIDEO_LABEL);
  });

  it("retains both arms' standalone legacy defaults and applies dimensions/label only when requested", () => {
    for (const arm of ["london", "studios"] as const) {
      const media = data.site.businessMedia[arm];
      const html = renderToStaticMarkup(createElement(MotionMedia, { media, label: BUSINESS_NAMES[arm] }));
      expect(html).toContain(`src="${media.video}"`);
      expect(html).toContain('preload="none"');
      expect(html).toContain("<span>Play motion</span>");
      expect(html).not.toMatch(/data-poster-only|autoPlay|motion-toggle-icon/);
      const poster = attributes(html.match(/<img\b[^>]*>/)![0]);
      expect(poster).toMatchObject({ alt: "", "aria-hidden": "true" });
      const responsive = arm === "london" ? deliveredAsset(media.poster) : undefined;
      expect(poster.width).toBe(responsive ? String(responsive.width) : undefined);
      expect(poster.height).toBe(responsive ? String(responsive.height) : undefined);
    }
    const custom = renderToStaticMarkup(createElement(MotionMedia, {
      media: data.site.businessMedia.london, label: BUSINESS_NAMES.london,
      videoLabel: METHOD_VIDEO_LABEL, posterSize: { width: 1920, height: 1080 },
    }));
    expect(attributes(custom.match(/<video\b[^>]*>/)![0])["aria-label"]).toBe(METHOD_VIDEO_LABEL);
    expect(attributes(custom.match(/<video\b[^>]*>/)![0])["aria-hidden"]).toBeUndefined();
    expect(attributes(custom.match(/<img\b[^>]*>/)![0])).toMatchObject({ alt: METHOD_VIDEO_LABEL, width: String(deliveredAsset(data.site.businessMedia.london.poster).width), height: String(deliveredAsset(data.site.businessMedia.london.poster).height) });
    const studio = renderToStaticMarkup(createElement(CinematicHero, { arm: "studios", media: data.site.businessMedia.studios }));
    expect(studio).toContain(`src="${data.site.businessMedia.studios.video}"`);
    expect(studio).not.toContain(METHOD_VIDEO_LABEL);
  });

  it("gates Home mounting behind permission and preserves reduced-motion, Save-Data, viewport, failure and pause policies", () => {
    expect(motionSource).toContain("const [permitted, setPermitted] = useState(false)");
    expect(motionSource).toContain("const guardedVideo = posterFirst || posterOnlyOnMobile");
    expect(motionSource).toContain("const posterOnly = guardedVideo && (!permitted || !posterReady)");
    expect(motionSource).toContain("const hasVideo = Boolean(media.video) && !failed && !posterOnly");
    expect(motionSource).toContain("if (allowed && posterFirst && phone.matches)");
    expect(motionSource).toContain("}, 3000)");
    expect(motionSource).toContain("if (motionTimer) clearTimeout(motionTimer)");
    expect(motionSource).toContain("window.cancelIdleCallback?.(idle)");
    expect(motionSource).toContain('window.matchMedia("(prefers-reduced-motion: reduce)")');
    expect(motionSource.replace(/\s+/g, " ")).toContain('window.matchMedia( "(max-width: 767.98px), (pointer: coarse) and (max-height: 500px) and (max-width: 1024px)" )');
    expect(motionSource.replace(/\s+/g, " ")).toContain("!preference.matches && !connection?.saveData");
    expect(motionSource).toContain("(!posterOnlyOnMobile || !phone.matches)");
    expect(motionSource).toMatch(/if \(!allowed\) \{\s*video\.current\?\.pause\(\);\s*setPlaying\(false\);/);
    for (const query of ["preference", "phone"]) {
      expect(motionSource).toContain(`${query}.addEventListener("change", update)`);
      expect(motionSource).toContain(`${query}.removeEventListener("change", update)`);
    }
    expect(motionSource).toContain("IntersectionObserver");
    expect(motionSource).toContain("observer.disconnect()");
    expect(motionSource).toContain("!permitted || !inView || !wantsMotion || failed");
    expect(motionSource).toContain("{hasVideo ? (");
    expect(motionSource).toMatch(/onError=\{\(\) => \{\s*setFailed\(true\);\s*setPlaying\(false\);/);
    expect(motionSource).toContain('alt={videoLabel && (posterOnly || !playing) ? videoLabel : ""}');
  });

  it("configures permitted desktop Home video for autoplay, muted loop and inline playback without native controls", () => {
    const video = motionSource.match(/<video\b[\s\S]*?\/>/)![0];
    expect(video).toContain("src={media.video}");
    expect(video.replace(/\s+/g, " ")).toContain("poster={ guardedVideo ? undefined : poster.current?.currentSrc || undefined }");
    expect(video.replace(/\s+/g, " ")).toContain("autoPlay={ (guardedVideo && permitted && inView && wantsMotion) || undefined }");
    expect(video).toMatch(/\bmuted\s+loop\s+playsInline\b/);
    expect(video).toContain('preload={guardedVideo ? "metadata" : "none"}');
    expect(video).toContain("aria-label={videoLabel}");
    expect(video).toContain("onPlay={() => setPlaying(true)}");
    expect(video).toContain("onPause={() => setPlaying(false)}");
    expect(video).not.toMatch(/\bcontrols\b/);
  });
});

describe("Home Method hero: late, color-preserving media-only CSS", () => {


  it("keeps the media in color, uses the exact 20%-left to transparent-right plum gradient and focuses desktop cover on the right", () => {
    const desktop = homeCss.split("@media")[0];
    expect(cssDeclarations(desktop, HOME_OVERRIDE_PREFIX).filter).toBe("none");
    for (const child of ["motion-video", "motion-poster"]) {
      expect(cssDeclarations(desktop, `${HOME_OVERRIDE_PREFIX} > .${child}`)).toMatchObject({ filter: "none", "object-fit": "cover", "object-position": "100% 50%" });
    }
    expect(cssDeclarations(desktop, `${HOME_OVERRIDE_PREFIX} > .motion-shade`)).toEqual({
      filter: "none", background: "linear-gradient(90deg, rgba(78, 53, 84, 0.2) 0%, rgba(78, 53, 84, 0) 100%)",
    });
  });

  it("adds only redundant phone/reduced-motion video hiding, with the phone poster keeping its text-side crop", () => {
    const [desktopAndPhone, reduced] = homeCss.split("@media (prefers-reduced-motion: reduce)");
    const phone = desktopAndPhone.split("@media (max-width: 767.98px)")[1];
    expect(phone).toBeDefined();
    expect(reduced).toBeDefined();
    expect(cssDeclarations(phone, `${HOME_OVERRIDE_PREFIX} > .motion-video`)).toEqual({ display: "none" });
    expect(cssDeclarations(phone, `${HOME_OVERRIDE_PREFIX} > .motion-poster`)).toEqual({ "object-position": "0% 50%" });
    expect(cssDeclarations(reduced, `${HOME_OVERRIDE_PREFIX} > .motion-video`)).toEqual({ display: "none" });
  });
});
