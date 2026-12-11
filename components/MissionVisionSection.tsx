import { SiteImage } from "./SiteImage";
import { useId } from "react";
import "../app/mission-vision.css";

export type MissionVisionSectionProps = {
  lightbulbSrc: string;
  globeSrc: string;
};

function OpenFrame() {
  return (
    <svg
      className="mission-vision-symbol"
      width="26"
      height="26"
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M16 2H2V24H24V10" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function StatementPanel({
  id,
  title,
  statement,
}: {
  id: string;
  title: string;
  statement: string;
}) {
  return (
    <div className="mission-vision-panel">
      <OpenFrame />
      <h3 className="mission-vision-label" id={id}>
        {title}
      </h3>
      <p className="mission-vision-statement">{statement}</p>
    </div>
  );
}

/** Supply the approved original photographs before integrating this section. */
export function MissionVisionSection({
  lightbulbSrc,
  globeSrc,
}: MissionVisionSectionProps) {
  const id = useId();
  const missionId = `${id}-mission`;
  const visionId = `${id}-vision`;

  return (
    <section className="mission-vision" aria-label="Our mission and vision">
      <div className="wrap mission-vision-rows">
        <h2 className="seo-section-heading">Our mission and vision</h2>
        <article className="mission-vision-row" aria-labelledby={missionId}>
          <div className="mission-vision-photo mission-vision-photo--lightbulb">
            <SiteImage
              src={lightbulbSrc}
              alt="A hand holding a lightbulb."
              loading="lazy"
              decoding="async"
            />
          </div>
          <StatementPanel
            id={missionId}
            title="OUR MISSION"
            statement="To help organisations understand change, deliver it well, and build the skills to sustain it."
          />
        </article>
        <article
          className="mission-vision-row mission-vision-row--vision"
          aria-labelledby={visionId}
        >
          <StatementPanel
            id={visionId}
            title="OUR VISION"
            statement="A new era of understanding, where every organisation can use digital and AI with confidence, whatever its size or location."
          />
          <div className="mission-vision-photo mission-vision-photo--globe">
            <SiteImage
              src={globeSrc}
              alt="A globe."
              loading="lazy"
              decoding="async"
            />
          </div>
        </article>
      </div>
    </section>
  );
}
