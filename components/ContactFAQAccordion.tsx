"use client";

import { useId, useState } from "react";
import type { ContactFaqItem } from "@/lib/contact-faq";

export function ContactFAQAccordion({
  items,
}: {
  items: readonly ContactFaqItem[];
}) {
  const id = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <ul className="contact-faq-accordion">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        const triggerId = `${id}-faq-trigger-${index}`;
        const panelId = `${id}-faq-panel-${index}`;

        return (
          <li className="contact-faq-item" key={item.question}>
            <h3>
              <button
                className="contact-faq-trigger"
                type="button"
                id={triggerId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() =>
                  setOpenIndex(current => (current === index ? null : index))
                }
              >
                <span className="contact-faq-question">{item.question}</span>
                <span className="contact-faq-icon" aria-hidden="true" />
              </button>
            </h3>
            <div
              className="contact-faq-panel"
              id={panelId}
              aria-labelledby={triggerId}
              aria-hidden={!isOpen}
              inert={!isOpen}
              data-open={isOpen}
            >
              <div className="contact-faq-panel-inner">
                <p>{item.answer}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
