"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import Link from "next/link";
import type { BusinessArm } from "@/lib/business";

const studioStages = [
  {
    title: "Understand the idea",
    word: "Purpose",
    description:
      "We begin with the purpose, audience and context. Before a visual direction, we make space for the question: what should this story mean to the people who see it?",
    detail: "Purpose · Audience · Context",
  },
  {
    title: "Shape the perspective",
    word: "Perspective",
    description:
      "Identity, photography and creative direction bring the idea into focus. We consider composition, light, tone and the relationship between the image and its message.",
    detail: "Identity · Light · Composition",
  },
  {
    title: "Create the expression",
    word: "Expression",
    description:
      "Photography, film, design and content give the story its most useful form. Every creative choice should connect back to the idea, rather than simply adding decoration.",
    detail: "Photography · Film · Design",
  },
];
const consultancyStages = [
  {
    title: "Enable",
    word: "Enable",
    description:
      "Create the conditions for change through leadership alignment, readiness assessment, stakeholder engagement and capability building.",
    detail: "Alignment · Readiness · Capability",
  },
  {
    title: "Implement",
    word: "Implement",
    description:
      "Turn plans into operational change through process redesign, programme mobilisation, delivery governance and practical adoption support.",
    detail: "Mobilise · Deliver · Adopt",
  },
  {
    title: "Embed",
    word: "Embed",
    description:
      "Make change sustainable through coaching, capability transfer, benefits realisation, performance monitoring and continuous improvement.",
    detail: "Transfer · Measure · Improve",
  },
];

function EditorialApproach({
  arm,
  id: sectionId,
  eyebrow,
  title,
  intro,
  stages,
  href,
  cta,
}: {
  arm: BusinessArm;
  id: string;
  eyebrow: string;
  title: ReactNode;
  intro: string;
  stages: typeof studioStages;
  href: string;
  cta: string;
}) {
  const [active, setActive] = useState<number | null>(0);
  const id = useId();
  const selected = stages[active ?? 0];
  const london = arm === "london";
  return (
    <section
      className={`studio-approach section editorial-approach-${arm}`}
      id={sectionId}
      aria-labelledby={`${id}-heading`}
      data-business={arm}
    >
      <div className="wrap studio-approach-layout">
        <div className="studio-approach-copy">
          <p className="eyebrow">{eyebrow}</p>
          <h2 id={`${id}-heading`}>{title}</h2>
          <p className="studio-approach-intro">{intro}</p>
          <div className="studio-process-list">
            {stages.map((stage, index) => {
              const expanded = active === index;
              return (
                <div
                  className={`studio-process-item ${expanded ? "is-active" : ""}`}
                  key={stage.title}
                >
                  <h3>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-controls={`${id}-panel-${index}`}
                      id={`${id}-button-${index}`}
                      onClick={() => setActive(expanded ? null : index)}
                    >
                      <span className="process-index">0{index + 1}</span>
                      <span>{stage.title}</span>
                      {expanded ? (
                        <Minus size={17} aria-hidden="true" />
                      ) : (
                        <Plus size={17} aria-hidden="true" />
                      )}
                    </button>
                  </h3>
                  <div
                    className="studio-process-panel"
                    hidden={!expanded}
                    id={`${id}-panel-${index}`}
                    role="region"
                    aria-labelledby={`${id}-button-${index}`}
                  >
                    <p>{stage.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <Link className="studio-process-cta" href={href}>
            {cta} <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div
          className={`studio-focus-art ${london ? "consultancy-focus-art" : ""} focus-stage-${active ?? 0}`}
          aria-hidden="true"
        >
          <div className="focus-art-label">
            <span>
              {london ? "MOYERA / LONDON CONSULTANCY" : "MOYERA / STUDIOS"}
            </span>
            <span>{london ? "PURPOSEFUL CHANGE" : "CREATIVE INTENTION"}</span>
          </div>
          <div className="focus-aperture">
            <i />
            <i />
            <i />
            <i />
            <span className="focus-cross" />
          </div>
          <p className="focus-art-word" key={selected.word}>
            {selected.word}
            <span>.</span>
          </p>
          <div className="focus-art-bottom">
            <span>{selected.detail}</span>
            <span>
              0{(active ?? 0) + 1} / {String(stages.length).padStart(2, "0")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function StudioApproach() {
  return (
    <EditorialApproach
      arm="studios"
      id="creative-approach"
      eyebrow="The idea comes first"
      title={
        <>
          Every story
          <br />
          <em>deserves intention.</em>
        </>
      }
      intro="Creative work should have something meaningful to say."
      stages={studioStages}
      href="/studios/contact"
      cta="Let’s find your perspective"
    />
  );
}
export function ConsultancyApproach() {
  return (
    <EditorialApproach
      arm="london"
      id="approach"
      eyebrow="Our approach / Connected throughout"
      title={
        <>
          Considered at
          <br />
          <em>every step.</em>
        </>
      }
      intro="Enable. Implement. Embed. A practical philosophy for meaningful progress, supported by a deeper delivery framework from Discover through Transfer."
      stages={consultancyStages}
      href="/contact"
      cta="Let’s shape your next step"
    />
  );
}
