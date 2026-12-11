"use client";

import { useState } from "react";
import Link from "next/link";
import type { Article } from "@/lib/content";
import { articlePath } from "@/lib/business";
import {
  INSIGHT_TOPICS,
  insightsForTopic,
  insightTopic,
  type InsightTopic,
} from "@/lib/insights";
import { SiteImage } from "./SiteImage";
import "../app/insights-notebook.css";

function ArticleMeta({ article }: { article: Article; featured?: boolean }) {
  return (
    <p className="insights-article-meta">
      {article.author ? <>{article.author} <span aria-hidden="true">·</span> </> : null}
      {article.date} <span aria-hidden="true">·</span> {article.readingTime}
    </p>
  );
}

export function InsightsCatalogue({ articles }: { articles: Article[] }) {
  const [topic, setTopic] = useState<InsightTopic>("All");
  const published = articles.filter(article => !article.isSample);
  const visible = insightsForTopic(published.length ? published : articles, topic);
  const [featured, ...latest] = visible;

  return (
    <div className="insights-notebook">
      <div className="insights-topic-tabs" role="group" aria-label="Filter Insights by topic">
        {INSIGHT_TOPICS.map(option => (
          <button
            key={option}
            type="button"
            aria-pressed={topic === option}
            aria-controls="insights-results"
            onClick={() => setTopic(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {topic === "All" ? "Showing all perspectives." : `Showing ${topic} perspectives.`}
      </p>
      <div id="insights-results">
        {featured ? (
          <>
            <h2 className="seo-section-heading">Featured perspective</h2>
            <Link
              href={articlePath(featured)}
              className="insights-featured-article"
              aria-labelledby={`insights-title-${featured.slug}${featured.isSample ? ` insights-sample-${featured.slug}` : ""}`}
            >
              {featured.image && (
                <div className="insights-featured-photo">
                  <SiteImage src={featured.image} alt={featured.title} loading="lazy" />
                </div>
              )}
              <div className="insights-featured-copy">
                <p className="insights-topic-label">FEATURED · {insightTopic(featured)}</p>
                <h3 className="insights-featured-title" id={`insights-title-${featured.slug}`}>
                  {featured.title}
                </h3>
                <p className="insights-featured-summary">{featured.excerpt}</p>
                <ArticleMeta article={featured} featured />
                {featured.isSample && <span className="sample-label" id={`insights-sample-${featured.slug}`}>Sample article</span>}
                <span className="insights-read-article">READ ARTICLE</span>
              </div>
            </Link>
            <section className="insights-latest-section" aria-labelledby="insights-latest-title">
              <h2 id="insights-latest-title">Latest <em>perspectives.</em></h2>
              <div className="insights-latest-grid">
                {latest.map(article => (
                  <Link
                    key={article.slug}
                    href={articlePath(article)}
                    className="insights-article-card"
                    aria-labelledby={`insights-title-${article.slug}${article.isSample ? ` insights-sample-${article.slug}` : ""}`}
                  >
                    {article.image && (
                      <div className="insights-card-photo">
                        <SiteImage src={article.image} imageVariant="card" alt={article.title} loading="lazy" />
                      </div>
                    )}
                    <p className="insights-topic-label">{insightTopic(article)}</p>
                    <h3 id={`insights-title-${article.slug}`}>{article.title}</h3>
                    <p className="insights-card-summary">{article.excerpt}</p>
                    <ArticleMeta article={article} />
                    {article.isSample && <span className="sample-label" id={`insights-sample-${article.slug}`}>Sample article</span>}
                  </Link>
                ))}
              </div>
              {!latest.length && <p className="insights-empty-topic">No other perspectives in this topic yet.</p>}
            </section>
          </>
        ) : (
          <p className="insights-empty-topic">No perspectives in this topic yet.</p>
        )}
      </div>
    </div>
  );
}
