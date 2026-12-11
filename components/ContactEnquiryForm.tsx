"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  contactEnquirySchema,
  CONTACT_DELIVERY_ERROR,
  CONTACT_SUCCESS,
} from "@/lib/contact-enquiry";

export function ContactEnquiryForm() {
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
      form
        .querySelector<HTMLElement>(`[name="${Object.keys(nextErrors)[0]}"]`)
        ?.focus();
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
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": retry.current.id,
        },
        body,
      });
      const json: unknown = await response.json();
      if (
        !response.ok ||
        !json ||
        typeof json !== "object" ||
        !("accepted" in json) ||
        json.accepted !== true
      ) {
        throw new Error("Delivery was not accepted");
      }
      setSubmitted(true);
    } catch {
      setFailed(true);
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  const accessibility = (name: string) => ({
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `contact-${name}-error` : undefined,
  });
  const errorFor = (name: string) =>
    errors[name] ? (
      <span className="contact-field-error" id={`contact-${name}-error`}>
        {errors[name]}
      </span>
    ) : null;

  return (
    <div className="contact-message-card">
      <h2>Book a free 30-minute discovery session.</h2>
      {submitted ? (
        <p
          className="form-result contact-form-status"
          ref={status}
          role="status"
          aria-live="polite"
          tabIndex={-1}
        >
          {CONTACT_SUCCESS}
        </p>
      ) : (
        <form
          className="contact-enquiry-form"
          onSubmit={onSubmit}
          method="post"
          action="/api/contact"
          noValidate
          aria-busy={pending}
        >
          <label>
            First name *
            <input
              name="firstName"
              autoComplete="given-name"
              required
              maxLength={120}
              {...accessibility("firstName")}
            />
            {errorFor("firstName")}
          </label>
          <label>
            Surname *
            <input
              name="surname"
              autoComplete="family-name"
              required
              maxLength={120}
              {...accessibility("surname")}
            />
            {errorFor("surname")}
          </label>
          <label>
            Email address *
            <input
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="off"
              spellCheck={false}
              required
              maxLength={254}
              {...accessibility("email")}
            />
            {errorFor("email")}
          </label>
          <label>
            Phone
            <input
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={80}
              {...accessibility("phone")}
            />
            {errorFor("phone")}
          </label>
          <label className="full-width">
            Organisation (if applicable)
            <input
              name="organisation"
              autoComplete="organization"
              maxLength={160}
              {...accessibility("organisation")}
            />
            {errorFor("organisation")}
          </label>
          <label className="full-width">
            How can we help? *
            <textarea
              name="message"
              required
              maxLength={5000}
              rows={4}
              placeholder="Tell us a little about your challenge"
              {...accessibility("message")}
            />
            {errorFor("message")}
          </label>
          <div className="honeypot" hidden aria-hidden="true">
            <label>
              Leave this field empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <label className="contact-form-consent full-width">
            <input
              type="checkbox"
              name="consent"
              required
              {...accessibility("consent")}
            />
            <span>
              I agree to MOYERA using these details to reply to my enquiry. See
              our <Link href="/privacy">Privacy Policy</Link>.
              {errorFor("consent")}
            </span>
          </label>
          <div className="contact-form-actions full-width">
            <button
              className="solid-button"
              type="submit"
              disabled={!hydrated || pending}
            >
              SEND ENQUIRY
            </button>
          </div>
          {failed && (
            <p
              className="form-result contact-form-status full-width"
              ref={status}
              role="alert"
              tabIndex={-1}
            >
              {CONTACT_DELIVERY_ERROR}
            </p>
          )}
          {errors.website && (
            <p className="contact-field-error full-width" role="alert">
              {CONTACT_DELIVERY_ERROR}
            </p>
          )}
        </form>
      )}
      <noscript>
        <p>
          The form requires JavaScript. Please email{" "}
          <a href="mailto:info@moyera.com">info@moyera.com</a>{" "}
          directly.
        </p>
      </noscript>
    </div>
  );
}
