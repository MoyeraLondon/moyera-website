import Link from "next/link";
import type { Content } from "@/lib/content";
import {
  BUSINESS_NAMES,
  articleBusiness,
  type BusinessArm,
} from "@/lib/business";
import {
  ActionLink,
  EndCTA,
  Eyebrow,
  PageHero,
  SectionLabel,
} from "./Primitives";
import { InsightsCatalogue } from "./Catalogues";
import { EnquiryForm } from "./EnquiryForm";
import { ContactContent } from "./ContactContent";
import { ContactFAQSection } from "./ContactFAQSection";
import { CONTACT_BANNER_PHOTO } from "@/lib/banner-photos";
export function BusinessAboutPage({
  data,
  arm,
}: {
  data: Content;
  arm: BusinessArm;
}) {
  const london = arm === "london";
  return (
    <>
      <PageHero
        dark={london}
        eyebrow={
          london ? "Experience & approach" : `About ${BUSINESS_NAMES[arm]}`
        }
        title={
          london ? (
            <>
              Understanding first.
              <br />
              <em>Progress with purpose.</em>
            </>
          ) : (
            <>
              Creative by intention.
              <br />
              <em>Distinctive by design.</em>
            </>
          )
        }
        text={
          london
            ? "MOYERA London is the consulting, advisory and professional education arm of MOYERA. Strategy, technology and knowledge working together."
            : "MOYERA Studios is the creative arm of MOYERA. Identity, storytelling and production for brands, people and ideas that deserve to be seen."
        }
      />
      <section className="section">
        <div className="wrap editorial-split">
          <div>
            <Eyebrow>
              {london ? "The advisory practice" : "The creative practice"}
            </Eyebrow>
            <h2>
              {london ? (
                <>
                  Clarity changes
                  <br />
                  <em>what comes next.</em>
                </>
              ) : (
                <>
                  Every story
                  <br />
                  <em>deserves intention.</em>
                </>
              )}
            </h2>
          </div>
          <div>
            <p className="large-copy">
              {london
                ? "We help organisations navigate complexity, build capability and turn ambition into meaningful transformation."
                : "We create identities, stories and experiences that connect, inspire and endure."}
            </p>
            <p>
              {london
                ? "Our work brings strategic understanding to organisational challenges. We consider the purpose, people, processes and technology together, then define a practical direction for change."
                : "We begin by understanding the purpose, audience and context of an idea. That understanding shapes the creative direction, the visual identity and the most useful way to tell its story."}
            </p>
            <p>
              {london
                ? "Consulting and professional education sit together here: one helps define the direction, the other builds the capability to act on it."
                : "Branding, photography, film and creative content belong to one considered practice, with the idea at the centre rather than the medium."}
            </p>
            <ActionLink href={london ? "/#services" : `/${arm}#services`}>
              {london
                ? "Explore our advisory services"
                : "Explore our creative services"}
            </ActionLink>
          </div>
        </div>
      </section>
      <section className="section muted-section">
        <div className="wrap">
          <SectionLabel index="01">
            African roots. Global perspective.
          </SectionLabel>
          <div className="editorial-split">
            <h2>
              Grounded in meaning.
              <br />
              <em>Open to possibility.</em>
            </h2>
            <div>
              <p>
                The MOYERA philosophy is a new era of understanding: curiosity,
                clarity and purposeful action. African inspiration and a global
                outlook inform the brand without claiming a literal translation
                or a single cultural story.
              </p>
              <p>
                {london
                  ? "London focuses on strategy, transformation, technology and learning. This experience is dedicated to the leaders, professionals and organisations exploring that work."
                  : "Studios focuses on creative identity, storytelling and production. This experience is dedicated to the brands, people and ideas exploring that work."}
              </p>
              <p className="subtle">
                MOYERA London Consulting works across the UK and Lusophone and
                Southern Africa, in English, with translation support available.
              </p>
            </div>
          </div>
        </div>
      </section>
      {london && (
        <section
          className="section experience-approach-section"
          aria-labelledby="experience-title"
        >
          <div className="wrap">
            <SectionLabel index="02">
              Experience that informs our approach
            </SectionLabel>
            <div className="section-heading">
              <h2 id="experience-title">
                Practical experience.
                <br />
                <em>Purposeful method.</em>
              </h2>
              <p>
                Our founders bring complementary experience across consulting,
                transformation, delivery, learning and organisational change.
                MOYERA turns that experience into a clear way of working: listen
                carefully, align the right people, build what is useful, prove
                what changed and sustain the capability.
              </p>
            </div>
            <div className="experience-grid">
              <article>
                <span>01</span>
                <h3>Transformation & advisory</h3>
                <p>
                  Strategy, governance and practical direction for complex
                  organisational challenges.
                </p>
              </article>
              <article>
                <span>02</span>
                <h3>Delivery & adoption</h3>
                <p>
                  Programme leadership, stakeholder engagement and the human
                  work that makes change usable.
                </p>
              </article>
              <article>
                <span>03</span>
                <h3>Government & capability</h3>
                <p>
                  MOYERA brings experience working with national government,
                  including professional learning, capability development and
                  transformation-related work.
                </p>
              </article>
            </div>
          </div>
        </section>
      )}
      {london && (
        <section
          className="section leadership-section"
          aria-labelledby="leadership-title"
        >
          <div className="wrap">
            <SectionLabel index="03">Founders’ experience</SectionLabel>
            <div className="section-heading">
              <h2 id="leadership-title">
                Complementary experience.
                <br />
                <em>One MOYERA approach.</em>
              </h2>
              <p>
                MOYERA brings complementary strategy, delivery and capability
                perspectives to the same practical method. The emphasis is not
                on personal achievement, but on the experience and discipline
                that informs every engagement.
              </p>
            </div>
            <div className="leadership-grid">
              {data.leadership.map(leader => (
                <article className="leadership-card" key={leader.name}>
                  <p className="section-label">{leader.role}</p>
                  <h3>{leader.name}</h3>
                  <p>{leader.biography}</p>
                  <ul className="square-list">
                    {leader.focus.map(item => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
      <EndCTA
        href={london ? "/contact" : `/${arm}/contact`}
        label="Book a discovery session"
      />
    </>
  );
}

export function BusinessInsightsPage({
  data,
  arm,
}: {
  data: Content;
  arm: BusinessArm;
}) {
  const articles = data.articles.filter(
    article => articleBusiness(article) === arm
  );
  return (
    <>
      <PageHero
        eyebrow={`${BUSINESS_NAMES[arm]} / Insights`}
        title={
          arm === "london" ? (
            <>
              Perspective for
              <br />
              <em>meaningful progress.</em>
            </>
          ) : (
            <>
              Thoughts on
              <br />
              <em>creative intention.</em>
            </>
          )
        }
        text={
          arm === "london"
            ? "Ideas about digital transformation, AI, leadership, innovation and the contexts that shape organisational change."
            : "Ideas about identity, storytelling, creative expression and culture. A space to consider how an idea becomes visible."
        }
      />
      <section className="section">
        <div className="wrap">
          <SectionLabel index="01">
            {BUSINESS_NAMES[arm]} editorial notebook
          </SectionLabel>
          <div className="sample-notice">
            <p>
              These are clearly labelled sample perspectives for this website
              preview, not published research, verified studies or evidence of
              past publications.
            </p>
          </div>
          <InsightsCatalogue articles={articles} />
        </div>
      </section>
      <EndCTA
        href={arm === "london" ? "/contact" : `/${arm}/contact`}
        label="Book a discovery session"
      />
    </>
  );
}

export function BusinessContactPage({
  data,
  arm,
}: {
  data: Content;
  arm: BusinessArm;
}) {
  const london = arm === "london";
  return (
    <>
      <PageHero
        className={london ? "contact-page-hero" : undefined}
        photo={london ? CONTACT_BANNER_PHOTO : undefined}
        eyebrow={`Contact ${BUSINESS_NAMES[arm]}`}
        title={
          london ? (
            <>
              Let&apos;s <em>talk.</em>
            </>
          ) : (
            <>
              An idea worth
              <br />
              <em>bringing to life?</em>
            </>
          )
        }
        text={
          london
            ? "Book a free 30-minute discovery session. Tell us about your challenge and we'll show you where to start and how we can help."
            : "Discuss brand identity, creative direction, photography, film or production with MOYERA Studios."
        }
      />
      {london ? (
        <>
          <ContactContent />
          <ContactFAQSection />
        </>
      ) : (
        <section className="section">
          <div className="wrap contact-grid">
            <div className="contact-details">
              <Eyebrow>{BUSINESS_NAMES[arm]}</Eyebrow>
              <h2>
                Start with
                <br />
                <em>a conversation.</em>
              </h2>
              <p>
                {london
                  ? "Tell us about your challenge and we'll tell you honestly how we can help, or point you to someone better placed."
                  : "Tell us about your idea, audience, desired timeline and the creative outcome you have in mind."}
              </p>
              <a
                className="contact-email"
                href={`mailto:${data.site.email}?subject=${encodeURIComponent(`${BUSINESS_NAMES[arm]} enquiry`)}`}
              >
                {data.site.email}{" "}
                <span className="square-marker" aria-hidden="true" />
              </a>
              <p>
                {data.site.location}
                <br />
                African roots. Global perspective.
              </p>
              <div className="contact-arms">
                <Link href={london ? "/#services" : `/${arm}#services`}>
                  {london ? "Consulting & advisory" : "Branding & production"}{" "}
                  <span className="square-marker" aria-hidden="true" />
                </Link>
                <Link href={london ? "/academy" : "/studios/portfolio"}>
                  {london
                    ? "Training & Development"
                    : "Explore concept studies"}{" "}
                  <span className="square-marker" aria-hidden="true" />
                </Link>
              </div>
            </div>
            <EnquiryForm
              key={arm}
              email={data.site.email}
              business={arm}
              initialType={
                london ? "AI Governance & Readiness Review" : "Creative Project"
              }
              deliveryAvailable={Boolean(
                process.env.MOYERA_DELIVERY_URL && process.env.SITE_URL
              )}
            />
          </div>
        </section>
      )}
    </>
  );
}

export function ContactGateway() {
  return (
    <>
      <PageHero
        eyebrow="Contact MOYERA"
        title={
          <>
            The right conversation.
            <br />
            <em>The right team.</em>
          </>
        }
        text="Choose the business that matches your enquiry. Each has its own dedicated contact experience."
      />
      <section className="section">
        <div className="wrap contact-gateway">
          <div>
            <Eyebrow>Consulting & professional education</Eyebrow>
            <h2>MOYERA London</h2>
            <ActionLink href="/contact">Contact MOYERA London</ActionLink>
          </div>
          <div>
            <Eyebrow>Branding & creative production</Eyebrow>
            <h2>MOYERA Studios</h2>
            <ActionLink href="/studios/contact">
              Contact MOYERA Studios
            </ActionLink>
          </div>
        </div>
      </section>
    </>
  );
}
