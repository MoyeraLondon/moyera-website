import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getSite } from "@/lib/content";
import { RdHeader } from "@/components/rd/RdHeader";
import { RdFooter } from "@/components/rd/RdFooter";
import { RdCookieBanner } from "@/components/rd/RdCookieBanner";
import { RdLinkTracking } from "@/components/rd/RdLinkTracking";
import { MAIN_LATIN_FONT_URL } from "@/lib/font-delivery";
import { PUBLIC_ORIGIN } from "@/lib/canonical-paths";
import { SEO_ICONS } from "@/lib/seo-assets";
import { jsonLd, siteStructuredData } from "@/lib/structured-data";
import { getDraftSeo } from "@/lib/seo-draft";
import "./website-styles.css";
export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_ORIGIN),
  title: getDraftSeo("/").title,
  description: getDraftSeo("/").description,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: SEO_ICONS.ico, type: "image/x-icon", sizes: "any" },
      ...([16, 32, 48, 64, 96, 128, 192, 256, 384, 512] as const).map(size => ({ url: SEO_ICONS[size], type: "image/png", sizes: `${size}x${size}` })),
    ],
    shortcut: SEO_ICONS[32],
    apple: [{ url: SEO_ICONS[180], sizes: "180x180", type: "image/png" }],
  },
  robots: { index: true, follow: true },
};
export const viewport = { width: "device-width", initialScale: 1 };
export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const site = await getSite();
  return (
    <html lang="en-GB">
      <head>
        {/* Google Consent Mode v2: everything denied until the visitor agrees (UK PECR/GDPR). Must run before the Google tag. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});try{if(localStorage.getItem('moyera-cookie-consent')==='granted'){gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});}}catch(e){}`,
          }}
        />
        {/* Google tag (GTM container GTM-M2HMTGKX) — one per page, immediately after <head>. */}
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-M2HMTGKX" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());`,
          }}
        />
        <link
          rel="preload"
          href={MAIN_LATIN_FONT_URL}
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <RdHeader />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <RdFooter site={site} />
        <RdCookieBanner />
        <RdLinkTracking />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteStructuredData) }} />
      </body>
    </html>
  );
}
