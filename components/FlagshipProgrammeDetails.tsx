import { PROGRAMME_BROCHURE_HREFS } from "@/lib/programme-brochures";
import { programmeSectionId } from "@/lib/programme-sections";
import { SiteImage } from "./SiteImage";
import { ActionLink, Eyebrow } from "./Primitives";
import { serviceForProgramme } from "@/lib/service-programme-links";
import { IMPLEMENTATION_PATH, offeringCategory, type ImplementationOffer } from "@/lib/project-implementation";
import { ImplementationOfferingSection } from "./ImplementationOfferingSection";

export type Programme = ImplementationOffer;

export const PROGRAMME_BROCHURES = PROGRAMME_BROCHURE_HREFS;

export function FlagshipProgrammeDetails({
  programmes,
  showNavigation = true,
}: {
  programmes: readonly Programme[];
  showNavigation?: boolean;
}) {
  const implementation = programmes.find(p => p.id === "leadership-lab");
  const digitalLeadership = programmes.find(p => p.id === "digital-leadership");
  return (
    <>
      {showNavigation ? <ProgrammeJumpNav programmes={programmes} /> : null}
      <section className="section flagship-offers-page">
        <div className="wrap">
          {programmes.map(offer => (
            offer.id === "leadership-lab" ? <ImplementationOfferingSection offer={offer} key={offer.id} /> :
            <article
              className="flagship-offer"
              id={programmeSectionId(offer.id)}
              key={offer.id}
              aria-labelledby={`${offer.id}-title`}
            >
              <span id={offer.id} className="programme-legacy-anchor" aria-hidden="true" />
              <div className="programme-summary">
                <Eyebrow>{offeringCategory(offer.id)}</Eyebrow>
                <Eyebrow>{offer.duration}</Eyebrow>
                <h2 id={`${offer.id}-title`}>{offer.title}</h2>
                <p className="large-copy">{offer.promise}</p>
                <figure className="programme-detail-photo">
                  <SiteImage
                    src={offer.image}
                    alt=""
                    width={1365}
                    height={2048}
                    loading="lazy"
                    decoding="async"
                    style={{ objectPosition: offer.focal }}
                  />
                </figure>
              </div>
              <div className="programme-detail-copy">
                <h3>The challenge</h3>
                <p>{offer.challenge}</p>
                <h3>What you get</h3>
                <ul className="square-list">
                  {offer.benefits.map((item, index) => (
                    <li key={`${offer.id}-${index}`}>{item}</li>
                  ))}
                </ul>
                {offer.id === "digital-leadership" ? (
                  <div className="curriculum-grid">
                    <h3>Curriculum (10 modules)</h3>
                    <p>
                      <b>Lead:</b> Project vs Product Thinking ·
                      Foundations of Project Management · Foundations of
                      Product Management
                    </p>
                    <p>
                      <b>Deliver:</b> Agile Principles in Action ·
                      Human-Centred Design
                    </p>
                    <p>
                      <b>AI:</b> AI Foundations for Modern Work ·
                      Prompting, Productivity & Workflow Design · Applied AI
                      for Project & Product Delivery
                    </p>
                    <p>
                      <b>Apply:</b> Launch a Digital Product in 14 Days (team
                      simulation) · Presentations & Reflection
                    </p>
                  </div>
                ) : null}
                <div className="offer-at-glance">
                  <span>
                    <b>Duration</b>
                    {offer.duration}
                  </span>
                  <span>
                    <b>Format</b>
                    {offer.id === "digital-leadership"
                      ? "Interactive, collaborative workshops; English, with translation support available"
                      : "On-site and remote; English, with translation support available"}
                  </span>
                  <span>
                    <b>
                      {offer.id === "digital-leadership"
                        ? "Certificate"
                        : "Fee"}
                    </b>
                    {offer.id === "digital-leadership"
                      ? "MOYERA certificate of completion"
                      : "Fixed fee, paid by milestone"}
                  </span>
                </div>
                <div className="programme-actions">
                  <ActionLink
                    href="/contact#book"
                    className="programme-enquiry-button"
                    showArrow={false}
                  >
                    Book a discovery session
                  </ActionLink>
                  <a
                    href={PROGRAMME_BROCHURES[offer.id]}
                    className="action-link programme-enquiry-button programme-brochure-button"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Download the ${offer.title} brochure (PDF)`}
                  >
                    DOWNLOAD BROCHURE
                  </a>
                  {serviceForProgramme(offer.id) && (
                    <ActionLink href={serviceForProgramme(offer.id)!.href}>
                      {serviceForProgramme(offer.id)!.title}
                    </ActionLink>
                  )}
                </div>
              </div>
            </article>
          ))}
          <section
            className="delivery-note programme-comparison"
            aria-labelledby="programme-comparison-title"
          >
            <h2 id="programme-comparison-title">
              Which leadership programme <em>is right for you?</em>
            </h2>
            <div className="programme-comparison-columns">
              <div>
                <h3 className="eyebrow">
                  <a href={IMPLEMENTATION_PATH}>{implementation?.title.toUpperCase()}</a>
                </h3>
                <p>{implementation?.promise}</p>
                <p>{implementation?.duration}</p>
              </div>
              <div>
                <h3 className="eyebrow">
                  <a href={`#${programmeSectionId("digital-leadership")}`}>
                    {digitalLeadership?.title.toUpperCase()}
                  </a>
                </h3>
                <p>Hands-on, for the managers and team leads who deliver.</p>
                <p>{digitalLeadership?.duration}</p>
              </div>
            </div>
          </section>
        </div>
      </section>
    </>
  );
}

export function ProgrammeJumpNav({ programmes }: { programmes: readonly Programme[] }) {
  return (
    <nav className="programme-jump-nav" aria-label="Flagship programmes">
      <div className="wrap">
        {programmes.map(programme => (
          <a href={`#${programmeSectionId(programme.id)}`} key={programme.id}>
            {programme.title}
          </a>
        ))}
      </div>
    </nav>
  );
}
