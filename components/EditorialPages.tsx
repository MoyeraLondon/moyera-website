import { SiteImage } from "./SiteImage";
import { LegalPolicyPage } from "./LegalPolicyPages";
import Link from "next/link";
import type { Content } from "@/lib/content";
import { Wordmark, Contours } from "./Brand";
import { BRAND_MOTTO } from "@/lib/brand";
import {
  ActionLink,
  EndCTA,
  Eyebrow,
  PageHero,
  SectionLabel,
} from "./Primitives";
import { InsightsCatalogue, PortfolioCatalogue } from "./Catalogues";
import { EnquiryForm } from "./EnquiryForm";
import { ConsultingPageBanner } from "./ConsultingPageBanner";

export function StoryPage({ data }: { data: Content }) {
  const founder = data.site.founder;
  return (
    <>
      <PageHero
        eyebrow="Our story / The Enlightener"
        title={
          <>
            Our Story. Rooted in understanding.
            <br />
            <em>Open to possibility.</em>
          </>
        }
        text="African roots. Global perspective. A shared belief that meaningful change begins with understanding."
      />
      <section className="section">
        <div className="wrap">
          <SectionLabel index="01">{BRAND_MOTTO}</SectionLabel>
          <div className="editorial-split">
            <h2>
              More than a name.
              <br />
              <em>A way of seeing.</em>
            </h2>
            <div>
              <p className="large-copy">
                MOYERA exists to illuminate possibilities, develop understanding
                and enable meaningful transformation.
              </p>
              <p>
                The name is original, inspired by African linguistic and
                cultural influences, with a universal outlook. It is not
                presented as a literal dictionary translation or an established
                word in a particular language.
              </p>
              <p>
                Our philosophy connects knowledge with clarity, and clarity with
                the possibility of transformation. We approach complexity with
                curiosity and act with intention.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="story-statement dark-section">
        <Contours />
        <div className="wrap">
          <Eyebrow>One philosophy. One expression.</Eyebrow>
          <h2>
            Strategy gives direction.
            <br />
            <em>Creativity gives it life.</em>
          </h2>
          <p>
            MOYERA London brings strategic understanding to organisational
            challenges, connecting knowledge to practical transformation.
          </p>
          <div className="inline-links">
            <Link href="/">Explore MOYERA London <span className="square-marker" aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <SectionLabel index="02" as="h2">What guides us</SectionLabel>
          <div className="value-list">
            {[
              "Knowledge",
              "Illumination",
              "Transformation",
              "Creativity",
              "Integrity",
              "Empowerment",
              "Excellence",
            ].map((v, i) => (
              <div key={v}>
                <span className="eyebrow">0{i + 1}</span>
                <h3>{v}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section muted-section">
        <div className="wrap editorial-split">
          <div className="founder-placeholder">
            {founder.image ? (
              <SiteImage src={founder.image} alt={founder.name || "MOYERA founder"} />
            ) : (
              <>
                <Wordmark decorative lockup="core" />
                <span>Founder photograph to be supplied</span>
              </>
            )}
          </div>
          <div>
            <Eyebrow>The person behind the philosophy</Eyebrow>
            <h2>
              {founder.name || "A story still"}
              <br />
              <em>
                {founder.name ? "behind the vision." : "being introduced."}
              </em>
            </h2>
            <p>
              {founder.biography ||
                "The founder’s approved biography and photograph have not yet been supplied. This editable section will introduce the experience, perspective and motivation behind MOYERA once verified content is available."}
            </p>
            <span className="sample-label">
              {!founder.name && "Editorial placeholder — not a biography"}
            </span>
          </div>
        </div>
      </section>
      <EndCTA />
    </>
  );
}
export function InsightsPage({ data }: { data: Content }) {
  return (
    <>
      <ConsultingPageBanner
        className="insights-page-hero"
        showAction={false}
        eyebrow="Insights / Perspectives worth exploring"
        title={
          <>
            Insights. A different <em>point of view.</em>
          </>
        }
        text="Ideas at the intersection of strategy, knowledge and creativity. A space to question, understand and see what comes next."
      />
      <section className="section insights-editorial-section">
        <div className="wrap">
          <InsightsCatalogue articles={data.articles} />
        </div>
      </section>
      <EndCTA
        className="services-closing insights-closing"
        centred
        showArrow={false}
      />
    </>
  );
}
export function PortfolioPage({ data }: { data: Content }) {
  return (
    <>
      <PageHero
        eyebrow="MOYERA Studios / Concept portfolio"
        title={
          <>
            An exploration
            <br />
            <em>of expression.</em>
          </>
        }
        text="A collection of conceptual studies in identity, form and creative direction. These examples are not completed client projects."
        dark
      />
      <section className="section">
        <div className="wrap">
          <PortfolioCatalogue projects={data.projects} />
        </div>
      </section>
      <EndCTA
        href="/studios/contact?type=Creative+Project"
        label="Book a discovery session"
      />
    </>
  );
}
export function ContactPage({ data }: { data: Content }) {
  return (
    <>
      <PageHero
        eyebrow="Contact / A conversation is a beginning"
        title={
          <>
            What’s on
            <br />
            <em>your horizon?</em>
          </>
        }
        text="A complex challenge. A capability to build. An idea to bring to life. Let’s explore what’s possible."
      />
      <section className="section">
        <div className="wrap contact-grid">
          <div className="contact-details">
            <Eyebrow>Start a conversation</Eyebrow>
            <h2>
              A little context.
              <br />
              <em>A clearer beginning.</em>
            </h2>
            <p>
              Tell us what you have in mind. Choose the enquiry that best fits
              your plans, or write to us directly.
            </p>
            <a className="contact-email" href={`mailto:${data.site.email}`}>
              {data.site.email} <span className="square-marker" aria-hidden="true" />
            </a>
            <p>
              {data.site.location}
              <br />
              African roots. Global perspective.
            </p>
            <div className="contact-arms">
              <Link href="/">Consulting & advisory <span className="square-marker" aria-hidden="true" /></Link>
              <Link href="/academy">Training &amp; Development <span className="square-marker" aria-hidden="true" /></Link>
              <Link href="/studios">Creative projects <span className="square-marker" aria-hidden="true" /></Link>
            </div>
          </div>
          <EnquiryForm
            email={data.site.email}
            deliveryAvailable={Boolean(
              process.env.MOYERA_DELIVERY_URL && process.env.SITE_URL
            )}
          />
        </div>
      </section>
    </>
  );
}
export function PrivacyPage({ cookies = false }: { data: Content; cookies?: boolean }) {
  return <LegalPolicyPage cookies={cookies} />;
}
