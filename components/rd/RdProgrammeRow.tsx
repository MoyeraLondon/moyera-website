"use client";
import { useId, useState, type ReactNode } from "react";

/** Phone: the "What you get" details fold away behind a Show details button. */
export function RdProgrammeRow({
  id,
  labelledBy,
  summary,
  details,
  actions,
}: {
  id: string;
  labelledBy: string;
  summary: ReactNode;
  details: ReactNode;
  actions: ReactNode;
}) {
  const panel = useId();
  const [open, setOpen] = useState(false);
  return (
    <article className={`rd-progrow${open ? " is-open" : ""}`} id={id} aria-labelledby={labelledBy}>
      <div className="rd-progrow__summary">{summary}</div>
      <div className="rd-progrow__side">
        <button
          type="button"
          className="rd-progrow__toggle"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen(value => !value)}
        >
          {open ? "Hide details" : "Show details"} <span aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
        <div className="rd-progrow__details" id={panel}>
          {details}
        </div>
        <div className="rd-progrow__actions">{actions}</div>
      </div>
    </article>
  );
}
