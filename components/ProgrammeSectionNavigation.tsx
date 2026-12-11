"use client";
import { useEffect } from "react";
import { PROGRAMME_SECTION_IDS } from "@/lib/programme-sections";
import "./programme-section-navigation.css";

/** Only active while the existing What We Do programme sections are mounted. */
export function ProgrammeSectionNavigation() {
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>(".site-header");
    const measure = () => {
      if (header)
        root.style.setProperty(
          "--programme-header-height",
          `${Math.ceil(header.getBoundingClientRect().height)}px`
        );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header);
    let frame = 0;
    const scrollToProgramme = () => {
      let incoming: string;
      try {
        incoming = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      const id = PROGRAMME_SECTION_IDS[incoming] ?? incoming;
      if (!Object.values(PROGRAMME_SECTION_IDS).includes(id)) return;
      if (id !== incoming)
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}#${id}`
        );
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        measure();
        document
          .getElementById(id)
          ?.scrollIntoView({
            block: "start",
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
              .matches
              ? "instant"
              : "smooth",
          });
      });
    };
    scrollToProgramme();
    window.addEventListener("hashchange", scrollToProgramme);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", scrollToProgramme);
      root.style.removeProperty("--programme-header-height");
    };
  }, []);
  return null;
}
