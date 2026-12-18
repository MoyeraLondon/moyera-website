import Link from "next/link";
import type { Content } from "@/lib/content";
import { servicePagePath } from "@/lib/service-programme-links";
import { offeringCategory } from "@/lib/project-implementation";
import { programmeSectionHref } from "@/lib/programme-sections";
import { HOME_HERO_MEDIA } from "@/lib/home-hero-media";
import offers from "@/content/flagship-programmes.json";
import defaultHome from "@/content/cms-home.json";
import { Btn, Card, Cta, H2, Label, Num, Photo } from "./ui";
import { RdHeroVideo } from "./RdHeroVideo";
import { RdMethod, type RdMethodStep } from "./RdMethod";

const PILLARS = [
  { slug: "training-development", link: "Training" },
  { slug: "digital-transformation", link: "Digital Transformation" },
  { slug: "ai-strategy-governance", link: "AI Strategy, Enablement & Adoption" },
] as const;

/** Homepage "What we do" cards: order, tone and the existing site photo for each service. */
const WHAT_WE_DO = [
  {
    slug: "digital-transformation",
    tone: "light",
    photo: "/images/moyera-london-project-implementation-change-adoption.jpg",
    focal: "50% 40%",
  },
  { slug: "ai-strategy-governance", tone: "plum", photo: null, focal: undefined },
  {
    slug: "training-development",
    tone: "light",
    photo: "/images/moyera-london-training-and-development.jpg",
    focal: "60% 40%",
  },
] as const;

/** Five growing squares joined by a line: the five stages of the MOYERA Method. */
function MethodSquares() {
  const sizes = [34, 46, 60, 76, 94];
  let x = 0;
  const boxes = sizes.map(size => {
    const box = { x, size };
    x += size + 18;
    return box;
  });
  const width = x - 18;
  const mid = 48;
  return (
    <svg className="rd-wwd__squares" viewBox={`-2 -2 ${width + 4} 100`} aria-hidden="true" focusable="false">
      <line x1={boxes[0].x + boxes[0].size / 2} y1={mid} x2={boxes[4].x + boxes[4].size * 0.6} y2={mid} className="rd-wwd__squares-line" />
      {boxes.map(box => (
        <rect key={box.x} x={box.x} y={mid - box.size / 2} width={box.size} height={box.size} className="rd-wwd__squares-box" />
      ))}
    </svg>
  );
}

export const METHOD_STEPS: readonly RdMethodStep[] = [
  {
    title: "LISTEN",
    short: "Start with a shared view of the current reality: the real problem and the people living with it.",
    summary: "Start with a shared view of the current reality.",
    detail:
      "Understand the real problem and the people living with it. Interviews, observation, process and technology review, baseline data. We move on when you agree the problem and the baseline.",
    delivers: ["Stakeholder listening map", "Current-state baseline", "Problem statement"],
  },
  {
    title: "ALIGN",
    short: "Turn insight into an owned direction: agreed scope, owners and success measures.",
    summary: "Turn insight into an owned direction.",
    detail:
      "Agree direction, scope, owners and success measures. Co-design workshops, options appraisal, governance, legal and language requirements. We move on when your sponsor signs off scope and ownership.",
    delivers: ["Decision log", "Prioritised roadmap", "Named owners and measures"],
  },
  {
    title: "BUILD",
    short: "Make the agreed change useful in practice, delivered with your team.",
    summary: "Make the agreed change useful in practice.",
    detail:
      "Co-create and deliver the solution, training or advice with your team, coordinating any vendors or partners. We move on when the deliverable meets the agreed requirements.",
    delivers: ["Working deliverable", "Adoption support", "Delivery governance"],
  },
  {
    title: "PROVE",
    short: "Show what changed against the baseline, and what still needs attention.",
    summary: "Show what changed and what still needs attention.",
    detail:
      "Measure what changed against the baseline, honestly, including what did not work. We move on when the evidence has been reviewed with your sponsor.",
    delivers: ["Evidence review", "Outcome readout", "Refine / scale recommendation"],
  },
  {
    title: "SUSTAIN",
    short: "Leave capability, not dependency: handover, named owners and an improvement plan.",
    summary: "Leave capability, not dependency.",
    detail:
      "Hand over knowledge, ownership, support and an improvement plan so the benefits last. We finish when named owners accept responsibility.",
    delivers: ["Handover pack", "Named capability owners", "Improvement plan"],
  },
];

