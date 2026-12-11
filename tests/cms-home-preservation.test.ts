import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import defaultHome from "../content/cms-home.json";
import programmes from "../content/flagship-programmes.json";
import { CinematicHero } from "../components/CinematicHero";
import { ConsultingApproachPage, ConsultingHomePage, ConsultingServicesPage } from "../components/ConsultingPages";
import { getContent } from "../lib/content";

// Freeze the pre-CMS copy as a render fixture, not as a requirement on future
// editorial saves: changing cms-home.json must not make these tests fail.
const original = {
  heroLine: "Your next Era.",
  heroEmphasis: "Starts with understanding.",
  heroSummary: "We help organisations understand, adopt and lead change, through training, strategy and implementation.",
  identityTagline: "TRAINING · STRATEGY · IMPLEMENTATION",
  introTitle: "A New Era",
  introEmphasis: "of Understanding.",
  introLead: "We help organisations see what needs to change, make it happen, and build the skills to keep improving.",
  introBody: "From strategy and AI adoption to project delivery and training, we work alongside your team at every step, bringing in trusted specialist partners when the work calls for it.",
  closingLead: "Let's talk about",
  closingEmphasis: "your next Era.",
  closingText: "Book a free 30-minute discovery session. Tell us about your challenge and we'll give you an honest view of where to start, and whether we're the right fit.",
  closingLabel: "Book a discovery session",
};

const edited = {
  heroLine: "Edited hero",
  heroEmphasis: "Edited hero emphasis",
  heroSummary: "Edited hero summary",
  identityTagline: "EDITED IDENTITY",
  introTitle: "Edited intro",
  introEmphasis: "Edited intro emphasis",
  introLead: "Edited intro lead",
  introBody: "Edited intro body <script>not markup</script>",
  closingLead: "Edited closing",
  closingEmphasis: "Edited closing emphasis",
  closingText: "Edited closing text",
  closingLabel: "Edited closing button",
};

function render(element: React.ReactElement) {
  return renderToStaticMarkup(element);
}

function otherSections(html: string) {
  return html
    .replace(/<section class="cinematic-hero cinematic-london cinematic-homepage"[\s\S]*?<\/section>/, "[hero]")
    .replace(/<section class="section consulting-intro"[\s\S]*?<\/section>/, "[intro]")
    .replace(/<section class="end-cta dark-section end-cta-centred"[\s\S]*?<\/section>/, "[closing]");
}

describe("homepage CMS preservation", () => {


  it("uses the saved JSON as the default, without legacy programme image fields", async () => {
    const data = await getContent();
    expect(render(createElement(ConsultingHomePage, { data }))).toBe(render(createElement(ConsultingHomePage, { data, homeContent: defaultHome })));
    expect(Object.keys(defaultHome).sort()).toEqual(Object.keys(original).sort());
    expect(Object.keys(defaultHome).every(key => !key.startsWith("programme"))).toBe(true);
  });


  it("does not alter either standalone business hero when homepage content changes", async () => {
    const data = await getContent();
    for (const arm of ["london", "studios"] as const) {
      const props = { arm, media: data.site.businessMedia[arm] };
      expect(render(createElement(CinematicHero, { ...props, homeContent: edited }))).toBe(render(createElement(CinematicHero, props)));
    }
  });

  it("reads saved changes by default on the homepage only and keeps About and Services unchanged", async () => {
    const data = await getContent();
    const servicesBefore = render(createElement(ConsultingServicesPage, { data }));
    const aboutBefore = render(createElement(ConsultingApproachPage, { data }));
    vi.resetModules();
    vi.doMock("../content/cms-home.json", () => ({ default: edited }));
    try {
      const pages = await import("../components/ConsultingPages");
      const html = render(createElement(pages.ConsultingHomePage, { data }));
      expect(html).toContain('<h1 id="london-hero-title">Edited hero<br/><em>Edited hero emphasis</em></h1>');
      expect(html).toContain('<p>Edited closing text</p>');
      expect(render(createElement(pages.ConsultingServicesPage, { data }))).toBe(servicesBefore);
      expect(render(createElement(pages.ConsultingApproachPage, { data }))).toBe(aboutBefore);
    } finally {
      vi.doUnmock("../content/cms-home.json");
      vi.resetModules();
    }
  });

  it("keeps edited flagship data and photos shared between Home and Services, ignoring old home image keys", async () => {
    const data = await getContent();
    const updatedProgrammes = programmes.map((programme, index) => index === 0 ? {
      ...programme,
      title: "Updated flagship title",
      duration: "Updated flagship duration",
      promise: "Updated flagship promise",
      image: "/images/flagship/edited-test-photo.webp",
      focal: "40% 20%",
    } : programme);
    const withLegacyImage = { ...edited, programmeDigitalLeadershipImage: "/images/legacy-override.webp" };
    vi.resetModules();
    vi.doMock("../content/flagship-programmes.json", () => ({ default: updatedProgrammes }));
    vi.doMock("../content/cms-home.json", () => ({ default: withLegacyImage }));
    try {
      const pages = await import("../components/ConsultingPages");
      const home = render(createElement(pages.ConsultingHomePage, { data }));
      const services = render(createElement(pages.ConsultingServicesPage, { data }));
      for (const html of [home, services]) {
        expect(html).toContain("Updated flagship title");
        expect(html).toContain("Updated flagship duration");
        expect(html).toContain("Updated flagship promise");
        expect(html).toContain('src="/images/flagship/edited-test-photo.webp"');
        expect(html).toContain('object-position:40% 20%');
        expect(html).not.toContain("/images/legacy-override.webp");
      }
    } finally {
      vi.doUnmock("../content/flagship-programmes.json");
      vi.doUnmock("../content/cms-home.json");
      vi.resetModules();
    }
  });
});
