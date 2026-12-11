import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import type { BusinessArm } from "@/lib/business";
import { BUSINESS_NAMES } from "@/lib/business";
import type { BusinessMedia } from "@/lib/content";
import defaultHome from "@/content/cms-home.json";
import { MotionMedia } from "./MotionMedia";
import { HOME_HERO_VIDEO_LABEL } from "@/lib/home-hero-media";

export function CinematicHero({
  arm,
  media,
  identityTagline,
  homepage = false,
  homeContent = defaultHome,
}: {
  arm: BusinessArm;
  media: BusinessMedia;
  identityTagline?: string;
  homepage?: boolean;
  homeContent?: Pick<typeof defaultHome, "heroLine" | "heroEmphasis" | "heroSummary">;
}) {
  const london = arm === "london";
  return (
    <section
      className={`cinematic-hero cinematic-${arm}${homepage ? " cinematic-homepage" : ""}`}
      aria-labelledby={`${arm}-hero-title`}
    >
      <MotionMedia
        media={media}
        label={BUSINESS_NAMES[arm]}
        visualiser={london && !homepage}
        playText={london ? "Play transformation film" : "Play studio film"}
        iconOnly={homepage}
        posterOnlyOnMobile={homepage}
        videoLabel={homepage ? HOME_HERO_VIDEO_LABEL : undefined}
        posterSize={homepage ? { width: 1920, height: 1080 } : undefined}
      />
      <div
        className={london ? "consultancy-viewfinder" : "studio-viewfinder"}
        aria-hidden="true"
      >
        <span className="viewfinder-corner corner-tl" />
        <span className="viewfinder-corner corner-tr" />
        <span className="viewfinder-corner corner-bl" />
        <span className="viewfinder-corner corner-br" />
        {!homepage ? (
          <span className="viewfinder-caption">
            {london
              ? "STRATEGY / TECHNOLOGY / CHANGE"
              : "IMAGE / IDENTITY / MOTION"}
          </span>
        ) : null}
        {!london ? <span className="viewfinder-focus" /> : null}
      </div>
      <div className="wrap cinematic-content">
        <p className="cinematic-identity">
          {BUSINESS_NAMES[arm]}
          <span>
            {identityTagline ??
              (london
                ? "Technology & transformation"
                : "Photography & creative production")}
          </span>
        </p>
        <h1 id={`${arm}-hero-title`}>
          {homepage ? (
            <>
              {homeContent.heroLine}
              <br />
              <em>{homeContent.heroEmphasis}</em>
            </>
          ) : london ? (
            <>
              Technology.
              <br />
              <em>With direction.</em>
            </>
          ) : (
            <>
              A different
              <br />
              <em>way of seeing.</em>
            </>
          )}
        </h1>
        <div className="cinematic-bottom">
          <p>
            {homepage
              ? homeContent.heroSummary
              : london
                ? "Digital transformation and implementation. AI strategy and governance. Knowledge that moves organisations forward."
                : "Photography, brand identity and visual stories. Considered from the first idea to the final image."}
          </p>
          <Link href={london ? "/contact" : `/${arm}/contact`} className="cinematic-action">
            {london ? "Book a discovery session" : "Start a project"}
            {!homepage ? <ArrowUpRight size={19} aria-hidden="true" /> : null}
          </Link>
        </div>
      </div>
      {!homepage ? (
        <div className="cinematic-meta">
          <a href="#services">
            {london ? "Explore the consultancy" : "Explore the studio"}
            <ArrowDown size={14} aria-hidden="true" />
          </a>
          <span>
            Stock {london ? "advisory" : "photography"} footage / visual direction
          </span>
        </div>
      ) : null}
    </section>
  );
}
