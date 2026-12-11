import { programmeSectionId } from "@/lib/programme-sections";
import { ImplementationImage } from "./ImplementationImage";
import { ActionLink, Eyebrow } from "./Primitives";
import { serviceForProgramme } from "@/lib/service-programme-links";
import {
  implementationContent,
  IMPLEMENTATION_PATH,
} from "@/lib/project-implementation";
import type { Programme } from "./FlagshipProgrammeDetails";
import { ImplementationBrochureLink } from "./Draft21Ui";

export function ImplementationOfferingSection({ offer }: { offer: Programme }) {
  const service = serviceForProgramme(offer.id);
  const content = implementationContent(offer);
  const section = content.services;
  return (
    <article
      className="flagship-offer"
      id={programmeSectionId(offer.id)}
      aria-labelledby={`${offer.id}-title`}
    >
      <span
        id={offer.id}
        className="programme-legacy-anchor"
        aria-hidden="true"
      />
      <div className="programme-summary">
        <Eyebrow>{content.category}</Eyebrow>
        <Eyebrow>{offer.duration}</Eyebrow>
        <h2 id={`${offer.id}-title`}>
          <a
            href={IMPLEMENTATION_PATH}
            style={{ color: "inherit", textDecoration: "none" }}
          >
            {content.title}
          </a>
        </h2>
        <p className="large-copy">{section.subtitle}</p>
        <figure className="programme-detail-photo">
          <ImplementationImage
            src={offer.image}
            style={{ objectPosition: offer.focal }}
          />
        </figure>
      </div>
      <div className="programme-detail-copy">
        <h3>The challenge</h3>
        {section.challenge.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
        <h3>What you get</h3>
        <ul className="square-list">
          {section.deliverables.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
        <div className="offer-at-glance">
          <span>
            <b>Duration</b>
            {section.engagement.duration}
          </span>
          <span>
            <b>Format</b>
            {section.engagement.format}
          </span>
          <span>
            <b>Fee</b>
            {section.engagement.fee}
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
          <ImplementationBrochureLink title={content.title} />
          {service && (
            <ActionLink href={service.href}>{service.title}</ActionLink>
          )}
        </div>
      </div>
    </article>
  );
}
