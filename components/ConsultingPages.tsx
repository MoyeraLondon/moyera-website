import { SiteImage } from "./SiteImage";
import type { Content } from "@/lib/content";
import {
  ActionLink,
  EndCTA,
  SectionLabel,
} from "./Primitives";
import { ServicePanels } from "./BusinessOverview";
import { Draft21HomeHero } from "./Draft21Ui";
import { ProgrammeSectionNavigation } from "./ProgrammeSectionNavigation";
import { ArrowUpRight } from "lucide-react";
import { ProgrammePhotoCard } from "./ProgrammePhotoCard";
import { WhyMoyeraSection } from "./WhyMoyeraSection";
import { ServiceDeliverySection } from "./ServiceDeliverySection";
import { ConsultingPageBanner } from "./ConsultingPageBanner";
import { FlagshipProgrammeDetails, ProgrammeJumpNav } from "./FlagshipProgrammeDetails";
import { ConsultingMethodSection } from "./ConsultingMethodSection";
import { HOME_HERO_MEDIA } from "@/lib/home-hero-media";
import { servicePagePath } from "@/lib/service-programme-links";
import offers from "@/content/flagship-programmes.json";
import defaultHome from "@/content/cms-home.json";
import "./draft21.css";

const pillarSlugs = [
  "training-development",
  "digital-transformation",
  "ai-strategy-governance",
] as const;

const method = [
  [
    "LISTEN",
    "Understand the real problem and the people living with it. Interviews, observation, process and technology review, baseline data. We move on when you agree the problem and the baseline.",
    "Start with a shared view of the current reality.",
    [
      "Stakeholder listening map",
      "Current-state baseline",
      "Problem statement",
    ],
    "plum",
  ],
  [
    "ALIGN",
    "Agree direction, scope, owners and success measures. Co-design workshops, options appraisal, governance, legal and language requirements. We move on when your sponsor signs off scope and ownership.",
    "Turn insight into an owned direction.",
    ["Decision log", "Prioritised roadmap", "Named owners and measures"],
    "lilac",
  ],
  [
    "BUILD",
    "Co-create and deliver the solution, training or advice with your team, coordinating any vendors or partners. We move on when the deliverable meets the agreed requirements.",
    "Make the agreed change useful in practice.",
    ["Working deliverable", "Adoption support", "Delivery governance"],
    "purple",
  ],
  [
    "PROVE",
    "Measure what changed against the baseline, honestly, including what did not work. We move on when the evidence has been reviewed with your sponsor.",
    "Show what changed and what still needs attention.",
    ["Evidence review", "Outcome readout", "Refine / scale recommendation"],
    "white",
  ],
  [
    "SUSTAIN",
    "Hand over knowledge, ownership, support and an improvement plan so the benefits last. We finish when named owners accept responsibility.",
    "Leave capability, not dependency.",
    ["Handover pack", "Named capability owners", "Improvement plan"],
    "plum",
  ],
] as const;

const methodSteps = method.map(([title, detail, summary, delivers, tone]) => ({
  title,
  detail,
  summary,
  delivers,
  tone,
}));

