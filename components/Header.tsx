"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Wordmark } from "./Brand";
import { navigationIsCurrent } from "@/lib/business";
import "./header-mobile-contact.css";

const NAVIGATION_LINKS = [
  { href: "/what-we-do", label: "Services" },
  { href: "/about", label: "About" },
  { href: "/insights", label: "Insights" },
  { href: "/contact", label: "Contact" },
] as const;

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const brand = useRef<HTMLAnchorElement>(null);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const oldOverflow = document.body.style.overflow;
    const background = [
      document.querySelector<HTMLElement>("main"),
      document.querySelector<HTMLElement>("footer"),
    ].filter(Boolean) as HTMLElement[];
    const oldInert = background.map(element => element.inert);
    document.body.style.overflow = "hidden";
    background.forEach(element => {
      element.inert = true;
    });
    nav.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
      if (event.key === "Tab") {
        const elements = [
          brand.current,
          toggle.current,
          ...(nav.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []),
        ].filter(Boolean) as HTMLElement[];
        const first = elements[0],
          last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const onResize = () => {
      const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
      const desktopBreakpoint = coarsePointer ? 1366 : 1024;
      if (window.innerWidth > desktopBreakpoint) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = oldOverflow;
      background.forEach((element, index) => {
        element.inert = oldInert[index];
      });
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);
  return (
    <header
      className={`site-header header-london ${open ? "menu-open" : ""}`}
      data-business="london"
      {...(open
        ? {
            role: "dialog",
            "aria-label": "MOYERA navigation menu",
            "aria-modal": true,
          }
        : {})}
    >
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Link
        href="/"
        className="nav-brand"
        ref={brand}
        aria-label="MOYERA home"
        onClick={() => setOpen(false)}
      >
        <Wordmark decorative tone="plum" lockup="core" priority />
      </Link>
      <Link
        href="/contact#book"
        className="header-mobile-contact"
        aria-hidden={open || undefined}
        onClick={() => setOpen(false)}
      >
        Book
      </Link>
      <button
        ref={toggle}
        className="menu-toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="main-navigation"
        aria-label={open ? "Close navigation" : "Open navigation"}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav
        ref={nav}
        id="main-navigation"
        aria-label="MOYERA navigation"
        className={open ? "is-open" : ""}
      >
        {NAVIGATION_LINKS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={
              navigationIsCurrent(pathname, href) ? "page" : undefined
            }
            onClick={() => setOpen(false)}
          >
            {label}
          </Link>
        ))}
        <Link
          href="/contact#book"
          className="header-primary header-book"
          onClick={() => setOpen(false)}
        >
          Book a discovery session
        </Link>
      </nav>
    </header>
  );
}
