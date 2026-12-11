import Link from "next/link";
import { COOKIE_INVENTORY } from "@/lib/legal-policy";
import { LegalHero } from "./LegalHero";
import { CookieSettingsButton } from "./rd/RdCookieBanner";
import { PrivacyContent, PrivacyResponse } from "./PrivacyPolicyContent";

const COOKIE_CATEGORIES = [
  {
    title: "Strictly necessary",
    status: "ALWAYS ON",
    text: "We remember your cookie choice in your browser so the banner does not keep appearing. This cannot be switched off.",
    inUse: true,
  },
  {
    title: "Analytics",
    status: "ONLY IF YOU ACCEPT",
    text: "Google Analytics shows us how visitors use the website, such as which pages are read most.",
    inUse: false,
  },
  {
    title: "Marketing",
    status: "ONLY IF YOU ACCEPT",
    text: "Google Ads cookies measure whether our adverts lead to visits and enquiries, and may be used to show you our adverts on other sites.",
    inUse: false,
  },
] as const;

const BROWSER_HELP = [
  {
    name: "Google Chrome",
    href: "https://support.google.com/chrome/answer/95647?hl=en&co=GENIE.Platform%3DDesktop",
  },
  {
    name: "Safari",
    href: "https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac",
  },
  {
    name: "Mozilla Firefox",
    href: "https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox",
  },
  {
    name: "Microsoft Edge",
    href: "https://support.microsoft.com/en-us/edge/manage-cookies-in-microsoft-edge-view-allow-block-delete-and-use",
  },
] as const;

type PolicyTableColumn = { key: string; label: string };
type PolicyTableRow = { id: string; values: Readonly<Record<string, string>> };

