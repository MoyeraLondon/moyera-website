import { CONTACT_FAQ_ITEMS } from "@/lib/contact-faq";
import { Btn, H2, Label, PageHero } from "./ui";
import { RdContactForm } from "./RdContactForm";
import { RdFaq } from "./RdFaq";

export function RdContact() {
  const faqSchema = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: CONTACT_FAQ_ITEMS.map(item => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  }).replace(/</g, "\\u003c");

  return (
    <div className="rd rd-page rd-contact">
      <PageHero
        id="rd-contact-title"
        photo="/manus-storage/pexels-didsss-6404196_85041911.webp"
        tone="light"
        label="CONTACT MOYERA LONDON"
        title={
          <>
            Let&apos;s <em>talk.</em>
          </>
        }
        text="Book a free 30-minute discovery session. Tell us about your challenge and we'll show you where to start and how we can help."
      />

      <section className="rd-sec" id="book" aria-label="Book a discovery session">
        <div className="rd-wrap rd-stack">
          <Label n="01">BOOK A DISCOVERY SESSION</Label>
          <div className="rd-contact__grid">
            <aside className="rd-contact__panel" aria-labelledby="rd-conversation-title">
              <span className="rd-sublabel rd-sublabel--mint">CONTACT</span>
              <h2 className="rd-h2 rd-h2--44 rd-h2--light" id="rd-conversation-title">
                Start with <em>a conversation.</em>
              </h2>
              <p className="rd-p">Tell us about your challenge and we&apos;ll show you where to start and how we can help.</p>
              <dl className="rd-contact__info">
                <div>
                  <dt>EMAIL</dt>
                  <dd>
                    <a href="mailto:info@moyera.com">info@moyera.com</a>
                  </dd>
                </div>
                <div>
                  <dt>PHONE</dt>
                  <dd>
                    <a href="tel:+447535033066">+44 7535 033066</a>
                  </dd>
                </div>
                <div>
                  <dt>LOCATION</dt>
                  <dd>London, United Kingdom</dd>
                </div>
              </dl>
              <div>
                <Btn href="https://wa.me/447535033066" external>
                  Message us on WhatsApp
                </Btn>
              </div>
            </aside>
            <RdContactForm />
          </div>
        </div>
      </section>

      <section className="rd-sec rd-sec--lilac" aria-labelledby="rd-support-title">
        <div className="rd-wrap rd-stack">
          <Label n="02">ALREADY WORKING WITH US?</Label>
          <div className="rd-support">
            <div className="rd-stack rd-stack--10">
              <h2 className="rd-h3" id="rd-support-title">
                Customer support
              </h2>
              <p className="rd-p">
                For support with a current programme or project, email <strong>info@moyera.com</strong> with your
                organisation name and a short description. We reply within one working day.
              </p>
            </div>
            <div>
              <Btn href="mailto:info@moyera.com">Email support</Btn>
            </div>
          </div>
        </div>
      </section>

      <section className="rd-sec" aria-labelledby="rd-faq-title">
        <div className="rd-wrap rd-stack">
          <Label n="03">QUESTIONS</Label>
          <H2 id="rd-faq-title" plain="Frequently" em="asked questions." />
          <RdFaq items={CONTACT_FAQ_ITEMS} />
          <p className="rd-p">
            Still have a question? Email us at{" "}
            <a className="rd-strong-link" href="mailto:info@moyera.com">
              info@moyera.com
            </a>
            .
          </p>
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqSchema }} />
      </section>
    </div>
  );
}
