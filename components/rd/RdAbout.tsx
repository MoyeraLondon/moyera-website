import type { Content } from "@/lib/content";
import { Btn, Card, H2, Label, Num, PageHero, Photo } from "./ui";

const TAGS = [
  "Strategy",
  "Consulting",
  "Digital transformation",
  "Programme leadership",
  "Client and partner relationships",
];

const BELIEFS = [
  { title: "Understanding first", text: "We listen before we recommend anything." },
  { title: "People make change happen", text: "Technology only works when people can use it with confidence." },
  { title: "Results you can see", text: "We measure what changed, so you know it worked." },
];

export function RdAbout({ data: _data }: { data: Content }) {
  return (
    <div className="rd rd-page rd-about">
      <PageHero
        id="rd-about-title"
        photo="/manus-storage/pexels-thatguy-65-21692974-15500150_730d5ce3.webp"
        photoPosition="50% 30%"
        label="ABOUT MOYERA LONDON"
        title={
          <>
            The people behind <em>MOYERA.</em>
          </>
        }
        text="MOYERA London was founded to help organisations understand what needs to change, make it happen, and build the skills to keep improving."
      />

      <section className="rd-sec" aria-labelledby="rd-story-title">
        <div className="rd-wrap rd-story">
          <div className="rd-stack rd-stack--28">
            <Label n="01">OUR STORY</Label>
            <H2 id="rd-story-title" className="rd-h2--60" plain="Why MOYERA" em="exists" after="." />
          </div>
          <div className="rd-story__copy">
            <p className="rd-story__lead">
              We kept seeing the same thing. Organisations invest in new strategies, new technology and new training,
              and a year later little has changed.
            </p>
            <p>Not because people don&apos;t care, but because no one stopped to understand what really needed to change, and why.</p>
            <p>
              MOYERA was founded to start there. We listen first. We take time to understand the people, the processes
              and the pressures behind the plan. Then we help turn that understanding into action: training people can
              use the next morning, strategy that fits the real organisation, and implementation that lasts after we
              leave.
            </p>
            <p className="rd-story__close">That is what we mean by a new era of understanding.</p>
          </div>
        </div>
      </section>

      <section className="rd-sec rd-sec--dark" aria-labelledby="rd-founder-name">
        <div className="rd-wrap rd-founder">
          <div className="rd-phone-block" aria-hidden="true">
            <Label n="02" dark>
              THE FOUNDERS
            </Label>
          </div>
          <div className="rd-founder__photo">
            <Photo
              src="/images/moyera-london-stephane-forbes-founder-hq-plum.webp"
              alt="Stephane Forbes, Co-Founder of MOYERA London"
              sizes="(max-width: 767px) 100vw, 520px"
              position="50% 20%"
            />
            <span className="rd-founder__corner" aria-hidden="true" />
          </div>
          <div className="rd-founder__copy">
            <Label n="02" dark>
              THE FOUNDERS
            </Label>
            <div>
              <h2 className="rd-founder__name" id="rd-founder-name">
                Stephane Forbes
              </h2>
              <p className="rd-founder__role">Co-Founder &amp; Co-Managing Director</p>
            </div>
            <blockquote className="rd-founder__quote">
              “Transformation rarely fails because of the technology. It fails on governance, ownership and adoption –
              that&apos;s where I focus.”
            </blockquote>
            <p className="rd-founder__bio">
              Stephane brings experience in consulting, strategy and transformation, including work with national
              government on professional learning, capability development and transformation programmes.
            </p>
            <ul className="rd-tags" aria-label="Areas of expertise">
              {TAGS.map(tag => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <div>
              <Btn href="https://www.linkedin.com/in/stephaneforbes/" variant="light" external className="rd-btn--icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
                Connect on LinkedIn
              </Btn>
            </div>
          </div>
        </div>
      </section>

      <section className="rd-sec" aria-labelledby="rd-beliefs-title">
        <div className="rd-wrap rd-stack rd-stack--56">
          <div className="rd-stack rd-stack--22 rd-narrow">
            <Label n="03">WHAT WE BELIEVE</Label>
            <H2 id="rd-beliefs-title" plain="Three things guide" em="everything" after="we do." />
          </div>
          <div className="rd-grid rd-grid--3 rd-grid--28">
            {BELIEFS.map((belief, index) => (
              <Card key={belief.title} className="rd-card--roomy">
                <Num n={index + 1} />
                <h3 className="rd-h3 rd-h3--30">{belief.title}</h3>
                <p className="rd-p">{belief.text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="rd-where" aria-labelledby="rd-where-title">
        <Photo src="/manus-storage/moyera-london-hero-marble-poster.jpg" className="rd-where__bg" sizes="100vw" />
        <span className="rd-where__shade" aria-hidden="true" />
        <div className="rd-wrap rd-where__inner">
          <div className="rd-stack rd-stack--18">
            <span className="rd-cta__label">WHERE WE WORK</span>
            <h2 className="rd-where__title" id="rd-where-title">
              Based in London. Working with organisations <em>internationally</em>.
            </h2>
          </div>
          <Btn href="/contact#book">Book a discovery session</Btn>
        </div>
      </section>
    </div>
  );
}
