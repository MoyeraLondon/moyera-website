import Link from "next/link";
import type { BreadcrumbItem, SeoFaq } from "@/lib/seo-draft";
import "./seo-enhancements.css";

export function VisibleBreadcrumbs({ items }: { items: readonly BreadcrumbItem[] }) {
  if (!items.length) return null;
  return (
    <nav className="seo-breadcrumbs wrap" aria-label="Breadcrumb">
      <ol>
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            {index > 0 && <span className="seo-breadcrumb-separator" aria-hidden="true">/</span>}
            {item.href && index < items.length - 1 ? <Link href={item.href}>{item.name}</Link> : <span aria-current="page">{item.name}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function OfferingSummary({ summary }: { summary: string }) {
  if (!summary) return null;
  return (
    <section className="seo-offering-summary section" aria-labelledby="seo-summary-heading">
      <div className="wrap editorial-split">
        <h2 id="seo-summary-heading">The offering at a glance</h2>
        <p>{summary}</p>
      </div>
    </section>
  );
}

/** Answers stay in the initial HTML. The route graph uses this same FAQ array. */
export function SeoFaqSection({ faqs }: { faqs: readonly SeoFaq[] }) {
  if (!faqs.length) return null;
  return (
    <section className="seo-faq-section section" aria-labelledby="seo-faq-heading">
      <div className="wrap editorial-split">
        <h2 id="seo-faq-heading">Frequently asked questions</h2>
        <div className="seo-faq-list">
          {faqs.map(item => (
            <div className="seo-faq-item" key={item.question}>
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
