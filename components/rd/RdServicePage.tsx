import type { Service } from "@/lib/content";
import { serviceForProgramme, servicePagePath } from "@/lib/service-programme-links";
import { PROGRAMME_BROCHURE_HREFS } from "@/lib/programme-brochures";
import offers from "@/content/flagship-programmes.json";
import { Btn, Card, Cta, H2, Label, Num, PageHero, SubLabel } from "./ui";

type Outcome = { title: string; text: string };

const PAGE_COPY: Record<string, { offerPlain: string; offerEm: string; outcomes: Outcome[]; ctaText: string }> = {
  "training-development": {
    offerPlain: "Training that",
    offerEm: "people use.",
    outcomes: [
      { title: "Applied knowledge", text: "Usable frameworks your teams can apply straight away." },
      { title: "Confidence to act", text: "People who feel ready to use new tools and ways of working." },
      { title: "Change that lasts", text: "Capability that supports sustainable adoption." },
    ],
    ctaText: "In a free 30-minute discovery session, we'll help you work out which training fits your team.",
  },
  "digital-transformation": {
    offerPlain: "Change that",
    offerEm: "people adopt.",
    outcomes: [
      { title: "Shared priorities", text: "A shared view of digital priorities and readiness." },
      { title: "A roadmap to follow", text: "A practical, sequenced roadmap for change." },
      { title: "Clear ownership", text: "Clear responsibilities and adoption considerations." },
    ],
    ctaText: "In a free 30-minute discovery session, we'll help you work out where to start your transformation.",
  },
  "ai-strategy-governance": {
    offerPlain: "AI adoption,",
    offerEm: "done responsibly.",
    outcomes: [
      { title: "Clear opportunities", text: "A clearer understanding of relevant AI opportunities." },
      { title: "A direction to act on", text: "Prioritised use cases and an implementation direction." },
      { title: "Governance that works", text: "Practical governance, accountability and risk considerations." },
    ],
    ctaText: "In a free 30-minute discovery session, we'll help you work out where AI can add value safely.",
  },
};

const FLAGSHIP_SUMMARY: Record<string, string> = {
  "digital-leadership":
    "A 10-module programme in project and product management, Agile, human-centred design and applied AI.",
};

export function RdServicePage({ service }: { service: Service }) {
  const copy = PAGE_COPY[service.slug] ?? {
    offerPlain: "What we",
    offerEm: "offer.",
    outcomes: service.outcomes.map(outcome => ({ title: outcome, text: "" })),
    ctaText: "In a free 30-minute discovery session, we'll help you work out where to start.",
  };
  const offerings = service.offerings.filter(item => !item.includes("(flagship)"));
  const href = servicePagePath(service);
  const related = offers.filter(offer => serviceForProgramme(offer.id)?.href === href);
  const titleId = `rd-service-${service.slug}`;

  return (
    <div className="rd rd-page rd-service">
      <PageHero
        cream
        id={titleId}
        label={`MOYERA LONDON · ${service.title.toUpperCase()}`}
        title={
          <>
            {service.title}.
            <br />
            <em>{service.short}</em>
          </>
        }
        text={
          service.slug === "training-development"
            ? `${service.overview.split(". ")[0].replace(/\.$/, "")}.`
            : service.overview
        }
        action
      />

      <section className="rd-sec rd-sec--white" aria-labelledby={`${titleId}-offer`}>
        <div className="rd-wrap rd-stack">
          <Label n="01">WHAT WE OFFER</Label>
          <H2 id={`${titleId}-offer`} plain={copy.offerPlain} em={copy.offerEm} />
          <ul className="rd-offers">
            {offerings.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rd-sec" aria-labelledby={`${titleId}-get`}>
        <div className="rd-wrap rd-stack">
          <Label n="02">WHAT YOU GET</Label>
          <H2 id={`${titleId}-get`} plain="Results you" em="can see." />
          <div className="rd-grid rd-grid--3">
            {copy.outcomes.map((outcome, index) => (
              <Card key={outcome.title}>
                <Num n={index + 1} />
                <h3 className="rd-h3">{outcome.title}</h3>
                {outcome.text ? <p className="rd-p">{outcome.text}</p> : null}
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="rd-sec rd-sec--lilac" aria-labelledby={`${titleId}-who`}>
        <div className="rd-wrap rd-stack">
          <Label n="03">WHO IT&apos;S FOR</Label>
          <div className="rd-split rd-split--even rd-split--32">
            <H2 id={`${titleId}-who`} plain="Built around" em="your organisation." />
            <p className="rd-lead rd-lead--body">{service.audience}</p>
          </div>
        </div>
      </section>

      {related.length ? (
        <section className="rd-sec" aria-labelledby={`${titleId}-related`}>
          <div className="rd-wrap rd-stack">
            <Label n="04">{related.length > 1 ? "RELATED PROGRAMMES" : "RELATED PROGRAMME"}</Label>
            <h2 className="rd-sr" id={`${titleId}-related`}>
              Related flagship programmes
            </h2>
            {related.map(offer => (
              <div className="rd-related" key={offer.id}>
                <div className="rd-stack rd-stack--12">
                  <SubLabel mint>FLAGSHIP PROGRAMME · {offer.duration.toUpperCase()}</SubLabel>
                  <h3 className="rd-h3 rd-h3--36">{offer.title}</h3>
                  <p className="rd-p">{FLAGSHIP_SUMMARY[offer.id] ?? offer.promise}</p>
                </div>
                <div className="rd-related__actions">
                  <Btn href="/contact#book">Book a discovery session</Btn>
                  {PROGRAMME_BROCHURE_HREFS[offer.id] ? (
                    <Btn
                      href={PROGRAMME_BROCHURE_HREFS[offer.id]}
                      variant="light"
                      ariaLabel={`Download the ${offer.title} brochure (PDF)`}
                    >
                      Download brochure
                    </Btn>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <Cta plain="Not sure" em="where to start?" text={copy.ctaText} />
    </div>
  );
}
