import { Fragment, type ReactNode } from "react";
import privacyPolicySource from "@/content/privacy-policy.json";
import privacyPolicyAmendments from "@/content/privacy-policy-amendments.json";
import { LegalPageIndex, type LegalIndexSection } from "./LegalPageIndex";
import { MethodIcon } from "./MethodIcon";

type PolicyRun = { text: string; bold: boolean; italic: boolean };
type PolicyParagraph = {
  type: "paragraph";
  text: string;
  runs: readonly PolicyRun[];
};
type PolicyListItem = {
  paragraph: PolicyParagraph;
  continuations: readonly PolicyParagraph[];
};
type PolicyList = {
  type: "list";
  kind: "unordered" | "ordered";
  items: readonly PolicyListItem[];
};
type PolicyCell = { text: string; paragraphs: readonly PolicyParagraph[] };
type PolicyTable = {
  type: "table";
  label: string;
  className: string;
  rows: readonly (readonly PolicyCell[])[];
};
type PolicyBlock = PolicyParagraph | PolicyList | PolicyTable;
type PolicySection = {
  number: string;
  indexNumber: string;
  id: string;
  title: string;
  blocks: readonly PolicyBlock[];
};
type PrivacyPolicyDocument = {
  masthead: readonly PolicyParagraph[];
  version: PolicyParagraph;
  introduction: readonly PolicyBlock[];
  sections: readonly PolicySection[];
};

// The dependency-free importer verifies these blocks against every original
// Word paragraph/run, table cell and list item before writing the JSON.
// The separately recorded owner-approved amendments replace only two paragraphs
// when rendered; the original supplied v0.5 remains immutable.
const policy = privacyPolicySource as PrivacyPolicyDocument;
const sections: readonly LegalIndexSection[] = policy.sections.map(section => ({
  number: section.indexNumber,
  id: section.id,
  title: section.title,
}));

const glance = [
  {
    title: "How we collect data",
    text: "From your organisation when it books training for you or engages us as a client.",
  },
  {
    title: "Cookies only with consent",
    text: "Google analytics and advertising cookies are used only if you accept them.",
  },
  {
    title: "Never sold or rented",
    text: "We never sell or rent personal data.",
  },
  {
    title: "Your rights",
    text: "Some of these rights apply only in certain circumstances. To use any of them, email info@moyera.com.",
  },
] as const;

const functionalLinks: Readonly<Record<string, string>> = {
  "info@moyera.com": "mailto:info@moyera.com",
  "ico.org.uk": "https://ico.org.uk/",
  "0303 123 1113": "tel:03031231113",
};

function LinkedText({ text }: { text: string }) {
  return text
    .split(/(info@moyera\.com|ico\.org\.uk|0303 123 1113)/g)
    .map((part, index) => {
      const href = functionalLinks[part];
      return href ? (
        <a key={index} href={href}>
          {part}
        </a>
      ) : (
        <Fragment key={index}>{part}</Fragment>
      );
    });
}

function PolicyInline({ paragraph }: { paragraph: PolicyParagraph }) {
  const amendment = privacyPolicyAmendments.paragraphs.find(
    item => item.original === paragraph.text
  );
  return (amendment?.runs ?? paragraph.runs).map((run, index) => {
    let content: ReactNode = <LinkedText text={run.text} />;
    if (run.italic) content = <em>{content}</em>;
    if (run.bold) content = <strong>{content}</strong>;
    return <Fragment key={index}>{content}</Fragment>;
  });
}

function PrivacyTable({ table }: { table: PolicyTable }) {
  const [headers, ...rows] = table.rows;
  return (
    <table className={`legal-policy-table ${table.className}`} role="table">
      <caption className="legal-visually-hidden">{table.label}</caption>
      <thead role="rowgroup">
        <tr role="row">
          {headers.map((cell, index) => (
            <th key={index} scope="col" role="columnheader">
              {cell.paragraphs.map((paragraph, paragraphIndex) => (
                <p key={paragraphIndex}>
                  <PolicyInline paragraph={paragraph} />
                </p>
              ))}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row, rowIndex) => (
          <tr key={rowIndex} role="row">
            {row.map((cell, cellIndex) => (
              <td
                key={cellIndex}
                data-label={headers[cellIndex].text}
                role="cell"
              >
                <div className="legal-table-cell-value">
                  {cell.paragraphs.map((paragraph, paragraphIndex) => (
                    <p key={paragraphIndex}>
                      <PolicyInline paragraph={paragraph} />
                    </p>
                  ))}
                </div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PrivacyList({ list, rights }: { list: PolicyList; rights: boolean }) {
  const List = list.kind === "ordered" ? "ol" : "ul";
  return (
    <List
      className={
        rights ? "legal-privacy-list legal-rights-grid" : "legal-privacy-list"
      }
    >
      {list.items.map((item, index) => (
        <li key={index} className={rights ? "legal-right-tile" : undefined}>
          <p>
            <PolicyInline paragraph={item.paragraph} />
          </p>
          {item.continuations.map((paragraph, paragraphIndex) => (
            <p className="legal-privacy-list-continuation" key={paragraphIndex}>
              <PolicyInline paragraph={paragraph} />
            </p>
          ))}
        </li>
      ))}
    </List>
  );
}

function PrivacyBlocks({
  blocks,
  rights = false,
}: {
  blocks: readonly PolicyBlock[];
  rights?: boolean;
}) {
  return blocks.map((block, index) => {
    if (block.type === "table")
      return <PrivacyTable key={index} table={block} />;
    if (block.type === "list")
      return <PrivacyList key={index} list={block} rights={rights} />;
    return (
      <p key={index}>
        <PolicyInline paragraph={block} />
      </p>
    );
  });
}

export function PrivacyResponse() {
  const rights = policy.sections.find(section => section.id === "your-rights")!;
  const response = rights.blocks[rights.blocks.length - 1] as PolicyParagraph;
  return <PolicyInline paragraph={response} />;
}

export function PrivacyContent() {
  return (
    <>
      <section className="legal-glance" aria-labelledby="legal-glance-heading">
        <div className="legal-wrap">
          <h2 className="legal-glance-heading" id="legal-glance-heading">
            At a glance
          </h2>
          <div className="legal-glance-grid">
            {glance.map((item, index) => (
              <div className="legal-glance-item" key={item.title}>
                <div className="legal-glance-icon">
                  <MethodIcon step={index} />
                </div>
                <h3 className="legal-tile-title">{item.title}</h3>
                <p>
                  <LinkedText text={item.text} />
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="legal-wrap legal-privacy-layout">
        <LegalPageIndex sections={sections} />
        <div className="legal-privacy-sections">
          <div className="legal-privacy-introduction">
            {policy.masthead.map((paragraph, index) => (
              <p
                className={
                  index === 0 ? "legal-kicker" : "legal-section-heading"
                }
                key={paragraph.text}
              >
                <PolicyInline paragraph={paragraph} />
              </p>
            ))}
            <p className="legal-kicker legal-privacy-version">
              <PolicyInline paragraph={policy.version} />
            </p>
            <PrivacyBlocks blocks={policy.introduction} />
          </div>
          {policy.sections.map(section => (
            <section
              className="legal-section"
              id={section.id}
              key={section.id}
              aria-labelledby={`${section.id}-heading`}
            >
              <h2
                className="legal-section-heading"
                id={`${section.id}-heading`}
              >
                <span className="legal-section-number">{section.number}</span>{" "}
                <span>{section.title}</span>
              </h2>
              <PrivacyBlocks
                blocks={section.blocks}
                rights={section.id === "your-rights"}
              />
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