const WHY = [
  {
    title: "Understanding first",
    text: "Every engagement starts by understanding your people, processes and goals, so the decisions, controls and plans fit your organisation.",
    short: "Every engagement starts by understanding your people, processes and goals.",
  },
  {
    title: "Independent advice",
    text: "We don't resell software, so our recommendations are based only on what fits your organisation and your budget.",
    short: "We don't resell software, so our advice fits your organisation and budget.",
  },
  {
    title: "Proof, not promises",
    text: "Every engagement starts with a baseline and ends with measured results and a named owner.",
    short: "A baseline at the start, measured results and a named owner at the end.",
  },
  {
    title: "Skills that stay",
    text: "We build your team's skills as we go, so your people can carry the work forward without relying on consultants.",
    short: "Your people can carry the work forward without relying on consultants.",
  },
] as const;

export function RdHome({ data, homeContent = defaultHome }: { data: Content; homeContent?: typeof defaultHome }) {
  const services = data.services.filter(service => service.arm === "london");
  return (
    <div className="rd rd-page rd-home">
      <section className="rd-home-hero" aria-labelledby="rd-home-title">
        <RdHeroVideo video={HOME_HERO_MEDIA.video} poster={HOME_HERO_MEDIA.poster} />
        <span className="rd-home-hero__shade" aria-hidden="true" />
        <div className="rd-wrap rd-home-hero__main">
          <p className="rd-home-hero__label">{homeContent.identityTagline}</p>
          <h1 className="rd-home-hero__title" id="rd-home-title">
            {homeContent.heroLine} <em>{homeContent.heroEmphasis.replace(/\.$/, "")}</em>
            {homeContent.heroEmphasis.endsWith(".") ? "." : null}
          </h1>
          <p className="rd-home-hero__text">{homeContent.heroSummary}</p>
          <div className="rd-home-hero__actions">
            <Btn href="/what-we-do" variant="light">
              Explore our services
            </Btn>
          </div>
        </div>
        <nav className="rd-wrap" aria-label="Our services">
          <div className="rd-home-hero__links">
            {PILLARS.map(pillar => {
              const service = services.find(item => item.slug === pillar.slug);
              return service ? (
                <Link key={pillar.slug} href={servicePagePath(service)}>
                  {pillar.link}
                </Link>
              ) : null;
            })}
          </div>
        </nav>
      </section>

      <section className="rd-sec rd-sec--white rd-home-intro" id="introduction">
        <div className="rd-wrap rd-split rd-split--even">
          <div className="rd-stack rd-stack--22">
            <Label n="01">WHO WE ARE</Label>
            <H2 plain={homeContent.introTitle} em={homeContent.introEmphasis} />
          </div>
          <div className="rd-stack rd-stack--22 rd-home-intro__copy">
            <p className="rd-lead">{homeContent.introLead}</p>
            <p className="rd-p">{homeContent.introBody}</p>
            <div>
              <Btn href="#method">See how we work</Btn>
            </div>
          </div>
        </div>
      </section>

      <section className="rd-sec rd-sec--white rd-sec--flush-top" id="services" aria-label="What we do">
        <div className="rd-wrap rd-stack rd-stack--40">
          <Label n="02">WHAT WE DO</Label>
          <div className="rd-wwd">
            {WHAT_WE_DO.map(card => {
              const service = services.find(item => item.slug === card.slug);
              if (!service) return null;
              const titleId = `rd-wwd-${card.slug}`;
              return (
                <article key={card.slug} className={`rd-wwd__card rd-wwd__card--${card.tone}`} aria-labelledby={titleId}>
                  <div className="rd-wwd__body">
                    <span className="rd-wwd__rule" aria-hidden="true" />
                    <h3 className="rd-wwd__title" id={titleId}>
                      {service.title}
                    </h3>
                    <p className="rd-wwd__text">{service.short}</p>
                    <Link className="rd-wwd__link" href={servicePagePath(service)} aria-label={`Explore ${service.title}`}>
                      Explore <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                  {card.photo ? (
                    <Photo src={card.photo} className="rd-wwd__photo" card sizes="(max-width: 900px) 100vw, 420px" position={card.focal} />
                  ) : (
                    <MethodSquares />
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="rd-sec" id="flagship-offers" aria-labelledby="rd-programmes-title">
        <div className="rd-wrap rd-stack rd-stack--44">
          <div className="rd-headrow">
            <div className="rd-stack rd-stack--22 rd-headrow__main">
              <Label n="03">FLAGSHIP PROGRAMMES</Label>
              <H2 id="rd-programmes-title" plain="Focused starts." em="Measurable value." />
            </div>
            <Link className="rd-textlink" href="/what-we-do#programmes">
              View all programmes
            </Link>
          </div>
          <div className="rd-grid rd-grid--2 rd-grid--24">
            {offers.map(offer => (
              <article className="rd-prog" key={offer.id} aria-labelledby={`rd-prog-${offer.id}`}>
                <Photo src={offer.image} className="rd-prog__photo" card sizes="(max-width: 767px) 100vw, 640px" position={offer.focal} />
                <span className="rd-prog__shade" aria-hidden="true" />
                <div className="rd-prog__body">
                  <span className="rd-prog__label">
                    {offeringCategory(offer.id)} · {offer.duration.toUpperCase()}
                  </span>
                  <h3 className="rd-prog__title" id={`rd-prog-${offer.id}`}>
                    {offer.title}
                  </h3>
                  <p className="rd-prog__text">{offer.promise}</p>
                  <div>
                    <Btn href={programmeSectionHref(offer.id)} className="rd-btn--small" ariaLabel={`Learn more about ${offer.title}`}>
                      Learn more
                    </Btn>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="rd-sec rd-sec--lilac" id="method" aria-labelledby="rd-method-title">
        <div className="rd-wrap rd-stack rd-stack--44">
          <div className="rd-headrow rd-headrow--method">
            <div className="rd-stack rd-stack--22 rd-headrow__main rd-headrow__main--narrow">
              <Label n="04">THE MOYERA METHOD</Label>
              <H2 id="rd-method-title" plain="How we" em="work." />
            </div>
            <p className="rd-p rd-headrow__aside">
              A consistent, proportionate approach for every engagement, from a two-day workshop to a six-month programme.
            </p>
          </div>
          <RdMethod steps={METHOD_STEPS} />
        </div>
      </section>

      <section className="rd-sec" aria-labelledby="rd-why-title">
        <div className="rd-wrap rd-why">
          <div className="rd-stack rd-stack--22">
            <Label n="05">WHY MOYERA</Label>
            <H2 id="rd-why-title" className="rd-h2--52" plain="Why organisations" em="choose MOYERA." />
            <p className="rd-p rd-desk">Four principles shape every consulting engagement and training programme we deliver.</p>
            <div className="rd-why__action rd-desk">
              <Btn href="/about">About MOYERA</Btn>
            </div>
          </div>
          <div className="rd-grid rd-grid--2 rd-grid--24">
            {WHY.map((item, index) => (
              <Card key={item.title}>
                <Num n={index + 1} />
                <h3 className="rd-h3">{item.title}</h3>
                <p className="rd-p rd-p--18">
                  <span className="rd-desk">{item.text}</span>
                  <span className="rd-phone">{item.short}</span>
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <Cta
        plain={homeContent.closingLead}
        em={homeContent.closingEmphasis}
        text={homeContent.closingText}
        action={{ href: "https://wa.me/447535033066", label: "Message us on WhatsApp" }}
      />
    </div>
  );
}
