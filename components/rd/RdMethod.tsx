"use client";
import { useId, useState } from "react";
import { MethodIcon } from "../MethodIcon";

export type RdMethodStep = {
  title: string;
  summary: string;
  detail: string;
  delivers: readonly string[];
  /** One-line version shown in the phone accordion. */
  short: string;
};

/** Desktop: five tabs above one panel. Phone: the same tabs as an accordion. */
export function RdMethod({ steps }: { steps: readonly RdMethodStep[] }) {
  const id = useId();
  const [active, setActive] = useState(0);
  const step = steps[active];

  return (
    <div className="rd-method">
      <div className="rd-method__tabs" role="tablist" aria-label="The MOYERA Method">
        {steps.map((item, index) => {
          const selected = index === active;
          return (
            <div className="rd-method__item" key={item.title}>
              <button
                type="button"
                role="tab"
                id={`${id}-tab-${index}`}
                aria-selected={selected}
                aria-controls={`${id}-panel`}
                className={`rd-method__tab${selected ? " is-active" : ""}`}
                onClick={() => setActive(index)}
              >
                <MethodIcon step={index} white={selected} />
                <span className="rd-method__name">
                  <span className="rd-method__no">{String(index + 1).padStart(2, "0")}</span>
                  {item.title}
                </span>
              </button>
              {selected ? (
                <div className="rd-method__phone-panel">
                  <p>{item.short}</p>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div
        className="rd-method__panel"
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${active}`}
      >
        <div className="rd-method__col">
          <span className="rd-sublabel">
            {String(active + 1).padStart(2, "0")} · {step.title}
          </span>
          <h3 className="rd-h3">{step.summary}</h3>
          <p className="rd-p">{step.detail}</p>
        </div>
        <div className="rd-method__col">
          <span className="rd-sublabel">WHAT THIS DELIVERS</span>
          <ul className="rd-list rd-list--loose">
            {step.delivers.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
