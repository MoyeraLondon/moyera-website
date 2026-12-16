import type { ReactNode } from "react";
import articleDocument from "../content/article-documents/everyones-using-ai-almost-nobody-can-prove-its-working.json";
import { PDF_INSIGHT_DOWNLOAD_URL } from "../lib/pdf-insight";
import articleList from "../content/articles.json";
import { InsightReadingProgress, InsightShare } from "./InsightReadingAids";
import { InsightSelfCheck } from "./InsightSelfCheck";
import { SiteImage } from "./SiteImage";
import "./pdf-insight-article.css";

type Inline = {
  type: "text" | "link";
  text: string;
  href?: string | null;
  intent?: string;
  marks?: string[];
};

type TextContent = {
  text: string;
  inlines?: Inline[];
};

type ParagraphBlock = TextContent & {
  type: "paragraph";
  id?: string;
  variant?: "lead";
};

type BulletBlock = {
  type: "bullet-list" | "numbered-list";
  id?: string;
  items: TextContent[];
};

type ArticleBlock =
  | ParagraphBlock
  | BulletBlock
  | {
      type: "statistics";
      id: string;
      ariaLabel?: string;
      items: { value: string; label: string }[];
      source: TextContent;
    }
  | {
      type: "step-cards";
      id: string;
      ariaLabel?: string;
      items: { label: string; title: string; text: string }[];
    }
  | {
      type: "section";
      id: string;
      heading: string;
      blocks: ArticleBlock[];
    }
  | (TextContent & { type: "answer"; id: string })
  | (TextContent & { type: "about"; id: string })
  | {
      type: "table";
      id: string;
      caption: string;
      columns: string[];
      rows: TextContent[][];
    }
  | {
      type: "self-check";
      id: string;
      heading: string;
      note: string;
      items: string[];
      verdicts: { min: number; text: string }[];
    }
  | {
      type: "faq";
      id: string;
      heading: string;
      items: { question: string; answer: string }[];
    }
  | {
      type: "facts";
      id: string;
      heading: string;
      items: { label: string; value: string }[];
    }
  | {
      type: "figure";
      id: string;
      src: string;
      alt: string;
      caption: string;
      wash?: "plum";
    }
  | {
      type: "timeline";
      id: string;
      ariaLabel: string;
      items: { when: string; title: string; text: string; ours?: boolean }[];
      source?: TextContent;
    }
  | {
      type: "related";
      id: string;
      heading: string;
      slugs: string[];
    }
  | {
      type: "pull-quote";
      id: string;
      text: string;
    }
  | {
      type: "takeaway-box";
      id: string;
      heading: string;
      items: TextContent[];
    }
  | {
      type: "sources";
      id: string;
      heading: string;
      /** null: no original PDF; absent: the approved article's PDF download. */
      download?: string | null;
      items: (TextContent & { number: number })[];
    };

type ArticleHero =
  | { type: "photo"; src: string; alt: string; wash?: "plum" }
  | {
      type: "chart";
      title: string;
      ariaLabel: string;
      rows: { label: string; value: number; display: string }[];
      caption: string;
    };

export type ArticleDocument = {
  slug: string;
  /** "guide": reading progress, "On this page" menu and share links. */
  layout?: "guide";
  header: {
    eyebrow: string;
    title: string;
    headlineLines: string[];
    summary: string;
    byline: string;
  };
  /** Absent: the approved article's portrait. */
  hero?: ArticleHero;
  blocks: ArticleBlock[];
};

const approvedDocument = articleDocument as unknown as ArticleDocument;
const intentDestinations: Record<string, string> = {
  "training-development": "/training-development",
  "discovery-session": "/contact",
};

/** Join adjacent PDF link annotations, including separately annotated commas. */
function joinedInlines(inlines: Inline[]): Inline[] {
  return inlines.reduce<Inline[]>((result, inline) => {
    const previous = result.at(-1);
    if (
      previous?.type === "link" &&
      inline.type === "link" &&
      previous.href === inline.href &&
      previous.intent === inline.intent &&
      JSON.stringify((previous.marks ?? []).filter(mark => mark === "bold")) ===
        JSON.stringify((inline.marks ?? []).filter(mark => mark === "bold"))
    ) {
      previous.text += inline.text;
    } else {
      result.push({ ...inline });
    }
    return result;
  }, []);
}

