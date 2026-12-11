"use client";

import { useId, useState } from "react";
import type { ServiceScopeItem } from "@/lib/service-scope";

export function ServiceScopeAccordion({
  items,
}: {
  items: readonly ServiceScopeItem[];
}) {
  const id = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <ul className="service-scope-accordion">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        const triggerId = `${id}-scope-trigger-${index}`;
        const panelId = `${id}-scope-panel-${index}`;

        return (
          <li className="service-scope-item" key={item.title}>
            <h3 className="service-scope-heading">
              <button
                className="service-scope-trigger"
                type="button"
                id={triggerId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() =>
                  setOpenIndex(current => (current === index ? null : index))
                }
              >
                <span className="service-scope-title">
                  {item.title}
                  {item.comingSoon ? (
                    <span className="service-scope-coming-soon">COMING SOON</span>
                  ) : null}
                </span>
                <span className="service-scope-icon" aria-hidden="true" />
              </button>
            </h3>
            <div
              className="service-scope-panel"
              id={panelId}
              aria-labelledby={triggerId}
              aria-hidden={!isOpen}
              inert={!isOpen}
              data-open={isOpen}
            >
              <div className="service-scope-panel-inner">
                <div className="service-scope-copy">
                  <p>
                    {item.paragraph}
                    {item.link && (
                      <>
                        {item.paragraph ? " " : null}
                        <a
                          href={item.link.href}
                          tabIndex={isOpen ? undefined : -1}
                        >
                          {item.link.label}
                        </a>
                        {item.link.suffix}
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
