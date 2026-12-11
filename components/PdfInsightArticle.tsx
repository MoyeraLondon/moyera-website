import type { ReactNode } from "react";
import articleDocument from "../content/article-documents/everyones-using-ai-almost-nobody-can-prove-its-working.json";
import { PDF_INSIGHT_DOWNLOAD_URL } from "../lib/pdf-insight";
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
  type: "bullet-list";
  id?: string;
  items: TextContent[];
};

type ArticleBlock =
  | ParagraphBlock
  | BulletBlock
  | {
      type: "statistics";
      id: string;
      items: { value: string; label: string }[];
      source: TextContent;
    }
  | {
      type: "step-cards";
      id: string;
      items: { label: string; title: string; text: string }[];
    }
  | {
      type: "section";
      id: string;
      heading: string;
      blocks: (ParagraphBlock | BulletBlock)[];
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
      items: (TextContent & { number: number })[];
    };

type ArticleDocument = {
  header: {
    eyebrow: string;
    title: string;
    headlineLines: string[];
    summary: string;
    byline: string;
  };
  blocks: ArticleBlock[];
};

const document = articleDocument as ArticleDocument;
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
          aria-label="AI productivity and profit"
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
          aria-label="Five-step AI roadmap"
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
          <p className="pdf-insight-download">
            <a href={PDF_INSIGHT_DOWNLOAD_URL} download>
              Download original PDF
            </a>
          </p>
        </footer>
      );
  }
}

export function PdfInsightArticle() {
  const { header, blocks } = document;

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
        </header>
      </div>
      <div className="pdf-insight-content">{blocks.map(renderBlock)}</div>
    </article>
  );
}
