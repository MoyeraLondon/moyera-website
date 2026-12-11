/**
 * Sends a named event to Google Analytics through the Google tag (GTM-M2HMTGKX).
 * Nothing personal is ever sent: only the event name and simple labels.
 * Google only stores these with cookies if the visitor accepted them in the cookie banner.
 */
export function trackEvent(name: string, params: Record<string, string> = {}) {
  if (typeof window === "undefined") return;
  try {
    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    const gtag =
      w.gtag ??
      function gtag(..._args: unknown[]) {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer!.push(arguments);
      };
    gtag("event", name, { ...params, page_path: window.location.pathname });
  } catch {
    /* Tracking must never break the page. */
  }
}
