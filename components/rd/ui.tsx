import Link from "next/link";
import type { ReactNode } from "react";
import { SiteImage } from "../SiteImage";
import { BRAND_LOGOS } from "@/lib/brand";

/** Shared building blocks for the November 2026 redesign (see app/redesign.css). */

export function Label({
  n,
  children,
  dark = false,
}: {
  n?: string;
  children: ReactNode;
  dark?: boolean;
}) {
  return (
    <div className={`rd-label${dark ? " rd-label--dark" : ""}`}>
      <span className="rd-label__text">
        {n ? `${n} · ` : null}
        {children}
      </span>
      {dark ? null : <span className="rd-label__rule" aria-hidden="true" />}
    </div>
  );
}

export function H2({
  plain,
  em,
  after,
  id,
  className = "",
}: {
  plain: ReactNode;
  em?: ReactNode;
  after?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <h2 className={`rd-h2 ${className}`.trim()} id={id}>
      {plain}
      {em ? (
        <>
          {" "}
          <em>{em}</em>
        </>
      ) : null}
      {after ? (
        <>
          {typeof after === "string" && /^[.,!?]/.test(after) ? "" : " "}
          {after}
        </>
      ) : null}
    </h2>
  );
}

export function Btn({
  href,
  children,
  variant = "mint",
  className = "",
  external = false,
  ariaLabel,
}: {
  href: string;
  children: ReactNode;
  variant?: "mint" | "outline" | "light";
  className?: string;
  external?: boolean;
  ariaLabel?: string;
}) {
  const cls = `rd-btn rd-btn--${variant} ${className}`.trim();
  if (external || href.startsWith("mailto:") || href.startsWith("tel:") || href.endsWith(".pdf")) {
    return (
      <a
        className={cls}
        href={href}
        aria-label={ariaLabel}
        {...(external || href.endsWith(".pdf")
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <Link className={cls} href={href} aria-label={ariaLabel}>
      {children}
    </Link>
  );
}

/** Responsive, optimised photo (AVIF/WebP srcset from the image manifest). */
export function Photo({
  src,
  alt = "",
  className = "",
  priority = false,
  card = false,
  sizes,
  position,
  grayscale = false,
}: {
  src: string;
  alt?: string;
  className?: string;
  priority?: boolean;
  card?: boolean;
  sizes?: string;
  position?: string;
  grayscale?: boolean;
}) {
  return (
    <span className={`rd-photo ${grayscale ? "rd-photo--bw " : ""}${className}`.trim()}>
      <SiteImage
        src={src}
        alt={alt}
        decorative={alt ? false : true}
        priority={priority}
        imageVariant={card ? "card" : "full"}
        sizes={sizes}
        style={position ? { objectPosition: position } : undefined}
      />
    </span>
  );
}

export function PageHero({
  photo,
  photoPosition,
  tone = "default",
  label,
  title,
  text,
  action = false,
  cream = false,
  id,
}: {
  photo?: string;
  photoPosition?: string;
  tone?: "default" | "light";
  label: ReactNode;
  title: ReactNode;
  text: ReactNode;
  action?: boolean;
  cream?: boolean;
  id?: string;
}) {
  return (
    <section
      className={`rd-hero${cream ? " rd-hero--cream" : ""}${tone === "light" ? " rd-hero--light" : ""}`}
      aria-labelledby={id}
    >
      {photo && !cream ? (
        <>
          <Photo
            src={photo}
            className="rd-hero__photo"
            priority
            sizes="100vw"
            position={photoPosition}
          />
          <span className="rd-hero__shade" aria-hidden="true" />
        </>
      ) : null}
      <div className="rd-wrap rd-hero__body">
        <p className="rd-hero__label">{label}</p>
        <h1 className="rd-hero__title" id={id}>
          {title}
        </h1>
        <p className="rd-hero__text">{text}</p>
        {action ? (
          <div className="rd-hero__actions">
            <Btn href="/contact#book">Book a discovery session</Btn>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function Cta({
  plain,
  em,
  text,
  label = "A CONVERSATION IS A BEGINNING",
  action = { href: "/contact#book", label: "Book a discovery session" },
}: {
  plain: ReactNode;
  em: ReactNode;
  text: ReactNode;
  label?: ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <section className="rd-cta" aria-label={action.label}>
      <div className="rd-wrap rd-cta__inner">
        <span className="rd-cta__label">{label}</span>
        <h2 className="rd-cta__title">
          {plain} <em>{em}</em>
        </h2>
        <p className="rd-cta__text">{text}</p>
        <div>
          <Btn href={action.href} external={action.href.startsWith("http")}>
            {action.label}
          </Btn>
        </div>
      </div>
    </section>
  );
}

export function Card({
  children,
  tone = "white",
  className = "",
}: {
  children: ReactNode;
  tone?: "white" | "ivory" | "plum";
  className?: string;
}) {
  return <div className={`rd-card rd-card--${tone} ${className}`.trim()}>{children}</div>;
}

export function Num({ n }: { n: number }) {
  return (
    <span className="rd-num" aria-hidden="true">
      {String(n).padStart(2, "0")}
    </span>
  );
}

export function SubLabel({ children, mint = false, deep = false }: { children: ReactNode; mint?: boolean; deep?: boolean }) {
  return (
    <span className={`rd-sublabel${mint ? " rd-sublabel--mint" : ""}${deep ? " rd-sublabel--deep" : ""}`}>
      {children}
    </span>
  );
}

/** Boxed MOYERA logo; sizes matches the displayed height so it stays sharp. */
export function Logo({
  white = false,
  priority = false,
  size = 96,
}: {
  white?: boolean;
  priority?: boolean;
  size?: number;
}) {
  return (
    <SiteImage
      className="rd-logo"
      src={white ? BRAND_LOGOS.white : BRAND_LOGOS.plum}
      alt=""
      decorative
      priority={priority}
      sizes={`${Math.round(size * 2.3)}px`}
      draggable={false}
    />
  );
}
