# MOYERA — moyera.com

The MOYERA London website, built with Next.js (App Router), React, TypeScript and Tailwind CSS, and hosted on Netlify.

## Development

Use Node.js 22.23.5 and pnpm 10.18.0. Run `pnpm install --frozen-lockfile`, then `pnpm dev`. Use `pnpm check:assets`, `pnpm check`, `pnpm test` and `pnpm build` for checks and production builds.

## Content and assets

Site content is in `content/`. Reusable UI is in `components/`, route metadata is in `lib/routes.ts`, and the server contact and enquiry endpoints are in `app/api/contact/` and `app/api/enquiries/`. Brand assets are in `public/brand/`.

## Secrets

The Contact form sends through Resend when the server-only `RESEND_API_KEY` is set in Netlify's environment variables. Never commit an API key or any other secret to this public repository; see `.env.example` for the variable names.

Font licences (SIL OFL) are in `docs/`.