function PolicyTable({
  columns,
  rows,
  label,
  className = "",
}: {
  columns: readonly PolicyTableColumn[];
  rows: readonly PolicyTableRow[];
  label: string;
  className?: string;
}) {
  return (
    <table className={`legal-policy-table ${className}`} role="table">
      <caption className="legal-visually-hidden">{label}</caption>
      <thead role="rowgroup">
        <tr role="row">
          {columns.map(column => (
            <th key={column.key} scope="col" role="columnheader">
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(row => (
          <tr key={row.id} role="row">
            {columns.map(column => (
              <td key={column.key} data-label={column.label} role="cell">
                <span className="legal-table-cell-value">
                  {row.values[column.key]}
                </span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EssentialCookiesTable() {
  const inventory = COOKIE_INVENTORY ?? [];
  const rows: PolicyTableRow[] = inventory.length
    ? inventory.map((cookie, index) => ({
        id: `${cookie.name}-${index}`,
        values: {
          name: cookie.name,
          purpose: cookie.purpose,
          provider: cookie.provider,
          expiry: cookie.expiry,
        },
      }))
    : [
        {
          id: "no-cookies-observed",
          values: {
            name: "None",
            purpose:
              "No cookies are currently listed.",
            provider: "Not applicable",
            expiry: "Not applicable",
          },
        },
      ];

  return (
    <PolicyTable
      label="Cookies and storage we use: name, purpose, provider and expiry"
      className="legal-cookies-table"
      columns={[
        { key: "name", label: "NAME" },
        { key: "purpose", label: "PURPOSE" },
        { key: "provider", label: "SET BY" },
        { key: "expiry", label: "EXPIRES" },
      ]}
      rows={rows}
    />
  );
}

function CookiesContent() {
  return (
    <>
      <section
        className="legal-cookies-overview"
        aria-labelledby="cookies-on-this-website"
      >
        <div className="legal-wrap">
          <div className="legal-cookies-overview-heading">
            <div>
              <p className="legal-kicker">WHAT WE USE</p>
              <h2
                className="legal-section-heading"
                id="cookies-on-this-website"
              >
                Cookies on this website.
              </h2>
            </div>
            <p>
              We use Google Tag Manager to run Google Analytics and Google Ads.
              Their cookies stay off unless you choose &ldquo;Accept cookies&rdquo;
              in our cookie banner. If you reject them, or do nothing, the website
              works exactly the same.
            </p>
          </div>
          <div className="legal-cookie-card-grid">
            {COOKIE_CATEGORIES.map(category => (
              <div className="legal-cookie-card" key={category.title}>
                <span
                  className={`legal-cookie-status${category.inUse ? " legal-cookie-status-in-use" : ""}`}
                >
                  {category.status}
                </span>
                <h3 className="legal-tile-title">{category.title}</h3>
                <p>{category.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="legal-wrap legal-cookies-content">
        <section
          className="legal-section legal-cookie-split"
          aria-labelledby="what-are-cookies"
        >
          <h2 className="legal-section-heading" id="what-are-cookies">
            What are cookies?
          </h2>
          <div>
            <p>
              Cookies are small text files that a website saves on your device.
              Some are essential for a site to work. Others track what you do so
              you can be shown adverts, or so a business can measure its
              visitors.
            </p>
            <p>
              Until you make a choice, Google receives only basic, cookieless
              signals (for example, that a page was viewed), without identifying
              you or your device. Our hosting provider, Netlify, may also keep
              short-lived technical logs to keep the website secure.
            </p>
          </div>
        </section>
        <section
          className="legal-section"
          aria-labelledby="essential-cookies-in-detail"
        >
          <h2
            className="legal-section-heading"
            id="essential-cookies-in-detail"
          >
            Cookies and storage we use
          </h2>
          <EssentialCookiesTable />
        </section>
        <section
          className="legal-section legal-cookie-split"
          aria-labelledby="managing-your-cookies"
        >
          <h2 className="legal-section-heading" id="managing-your-cookies">
            Managing your cookies
          </h2>
          <div>
            <p>
              You can change your choice at any time with the button below, or
              with &ldquo;Cookie settings&rdquo; at the bottom of every page.
            </p>
            <p>
              <CookieSettingsButton className="legal-browser-button legal-cookie-settings-button" />
            </p>
            <p>You can also block or delete cookies in your browser settings.</p>
            <div className="legal-browser-links">
              {BROWSER_HELP.map(browser => (
                <a
                  className="legal-browser-button"
                  key={browser.name}
                  href={browser.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${browser.name} cookie help (opens in a new tab)`}
                >
                  {browser.name}
                </a>
              ))}
            </div>
            <aside
              className="legal-cookie-note"
              aria-labelledby="if-this-changes"
            >
              <h3 className="legal-tile-title" id="if-this-changes">
                About Google
              </h3>
              <p>
                Google acts as a separate provider for these cookies. You can read
                how Google uses information from sites that use its services at
                policies.google.com/technologies/partner-sites, and manage ad
                personalisation at adssettings.google.com.
              </p>
            </aside>
          </div>
        </section>
      </div>
    </>
  );
}

function LegalContactPanel({ cookies }: { cookies: boolean }) {
  return (
    <div className="legal-wrap legal-contact-wrap">
      <section
        className="legal-contact-panel"
        aria-labelledby="legal-contact-heading"
      >
        <div className="legal-contact-heading-block">
          <p className="legal-kicker">{cookies ? "QUESTIONS" : "YOUR DATA"}</p>
          <h2 className="legal-contact-heading" id="legal-contact-heading">
            {cookies ? "Anything else" : "Questions about your"}{" "}
            <em>{cookies ? "you would like to know?" : "information?"}</em>
          </h2>
          <p>
            {cookies
              ? "For questions about cookies or how we handle your information, email us. You can also read our full privacy policy."
              : "If you would like to see, correct or delete the information we hold about you, or have any question about this policy, get in touch."}
          </p>
        </div>
        <div className="legal-contact-copy">
          <a className="legal-email-button" href="mailto:info@moyera.com">
            EMAIL INFO@MOYERA.COM
          </a>
          {cookies ? (
            <Link className="legal-contact-policy-link" href="/privacy-policy">
              Read our privacy policy <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <p className="legal-contact-response">
              <PrivacyResponse />
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export function LegalPolicyPage({ cookies = false }: { cookies?: boolean }) {
  return (
    <div
      className={`legal-policy-page${cookies ? " legal-policy-page-cookies" : " legal-policy-page-privacy"}`}
    >
      <LegalHero cookies={cookies} />
      {cookies ? <CookiesContent /> : <PrivacyContent />}
      <LegalContactPanel cookies={cookies} />
    </div>
  );
}
