"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import {
  createMailto,
  enquirySchema,
  enquiryTypeLabel,
  typesForBusiness,
  type Enquiry,
} from "@/lib/enquiry";

export function EnquiryForm({
  email,
  initialType = "General Enquiry",
  deliveryAvailable = false,
  business,
}: {
  email: string;
  initialType?: Enquiry["type"];
  deliveryAvailable?: boolean;
  business?: "london" | "studios";
}) {
  const availableTypes = typesForBusiness(business);
  const [type, setType] = useState<Enquiry["type"]>(
    availableTypes.includes(initialType) ? initialType : availableTypes[0]
  );
  const [interest, setInterest] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState<{ href: string; body: string } | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setHydrated(true);
  }, []);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const selected = query.get("type");
    const allowed = typesForBusiness(business);
    setType(
      allowed.includes(selected as Enquiry["type"])
        ? (selected as Enquiry["type"])
        : allowed.includes(initialType)
          ? initialType
          : allowed[0]
    );
    setInterest(query.get("programme") || query.get("service") || "");
    setDraft(null);
    setStatus("");
  }, [business, initialType]);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setStatus("");
    setDraft(null);
    setCopied(false);
    const form = event.currentTarget;
    const fd = new FormData(form);
    const parsed = enquirySchema.safeParse({
      ...Object.fromEntries(fd),
      consent: fd.get("consent") === "on",
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      parsed.error.issues.forEach(issue => {
        const key = String(issue.path[0]);
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      });
      setErrors(nextErrors);
      form
        .querySelector<HTMLElement>(`[name="${Object.keys(nextErrors)[0]}"]`)
        ?.focus();
      return;
    }
    if (!deliveryAvailable) {
      setDraft(createMailto(email, parsed.data));
      setStatus(
        "Your enquiry is prepared, not sent. Open your email app to review and send it, or copy the message."
      );
      setTimeout(() => result.current?.focus(), 0);
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = await response.json();
      if (!response.ok)
        throw new Error(
          json.error ||
            "Unable to deliver your enquiry. Please email us directly."
        );
      setStatus(
        `Your enquiry was accepted by the delivery service. Reference: ${json.reference}.`
      );
      form.reset();
      setInterest("");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please email us directly."
      );
    } finally {
      setPending(false);
      setTimeout(() => result.current?.focus(), 0);
    }
  }
  const errorFor = (name: string) =>
    errors[name] ? (
      <span id={`${name}-error`} className="field-error">
        {errors[name]}
      </span>
    ) : null;
  const training = [
    "Corporate Training",
    "Individual Training",
    "Institutional Programmes",
  ].includes(type);
  const creative = type === "Creative Project";
  return (
    <div className="enquiry-shell">
      <div className="form-status-note">
        <span className="status-dot" aria-hidden="true" />
        <p>
          {deliveryAvailable
            ? "Secure enquiry delivery is connected."
            : "Automated form delivery is not connected. You can prepare an email enquiry below or contact us directly."}
        </p>
      </div>
      <form
        className="enquiry-form"
        onSubmit={onSubmit}
        method="post"
        action="/api/enquiries"
        noValidate
      >
        {business ? (
          <input type="hidden" name="business" value={business} />
        ) : null}
        <label className="full-width">
          I’d like to discuss
          <select
            name="type"
            value={type}
            onChange={e => {
              setType(e.target.value as Enquiry["type"]);
              setDraft(null);
            }}
            aria-describedby={errors.type ? "type-error" : undefined}
          >
            {availableTypes.map(t => (
              <option key={t} value={t}>
                {enquiryTypeLabel(t)}
              </option>
            ))}
          </select>
          {errorFor("type")}
        </label>
        <label>
          Your name <span className="required">*</span>
          <input
            name="name"
            autoComplete="name"
            required
            maxLength={120}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "name-error" : undefined}
            placeholder="Full name"
          />
          {errorFor("name")}
        </label>
        <label>
          Email address <span className="required">*</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            placeholder="you@organisation.com"
          />
          {errorFor("email")}
        </label>
        <label>
          {creative
            ? "Client or organisation"
            : training
              ? "Organisation / institution (if applicable)"
              : "Organisation (if applicable)"}
          <input
            name="organisation"
            autoComplete="organization"
            maxLength={160}
            placeholder="Organisation name"
          />
        </label>
        <label>
          {training
            ? "Programme or learning priority"
            : creative
              ? "Project type"
              : "Area of interest"}
          <input
            name="interest"
            maxLength={160}
            value={interest}
            onChange={e => setInterest(e.target.value)}
            placeholder={
              training
                ? "Course title or capability to build"
                : creative
                  ? "Branding, photography, film…"
                  : "What would you like to explore?"
            }
          />
        </label>
        <label>
          Role
          <input name="role" maxLength={160} placeholder="Your role" />
        </label>
        <label>
          Phone (optional)
          <input name="phone" type="tel" maxLength={80} placeholder="+44…" />
        </label>
        <label>
          Country
          <input name="country" maxLength={100} placeholder="Country" />
        </label>
        <label>
          Preferred language
          <select name="language" defaultValue="English">
            <option value="English">
              English, with translation support available
            </option>
          </select>
        </label>
        <label className="full-width">
          {creative
            ? "Tell us about your project"
            : training
              ? "Tell us about your learning needs"
              : "Tell us what’s on your mind"}{" "}
          <span className="required">*</span>
          <textarea
            name="message"
            required
            minLength={20}
            maxLength={5000}
            rows={5}
            placeholder={
              training
                ? "Audience, number of participants, preferred format and learning priorities…"
                : "Your ambition, challenge or idea — and how we might help."
            }
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? "message-error" : undefined}
          />
          {errorFor("message")}
        </label>
        {creative && (
          <>
            <label>
              Indicative budget (optional)
              <input
                name="budget"
                maxLength={120}
                placeholder="Your range and currency"
              />
            </label>
            <label>
              Desired timeline (optional)
              <input
                name="timeline"
                maxLength={120}
                placeholder="A date or an indicative timeframe"
              />
            </label>
          </>
        )}
        {!creative && (
          <>
            <input type="hidden" name="budget" value="" />
            <input type="hidden" name="timeline" value="" />
          </>
        )}
        <div className="honeypot" aria-hidden="true">
          <label>
            Leave this field empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <label className="consent full-width">
          <input
            type="checkbox"
            name="consent"
            required
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? "consent-error" : undefined}
          />
          <span>
            I agree to share these details for the purpose of responding to this
            enquiry. Read the <Link href="/privacy">Privacy Policy</Link>.
            {errorFor("consent")}
          </span>
        </label>
        <div className="form-actions full-width">
          <button
            type="submit"
            className="solid-button"
            disabled={!hydrated || pending}
          >
            {pending
              ? "Sending…"
              : deliveryAvailable
                ? "Send enquiry"
                : "Prepare email enquiry"}
            <ArrowUpRight size={18} aria-hidden="true" />
          </button>
          <span>Required fields are marked *</span>
        </div>
      </form>
      {status && (
        <div ref={result} tabIndex={-1} role="status" className="form-result">
          <Check size={20} aria-hidden="true" />
          <div>
            <p>{status}</p>
            {draft && (
              <div className="draft-actions">
                <a className="action-link" href={draft.href}>
                  Open email draft <ArrowUpRight size={17} />
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(draft.body);
                      setCopied(true);
                    } catch {
                      setStatus(
                        `Copy is unavailable. Please email ${email} directly.`
                      );
                    }
                  }}
                >
                  <Copy size={16} />
                  {copied ? "Copied" : "Copy message"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <noscript>
        <p>
          The form requires JavaScript to prepare an enquiry. Please email{" "}
          <a href={`mailto:${email}`}>{email}</a> directly.
        </p>
      </noscript>
    </div>
  );
}
