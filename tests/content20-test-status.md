# Content 20 test status

**Completed 18 November 2026, 17:03 UTC. Work was limited to `/home/ubuntu/moyera/tests`.** No application, script, image, font, API, dependency, environment, repository or deployment files were edited by this test task. No commits, pushes or third-party requests were made.

## Results

| Run | Result | Count |
|---|---|---|
| Initial full suite, before test migrations | Failed on superseded offering/category/route/schema expectations | 634 passed, 39 failed; 41 files |
| Final focused suite | Passed | 294 tests; 6 files |
| Final full `pnpm test` | Passed | **771 tests; 42 files** |

The new `project-implementation.test.ts` contributes **97 tests**. Adding the compatible legacy Lab label case to the existing parameterized enquiry suite contributes **1** more test. All 673 original tests remain present; total increase is 98. No unrelated assertions were disabled or removed. The pre-existing Vite CJS API deprecation warning is non-blocking.

Focused command:

```sh
pnpm test tests/project-implementation.test.ts tests/training-first-order.test.ts tests/programme-brochures.test.ts tests/service-enquiry-labels.test.ts tests/speed-delivery.test.ts tests/accordion-footer-polish.test.ts
```

Run logs: `tests/content20-focused-final.log` and `tests/content20-full-final.log`.

## Exact coverage and preservation

Independent approved-copy fixture checks every field of `content/project-implementation.json`, including punctuation, five stages, all lists, engagement details, closing copy and exactly four FAQs. Home/Services assertions limit the canonical record change to the third offering's title, duration and home line; the other three records stay exact. Category labels retain plain span/p markup and existing label classes.

The replacement-only `ImplementationOfferingSection` branch keeps `/contact`, the original technical anchor, AI-service association and photograph; only its obsolete brochure control disappears. Existing PDFs and the other three brochure controls remain protected.

New-route coverage verifies exact compatible content-19 title/description/canonical, indexability, actual existing photo alt/1600×1200 dimensions without a new crop, one H1, ordered H2/H3 hierarchy, every provided section, exact four rendered FAQ answers and matching FAQPage schema, the native “The pilot” link, Service/BreadcrumbList schema, safe JSON-LD escaping, sitemap date/image association and route manifest.

Strict preservation checks retain all **28 older pages' metadata and image role/src/alt/dimensions/style in order**, all **17 protected source hashes**, **14 original source fingerprints after only exact named authorized source reversions**, and **42 existing stylesheet/image/PDF-module hashes**. The fixture contains **736 public paths**, including the route manifest: the path set is unchanged and all **735 nonmanifest files remain byte-identical**. No image file was added, changed, renamed or deleted. The legacy validated enum remains `AI & Digital Leadership Lab`; only its display label maps to the new offering. Form component bytes, fields, handlers, APIs and receiver stay unchanged.

Historical fixtures/hashes were not refreshed. `content20-migration-helpers.ts` performs only explicit count-checked source-hook reversions and exact approved Home/Services text/link migrations; unrelated text, source and hash failures remain strict. A negative regression verifies that an unrelated photo-class change is not stripped by this helper.

## Exact changed test files

Existing test files changed (15):

- `tests/accordion-footer-polish.test.ts`
- `tests/discovery-session.test.ts`
- `tests/final-preview-update.test.ts`
- `tests/homepage-cards.test.ts`
- `tests/insights-redesign.test.ts`
- `tests/mobile-refinement.test.ts`
- `tests/new-brief4.test.ts`
- `tests/november-site-refinement.test.ts`
- `tests/pdf-insight-article.test.ts`
- `tests/programme-brochures.test.ts`
- `tests/seo-migration.test.ts`
- `tests/seo-not-found-response.test.ts`
- `tests/service-enquiry-labels.test.ts`
- `tests/speed-delivery.test.ts`
- `tests/training-first-order.test.ts`

Existing helper changed: `tests/seo-migration-helpers.ts`, only its explicitly superseded AI-service related offering URL/title.

New test/helper files: `tests/project-implementation.test.ts`, `tests/content20-migration-helpers.ts`.

New independent fixtures: `tests/fixtures/content20-copy-approved.json`, `tests/fixtures/content20-boundaries-before.json`, `tests/fixtures/content20-pages-before.json`, `tests/fixtures/content20-source-before.json`, `tests/fixtures/content20-styles-images-before.json`. The first fixture transcribes the supplied content 20; the audit fixtures copy the parent-provided immutable baseline and pages audit, and the two source-hash fixtures use the specified original commit `dd7078c0efd862d51073ab90cea2e4fcd54ac695`.

This status document is also new. Temporary one-time migration code was removed. No unresolved test blocker remains. These are source/SSR/local regression checks, not new claims about actual browser geometry, external Rich Results testing, message delivery or public deployment.
