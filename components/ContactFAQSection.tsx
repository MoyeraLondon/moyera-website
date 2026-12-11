import { CONTACT_FAQ_ITEMS } from "@/lib/contact-faq";
import "../app/contact-faq.css";
import { ContactFAQAccordion } from "./ContactFAQAccordion";

export function ContactFAQSection() {
  const structuredData = JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: CONTACT_FAQ_ITEMS.map(item => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
    null,
    0
  ).replace(/</g, "\\u003c");

  return (
    <section className="contact-faq-section" aria-labelledby="contact-faq-title">
      <div className="wrap">
        <p className="contact-faq-label">QUESTIONS</p>
        <h2 id="contact-faq-title">
          Frequently <em>asked questions.</em>
        </h2>
        <ContactFAQAccordion items={CONTACT_FAQ_ITEMS} />
        <p className="contact-faq-email">
          Still have a question? Email us at{" "}
          <a href="mailto:info@moyera.com">info@moyera.com</a>.
        </p>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredData }}
      />
    </section>
  );
}
