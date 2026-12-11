import { PROGRAMME_BROCHURE_HREFS } from "@/lib/programme-brochures";
import { programmeSectionHref } from "@/lib/programme-sections";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import type { BusinessMedia } from "@/lib/content";
import { BUSINESS_NAMES } from "@/lib/business";
import { HOME_HERO_VIDEO_LABEL } from "@/lib/home-hero-media";
import { offeringCategory } from "@/lib/project-implementation";
import type { Programme } from "./FlagshipProgrammeDetails";
import { MotionMedia } from "./MotionMedia";
import { SiteImage } from "./SiteImage";
import { ImplementationImage } from "./ImplementationImage";
import defaultHome from "@/content/cms-home.json";

export const IMPLEMENTATION_BROCHURE =
  PROGRAMME_BROCHURE_HREFS["leadership-lab"];

/** Home-only composition: preserve the legacy hero and its callers unchanged. */
export function Draft21HomeHero({
  media,
  title,
  homeContent = defaultHome,
}: {
  media: BusinessMedia;
  title?: ReactNode;
  homeContent?: Pick<
    typeof defaultHome,
    "heroLine" | "heroEmphasis" | "heroSummary" | "identityTagline"
  >;
}) {
  return (
    <section
      className="cinematic-hero cinematic-london cinematic-homepage"
      aria-labelledby="london-hero-title"
    >
      <MotionMedia
        media={media}
        label={BUSINESS_NAMES.london}
        playText="Play transformation film"
        iconOnly
        posterFirst
        videoLabel={HOME_HERO_VIDEO_LABEL}
        posterSize={{ width: 1920, height: 1080 }}
      />
      <div className="consultancy-viewfinder" aria-hidden="true">
        <span className="viewfinder-corner corner-tl" />
        <span className="viewfinder-corner corner-tr" />
        <span className="viewfinder-corner corner-bl" />
        <span className="viewfinder-corner corner-br" />
      </div>
      <div className="wrap cinematic-content">
        <p className="cinematic-identity">
          {BUSINESS_NAMES.london}
          <span>{homeContent.identityTagline}</span>
        </p>
        <h1 id="london-hero-title">
          {title ?? (
            <>
              {homeContent.heroLine}
              <br />
              <em>{homeContent.heroEmphasis}</em>
            </>
          )}
        </h1>
        <div className="cinematic-bottom">
          <p>{homeContent.heroSummary}</p>
          <div className="hero-actions">
            <Link
              href="/contact#book"
              className="cinematic-action draft21-discovery-cta"
            >
              Book a free discovery session
            </Link>
            <Link href="/what-we-do" className="hero-secondary-action">
              Explore our services
            </Link>
          </div>
        </div>
        <nav className="hero-service-links" aria-label="Our services">
          <Link href="/training-development">Training</Link>
          <Link href="/digital-transformation-implementation">Digital Transformation</Link>
          <Link href="/ai-strategy-governance">AI Strategy</Link>
        </nav>
      </div>
    </section>
  );
}

/** Same photo-card markup and styling, with only the approved offer action changed. */
export function Draft21ProgrammeCard({
  programme,
}: {
  programme: Pick<
    Programme,
    "id" | "title" | "duration" | "promise" | "image" | "focal"
  >;
}) {
  return (
    <a
      className="offer-card programme-photo-card"
      href={programmeSectionHref(programme.id)}
      data-programme={programme.id}
    >
      {programme.id === "leadership-lab" ? (
        <ImplementationImage
          className="programme-photo"
          src={programme.image}
          imageVariant="card"
          sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 25vw"
          style={{ objectPosition: programme.focal }}
        />
      ) : (
        <SiteImage
          className="programme-photo"
          src={programme.image}
          imageVariant="card"
          alt={programme.title}
          loading="lazy"
          decoding="async"
          style={{ objectPosition: programme.focal }}
        />
      )}
      <div className="programme-card-copy">
        <span className="programme-duration">
          {offeringCategory(programme.id)}
        </span>
        <span className="programme-duration">{programme.duration}</span>
        <h3>{programme.title}</h3>
        <p>{programme.promise}</p>
        <span className="programme-button">
          Learn more <ArrowUpRight size={16} aria-hidden="true" />
        </span>
      </div>
    </a>
  );
}

export function ImplementationBrochureLink({
  title = "Project Implementation & Change Adoption",
}: {
  title?: string;
}) {
  return (
    <a
      href={IMPLEMENTATION_BROCHURE}
      className="action-link programme-enquiry-button programme-brochure-button"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Download Brochure — ${title} (PDF, opens in a new tab)`}
    >
      <span>Download Brochure</span>
    </a>
  );
}
