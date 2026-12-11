"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** Stores the visitor's choice (strictly necessary, so no consent is needed for this). */
export const CONSENT_KEY = "moyera-cookie-consent";
export const OPEN_COOKIE_SETTINGS = "moyera:open-cookie-settings";

type Choice = "granted" | "denied";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function readChoice(): Choice | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

function applyChoice(choice: Choice) {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    /* Storage blocked: the choice still applies for this visit. */
  }
  window.dataLayer = window.dataLayer || [];
  // Must push the arguments object, exactly as the Google tag expects.
  // eslint-disable-next-line prefer-rest-params
  const gtag: (...args: unknown[]) => void =
    window.gtag ??
    function gtag(..._args: unknown[]) {
      window.dataLayer!.push(arguments);
    };
  gtag("consent", "update", {
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: choice,
    analytics_storage: choice,
  });
  window.dataLayer.push({ event: choice === "granted" ? "cookie_consent_granted" : "cookie_consent_denied" });
}

/** MOYERA cookie banner: Accept and Reject carry equal weight, as the ICO expects. */
export function RdCookieBanner() {
  const [open, setOpen] = useState(false);
  const acceptRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!readChoice()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, reopen);
  }, []);

  useEffect(() => {
    if (open && readChoice()) acceptRef.current?.focus();
  }, [open]);

  if (!open) return null;

  const choose = (choice: Choice) => {
    applyChoice(choice);
    setOpen(false);
  };

  return (
    <section className="rd rd-cookies" role="region" aria-labelledby="rd-cookies-title">
      <h2 className="rd-cookies__title" id="rd-cookies-title">
        Your privacy, your choice.
      </h2>
      <p className="rd-cookies__text">
        We&rsquo;d like to use Google cookies to understand how our website is used and to measure
        our advertising. They stay off unless you accept. You can change your mind at any time.{" "}
        <Link href="/cookies">Read our Cookies Policy</Link>.
      </p>
      <div className="rd-cookies__actions">
        <button type="button" className="rd-btn rd-btn--mint rd-btn--small" ref={acceptRef} onClick={() => choose("granted")}>
          Accept cookies
        </button>
        <button type="button" className="rd-btn rd-btn--light rd-btn--small" onClick={() => choose("denied")}>
          Reject cookies
        </button>
      </div>
    </section>
  );
}

/** Reopens the banner, from the footer or the Cookies page. */
export function CookieSettingsButton({ className = "rd-cookie-settings" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))}>
      Cookie settings
    </button>
  );
}
