"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Instagram, Linkedin } from "lucide-react";
import type { Site } from "@/lib/content";
import { BRAND_MOTTO } from "@/lib/brand";
import { Wordmark } from "./Brand";

export function Footer({ site }: { site: Site }) {
  const pathname = usePathname();
  return (
    <footer className="site-footer footer-london" data-business="london">
      <div className="wrap">
        <div className="footer-top">
          <Link
            href="/"
            className="footer-brand"
            aria-label="MOYERA London Consulting home"
          >
            <Wordmark decorative tone="plum" lockup="core" />
            <span className="footer-business-name">MOYERA London</span>
          </Link>
          <div className="footer-newsletter">
            <h2 className="eyebrow">MOYERA Insights</h2>
            <p>Practical ideas on AI, training and change, once a month.</p>
            <a
              className="footer-subscribe"
              href="mailto:info@moyera.com?subject=Subscribe%20to%20MOYERA%20Insights"
            >
              Subscribe by email
            </a>
            <p className="footer-small">You can unsubscribe at any time. See our <Link href="/privacy-policy">Privacy Policy</Link>.</p>
          </div>
          <div className="footer-contact">
            <h2 className="eyebrow">Contact</h2>
            <p>
              <a href={`mailto:${site.email}`}>{site.email}</a>
              <br />
              <a href="tel:+447535033066">+44 7535 033066</a>
              <br />
              {site.location}
            </p>
            <div className="footer-socials">
              <h2 className="eyebrow">Follow us</h2>
              <div className="footer-social-links">
                <a
                  href="https://www.linkedin.com/company/moyera-london/?viewAsMember=true"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="MOYERA London on LinkedIn (opens in a new tab)"
                >
                  <Linkedin size={22} aria-hidden="true" />
                </a>
                <a
                  href="https://www.instagram.com/moyeralondon/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="MOYERA London on Instagram (opens in a new tab)"
                >
                  <Instagram size={22} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="footer-sitemap">
            <nav aria-labelledby="footer-explore-heading">
              <h2 className="eyebrow" id="footer-explore-heading">
                Explore
              </h2>
              <ul>
                <li>
                  <Link href="/">Home</Link>
                </li>
                <li>
                  <Link href="/what-we-do">Services</Link>
                </li>
                <li>
                  <Link href="/about">About</Link>
                </li>
                <li>
                  <Link href="/insights">Insights</Link>
                </li>
                <li>
                  <Link href="/contact">Contact</Link>
                </li>
              </ul>
            </nav>
            <nav aria-labelledby="footer-legal-heading">
              <h2 className="eyebrow" id="footer-legal-heading">
                Legal
              </h2>
              <ul>
                <li>
                  <Link href="/privacy-policy" aria-current={pathname === "/privacy-policy" ? "page" : undefined}>Privacy Policy</Link>
                </li>
                <li>
                  <Link href="/cookies" aria-current={pathname === "/cookies" ? "page" : undefined}>Cookies</Link>
                </li>
              </ul>
            </nav>
          </div>
          <div className="footer-colophon">
            <div>
              <p className="footer-registration">
                MOYERA London is a London-based consultancy delivering training, digital transformation and AI strategy for organisations in the UK and internationally.
              </p>
              <p className="footer-registration">
                © 2026 MOYERA Ltd. All rights reserved. Registered in England and
                Wales, company no. 17565927. Registered office: Unit 1-28, Echo
                Building, East Bay Lane, Hackney Wick, London E15 2SJ.
              </p>
            </div>
            <span className="footer-motto">{BRAND_MOTTO}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
