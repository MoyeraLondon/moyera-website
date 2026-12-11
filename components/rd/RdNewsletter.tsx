"use client";
import { useId, useRef, useState, type FormEvent } from "react";
import { trackEvent } from "@/lib/analytics";

/**
 * MOYERA Insights sign-up. Until a mailing-list provider is chosen, the request
 * is delivered to info@moyera.com through the existing enquiry endpoint.
 */
export function RdNewsletter({ variant = "footer" }: { variant?: "footer" | "dark" }) {
  const id = useId();
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "invalid">("idle");
  const key = useRef<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending") return;
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      setState("invalid");
      return;
    }
    setState("sending");
    key.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key.current },
        body: JSON.stringify({
          firstName: "MOYERA Insights",
          surname: "Subscriber",
          email,
          phone: "",
          organisation: "",
          message: "Please add this email address to the MOYERA Insights monthly email.",
          consent: true,
          website: "",
        }),
      });
      const json: unknown = await response.json().catch(() => null);
      if (!response.ok || !json || typeof json !== "object" || !("accepted" in json)) throw new Error("not accepted");
      setState("done");
      trackEvent("sign_up", { form_name: "newsletter" });
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p className={`rd-news__done rd-news--${variant}`} role="status">
        Thank you. You&apos;re on the list for MOYERA Insights.
      </p>
    );
  }

  return (
    <form className={`rd-news rd-news--${variant}`} onSubmit={onSubmit} noValidate>
      <label htmlFor={`${id}-email`} className="rd-sr">
        Email address
      </label>
      <input
        id={`${id}-email`}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="Your email"
        maxLength={254}
        required
        aria-invalid={state === "invalid" || undefined}
        aria-describedby={state === "invalid" || state === "error" ? `${id}-msg` : undefined}
      />
      <button type="submit" className="rd-btn rd-btn--mint" disabled={state === "sending"}>
        Subscribe
      </button>
      {state === "invalid" || state === "error" ? (
        <p className="rd-news__msg" id={`${id}-msg`} role="alert">
          {state === "invalid"
            ? "Please enter a valid email address."
            : "Sorry, something went wrong. Please email info@moyera.com."}
        </p>
      ) : null}
    </form>
  );
}
