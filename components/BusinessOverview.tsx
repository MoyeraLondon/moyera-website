import Link from "next/link";
import {
  ArrowUpRight,
  Blocks,
  Camera,
  GraduationCap,
  Layers,
  Sparkles,
} from "lucide-react";
import type { Article, Service } from "@/lib/content";
import {
  articleBusiness,
  articlePath,
  BUSINESS_NAMES,
  type BusinessArm,
} from "@/lib/business";
import { ActionLink, Eyebrow } from "./Primitives";
import { servicePagePath } from "@/lib/service-programme-links";

export function BusinessShortcuts({ arm }: { arm: BusinessArm }) {
  const links =
    arm === "london"
      ? [
          { href: "#services", label: "Consulting services" },
          { href: "#approach", label: "Our approach" },
          { href: "/academy", label: "Academy & training" },
          { href: "/contact", label: "Talk to our team" },
        ]
      : [
          { href: "#services", label: "Our creative services" },
          { href: "#creative-work", label: "Explore concept studies" },
          { href: "#creative-approach", label: "Our approach" },
          { href: "/studios/contact", label: "Start a project" },
        ];
  return (
    <nav
      className="business-shortcuts"
      aria-label={`${BUSINESS_NAMES[arm]} page sections`}
    >
      <div className="wrap">
        {links.map(link => (
          <Link href={link.href} key={link.href}>
            <span>{link.label}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </nav>
  );
}

const icons = {
  "digital-transformation": Blocks,
  "ai-strategy-governance": Sparkles,
  "branding-creative-strategy": Layers,
  "media-production": Camera,
};

export function ServicePanels({
  services,
  arm,
  buttonActions = false,
}: {
  services: Service[];
  arm: BusinessArm;
  buttonActions?: boolean;
}) {
  const owned = services.filter(service => service.arm === arm);
  const useButtons = buttonActions && arm === "london";
  const descriptions: Record<string, string> = {
    "digital-transformation":
      "We help organisations plan digital change and see it through. We assess where you are today, agree priorities with your leadership team, then lead the implementation: programme management, change adoption and measuring results against a baseline.",
    "ai-strategy-governance":
      "We help you adopt artificial intelligence safely and with purpose. Our AI consulting covers readiness, strategy and governance, so your teams know which AI tools to use, where they add value, and what controls need to be in place.",
    "training-development":
      "Practical training programmes that build lasting skills in your team. We deliver digital transformation, AI and digital leadership training for managers and staff, in English, with translation support available.",
  };
  return (
    <div
      className={`service-panels service-panels-${arm}${useButtons ? " service-panels-buttons" : ""}`}
    >
      {owned.map((service, index) => {
        const Icon = icons[service.slug as keyof typeof icons] || Layers;
        return (
          <Link
            className="service-panel"
            id={service.slug}
            key={service.slug}
            href={servicePagePath(service)}
          >
            <div className="service-panel-top">
              {!useButtons ? (
                <Icon size={23} strokeWidth={1.5} aria-hidden="true" />
              ) : null}
              <span>0{index + 1}</span>
            </div>
            <h3>{service.title}</h3>
            <p>{service.short}</p>
            {useButtons && descriptions[service.slug] ? (
              <p className="service-panel-description">
                {descriptions[service.slug]}
              </p>
            ) : null}
            <ul className={useButtons ? "square-list" : undefined}>
              {service.offerings.slice(0, 3).map(offering => (
                <li key={offering}>{offering}</li>
              ))}
            </ul>
            <span className="service-panel-action">
              {useButtons ? (
                "Explore"
              ) : (
                <>
                  Explore the service{" "}
                  <ArrowUpRight size={17} aria-hidden="true" />
                </>
              )}
            </span>
          </Link>
        );
      })}
      {arm === "london" &&
      !owned.some(service => service.slug === "training-development") ? (
        <Link className="service-panel service-panel-academy" href="/academy">
          <div className="service-panel-top">
            {!useButtons ? (
              <GraduationCap size={24} strokeWidth={1.5} aria-hidden="true" />
            ) : null}
            <span>04</span>
          </div>
          <h3>Training & Development</h3>
          <p>Knowledge that builds capability.</p>
          {useButtons ? (
            <p className="service-panel-description">
              {descriptions["training-development"]}
            </p>
          ) : null}
          <ul className={useButtons ? "square-list" : undefined}>
            <li>Executive masterclasses</li>
            <li>Corporate training</li>
            <li>Institutional capacity-building</li>
          </ul>
          <span className="service-panel-action">
            {useButtons ? (
              "Explore"
            ) : (
              <>
                Explore the Academy{" "}
                <ArrowUpRight size={17} aria-hidden="true" />
              </>
            )}
          </span>
        </Link>
      ) : null}
    </div>
  );
}

export function PerspectivePreview({
  articles,
  arm,
}: {
  articles: Article[];
  arm: BusinessArm;
}) {
  const owned = articles
    .filter(article => articleBusiness(article) === arm)
    .slice(0, 3);
  if (!owned.length) return null;
  return (
    <section
      className="section perspectives-preview"
      aria-labelledby={`${arm}-perspectives-title`}
    >
      <div className="wrap">
        <div className="perspectives-heading">
          <div>
            <Eyebrow>From the editorial notebook</Eyebrow>
            <h2 id={`${arm}-perspectives-title`}>
              Ideas for informed decisions.
            </h2>
          </div>
          <ActionLink
            href={arm === "london" ? "/insights" : `/${arm}/insights`}
          >
            Explore perspectives
          </ActionLink>
        </div>
        <p className="preview-disclosure">
          Sample perspectives for this website preview — not published research
          or verified studies.
        </p>
        <div className="perspective-cards">
          {owned.map(article => (
            <Link
              key={article.slug}
              href={articlePath(article)}
              className="perspective-card"
            >
              <p className="eyebrow">{article.category}</p>
              <h3>{article.title}</h3>
              <p>{article.excerpt}</p>
              <span className="perspective-meta">
                {article.label} · {article.readingTime}
                <ArrowUpRight size={17} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
