import { ActionLink, SectionLabel } from "./Primitives";
import { WhyMoyeraBlocks } from "./WhyMoyeraBlocks";

export type WhyMoyeraSectionProps = {
  index?: string;
  showAboutLink?: boolean;
  className?: string;
};

export function WhyMoyeraSection({
  index = "05",
  showAboutLink = true,
  className = "",
}: WhyMoyeraSectionProps = {}) {
  return (
    <section
      className={`section why-moyera why-redesign${className ? ` ${className}` : ""}`}
      aria-label="Why MOYERA"
    >
      <div className="wrap why-layout">
        <div className="why-sticky-intro">
          <SectionLabel index={index}>Why MOYERA</SectionLabel>
          <h2>Why organisations <em>choose MOYERA.</em></h2>
          <p className="why-intro">
            MOYERA London is a digital transformation and AI consultancy. Four
            principles shape every consulting engagement and training programme
            we deliver.
          </p>
          {showAboutLink ? (
            <ActionLink href="/about" className="why-about-link" showArrow={false}>
              ABOUT MOYERA
            </ActionLink>
          ) : null}
        </div>
        <WhyMoyeraBlocks />
      </div>
    </section>
  );
}
