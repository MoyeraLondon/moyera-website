"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./ui";
import { navigationIsCurrent } from "@/lib/business";

const LINKS = [
  { href: "/what-we-do", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/insights", label: "Insights" },
  { href: "/contact", label: "Contact" },
] as const;

const SERVICE_PAGES = ["/training-development", "/digital-transformation-implementation", "/ai-strategy-governance"];

function isCurrent(pathname: string, href: string) {
  if (href === "/what-we-do" && SERVICE_PAGES.some(path => pathname === path || pathname.startsWith(`${path}/`))) return true;
  if (href === "/insights" && pathname.startsWith("/insights")) return true;
  return navigationIsCurrent(pathname, href);
}

export function RdHeader() {
  const pathname = usePathname() ?? "/";
  const overHero = pathname === "/";
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const onResize = () => {
      if (window.innerWidth > 1024) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header
      className={`rd rd-header${overHero ? " rd-header--over" : ""}${open ? " is-open" : ""}`}
    >
      <a className="rd-skip" href="#main">
        Skip to content
      </a>
      <div className="rd-header__bar">
        <Link
          href="/"
          className="rd-header__logo"
          aria-label="MOYERA London home"
          onClick={() => setOpen(false)}
        >
          <Logo white={overHero && !open} priority size={96} />
        </Link>
        <nav className="rd-header__nav" aria-label="Main">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="rd-header__link"
              aria-current={isCurrent(pathname, href) ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
          <a href="https://wa.me/447535033066" target="_blank" rel="noopener noreferrer" className="rd-btn rd-btn--mint rd-header__book">
            Message us on WhatsApp
          </a>
        </nav>
        <button
          ref={toggle}
          type="button"
          className="rd-header__toggle"
          aria-expanded={open}
          aria-controls="rd-mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(value => !value)}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
          </svg>
        </button>
      </div>
      <div className="rd-header__menu" id="rd-mobile-menu" hidden={!open}>
        <nav aria-label="Mobile">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="rd-header__menu-link"
              aria-current={isCurrent(pathname, href) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
          <a href="https://wa.me/447535033066" target="_blank" rel="noopener noreferrer" className="rd-btn rd-btn--mint" onClick={() => setOpen(false)}>
            Message us on WhatsApp
          </a>
        </nav>
      </div>
    </header>
  );
}
