import Link from "next/link";
import type { Site } from "@/lib/content";
import { Logo } from "./ui";
import { RdNewsletter } from "./RdNewsletter";
import { CookieSettingsButton } from "./RdCookieBanner";

function Heading({ children }: { children: string }) {
  return (
    <h2 className="rd-footer__heading">
      {children}
    </h2>
  );
}

export function RdFooter({ site }: { site: Site }) {
  return (
    <footer className="rd rd-footer">
      <div className="rd-wrap">
        <div className="rd-footer__grid">
          <div className="rd-footer__col rd-footer__brand">
            <Link href="/" className="rd-footer__logo" aria-label="MOYERA London home">
              <Logo size={72} />
            </Link>
            <p>
              MOYERA London is a London-based consultancy delivering training, digital
              transformation and AI strategy for organisations in the UK and internationally.
            </p>
          </div>
          <nav className="rd-footer__col" aria-labelledby="rd-footer-explore">
            <h2 className="rd-footer__heading" id="rd-footer-explore">
              Explore
            </h2>
            <Link href="/">Home</Link>
            <Link href="/what-we-do">Services</Link>
            <Link href="/about">About</Link>
            <Link href="/insights">Insights</Link>
            <Link href="/contact">Contact</Link>
          </nav>
          <div className="rd-footer__col">
            <Heading>Contact</Heading>
            <a href={`mailto:${site.email}`}>{site.email}</a>
            <a href="tel:+447535033066">+44 7535 033066</a>
            <span>{site.location}</span>
            <span className="rd-footer__gap" aria-hidden="true" />
            <Heading>Follow us</Heading>
            <span className="rd-footer__social">
              <a href="https://www.instagram.com/moyeralondon/" target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
              <span aria-hidden="true"> · </span>
              <a
                href="https://www.linkedin.com/company/moyera-london/"
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
              <span aria-hidden="true"> · </span>
              <a
                href="https://www.facebook.com/profile.php?id=1537166619468933"
                target="_blank"
                rel="noopener noreferrer"
              >
                Facebook
              </a>
            </span>
          </div>
          <div className="rd-footer__col">
            <Heading>MOYERA Insights</Heading>
            <p>Practical ideas on AI, training and change, once a month.</p>
            <RdNewsletter />
            <p className="rd-footer__small">
              You can unsubscribe at any time. See our{" "}
              <Link href="/privacy-policy">Privacy Policy</Link>.
            </p>
          </div>
        </div>
        <div className="rd-footer__rule" aria-hidden="true" />
        <div className="rd-footer__bottom">
          <p className="rd-footer__copy">
            © 2026 MOYERA Ltd. Registered in England and Wales, company no. 17565927.{" "}
            <span className="rd-footer__address">
              Unit 1-28, Echo Building, East Bay Lane, Hackney Wick, London E15 2SJ.
            </span>
          </p>
          <p className="rd-footer__legal">
            <strong>LEGAL</strong> <Link href="/privacy-policy">Privacy Policy</Link>
            <span aria-hidden="true"> · </span>
            <Link href="/cookies">Cookies</Link>
            <span aria-hidden="true"> · </span>
            <CookieSettingsButton />
          </p>
        </div>
      </div>
    </footer>
  );
}
