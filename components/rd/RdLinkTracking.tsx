"use client";
import { useEffect } from "react";
import { trackEvent } from "@/lib/analytics";

/** Counts clicks on booking, WhatsApp, phone and email links anywhere on the site. */
export function RdLinkTracking() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      const label = (link.textContent ?? "").trim().slice(0, 80);
      if (href.includes("#book")) trackEvent("book_discovery_click", { link_text: label });
      else if (href.includes("wa.me/")) trackEvent("whatsapp_click", { link_text: label });
      else if (href.startsWith("tel:")) trackEvent("phone_click", { link_text: label });
      else if (href.startsWith("mailto:")) trackEvent("email_click", { link_text: label });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
