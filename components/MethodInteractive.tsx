"use client";

import { useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { MethodIcon } from "./MethodIcon";

type MethodStep = {
  title: string;
  summary: string;
  detail: string;
  delivers: readonly string[];
  tone: "plum" | "lilac" | "purple" | "white";
};

export function MethodInteractive({
  steps,
  light = false,
}: {
  steps: readonly MethodStep[];
  light?: boolean;
}) {
  const [active, setActive] = useState(0);
  const current = steps[active];

  return (
    <div
      className={`london-method${light ? " method-light" : ""}`}
      data-active-step={active + 1}
    >
      <div
        className="london-method-tabs"
        role="tablist"
        aria-label="The MOYERA Method"
      >
        {steps.map((step, index) => {
          const selected = active === index;
          return (
            <button
              key={step.title}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`method-panel-${index}`}
              className={selected ? "is-active" : ""}
              onClick={() => setActive(index)}
            >
              <MethodIcon step={index} white={!light && selected} />
              <span className="method-tab-index">0{index + 1}</span>
              <span>{step.title}</span>
              <Plus size={16} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <article
        className="london-method-panel"
        id={`method-panel-${active}`}
        role="tabpanel"
        aria-live="polite"
      >
        <div className="method-panel-mark">
          <MethodIcon step={active} white={!light} />
          <span>THE MOYERA METHOD / 0{active + 1}</span>
        </div>
        <div className="method-panel-copy">
          <p className="eyebrow">{current.title}</p>
          <h3>{current.summary}</h3>
          <p>{current.detail}</p>
          <div className="method-deliverables">
            <strong>What this delivers</strong>
            <ul className="square-list">
              {current.delivers.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
        <ArrowUpRight
          className="method-panel-arrow"
          size={30}
          aria-hidden="true"
        />
      </article>
    </div>
  );
}
