"use client";

import { useId, useState } from "react";
import type { ContactFaqItem } from "@/lib/contact-faq";

export function RdFaq({ items }: { items: readonly ContactFaqItem[] }) {
  const id = useId();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="rd-faq">
      {items.map((item, index) => {
        const isOpen = open === index;
        return (
          <li className={`rd-faq__item${isOpen ? " is-open" : ""}`} key={item.question}>
            <h3 className="rd-faq__q">
              <button
                type="button"
                id={`${id}-q-${index}`}
                aria-expanded={isOpen}
                aria-controls={`${id}-a-${index}`}
                onClick={() => setOpen(current => (current === index ? null : index))}
              >
                <span>{item.question}</span>
                <span className="rd-faq__icon" aria-hidden="true">
                  {isOpen ? "−" : "+"}
                </span>
              </button>
            </h3>
            <div className="rd-faq__a" id={`${id}-a-${index}`} role="region" aria-labelledby={`${id}-q-${index}`} hidden={!isOpen}>
              <p>{item.answer}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
