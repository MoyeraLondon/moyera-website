"use client";

import { useId, useState } from "react";

type Verdict = { min: number; text: string };

/** Ungated quick self-check inside an Insights article. Nothing is stored or sent. */
export function InsightSelfCheck({
  id,
  heading,
  note,
  items,
  verdicts,
}: {
  id: string;
  heading: string;
  note: string;
  items: string[];
  verdicts: Verdict[];
}) {
  const baseId = useId();
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false));
  const score = checked.filter(Boolean).length;
  const verdict =
    [...verdicts].sort((a, b) => b.min - a.min).find(item => score >= item.min)?.text ?? "";

  return (
    <fieldset id={id} className="pdf-insight-check pdf-insight-reading">
      <legend className="pdf-insight-small-heading">{heading}</legend>
      <p className="pdf-insight-check-note">{note}</p>
      {items.map((item, index) => {
        const inputId = `${baseId}-${index}`;
        return (
          <label key={item} htmlFor={inputId} className="pdf-insight-check-item">
            <input
              id={inputId}
              type="checkbox"
              checked={checked[index]}
              onChange={event =>
                setChecked(previous =>
                  previous.map((value, i) => (i === index ? event.target.checked : value))
                )
              }
            />
            <span>{item}</span>
          </label>
        );
      })}
      <div className="pdf-insight-check-result" aria-live="polite">
        <strong>
          {score}/{items.length}
        </strong>
        <span>{verdict}</span>
      </div>
    </fieldset>
  );
}