export function ConsultingHomePage({ data, homeContent = defaultHome }: { data: Content; homeContent?: typeof defaultHome }) {
  const londonServices = data.services.filter(
    service => service.arm === "london"
  );
  return (
    <>
      <Draft21HomeHero
        media={{ ...data.site.businessMedia.london, ...HOME_HERO_MEDIA }}
        homeContent={homeContent}
      />

      <section className="section consulting-intro" id="introduction">
        <div className="wrap editorial-split">
          <div>
            <SectionLabel index="01">WHO WE ARE</SectionLabel>
            <h2>
              {homeContent.introTitle}
              <br />
              <em>{homeContent.introEmphasis}</em>
            </h2>
          </div>
          <div>
            <p className="large-copy">
              {homeContent.introLead}
            </p>
            <p>
              {homeContent.introBody}
            </p>
            <ActionLink href="#method" native>See how we work</ActionLink>
          </div>
        </div>
      </section>

      <section className="section consulting-pillars" id="services">
        <div className="wrap">
          <SectionLabel index="02" as="h2">WHAT WE DO</SectionLabel>
          <div className="pillar-grid">
            {pillarSlugs.map((slug, index) => {
              const service = londonServices.find(item => item.slug === slug);
              if (!service) return null;
              return (
                <a className="pillar-card" href={servicePagePath(service)} key={slug}>
                  <span className="pillar-number">0{index + 1}</span>
                  <h3>{service.title}</h3>
                  <p>{service.short}</p>
                  <span className="pillar-button">
                    Explore <ArrowUpRight size={16} aria-hidden="true" />
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section flagship-strip" id="flagship-offers">
        <div className="wrap">
          <SectionLabel index="03">Flagship Programmes</SectionLabel>
          <div className="section-heading">
            <h2>
              Focused starts.{" "}
              <em>Measurable value.</em>
            </h2>
            <ActionLink href="/what-we-do#programmes">View all programmes</ActionLink>
          </div>
          <div className="offer-grid">
            {offers.map(offer => (
              <ProgrammePhotoCard programme={offer} key={offer.id} />
            ))}
          </div>
        </div>
      </section>

      <ConsultingMethodSection steps={methodSteps} />

      <WhyMoyeraSection className="draft21-home-why" />
      <EndCTA
        compactMobileDiscovery
        title={
          <>
            {homeContent.closingLead} <em>{homeContent.closingEmphasis}</em>
          </>
        }
        text={homeContent.closingText}
        href="/contact#book"
        label={homeContent.closingLabel}
        centred
        showArrow={false}
      />
    </>
  );
}

export function ConsultingServicesPage({ data }: { data: Content }) {
  return (
    <>
      <ConsultingPageBanner
        className="services-page-hero"
        eyebrow="MOYERA LONDON CONSULTING"
        title={
          <>
            Our <em>Services.</em>
          </>
        }
        text="Three services and four flagship programmes. Engage us for one focused piece of work, a training programme, or both together."
      />
      <nav className="programme-jump-nav merged-services-nav" aria-label="What We Do page sections">
        <div className="wrap">
          <a href="#services">Services</a>
          <a href="#programmes">Flagship Programmes</a>
          <a href="#delivery">How delivery works</a>
        </div>
      </nav>
      <section className="section services-refinement" id="services" aria-labelledby="services-section-title">
        <div className="wrap">
          <div className="services-introduction">
            <h2 id="services-section-title">
              Consulting and training, <em>built around your goals.</em>
            </h2>
            <p>
              MOYERA London delivers practical training in digital transformation,
              artificial intelligence and digital leadership, so your people can
              carry the work forward. We also offer digital transformation
              and implementation, and AI strategy and governance.
              Engage us for a training programme, one focused service, or both
              together.
            </p>
          </div>
          <div className="consulting-service-groups">
            <ServicePanels
              services={data.services.filter(
                service => service.arm === "london"
              )}
              arm="london"
              buttonActions
            />
          </div>
        </div>
      </section>
      <section className="section merged-programmes-intro" id="programmes" aria-labelledby="programmes-heading">
        <div className="wrap">
          <div className="merged-programmes-heading">
            <h2 id="programmes-heading">Flagship <em>Programmes.</em></h2>
            <p>Four focused, fixed-scope engagements. Easy to start, built to deliver measurable value.</p>
          </div>
          <ProgrammeJumpNav programmes={offers} />
        </div>
      </section>
      <ProgrammeSectionNavigation />
      <FlagshipProgrammeDetails programmes={offers} showNavigation={false} />
      <ServiceDeliverySection />
      <EndCTA
        className="services-closing"
        compactMobileDiscovery
        title={
          <>
            Not sure <em>where to start?</em>
          </>
        }
        text="Tell us what you're trying to achieve. In a free 30-minute discovery session, we'll help you work out which service fits, or tell you honestly if none of them do."
        href="/contact#book"
        label="Book a discovery session"
      />
    </>
  );
}

export function ConsultingApproachPage({ data }: { data: Content }) {
  return (
    <>
      <ConsultingPageBanner
        className="about-page-hero"
        eyebrow="ABOUT MOYERA LONDON"
        title={
          <>
            The people behind <em>MOYERA.</em>
          </>
        }
        text="MOYERA London was founded to help organisations understand what needs to change, make it happen, and build the skills to keep improving."
        showAction={false}
      />
      <section className="section about-story" aria-labelledby="about-story-title">
        <div className="wrap editorial-split">
          <div>
            <SectionLabel index="01">OUR STORY</SectionLabel>
            <h2 id="about-story-title">
              Why MOYERA <em>exists.</em>
            </h2>
          </div>
          <div className="about-story-copy">
            <p className="about-story-lead">
              We kept seeing the same thing. Organisations invest in new
              strategies, new technology and new training, and a year later
              little has changed.
            </p>
            <p>
              Not because people don&apos;t care, but because no one stopped to
              understand what really needed to change, and why.
            </p>
            <p>
              MOYERA was founded to start there. We listen first. We take time
              to understand the people, the processes and the pressures behind
              the plan. Then we help turn that understanding into action:
              training people can use the next morning, strategy that fits the
              real organisation, and implementation that lasts after we leave.
            </p>
            <p className="about-story-close">
              That is what we mean by a new era of understanding.
            </p>
          </div>
        </div>
      </section>
      <section className="section founders-section dark-section" aria-labelledby="founder-name">
        <div className="wrap founder-profile">
          <div className="founder-photo">
            <SiteImage
              src={data.site.founder.image}
              alt="Stephane Forbes, Co-Founder of MOYERA London"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="founder-copy">
            <SectionLabel index="02">THE FOUNDERS</SectionLabel>
            <h2 id="founder-name">Stephane Forbes</h2>
            <p className="founder-role">Co-Founder &amp; Co-Managing Director</p>
            <blockquote>
              “Transformation rarely fails because of the technology. It fails
              on governance, ownership and adoption – that&apos;s where I
              focus.”
            </blockquote>
            <p>
              Stephane brings experience in consulting, strategy and
              transformation, including work with national government on
              professional learning, capability development and transformation
              programmes.
            </p>
            <ul className="founder-tags">
              <li>Strategy</li>
              <li>Consulting</li>
              <li>Digital transformation</li>
              <li>Programme leadership</li>
              <li>Client and partner relationships</li>
            </ul>
            <a
              className="founder-linkedin"
              href="https://www.linkedin.com/in/stephaneforbes/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Connect on LinkedIn
            </a>
          </div>
        </div>
      </section>
      <section className="section beliefs-section" aria-labelledby="beliefs-title">
        <div className="wrap">
          <SectionLabel index="03">WHAT WE BELIEVE</SectionLabel>
          <h2 id="beliefs-title">
            Three things guide <em>everything</em> we do.
          </h2>
          <div className="beliefs-grid">
            <article>
              <span aria-hidden="true">01</span>
              <h3>Understanding first</h3>
              <p>We listen before we recommend anything.</p>
            </article>
            <article>
              <span aria-hidden="true">02</span>
              <h3>People make change happen</h3>
              <p>Technology only works when people can use it with confidence.</p>
            </article>
            <article>
              <span aria-hidden="true">03</span>
              <h3>Results you can see</h3>
              <p>We measure what changed, so you know it worked.</p>
            </article>
          </div>
        </div>
      </section>
      <EndCTA
        className="services-closing about-closing"
        compactMobileDiscovery
        title={
          <>
            Based in London. Working with organisations{" "}
            <em>internationally.</em>
          </>
        }
        text="Book a free 30-minute discovery session. Tell us about your challenge and we'll show you where to start and how we can help."
        href="/contact#book"
        label="Book a discovery session"
        centred
        showArrow={false}
      />
    </>
  );
}
