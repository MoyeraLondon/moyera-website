# Privacy/Cookies approved-amendment regression handoff

## Final validation — 18 November 2026, 17:58 UTC

The owner-authorised follow-up adds Resend to the supplier paragraph, replaces Privacy section 11's current-cookie/banner claim with planned-but-not-enabled Google Analytics wording, and aligns the existing Privacy glance card and Cookies wording/metadata. Application changes were made by the parent; this subtask changed only tests, fixtures and test logs. No browser, Git, deployment, environment, dependency, application, asset, CSS or tracking changes were performed by this subtask.

- Independent Privacy source/amendment regression: **44 passed, 0 failed**.
- Affected suite: **405 passed, 0 failed in 6 files**. Start: 17:58:08 UTC. Log: `tests/privacy-policy-amendments-focused-final.log`.
- Full suite: **815 passed, 0 failed in 43 files**. Start: 17:58:14 UTC. Log: `tests/privacy-policy-amendments-full-final.log`.
- The initial run had two test-side failures: a glance assertion used paragraph-only normalisation across separate elements, and an older metadata preservation test still expected the superseded Cookies description. Both were narrowly corrected; no failures were waived. Initial log: `tests/privacy-policy-amendments-initial-full.log`.
- TypeScript/build/source audit and any other validation remain the parent's responsibility; no claims about those checks are made here.

## Exact source fidelity and approved exceptions

The independently extracted original Word fixture and original imported JSON remain byte-immutable. The tests hardcode exactly two approved paragraph replacements independently of application content, verify the amendment manifest exactly, retain the supplier label's bold emphasis, require Resend to be visibly present, and require Google Analytics to be planned and not currently enabled. The original cookie paragraph's trailing space remains part of the exact manifest match.

The importer verifies **124 exact paragraph/run records**, including headings, table cells and the preserved empty company-table value-column header. The unchanged independent Word fixture contains **123 nonempty paragraphs**; one empty table-header paragraph accounts for the count difference. Ordered SSR checks cover all 124 records, permit two nonempty replacements, preserve the other 122 records, and retain each original bold run, all 22 bold-leading entries, 13 source-numbered sections, both 01–13 indices and all 3 real tables (5/7/8 rows including headers). All table cells remain exact. Section 12's one-month response/up-to-two-further-month extension and section 13's complaints wording remain verbatim.

The tests reject old banner/current-cookie wording in the Privacy policy and glance, Cookies placeholders, unsupported `IN USE` and essential-form-dependency claims, and new tracking/script/storage hooks. Cookies status remains exactly `NONE OBSERVED`, `PLANNED`, `NOT USED`, with qualified limited-check wording and an unchanged empty cookie inventory.

## Immutable non-Privacy boundaries

- Five unaffected baseline routes—Home, About, Services, Contact and Insights—remain exact. The existing `/cookies` baseline is checked after reversing only nine hardcoded approved text replacements.
- All 19 historical protected source hashes remain pinned: 18 source files stay byte-exact, while `lib/legal-policy.ts` is reconstructed by reversing only its exact Cookies description and subtitle. The original Privacy metadata, every other Cookies field, legal dates, types, comments and empty inventory remain hash-protected. Mutation tests reject missing, duplicate or altered exceptions and detect unrelated metadata/inventory/page changes.
- All **736 public asset paths and byte hashes** remain exact.
- The original legal stylesheet SHA remains pinned after removing only the previously approved byte-exact Privacy suffix. Existing CSS mutation tests are retained unchanged.
- `tests/fixtures/privacy-policy-protected-baseline.json` is also pinned to its original SHA.

The legal text/link snapshot was refreshed only after inspecting final application output. The refresher reverses the independently hardcoded Privacy/Cookies changes and requires reconstruction of the **exact original combined snapshot SHA** `f82e5e561331a98b93df7d9bc401045c38e1dee8edda7b148dcb3e26d96047bf` before writing. Every previous link remains unchanged. The historical supplier snapshot's spaces at original Word run boundaries are restored exactly for this hash check; original paragraph wording/run checks are not changed to that display-normalisation artefact. The refresher refuses unrelated changes and supports an already-approved snapshot without broad baseline replacement. The full suite independently repeats the reconstruction guard.

## Tests-only files changed in this follow-up

Modified:

- `tests/privacy-policy-word-source.test.ts`
- `tests/legal-policy-redesign.test.ts`
- `tests/seo-migration.test.ts`
- `tests/project-implementation.test.ts`
- `tests/refresh-legal-policy-snapshots.ts`
- `tests/fixtures/legal-policy-content.json` (both authorised legal entries; all links unchanged)
- `tests/privacy-policy-test-status.md`

Added:

- `tests/privacy-policy-amendment-helpers.ts`
- `tests/cookies-policy-amendment-helpers.ts`
- The three follow-up test logs listed above.

Not changed: `tests/fixtures/privacy-policy-word-source.json`, `tests/fixtures/privacy-policy-protected-baseline.json`, other historical baselines, original Word source and original imported application JSON.

## Pinned original provenance

- Original Word SHA-256: `2870cb67cf9774c4126b4010ed5c3ad7bae393152bab0661aa12c0a999c7aaeb`.
- `content/privacy-policy.json` SHA-256: `832f23ada6fc3e287c050d7563fcc6ad60f2b0168abc1e4105225daf6bcd3ede`.
- Independent Word fixture SHA-256: `5be765e774cb9ecb1f6358e44c091ff09bd8b31120a7451f67e73cb227aa2b49`.
- Protected baseline fixture SHA-256: `09f9bc700f7ff734ececeadae5f72f0050651e36daf6c1efd24955f8ee5e7ad5`.

This confirms implementation and regression boundaries for the specifically authorised follow-up, not legal approval or a comprehensive cookie audit. Google Analytics was not enabled, and no tracking or global integration was added by this subtask.
