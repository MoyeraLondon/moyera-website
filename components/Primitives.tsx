import { SiteImage } from "./SiteImage";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Contours } from "./Brand";
import type { PageHeroPhoto } from "@/lib/banner-photos";
import "../app/photo-banners.css";
export function ActionLink({
  href,
  children,
  light = false,
  className = "",
  native = false,
  showArrow = true,
}: {
  href: string;
  children: ReactNode;
  light?: boolean;
  className?: string;
  native?: boolean;
  showArrow?: boolean;
}) {
  const Component = native ? "a" : Link;
  return (
    <Component
      href={href}
      className={`action-link ${light ? "light" : ""} ${className}`}
    >
      <span>{children}</span>
      {showArrow ? <ArrowUpRight size={18} aria-hidden="true" /> : null}
    </Component>
  );
}
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}
export function SectionLabel({
  index,
  children,
  as = "div",
}: {
  index: string;
  children: ReactNode;
  as?: "div" | "h2";
}) {
  const Component = as;
  return (
    <Component className="section-label">
      <span>{index}</span>
      <span>{children}</span>
    </Component>
  );
}
export function PageHero({
  eyebrow,
  title,
  text,
  dark = false,
  className = "",
  showContours = true,
  photo,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  text: string;
  dark?: boolean;
  className?: string;
  showContours?: boolean;
  photo?: PageHeroPhoto;
  children?: ReactNode;
}) {
  return (
    <section className={`page-hero ${dark ? "dark-section" : ""} ${className}${photo ? " page-hero-with-photo" : ""}`}>
      {photo ? (
        <div className={`page-hero-photo${photo.treatment === "marble" ? " page-hero-photo--marble" : ""}`} aria-hidden={photo.treatment === "marble" ? true : undefined}>
          <SiteImage src={photo.src} alt="" decorative={photo.treatment === "marble"} priority loading="eager" width={2048} height={1365} decoding="async" />
        </div>
      ) : null}
      {showContours ? <Contours /> : null}
      <div className="wrap">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1>{title}</h1>
        <div className="hero-bottom">
          <p>{text}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
export function EndCTA({
  title = (
    <>
      Let’s illuminate
      <br />
      <em>what’s possible.</em>
    </>
  ),
  text = "A question, an ambition, a new direction. Let’s begin with a conversation.",
  href = "/contact",
  label = "Book a discovery session",
  centred = true,
  note,
  showArrow = false,
  className = "",
  compactMobileDiscovery = false,
}: {
  title?: ReactNode;
  text?: string;
  href?: string;
  label?: string;
  centred?: boolean;
  note?: string;
  showArrow?: boolean;
  className?: string;
  compactMobileDiscovery?: boolean;
}) {
  return (
    <section className={`end-cta dark-section${centred ? " end-cta-centred" : ""}${className ? ` ${className}` : ""}`}>
      <Contours />
      <div className="wrap">
        <Eyebrow>A conversation is a beginning</Eyebrow>
        <div className="end-cta-row">
          <h2>{title}</h2>
          <div>
            <p>{text}</p>
            <ActionLink href={href} light showArrow={showArrow} className={compactMobileDiscovery ? "draft21-discovery-cta" : ""}>
              {label}
            </ActionLink>
            {note ? <p className="end-cta-note">{note}</p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
export { Footer } from "./Footer";

export function ScrollCue() {
  return (
    <a className="scroll-cue" href="#introduction">
      <ArrowDown size={16} aria-hidden="true" />
      <span>Explore our world</span>
    </a>
  );
}