function renderText(content: TextContent): ReactNode {
  if (!content.inlines) return content.text;

  return joinedInlines(content.inlines).map((inline, index) => {
    const text = inline.marks?.includes("bold") ? (
      <strong>{inline.text}</strong>
    ) : (
      inline.text
    );
    const href =
      inline.href ??
      (inline.intent ? intentDestinations[inline.intent] : undefined);

    if (inline.type !== "link" || !href) {
      return <span key={index}>{text}</span>;
    }

    const external = /^https?:\/\//i.test(href);
    return (
      <a
        key={index}
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
      >
        {text}
      </a>
    );
  });
}

function renderBlock(block: ArticleBlock, index: number): ReactNode {
  const key = "id" in block ? (block.id ?? index) : index;

  switch (block.type) {
    case "paragraph":
      return (
        <p
          key={key}
          id={block.id}
          className={[
            "pdf-insight-paragraph pdf-insight-reading",
            block.variant === "lead" ? "pdf-insight-lead" : "",
            block.id === "final-cta" ? "pdf-insight-cta" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {renderText(block)}
        </p>
      );
    case "statistics":
      return (
        <div
          key={key}
          id={block.id}
          className="pdf-insight-statistics pdf-insight-wide"
          role="group"
          aria-label={block.ariaLabel ?? "AI productivity and profit"}
        >
          <ul className="pdf-insight-statistic-grid">
            {block.items.map(item => (
              <li key={item.value} className="pdf-insight-statistic">
                <strong className="pdf-insight-statistic-value">
                  {item.value}
                </strong>
                <p className="pdf-insight-statistic-label">{item.label}</p>
              </li>
            ))}
          </ul>
          <p className="pdf-insight-statistic-source">
            {renderText(block.source)}
          </p>
        </div>
      );
    case "step-cards":
      return (
        <ol
          key={key}
          id={block.id}
          className="pdf-insight-steps pdf-insight-wide"
          aria-label={block.ariaLabel ?? "Five-step AI roadmap"}
          role="list"
        >
          {block.items.map(step => (
            <li key={step.label} className="pdf-insight-step">
              <p className="pdf-insight-step-label">{step.label}</p>
              <p className="pdf-insight-step-title">
                <strong>{step.title}</strong>
              </p>
              <p className="pdf-insight-step-text">{step.text}</p>
            </li>
          ))}
        </ol>
      );
    case "section":
      return (
        <section
          key={key}
          id={block.id}
          className="pdf-insight-section pdf-insight-reading"
          aria-labelledby={`${block.id}-heading`}
        >
          <h2 id={`${block.id}-heading`}>{block.heading}</h2>
          {block.blocks.map(renderBlock)}
        </section>
      );
    case "numbered-list":
      return (
        <ol
          key={key}
          id={block.id}
          className="pdf-insight-bullets pdf-insight-numbered pdf-insight-reading"
        >
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderText(item)}</li>
          ))}
        </ol>
      );
    case "bullet-list":
      return (
        <ul
          key={key}
          id={block.id}
          className="pdf-insight-bullets pdf-insight-reading"
        >
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderText(item)}</li>
          ))}
        </ul>
      );
    case "pull-quote":
      return (
        <blockquote
          key={key}
          id={block.id}
          className="pdf-insight-pull-quote pdf-insight-wide"
        >
          <p>{block.text}</p>
        </blockquote>
      );
    case "takeaway-box":
      return (
        <aside
          key={key}
          id={block.id}
          className="pdf-insight-takeaway pdf-insight-wide"
          aria-labelledby={`${block.id}-heading`}
        >
          <p id={`${block.id}-heading`} className="pdf-insight-small-heading">
            {block.heading}
          </p>
          <ul className="pdf-insight-bullets">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderText(item)}</li>
            ))}
          </ul>
        </aside>
      );
    case "sources":
      return (
        <footer
          key={key}
          id={block.id}
          className="pdf-insight-sources pdf-insight-reading"
          aria-labelledby={`${block.id}-heading`}
        >
          <p id={`${block.id}-heading`} className="pdf-insight-small-heading">
            {block.heading}
          </p>
          <ol>
            {block.items.map(item => (
              <li key={item.number} value={item.number}>
                {renderText(item)}
              </li>
            ))}
          </ol>
          {block.download !== null && (
            <p className="pdf-insight-download">
              <a href={block.download ?? PDF_INSIGHT_DOWNLOAD_URL} download>
                Download original PDF
              </a>
            </p>
          )}
        </footer>
      );
    case "answer":
      return (
        <p
          key={key}
          id={block.id}
          className="pdf-insight-answer pdf-insight-reading"
        >
          {renderText(block)}
        </p>
      );
    case "table":
      return (
        <div
          key={key}
          id={block.id}
          className="pdf-insight-table-wrap pdf-insight-reading"
          role="region"
          aria-label={block.caption}
          tabIndex={0}
        >
          <table className="pdf-insight-table">
            <caption className="pdf-insight-visually-hidden">
              {block.caption}
            </caption>
            <thead>
              <tr>
                {block.columns.map(column => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} data-label={block.columns[cellIndex]}>
                      <span>{renderText(cell)}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "self-check":
      return (
        <InsightSelfCheck
          key={key}
          id={block.id}
          heading={block.heading}
          note={block.note}
          items={block.items}
          verdicts={block.verdicts}
        />
      );
    case "faq":
      return (
        <section
          key={key}
          id={block.id}
          className="pdf-insight-section pdf-insight-faq pdf-insight-reading"
          aria-labelledby={`${block.id}-heading`}
        >
          <h2 id={`${block.id}-heading`}>{block.heading}</h2>
          {block.items.map(item => (
            <div key={item.question} className="pdf-insight-faq-item">
              <h3>{item.question}</h3>
              <p className="pdf-insight-paragraph">{item.answer}</p>
            </div>
          ))}
        </section>
      );
    case "about":
      return (
        <aside
          key={key}
          id={block.id}
          className="pdf-insight-about pdf-insight-reading"
          aria-label="About MOYERA London"
        >
          <p>{renderText(block)}</p>
        </aside>
      );
    case "facts":
      return (
        <aside
          key={key}
          id={block.id}
          className="pdf-insight-facts pdf-insight-reading"
          aria-labelledby={`${block.id}-heading`}
        >
          <p id={`${block.id}-heading`} className="pdf-insight-small-heading">
            {block.heading}
          </p>
          <dl>
            {block.items.map(item => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      );
    case "figure":
      return (
        <figure
          key={key}
          id={block.id}
          className={`pdf-insight-figure pdf-insight-reading${block.wash === "plum" ? " pdf-insight-figure--plum" : ""}`}
        >
          <div className="pdf-insight-figure-frame">
            <SiteImage
              className="pdf-insight-figure-image"
              src={block.src}
              alt={block.alt}
              decorative={false}
              sizes="(max-width: 800px) calc(100vw - 40px), 760px"
            />
          </div>
          <figcaption>{block.caption}</figcaption>
        </figure>
      );
    case "timeline":
      return (
        <div key={key} id={block.id} className="pdf-insight-timeline pdf-insight-reading">
          <ol aria-label={block.ariaLabel}>
            {block.items.map(item => (
              <li key={`${item.when}-${item.title}`} className={item.ours ? "is-ours" : undefined}>
                <span className="pdf-insight-timeline-when">{item.when}</span>
                <strong>{item.title}</strong>
                <span className="pdf-insight-timeline-text">{item.text}</span>
              </li>
            ))}
          </ol>
          {block.source && <p className="pdf-insight-timeline-source">{renderText(block.source)}</p>}
        </div>
      );
    case "related": {
      const items = block.slugs
        .map(slug => RELATED_ARTICLES.find(article => article.slug === slug))
        .filter((article): article is RelatedArticle => Boolean(article));
      if (!items.length) return null;
      return (
        <section
          key={key}
          id={block.id}
          className="pdf-insight-related"
          aria-labelledby={`${block.id}-heading`}
        >
          <h2 id={`${block.id}-heading`}>{block.heading}</h2>
          <ul>
            {items.map(article => (
              <li key={article.slug}>
                <a href={`/insights/${article.slug}`}>
                  <span className="pdf-insight-related-category">{article.category}</span>
                  <strong>{article.title}</strong>
                  <span>{article.excerpt}</span>
                  <span className="pdf-insight-related-more" aria-hidden="true">
                    Read article →
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      );
    }
  }
}

type RelatedArticle = { slug: string; title: string; category: string; excerpt: string };
const RELATED_ARTICLES: RelatedArticle[] = (
  articleList as unknown as (RelatedArticle & { isSample?: boolean })[]
).filter(article => !article.isSample);

function contentsOf(blocks: ArticleBlock[]) {
  return blocks.flatMap(block =>
    block.type === "section" || block.type === "faq" ? [{ id: block.id, heading: block.heading }] : []
  );
}

function renderHero(hero: ArticleHero | undefined): ReactNode {
  if (!hero) {
    return (
      <div className="pdf-insight-portrait-frame">
        <SiteImage
          className="pdf-insight-portrait"
          src="/images/moyera-london-insights-ai-value.jpg"
          alt="Portrait accompanying MOYERA London's insight on measuring AI value"
          decorative={false}
          priority
          loading="eager"
          sizes="(max-width: 800px) calc(100vw - 40px), 760px"
        />
      </div>
    );
  }
  if (hero.type === "photo") {
    return (
      <div
        className={`pdf-insight-portrait-frame pdf-insight-hero-photo${hero.wash === "plum" ? " pdf-insight-hero-photo--plum" : ""}`}
      >
        <SiteImage
          className="pdf-insight-portrait"
          src={hero.src}
          alt={hero.alt}
          decorative={false}
          priority
          loading="eager"
          sizes="(max-width: 800px) calc(100vw - 40px), 760px"
        />
      </div>
    );
  }
  return (
    <figure
      className="pdf-insight-portrait-frame pdf-insight-hero-chart"
      role="img"
      aria-label={hero.ariaLabel}
    >
      <p className="pdf-insight-hero-chart-title" aria-hidden="true">
        {hero.title}
      </p>
      <ul className="pdf-insight-hero-chart-rows" aria-hidden="true">
        {hero.rows.map(row => (
          <li key={row.label}>
            <span className="pdf-insight-hero-chart-label">{row.label}</span>
            <span className="pdf-insight-hero-chart-track">
              <span
                className="pdf-insight-hero-chart-bar"
                style={{ width: `${Math.max(0, Math.min(100, row.value))}%` }}
              />
            </span>
            <strong className="pdf-insight-hero-chart-value">
              {row.display}
            </strong>
          </li>
        ))}
      </ul>
      <figcaption className="pdf-insight-hero-chart-caption">
        {hero.caption}
      </figcaption>
    </figure>
  );
}

export function PdfInsightArticle({
  document = approvedDocument,
}: {
  document?: ArticleDocument;
} = {}) {
  const { header, blocks, hero } = document;

  return (
    <article
      className="pdf-insight-article"
      aria-labelledby="pdf-insight-title"
    >
      <div className="pdf-insight-wide">
        <nav className="pdf-insight-back" aria-label="Article navigation">
          <a href="/insights">Back to Insights</a>
        </nav>
        <header className="pdf-insight-header">
          <p className="pdf-insight-eyebrow">{header.eyebrow}</p>
          <h1 id="pdf-insight-title">
            {header.headlineLines.map((line, index) => (
              <span key={line} className="pdf-insight-headline-line">
                {index > 0 ? " " : ""}
                {line}
              </span>
            ))}
          </h1>
          <p className="pdf-insight-summary">{header.summary}</p>
          <p className="pdf-insight-byline">{header.byline}</p>
          {renderHero(hero)}
        </header>
      </div>
      {document.layout === "guide" ? (
        <div className="pdf-insight-guide">
          <InsightReadingProgress />
          <nav className="pdf-insight-toc" aria-label="On this page">
            <p className="pdf-insight-toc-title">On this page</p>
            <ol className="pdf-insight-toc-list">
              {contentsOf(blocks).map(item => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>{item.heading}</a>
                </li>
              ))}
            </ol>
            <details className="pdf-insight-toc-mobile">
              <summary>On this page</summary>
              <ol>
                {contentsOf(blocks).map(item => (
                  <li key={item.id}>
                    <a href={`#${item.id}`}>{item.heading}</a>
                  </li>
                ))}
              </ol>
            </details>
            <InsightShare url={`https://moyera.com/insights/${document.slug}`} title={header.title} />
          </nav>
          <div className="pdf-insight-content">{blocks.map(renderBlock)}</div>
        </div>
      ) : (
        <div className="pdf-insight-content">{blocks.map(renderBlock)}</div>
      )}
    </article>
  );
}
