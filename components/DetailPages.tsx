import { SiteImage } from "./SiteImage";
import ReactMarkdown from "react-markdown";
import "@/app/service-scope-photos.css";
import { articleBusiness, BUSINESS_NAMES } from "@/lib/business";
import type { Article, Content, Course, Project, Service } from "@/lib/content";
import { getServiceScopeItems } from "@/lib/service-scope";
import { getServiceScopePhoto } from "@/lib/service-scope-photos";
import {
  ActionLink,
  EndCTA,
  Eyebrow,
  PageHero,
  SectionLabel,
} from "./Primitives";
import { CourseComingSoonLabel, ProjectVisual } from "./Catalogues";
import { ServiceScopeAccordion } from "./ServiceScopeAccordion";
import {
  programmesForService,
  serviceForArticle,
} from "@/lib/service-programme-links";
import { insightDocument } from "@/lib/insight-documents";
import { PdfInsightArticle } from "./PdfInsightArticle";
import { SERVICE_PATHS } from "@/lib/canonical-paths";
import { getDraftSeo } from "@/lib/seo-draft";
import { OfferingSummary } from "./SeoEnhancements";

export function ServicePage({ service }: { service: Service }) {
  const seo = getDraftSeo(
    SERVICE_PATHS[service.slug] ?? `/${service.arm}/${service.slug}`,
    { services: [service] }
  );
  const scopeItems = getServiceScopeItems(service);
  const scopePhoto = scopeItems ? getServiceScopePhoto(service) : undefined;
  const label = service.arm === "london" ? "MOYERA London" : "MOYERA Studios";
  const type =
    service.arm === "london" ? "Consulting Enquiry" : "Creative Project";
  const href = `${service.arm === "london" ? "/contact" : `/${service.arm}/contact`}?type=${encodeURIComponent(type)}&service=${encodeURIComponent(service.title)}`;
  const relatedProgrammes = programmesForService(service);
  return (
    <>
      <PageHero
        className={service.arm === "london" ? "cream-hero" : ""}
        eyebrow={`${label} / ${service.title}`}
        title={
          <>
            {seo.h1.endsWith(service.short)
              ? seo.h1.slice(0, -service.short.length).trim()
              : seo.h1}
            <br />
            <em>{service.short}</em>
          </>
        }
        text={service.overview}
        dark={service.arm === "studios"}
      >
        <ActionLink href={href} light={service.arm === "studios"}>
          {service.arm === "london"
            ? "Book a discovery session"
            : "Discuss your project"}
        </ActionLink>
      </PageHero>
      <OfferingSummary summary={seo.summary} />
      <section className="section">
        <div
          className={
            scopePhoto
              ? "wrap editorial-split service-scope-with-photo"
              : "wrap editorial-split"
          }
        >
          <div className={scopePhoto ? "service-scope-intro" : undefined}>
            <SectionLabel index="01">The scope of our work</SectionLabel>
            <h2>
              A considered
              <br />
              <em>approach.</em>
            </h2>
            {scopePhoto && (
              <div
                className={`service-scope-photo service-scope-photo--${scopePhoto.variant}`}
              >
                <SiteImage
                  src={scopePhoto.src}
                  imageRole={service.slug}
                  alt={scopePhoto.alt}
                  priority
                  loading="eager"
                  decoding="async"
                />
              </div>
            )}
          </div>
          {scopeItems ? (
            <ServiceScopeAccordion key={service.slug} items={scopeItems} />
          ) : (
            <ul className="audience-list">
              {service.offerings.map(o => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <section className="section muted-section service-outcomes-section">
        <div className="wrap editorial-split">
          <div>
            <Eyebrow>What we work towards</Eyebrow>
            <h2>
              Clarity you
              <br />
              <em>can act on.</em>
            </h2>
          </div>
          <div>
            {service.outcomes.map((o, i) => (
              <div className="outcome-row" key={o}>
                <span className="eyebrow">0{i + 1}</span>
                <h3>{o}</h3>
              </div>
            ))}
            <p className="subtle">
              Engagement scope and deliverables are agreed for each project;
              these are intended outcomes, not guaranteed results.
            </p>
          </div>
        </div>
        <SiteImage
          className="service-outcomes-texture"
          src="/images/moyera-london-brushstroke-texture.jpg"
          decorative
          loading="lazy"
          sizes="auto, 100vw"
        />
      </section>
      <section className="section">
        <div className="wrap editorial-split">
          <div>
            <Eyebrow>Who this is for</Eyebrow>
            <h2>
              Built around
              <br />
              <em>your context.</em>
            </h2>
          </div>
          <div>
            <p className="large-copy">{service.audience}</p>
            {relatedProgrammes.length > 0 && (
              <div className="seo-related-links">
                {relatedProgrammes.map(programme => (
                  <ActionLink href={programme.href} key={programme.href}>
                    {programme.title}
                  </ActionLink>
                ))}
              </div>
            )}
            <ActionLink href="/">Back to MOYERA</ActionLink>
          </div>
        </div>
      </section>
      <EndCTA href={href} label="Book a discovery session" />
    </>
  );
}
export function CoursePage({ course }: { course: Course }) {
  const href = `/contact?type=Individual+Training&programme=${encodeURIComponent(course.title)}`;
  const seo = getDraftSeo(`/academy/${course.slug}`, { courses: [course] });
  return (
    <>
      <PageHero
        eyebrow={`MOYERA Academy / ${course.category}`}
        title={
          <>
            {seo.h1.replace(/(?: COMING SOON)? Knowledge in practice\.$/, "")}
            {course.status === "COMING SOON" && <CourseComingSoonLabel />}
            <br />
            <em>Knowledge in practice.</em>
          </>
        }
        text={course.overview}
      >
        <ActionLink href={href}>Enquire about this programme</ActionLink>
      </PageHero>
      <OfferingSummary summary={seo.summary} />
      <section className="section">
        <div className="wrap course-detail-grid">
          <aside className="course-facts">
            <Eyebrow>Programme at a glance</Eyebrow>
            <dl>
              <dt>Indicative duration</dt>
              <dd>{course.duration}</dd>
              <dt>Delivery</dt>
              <dd>Format and location agreed on enquiry</dd>
              <dt>Dates & fees</dt>
              <dd>To be confirmed — enquire for details</dd>
              <dt>Certificates</dt>
              <dd>
                MOYERA certificate of completion may be available for eligible
                courses. No external accreditation is claimed.
              </dd>
            </dl>
            <ActionLink href="/academy">All programmes</ActionLink>
          </aside>
          <div>
            <Eyebrow>Who it is for</Eyebrow>
            <h2>
              Understanding,
              <br />
              <em>for your next step.</em>
            </h2>
            <p className="large-copy">{course.audience}.</p>
            <h3>Learning outcomes</h3>
            <ul className="detail-list">
              {course.outcomes.map(o => (
                <li key={o}>{o}</li>
              ))}
            </ul>
            <h3>Indicative programme structure</h3>
            <ol className="structure-list">
              {course.structure.map((s, i) => (
                <li key={s}>
                  <span>0{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <h3>Delivery formats</h3>
            <p>
              Discuss the most useful format for your participants and context.
              Options include:
            </p>
            <ul className="format-tags">
              {course.formats.map(f => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <div className="sample-notice">
              <p>
                {course.status} Learning outcomes and programme structure are
                indicative and subject to the final agreed scope. No confirmed
                instructor or accreditation is implied.
              </p>
            </div>
            <ActionLink
              href={`/contact?type=Corporate+Training&programme=${encodeURIComponent(course.title)}`}
            >
              Adapt this programme for your organisation
            </ActionLink>
          </div>
        </div>
      </section>
      <EndCTA
        title={
          <>
            What could
            <br />
            <em>you learn next?</em>
          </>
        }
        href={href}
        label="Book a discovery session"
      />
    </>
  );
}
export function ArticlePage({ article }: { article: Article }) {
  const document = article.markdown ? undefined : insightDocument(article.slug);
  if (document) return <PdfInsightArticle document={document} />;

  const arm = articleBusiness(article);
  const relatedService = serviceForArticle(article);
  return (
    <>
      <PageHero
        eyebrow={`${BUSINESS_NAMES[arm]} / ${article.category} / ${article.label}`}
        title={article.title}
        text={article.excerpt}
      />
      <section className="section">
        <div className="wrap article-layout">
          <aside>
            <Eyebrow>Editorial notebook</Eyebrow>
            <p>{article.author}</p>
            {!article.isSample && <p>{article.date}</p>}
            <p>{article.readingTime}</p>
            {article.isSample && <span className="sample-label">Sample article</span>}
            <ActionLink href="/insights">All perspectives</ActionLink>
          </aside>
          <article className="prose">
            {!article.isSample && article.image && (
              <figure className="insights-article-cover">
                <SiteImage src={article.image} alt={article.title} loading="lazy" />
              </figure>
            )}
            {article.isSample && (
              <div className="sample-notice">
                <p>
                  Sample editorial copy for this website preview. This is not a
                  published research paper, verified study or past MOYERA
                  publication.
                </p>
              </div>
            )}
            {article.markdown ? (
              <ReactMarkdown skipHtml>{article.markdown}</ReactMarkdown>
            ) : article.body.map(b => (
                <section key={b.heading}>
                  <h2>{b.heading}</h2>
                  <p>{b.text}</p>
                </section>
              ))}
            <div className="seo-related-links">
              <ActionLink href={relatedService.href}>
                {relatedService.title}
              </ActionLink>
            </div>
          </article>
        </div>
      </section>
      <EndCTA href="/contact#book" label="Book a discovery session" />
    </>
  );
}
export function ProjectPage({ project }: { project: Project }) {
  return (
    <>
      <PageHero
        eyebrow={`MOYERA Studios / ${project.label}`}
        title={project.title}
        text={project.description}
        dark
      />
      <section className="section">
        <div className="wrap">
          <div className="project-detail-image">
            <ProjectVisual project={project} />
          </div>
          <div className="project-detail-meta">
            <div>
              <Eyebrow>Category</Eyebrow>
              <h3>{project.category}</h3>
            </div>
            <div>
              <Eyebrow>Medium</Eyebrow>
              <h3>{project.medium}</h3>
            </div>
            <div>
              <Eyebrow>Status</Eyebrow>
              <h3>Conceptual example</h3>
            </div>
          </div>
          <div className="sample-notice">
            <p>
              This conceptual study demonstrates the portfolio system and a
              possible creative direction. It is not a claim of a real client
              relationship or completed commercial work.{" "}
              {project.image
                ? "The displayed artwork is AI-generated."
                : "The displayed identity is an editable MOYERA wordmark concept."}
            </p>
          </div>
          <ActionLink href="/studios/portfolio">
            Back to concept portfolio
          </ActionLink>
        </div>
      </section>
      <EndCTA
        href="/studios/contact?type=Creative+Project"
        label="Book a discovery session"
      />
    </>
  );
}
