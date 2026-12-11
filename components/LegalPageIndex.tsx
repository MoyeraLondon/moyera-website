"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

export type LegalIndexSection = {
  id: string;
  number: string;
  title: string;
};

export function LegalPageIndex({
  sections,
}: {
  sections: readonly LegalIndexSection[];
}) {
  const [currentSection, setCurrentSection] = useState(sections[0]?.id ?? "");
  const dropdownRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const elements = sections
      .map(section => document.getElementById(section.id))
      .filter((element): element is HTMLElement => element !== null);
    if (!elements.length) return;

    const updateCurrentSection = () => {
      // Match the anchor clearance beneath the site's existing fixed header.
      const readingLine = 160;
      const passedSections = elements.filter(
        element => element.getBoundingClientRect().top <= readingLine
      );
      const current = passedSections[passedSections.length - 1] ?? elements[0];
      setCurrentSection(current.id);
    };
    const updateFromHash = () => {
      const id = window.location.hash.slice(1);
      if (sections.some(section => section.id === id)) setCurrentSection(id);
    };

    updateCurrentSection();
    updateFromHash();
    window.addEventListener("hashchange", updateFromHash);
    window.addEventListener("resize", updateCurrentSection);

    let observer: IntersectionObserver | undefined;
    let scrollFrame = 0;
    const onScroll = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        updateCurrentSection();
        scrollFrame = 0;
      });
    };

    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(updateCurrentSection, {
        rootMargin: "-128px 0px -55% 0px",
        threshold: [0, 0.1, 0.5, 1],
      });
      elements.forEach(element => observer?.observe(element));
    } else {
      // Retain current-section feedback when IntersectionObserver is unavailable.
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    return () => {
      observer?.disconnect();
      window.cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", updateFromHash);
      window.removeEventListener("resize", updateCurrentSection);
    };
  }, [sections]);

  const closeDropdown = () => {
    if (!dropdownRef.current?.open) return;
    dropdownRef.current.open = false;
    summaryRef.current?.focus({ preventScroll: true });
  };

  const onDropdownKeyDown = (event: KeyboardEvent<HTMLDetailsElement>) => {
    if (event.key === "Escape" && dropdownRef.current?.open) {
      event.preventDefault();
      closeDropdown();
    }
  };

  const indexLinks = (mobile: boolean) => (
    <>
      <ol className="legal-index-list">
        {sections.map(section => (
          <li key={section.id}>
            <a
              className="legal-index-link"
              href={`#${section.id}`}
              aria-current={
                currentSection === section.id ? "location" : undefined
              }
              onClick={() => {
                setCurrentSection(section.id);
                if (mobile) closeDropdown();
              }}
            >
              <span className="legal-index-number">{section.number}</span>
              <span>{section.title}</span>
            </a>
          </li>
        ))}
      </ol>
      <Link
        className="legal-index-policy-link"
        href="/cookies"
        onClick={mobile ? closeDropdown : undefined}
      >
        READ OUR COOKIES POLICY <span aria-hidden="true">→</span>
      </Link>
    </>
  );

  return (
    <aside className="legal-policy-index">
      <nav className="legal-index-desktop" aria-label="On this page">
        <p className="legal-kicker">ON THIS PAGE</p>
        {indexLinks(false)}
      </nav>
      <details
        className="legal-index-mobile"
        ref={dropdownRef}
        onKeyDown={onDropdownKeyDown}
      >
        <summary ref={summaryRef}>
          <span>On this page</span>
          <span className="legal-index-chevron" aria-hidden="true" />
        </summary>
        <nav aria-label="On this page">{indexLinks(true)}</nav>
      </details>
    </aside>
  );
}
