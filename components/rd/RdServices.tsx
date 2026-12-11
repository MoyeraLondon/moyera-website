import type { Content } from "@/lib/content";
import { servicePagePath } from "@/lib/service-programme-links";
import { offeringCategory } from "@/lib/project-implementation";
import { programmeSectionId } from "@/lib/programme-sections";
import { PROGRAMME_BROCHURE_HREFS } from "@/lib/programme-brochures";
import offers from "@/content/flagship-programmes.json";
import { Btn, Card, Cta, H2, Label, Num, PageHero, SubLabel } from "./ui";
import { RdProgrammeRow } from "./RdProgrammeRow";

const SERVICE_ORDER = ["training-development", "digital-transformation", "ai-strategy-governance"] as const;

const SERVICE_COPY: Record<string, string> = {
  "training-development":
    "Practical training in digital transformation, AI and digital leadership for managers and staff.",
  "digital-transformation":
    "We help your organisation plan the change and see it through, from assessment to adoption.",
  "ai-strategy-governance":
    "We help you adopt AI safely and with purpose: where it adds value and what controls you need.",
};

/** The three "What you get" points shown per programme (full list is in the brochure). */
const KEY_BENEFITS: Record<string, number[]> = {
  "digital-leadership": [0, 1, 3],
  "workflow-pilot": [0, 1, 4],
  "leadership-lab": [0, 2, 4],
  "ai-governance-review": [0, 2, 4],
};

function keyBenefits(id: string, benefits: readonly string[]) {
  const picked = (KEY_BENEFITS[id] ?? [0, 1, 2]).map(index => benefits[index]).filter(Boolean);
  return picked.length ? picked : benefits.slice(0, 3);
}

export function programmeMeta(id: string, duration: string) {
  return id === "digital-leadership"
    ? [
        ["Duration", duration],
        ["Format", "Interactive workshops; English, with translation support available"],
        ["Certificate", "MOYERA certificate of completion"],
      ]
    : [
        ["Duration", duration],
        ["Format", "On-site and remote"],
        ["Fee", "Fixed fee, paid by milestone"],
      ];
}

export function RdServices({ data }: { data: Content }) {
  const services = SERVICE_ORDER.map(slug =>
    data.services.find(service => service.arm === "london" && service.slug === slug)
  ).filter((service): service is NonNullable<typeof service> => Boolean(service));

  return (
    <div className="rd rd-page rd-services">
      <PageHero
        id="rd-services-title"
        photo="/manus-storage/pexels-canvastudio-3194521_d5eff4ed.webp"
        label="MOYERA LONDON CONSULTING"
        title={
          <>
            Our <em>Services.</em>
          </>
        }
        text="Three services and four flagship programmes. Engage us for one focused piece of work, a training programme, or both together."
        action
      />

      <nav className="rd-jump" aria-label="On this page">
        <div className="rd-wrap rd-jump__inner">
          <a href="#services" aria-current="true">
            Services
          </a>
          <a href="#programmes">Flagship Programmes</a>
          <a href="#delivery">How delivery works</a>
        </div>
      </nav>

      <section className="rd-sec rd-sec--white" id="services" aria-labelledby="rd-our-services">
        <div className="rd-wrap rd-stack">
          <Label n="01">OUR SERVICES</Label>
          <H2 id="rd-our-services" plain="Consulting and training," em="built around your goals." />
          <p className="rd-lead rd-lead--body">
            MOYERA London delivers practical training in digital transformation, artificial intelligence and
            digital leadership, so your people can carry the work forward. Engage us for a training programme, one
            focused service, or both together.
          </p>
          <div className="rd-grid rd-grid--3">
            {services.map((service, index) => (
              <Card tone="ivory" key={service.slug} className="rd-svc">
                <Num n={index + 1} />
                <h3 className="rd-h3">{service.title}</h3>
                <p className="rd-p rd-p--strong">{service.short}</p>
                <p className="rd-p">{SERVICE_COPY[service.slug] ?? service.overview}</p>
                <ul className="rd-list">
                  {service.offerings.slice(0, 3).map(item => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <div className="rd-svc__action">
                  <Btn href={servicePagePath(service)} ariaLabel={`Explore ${service.title}`}>
                    Explore
                  </Btn>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="rd-sec rd-sec--lilac" id="programmes" aria-labelledby="rd-programmes-heading">
        <div className="rd-wrap rd-stack">
          <Label n="02">FLAGSHIP PROGRAMMES</Label>
          <H2 id="rd-programmes-heading" plain="Flagship" em="Programmes." />
          <p className="rd-lead rd-lead--body">
            Four focused, fixed-scope engagements. Easy to start, built to deliver measurable value.
          </p>
          <div className="rd-stack rd-stack--24">
            {offers.map(offer => (
              <RdProgrammeRow
                key={offer.id}
                id={programmeSectionId(offer.id)}
                labelledBy={`rd-row-${offer.id}`}
                summary={
                  <>
                    <SubLabel deep>
                      {offeringCategory(offer.id)} · {offer.duration.toUpperCase()}
                    </SubLabel>
                    <h3 className="rd-h3 rd-h3--34" id={`rd-row-${offer.id}`}>
                      {offer.title}
                    </h3>
                    <p className="rd-p rd-p--22">{offer.promise}</p>
                  </>
                }
                details={
                  <>
                    <SubLabel>WHAT YOU GET</SubLabel>
                    <ul className="rd-list">
                      {keyBenefits(offer.id, offer.benefits).map(item => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <dl className="rd-meta">
                      {programmeMeta(offer.id, offer.duration).map(([key, value]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                }
                actions={
                  <>
                    <Btn href="/contact#book">Book a discovery session</Btn>
                    {PROGRAMME_BROCHURE_HREFS[offer.id] ? (
                      <Btn
                        href={PROGRAMME_BROCHURE_HREFS[offer.id]}
                        variant="outline"
                        ariaLabel={`Download the ${offer.title} brochure (PDF)`}
                      >
                        Download brochure
                      </Btn>
                    ) : null}
                  </>
                }
              />
            ))}
          </div>
        </div>
      </section>

      <section className="rd-sec" id="delivery" aria-labelledby="rd-delivery-title">
        <div className="rd-wrap rd-stack">
          <Label n="03">HOW DELIVERY WORKS</Label>
          <H2 id="rd-delivery-title" plain="How delivery" em="works." />
          <p className="rd-lead rd-lead--body">You always know who is doing the work, and who is accountable for it.</p>
          <div className="rd-grid rd-grid--2">
            <Card tone="plum" className="rd-card--mint-top">
              <SubLabel mint>WE LEAD</SubLabel>
              <ul className="rd-list">
                <li>Strategy and governance</li>
                <li>Programme delivery</li>
                <li>Change and adoption</li>
                <li>Training</li>
              </ul>
            </Card>
            <Card>
              <SubLabel>SPECIALIST PARTNERS</SubLabel>
              <ul className="rd-list">
                <li>Software build</li>
                <li>Systems integration</li>
                <li>Data platforms</li>
              </ul>
            </Card>
          </div>
          <p className="rd-p">
            We stay accountable for governance, quality and adoption throughout. Every proposal shows exactly who does
            what.
          </p>
        </div>
      </section>

      <Cta
        plain="Not sure"
        em="where to start?"
        text="Tell us what you're trying to achieve. In a free 30-minute discovery session, we'll help you work out which service fits, or tell you honestly if none of them do."
      />
    </div>
  );
}
