import Link from "next/link";
import type { Article, Content } from "@/lib/content";
import { articlePath } from "@/lib/business";
import { insightsForTopic, insightTopic } from "@/lib/insights";
import { Cta, H2, Label, PageHero, Photo } from "./ui";
import { RdNewsletter } from "./RdNewsletter";

/** Listing photos chosen in the approved design (articles keep their own images). */
const LISTING_PHOTO: Record<string, string> = {
  "everyones-using-ai-almost-nobody-can-prove-its-working": "/manus-storage/pexels-theo-decker-5955023_2be6b62a.webp",
};
const photoFor = (article: Article) => LISTING_PHOTO[article.slug] ?? article.image;
/** Plum graphics stand in for a photo; they keep their colour on the listing. */
const LISTING_GRAPHIC = new Set(["microsoft-365-copilot-rollout"]);
const isPhoto = (article: Article) => !LISTING_GRAPHIC.has(article.slug);

function Meta({ article }: { article: Article }) {
  return (
    <>
      <span className="rd-insight__topic">{insightTopic(article)}</span>
      <span className="rd-insight__meta">
        {article.date}
        {article.author
          ? ` · ${article.author}${article.author === "MOYERA London" ? "" : ", Co-Founder"}`
          : null}
      </span>
    </>
  );
}

export function RdInsights({ data }: { data: Content }) {
  const published = data.articles.filter(article => !article.isSample);
  const [featured, ...latest] = insightsForTopic(published.length ? published : data.articles, "All");

  return (
    <div className="rd rd-page rd-insights">
      <PageHero
        id="rd-insights-title"
        photo="/manus-storage/pexels-cottonbro-6334779_4966d113.webp"
        label="INSIGHTS · PERSPECTIVES WORTH EXPLORING"
        title={
          <>
            Insights. A different <em>point of view.</em>
          </>
        }
        text="Ideas at the intersection of strategy, knowledge and creativity. A space to question, understand and see what comes next."
      />

      <section className="rd-sec" aria-labelledby="rd-latest-title">
        <div className="rd-wrap rd-stack">
          <Label n="01">LATEST INSIGHTS</Label>
          <H2 id="rd-latest-title" plain="Ideas worth" em="exploring." />
          {featured ? (
            <Link href={articlePath(featured)} className="rd-feature" aria-labelledby={`rd-art-${featured.slug}`}>
              {photoFor(featured) ? (
                <Photo src={photoFor(featured)} className={`rd-feature__photo${isPhoto(featured) ? "" : " rd-photo--graphic"}`} sizes="(max-width: 767px) 100vw, 640px" grayscale={isPhoto(featured)} />
              ) : null}
              <div className="rd-feature__body">
                <Meta article={featured} />
                <h3 className="rd-feature__title" id={`rd-art-${featured.slug}`}>
                  {featured.title}
                </h3>
                <p className="rd-p rd-p--22">{featured.excerpt}</p>
                <span className="rd-more">
                  Read article <span aria-hidden="true">→</span>
                </span>
              </div>
            </Link>
          ) : (
            <p className="rd-p">New perspectives are on their way.</p>
          )}
          {latest.length ? (
            <div className="rd-grid rd-grid--2">
              {latest.map(article => (
                <Link
                  key={article.slug}
                  href={articlePath(article)}
                  className="rd-insight"
                  aria-labelledby={`rd-art-${article.slug}`}
                >
                  {photoFor(article) ? (
                    <Photo src={photoFor(article)} className={`rd-insight__photo${isPhoto(article) ? "" : " rd-photo--graphic"}`} card sizes="(max-width: 767px) 100vw, 640px" grayscale={isPhoto(article)} />
                  ) : null}
                  <div className="rd-insight__body">
                    <Meta article={article} />
                    <h3 className="rd-h3" id={`rd-art-${article.slug}`}>
                      {article.title}
                    </h3>
                    <p className="rd-p">{article.excerpt}</p>
                    <span className="rd-more">
                      Read article <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section className="rd-sec rd-sec--dark" aria-labelledby="rd-news-title">
        <div className="rd-wrap rd-newsband">
          <div className="rd-stack rd-stack--16">
            <Label n="02" dark>
              MOYERA INSIGHTS, MONTHLY
            </Label>
            <h2 className="rd-h2 rd-h2--light" id="rd-news-title">
              Get new articles <em>in your inbox.</em>
            </h2>
            <p className="rd-p">Practical ideas on AI, training and change, once a month. You can unsubscribe at any time.</p>
          </div>
          <RdNewsletter variant="dark" />
        </div>
      </section>

      <Cta
        plain="Let's talk about"
        em="your next era."
        text="Book a free 30-minute discovery session. Tell us about your challenge and we'll show you where to start and how we can help."
      />
    </div>
  );
}
