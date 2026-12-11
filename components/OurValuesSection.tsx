"use client";

import { useEffect, useId, useState } from "react";
import { SectionLabel } from "./Primitives";
import { SiteImage } from "./SiteImage";
import "../app/our-values.css";

const PHONE_QUERY = "(max-width: 767.98px)";
const HOVER_QUERY = "(hover: hover) and (pointer: fine)";

const values = [
  {
    key: "clarity",
    number: "01",
    name: "Clarity.",
    description:
      "We make sure everyone understands the problem before anyone talks about solutions. Clear language, clear scope and clear decisions, at every stage.",
  },
  {
    key: "independence",
    number: "02",
    name: "Independence.",
    description:
      "We don't resell software, so our recommendations on AI tools, platforms and partners are based only on what fits your organisation and your budget.",
  },
  {
    key: "evidence",
    number: "03",
    name: "Evidence.",
    description:
      "We measure before and after, and we report what the data shows. If something isn't working, we say so and change course.",
  },
  {
    key: "ownership",
    number: "04",
    name: "Ownership.",
    description:
      "We leave your people able to run the work without us. Every engagement builds skills and names an owner on your side.",
  },
] as const;

type Value = (typeof values)[number];

function ValueTile({
  value,
  id,
  isPhone,
}: {
  value: Value;
  id: string;
  isPhone: boolean;
}) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const expanded = isPhone || pinned || hovered || keyboardFocused;
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  return (
    <article
      className="our-values-card"
      aria-labelledby={titleId}
      data-open={expanded ? "true" : "false"}
      data-focus={keyboardFocused ? "true" : "false"}
      onPointerEnter={(event) => {
        if (
          event.pointerType !== "touch" &&
          window.matchMedia(HOVER_QUERY).matches
        ) {
          setHovered(true);
        }
      }}
      onPointerLeave={() => setHovered(false)}
      onPointerCancel={() => setHovered(false)}
    >
      <span className="our-values-marble" aria-hidden="true">
        <SiteImage className="values-texture" src="/images/moyera-london-marble-texture.jpg" decorative loading="lazy" sizes="auto, (max-width: 767.98px) 140vw, 50vw" />
      </span>
      <span className="our-values-frame" aria-hidden="true" />
      <div className="our-values-card-content">
        <span className="our-values-number">{value.number}</span>
        <h3 className="our-values-title" id={titleId}>
          {value.name}
        </h3>
        <p className="our-values-description" id={descriptionId}>
          {value.description}
        </p>
      </div>
      <button
        className="our-values-toggle"
        type="button"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-controls={descriptionId}
        aria-expanded={expanded}
        tabIndex={isPhone ? -1 : 0}
        onFocus={(event) => {
          // A pointer-focused tablet card must still close on its second tap.
          setKeyboardFocused(
            !window.matchMedia(PHONE_QUERY).matches &&
              event.currentTarget.matches(":focus-visible"),
          );
        }}
        onBlur={() => setKeyboardFocused(false)}
        onPointerDown={() => setKeyboardFocused(false)}
        onClick={(event) => {
          const touchClick =
            "pointerType" in event.nativeEvent &&
            event.nativeEvent.pointerType === "touch";
          if (
            !window.matchMedia(PHONE_QUERY).matches &&
            (!window.matchMedia(HOVER_QUERY).matches || touchClick)
          ) {
            setPinned((current) => !current);
          }
        }}
      />
    </article>
  );
}

export function OurValuesSection() {
  const id = useId();
  const [isPhone, setIsPhone] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(PHONE_QUERY);
    const updatePhone = () => setIsPhone(media.matches);
    updatePhone();
    media.addEventListener("change", updatePhone);
    return () => media.removeEventListener("change", updatePhone);
  }, []);

  return (
    <section className="our-values" aria-labelledby={`${id}-heading`}>
      <div className="wrap">
        <SectionLabel index="03">Our values</SectionLabel>
        <h2 id={`${id}-heading`}>
          What we <em>stand for.</em>
        </h2>
        <div className="our-values-grid">
          {values.map((value) => (
            <ValueTile
              key={value.key}
              value={value}
              id={`${id}-${value.key}`}
              isPhone={isPhone}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
