import { SiteImage } from "./SiteImage";
import { CinematicHero } from "./CinematicHero";
import { StudioApproach, ConsultancyApproach } from "./StudioApproach";
import Link from "next/link";
import {
  BusinessShortcuts,
  ServicePanels,
  PerspectivePreview,
} from "./BusinessOverview";
import type { Content } from "@/lib/content";
import {
  PageHero,
  Eyebrow,
  SectionLabel,
  ActionLink,
  EndCTA,
} from "./Primitives";
import { CourseCatalogue, PortfolioCatalogue } from "./Catalogues";
import { EnquiryForm } from "./EnquiryForm";
import { CreativeSignal } from "./CreativeSignal";
import { SignalVisualiser } from "./SignalVisualiser";

export function LondonPage({ data }: { data: Content }) {
  return (
    <div className="business-home business-london">
      <CinematicHero arm="london" media={data.site.businessMedia.london} />
      <BusinessShortcuts arm="london" />
      <section className="section business-services-section" id="services">
        <div className="wrap">
          <SectionLabel index="01">What we do</SectionLabel>
          <div className="section-heading">
            <h2>
              Strategy. Technology.
              <br />
              <em>Practical progress.</em>
            </h2>
            <p>
              Digital Transformation &amp; Implementation, responsible AI and
              training, connected by one practical belief: knowledge creates
              clarity, and clarity enables action.
            </p>
          </div>
          <ServicePanels services={data.services} arm="london" />
        </div>
      </section>
      <section className="stock-story stock-story-london consultancy-light-table">
        <div className="stock-story-image">
          <div className="light-table-meta" aria-hidden="true">
            <span>ADVISORY NOTES</span>
            <span>TECHNOLOGY / TRANSFORMATION</span>
          </div>
          <SiteImage
            src={data.site.businessMedia.london.image}
            alt={data.site.businessMedia.london.alt}
            loading="lazy"
          />
          <span>Stock photography / advisory context</span>
        </div>
        <div className="stock-story-copy">
          <Eyebrow>MOYERA London</Eyebrow>
          <h2>
            Understand the people.
            <br />
            <em>Shape the direction.</em>
          </h2>
          <p>
            Transformation begins with understanding people and institutions. We
            connect their priorities with practical technology choices, stronger
            capability and a clearer direction.
          </p>
          <ActionLink href="/ai-strategy-governance">
            Explore AI Strategy &amp; Governance
          </ActionLink>
        </div>
      </section>
      <section className="london-signal" aria-labelledby="london-signal-title">
        <div className="wrap london-signal-inner">
          <div>
            <Eyebrow>Technology / signal / direction</Eyebrow>
            <h2 id="london-signal-title">
              See the system.
              <br />
              <em>Move with intent.</em>
            </h2>
            <p>
              A living visual language for transformation: connected signals,
              clearer decisions and practical movement from ambition to action.
            </p>
          </div>
          <div className="london-signal-visual" aria-hidden="true">
            <SignalVisualiser active />
          </div>
        </div>
      </section>
      <ConsultancyApproach />
      <section className="section">
        <div className="wrap editorial-split">
          <div>
            <Eyebrow>Who we work with</Eyebrow>
            <h2>
              Ambition is not
              <br />
              <em>one-size-fits-all.</em>
            </h2>
            <p className="subtle">
              The audiences our services are designed for — not a list of
              existing clients.
            </p>
          </div>
          <ul className="audience-list">
            {[
              "Governments and public institutions",
              "Corporations and enterprises",
              "Energy and extractive industries",
              "Financial institutions",
              "Entrepreneurs and growing organisations",
            ].map(a => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      </section>
      <section className="academy-teaser academy-feature" id="academy">
        <div className="wrap">
          <div>
            <Eyebrow>MOYERA Academy</Eyebrow>
            <h2>
              Knowledge that
              <br />
              <em>builds capability.</em>
            </h2>
          </div>
          <div>
            <p>
              Professional education and institutional capacity-building to
              support informed leadership and practical action. Explore
              executive masterclasses, corporate training and bespoke
              programmes.
            </p>
            <ActionLink href="/academy">
              Explore the training catalogue
            </ActionLink>
          </div>
        </div>
      </section>
      <PerspectivePreview articles={data.articles} arm="london" />
      <section className="section" id="consulting-enquiry">
        <div className="wrap contact-grid">
          <div>
            <Eyebrow>Begin with understanding</Eyebrow>
            <h2>
              Let’s turn complexity
              <br />
              <em>into clarity.</em>
            </h2>
            <p>
              Tell us what you are navigating and what meaningful progress would
              look like.
            </p>
            <a className="text-link" href={`mailto:${data.site.email}`}>
              {data.site.email}
            </a>
          </div>
          <EnquiryForm
            email={data.site.email}
            initialType="Consulting Enquiry"
            business="london"
            deliveryAvailable={Boolean(
              process.env.MOYERA_DELIVERY_URL && process.env.SITE_URL
            )}
          />
        </div>
      </section>
    </div>
  );
}

export function AcademyPage({ data }: { data: Content }) {
  return (
    <>
      <PageHero
        eyebrow="MOYERA London / Academy"
        title={
          <>
            MOYERA Academy.
            <br />
            <em>Knowledge in action.</em>
          </>
        }
        text="Practical education for the leaders, professionals and institutions shaping tomorrow."
      >
        <ActionLink href="#programmes">Explore programmes</ActionLink>
      </PageHero>
      <section className="section" id="programmes">
        <div className="wrap">
          <SectionLabel index="01">The training catalogue</SectionLabel>
          <div className="section-heading">
            <h2>
              Build understanding.
              <br />
              <em>Develop capability.</em>
            </h2>
            <p>
              Explore our indicative programme offering. Final scope, duration,
              dates, delivery and fees are agreed on enquiry — not confirmed
              listings.
            </p>
          </div>
          <CourseCatalogue courses={data.courses} />
        </div>
      </section>
      <section className="section dark-section">
        <div className="wrap editorial-split">
          <div>
            <Eyebrow>Learning shaped around your organisation</Eyebrow>
            <h2>
              The right knowledge.
              <br />
              <em>For your context.</em>
            </h2>
          </div>
          <div>
            <p className="large-copy">
              A bespoke programme begins with the capability you want to build.
            </p>
            <p>
              We can shape corporate training and institutional programmes
              around your priorities, audience and working context. Discuss the
              topics, practical applications and delivery format that would be
              most useful.
            </p>
            <ActionLink href="/contact?type=Corporate+Training" light>
              Build a programme for your organisation
            </ActionLink>
            <div className="inline-links">
              <Link href="/contact?type=Individual+Training">
                Individual training enquiry <span className="square-marker" aria-hidden="true" />
              </Link>
              <Link href="/contact?type=Institutional+Programmes">
                Institutional programme enquiry <span className="square-marker" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap editorial-split">
          <div>
            <Eyebrow>Learning formats</Eyebrow>
            <h2>
              Practical. Flexible.
              <br />
              <em>Purposeful.</em>
            </h2>
          </div>
          <ul className="audience-list">
            {[
              "Executive masterclasses",
              "Corporate training",
              "Institutional capacity-building programmes",
              "Professional development courses",
              "Practical workshops",
              "Bespoke training programmes",
            ].map(f => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      </section>
      <section className="notice-section">
        <div className="wrap">
          <Eyebrow>Certificates of completion</Eyebrow>
          <h2 className="seo-notice-heading">Acknowledging learning. Honestly.</h2>
          <p>
            MOYERA may issue its own certificates of completion for eligible
            courses. Programmes are not described as externally accredited,
            CPD-approved or regulated. Certificate eligibility is confirmed on
            enquiry. Online certificate verification is not currently available.
          </p>
        </div>
      </section>
      <EndCTA
        title={
          <>
            Put knowledge
            <br />
            <em>to work.</em>
          </>
        }
        href="/contact?type=Individual+Training"
        label="Book a discovery session"
      />
    </>
  );
}

export function StudiosPage({ data }: { data: Content }) {
  return (
    <div className="business-home business-studios">
      <CinematicHero arm="studios" media={data.site.businessMedia.studios} />
      <BusinessShortcuts arm="studios" />
      <CreativeSignal />
      <section
        className="studio-motion-reel"
        aria-labelledby="studio-motion-title"
      >
        <div className="wrap studio-motion-reel-inner">
          <div className="studio-motion-copy">
            <Eyebrow>Motion study / Studios</Eyebrow>
            <h2 id="studio-motion-title">
              The frame can
              <br />
              <em>move too.</em>
            </h2>
            <p>
              A short visual study from the Studios world. Press play to see the
              moving image rather than a still poster.
            </p>
          </div>
          <video
            className="studio-motion-video"
            src={data.site.businessMedia.studios.video}
            poster={data.site.businessMedia.studios.poster}
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
            aria-label="MOYERA Studios moving image study"
          />
        </div>
      </section>
      <section className="section business-services-section" id="services">
        <div className="wrap">
          <SectionLabel index="01">Our creative practice</SectionLabel>
          <div className="section-heading">
            <h2>
              Strategy meets
              <br />
              <em>expression.</em>
            </h2>
            <p>
              We begin with understanding. Then we find the identity, the image
              and the story that give an idea its own voice.
            </p>
          </div>
          <ServicePanels services={data.services} arm="studios" />
        </div>
      </section>
      <section className="stock-story stock-story-studios studio-light-table">
        <div className="stock-story-image">
          <div className="light-table-meta" aria-hidden="true">
            <span>STUDIO NOTES</span>
            <span>PHOTOGRAPHY / PRODUCTION</span>
          </div>
          <SiteImage
            className="studio-supplied-photo"
            src={data.site.businessMedia.studios.image}
            alt={data.site.businessMedia.studios.alt}
            loading="lazy"
          />
          <span>Behind the scenes / supplied photography</span>
        </div>
        <div className="stock-story-copy">
          <Eyebrow>MOYERA Studios / Behind the image</Eyebrow>
          <h2>
            See the story.
            <br />
            <em>Make it felt.</em>
          </h2>
          <p>
            A photograph starts with attention. We bring the same intention to
            identity, creative direction and production — considering the light,
            the subject and the story behind the frame.
          </p>
          <ActionLink href="/studios/media-production">
            Explore photography & production
          </ActionLink>
        </div>
      </section>
      <section
        className="studio-image-gallery"
        aria-labelledby="studio-image-gallery-title"
      >
        <div className="wrap">
          <SectionLabel index="03">Selected visual studies</SectionLabel>
          <div className="section-heading">
            <h2 id="studio-image-gallery-title">
              Image, atmosphere,
              <br />
              <em>and intention.</em>
            </h2>
            <p>
              Owner-supplied photography exploring people, place and the
              creative moment.
            </p>
          </div>
          <div className="studio-image-gallery-grid">
            <figure>
              <SiteImage
                src="/images/experience-existing.webp"
                alt="Owner-supplied creative process photograph."
                loading="lazy"
              />
              <figcaption>Creative process</figcaption>
            </figure>
            <figure>
              <SiteImage
                src="/images/experience-moyera.webp"
                alt="Two people creating together outdoors by the sea."
                loading="lazy"
              />
              <figcaption>People and place</figcaption>
            </figure>
            <figure>
              <SiteImage
                src="/images/experience-landscape.webp"
                alt="A child wearing a patterned wrap outdoors in bright light."
                loading="lazy"
              />
              <figcaption>Portrait and culture</figcaption>
            </figure>
          </div>
        </div>
      </section>
      <section
        className="section muted-section studio-contact-sheet"
        id="creative-work"
      >
        <div className="wrap">
          <SectionLabel index="02">
            A space for creative exploration
          </SectionLabel>
          <div className="section-heading">
            <h2>
              Studies in
              <br />
              <em>possibility.</em>
            </h2>
            <div>
              <p>
                Conceptual examples of a visual direction, not completed
                commercial work. Approved client projects will be added when
                supplied.
              </p>
              <ActionLink href="/studios/portfolio">
                Explore the concept portfolio
              </ActionLink>
            </div>
          </div>
          <PortfolioCatalogue projects={data.projects} />
        </div>
      </section>
      <StudioApproach />
      <section className="section" id="project-enquiry">
        <div className="wrap contact-grid">
          <div>
            <Eyebrow>Start a project</Eyebrow>
            <h2>
              An idea worth
              <br />
              <em>bringing to life?</em>
            </h2>
            <p>
              Tell us about your project, its audience and what you want it to
              communicate.
            </p>
          </div>
          <EnquiryForm
            email={data.site.email}
            initialType="Creative Project"
            business="studios"
            deliveryAvailable={Boolean(
              process.env.MOYERA_DELIVERY_URL && process.env.SITE_URL
            )}
          />
        </div>
      </section>
    </div>
  );
}
