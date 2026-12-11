"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  contactEnquirySchema,
  CONTACT_DELIVERY_ERROR,
  CONTACT_SUCCESS,
} from "@/lib/contact-enquiry";
import { trackEvent } from "@/lib/analytics";

/** Same validation and delivery as ContactEnquiryForm, with the redesigned layout. */
export function RdContactForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const sending = useRef(false);
  const retry = useRef<{ body: string; id: string } | null>(null);
  const status = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (submitted || failed) status.current?.focus();
  }, [submitted, failed]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    setFailed(false);
    setErrors({});
    const fields = new FormData(form);
    const parsed = contactEnquirySchema.safeParse({
      ...Object.fromEntries(fields),
      consent: fields.get("consent") === "on",
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const name = String(issue.path[0]);
        nextErrors[name] ??= issue.message;
      }
      setErrors(nextErrors);
      form.querySelector<HTMLElement>(`[name="${Object.keys(nextErrors)[0]}"]`)?.focus();
      return;
    }
    sending.current = true;
    setPending(true);
    try {
      const body = JSON.stringify(parsed.data);
      if (!retry.current || retry.current.body !== body) {
        retry.current = { body, id: crypto.randomUUID() };
      }
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": retry.current.id },
        body,
      });
      const json: unknown = await response.json();
      if (!response.ok || !json || typeof json !== "object" || !("accepted" in json) || json.accepted !== true) {
        throw new Error("Delivery was not accepted");
      }
      setSubmitted(true);
      trackEvent("generate_lead", { form_name: "contact" });
    } catch {
      setFailed(true);
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  const a11y = (name: string) => ({
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `rd-${name}-error` : undefined,
  });
  const errorFor = (name: string) =>
    errors[name] ? (
      <span className="rd-form__error" id={`rd-${name}-error`}>
        {errors[name]}
      </span>
    ) : null;

  return (
    <div className="rd-form-wrap">
      <h2 className="rd-h2 rd-h2--44">
        Book a free 30-minute <em>discovery session.</em>
      </h2>
      <div className="rd-form-card">
        {submitted ? (
          <p className="rd-form__status" ref={status} role="status" aria-live="polite" tabIndex={-1}>
            {CONTACT_SUCCESS}
          </p>
        ) : (
          <form className="rd-form" onSubmit={onSubmit} method="post" action="/api/contact" noValidate aria-busy={pending}>
            <label className="rd-form__field">
              <span>First name *</span>
              <input name="firstName" autoComplete="given-name" required maxLength={120} {...a11y("firstName")} />
              {errorFor("firstName")}
            </label>
            <label className="rd-form__field">
              <span>Surname *</span>
              <input name="surname" autoComplete="family-name" required maxLength={120} {...a11y("surname")} />
              {errorFor("surname")}
            </label>
            <label className="rd-form__field">
              <span>Email address *</span>
              <input
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="off"
                spellCheck={false}
                required
                maxLength={254}
                {...a11y("email")}
              />
              {errorFor("email")}
            </label>
            <label className="rd-form__field">
              <span>Phone</span>
              <input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={80} {...a11y("phone")} />
              {errorFor("phone")}
            </label>
            <label className="rd-form__field rd-form__full">
              <span>Organisation (if applicable)</span>
              <input name="organisation" autoComplete="organization" maxLength={160} {...a11y("organisation")} />
              {errorFor("organisation")}
            </label>
            <label className="rd-form__field rd-form__full">
              <span>How can we help? *</span>
              <textarea name="message" required maxLength={5000} rows={4} {...a11y("message")} />
              {errorFor("message")}
            </label>
            <div className="rd-form__honeypot" hidden aria-hidden="true">
              <label>
                Leave this field empty
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <label className="rd-form__consent rd-form__full">
              <input type="checkbox" name="consent" required {...a11y("consent")} />
              <span>
                I agree to MOYERA using these details to reply to my enquiry. See our{" "}
                <Link href="/privacy-policy">Privacy Policy</Link>.{errorFor("consent")}
              </span>
            </label>
            <div className="rd-form__full">
              <button className="rd-btn rd-btn--mint" type="submit" disabled={!hydrated || pending}>
                Send enquiry
              </button>
            </div>
            {failed ? (
              <p className="rd-form__status rd-form__full" ref={status} role="alert" tabIndex={-1}>
                {CONTACT_DELIVERY_ERROR}
              </p>
            ) : null}
            {errors.website ? (
              <p className="rd-form__error rd-form__full" role="alert">
                {CONTACT_DELIVERY_ERROR}
              </p>
            ) : null}
          </form>
        )}
        <noscript>
          <p>
            The form requires JavaScript. Please email <a href="mailto:info@moyera.com">info@moyera.com</a> directly.
          </p>
        </noscript>
      </div>
    </div>
  );
}
