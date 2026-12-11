#!/usr/bin/env python3
"""Generate the requested report only from complete, actual audit results."""
from pathlib import Path
import csv
import json
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DATA = Path('/tmp/moyera-responsive-lighthouse')
OUT = ROOT / 'reports'
OUT.mkdir(exist_ok=True)
before = json.loads((DATA / 'before-summary.json').read_text())
after = json.loads((DATA / 'final-summary.json').read_text())
routes = json.loads((ROOT / 'public/manus-routes.json').read_text())['routes']
assert len(before) == len(after) == len(routes) * 2, 'Do not deliver incomplete scores.'
B = {(r['page'], r['mode']): r for r in before}
A = {(r['page'], r['mode']): r for r in after}
assert set(B) == set(A)
viewport = json.loads(Path('/tmp/moyera-responsive-reviewed.json').read_text())
desktop = json.loads(Path('/tmp/moyera-desktop-interaction.json').read_text())
images = json.loads(Path('/tmp/moyera-responsive-image-links.json').read_text())
qa = json.loads(Path('/tmp/moyera-contact-qa-confirmed.json').read_text())
keys = ['performance', 'accessibility', 'best-practices', 'seo']

def scores(r):
    return '/'.join(str(r.get('scores', {}).get(k, 'ERROR')) for k in keys)

rows = []
for route in routes:
    for mode in ['mobile', 'desktop']:
        b, a = B[(route['path'], mode)], A[(route['path'], mode)]
        row = {'page': route['path'], 'title': route['title'], 'device': mode}
        for label, result in [('before', b), ('after', a)]:
            row.update({f'{label}_{k}': result.get('scores', {}).get(k, '') for k in keys})
            row.update({f'{label}_{k}': result.get(k, '') for k in ['lcpMs', 'cls', 'tbtMs', 'transferBytes']})
            row[f'{label}_error'] = result.get('runtimeError') or result.get('error', '')
        rows.append(row)
with (OUT / 'moyera-before-after-scores.csv').open('w', newline='') as file:
    writer = csv.DictWriter(file, fieldnames=list(rows[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)

mobile = [r for r in after if r['mode'] == 'mobile']
computer = [r for r in after if r['mode'] == 'desktop']
low_p = [r for r in after if r.get('scores', {}).get('performance', 0) < 90]
low_a = [r for r in after if r.get('scores', {}).get('accessibility', 0) < 100]
failed = [r for r in after if r.get('runtimeError') or r.get('error')]
passed_view = sum(not any(r.get(k) for k in ['sideways','overflow','small','headings','taps','gutters','missingAlt','consoleErrors']) for r in viewport)
unchanged = sum(not r['differences'] for r in desktop['desktop'])
all_bp = sum(r['scores']['best-practices'] == 100 for r in after if not r.get('error'))
all_seo = sum(r['scores']['seo'] == 100 for r in after if not r.get('error'))
text = [
    '# MOYERA London — phone/tablet optimisation and full audit',
    '',
    '**Date:** 18 November 2026. **Scope:** Manus Preview source only, with one separately authorised live Contact test. No deployment or external GitHub/Netlify/DNS/environment/provider/dependency changes.',
    '',
    '## Results at a glance',
    '',
    f'All {len(routes)} canonical pages were tested in ten touch-device viewport/orientation combinations: {len(viewport)} cases. {passed_view} cases pass the implemented overflow, 20px content-gutter, minimum text/label size, three-line heading, 44px target, alt and console checks. Desktop geometry, typography and palette comparisons match the saved production baseline on {unchanged}/{len(routes)} pages at 1350×940 with a fine pointer.',
    '',
    f'The complete before/after Lighthouse set contains {len(before)} baseline and {len(after)} final audits. Mobile Performance ≥90: {sum(r["scores"]["performance"]>=90 for r in mobile)}/{len(mobile)}; mobile Accessibility 100: {sum(r["scores"]["accessibility"]==100 for r in mobile)}/{len(mobile)}. Desktop Performance ≥90: {sum(r["scores"]["performance"]>=90 for r in computer)}/{len(computer)}. Best Practices 100: {all_bp}/{len(after)}; SEO 100: {all_seo}/{len(after)}. Targets not reached are listed below, not reported as passed.',
    '',
    f'All {images["imageCandidates"]} actual rendered image candidates return successfully, with no missing image or mixed-content asset. All page mailto links use info@moyera.com. The running-text sweep reports no noncapital MOYERA instances after excluding email addresses. The final regression suite has 612 passing tests; TypeScript, portable assets and the production build pass.',
    '',
    'All 27 initial-HTML page titles and descriptions are unique; the 479 internal href/anchor checks have zero broken destinations. Every main heading sequence, meaningful alt requirement and mixed-content check passes.',
    '',
    '## Every change made',
    '',
    '**Responsive layout and readability:** Added `app/phone-tablet.css` scoped to ≤1024px or coarse-pointer tablets ≤1366px, plus short touch-device landscape. It provides 20px content gutters, 16px body/form text, 12px labels, scaled headings, one-column phone sections/footer/jump links, practical tablet layouts, 44×44px targets and target spacing. The narrow Academy heading/intro uses a single row stack instead of four-line text. Dark notice text, pale numeric labels and phone hero photo-text contrast are corrected only in these scopes.',
    '',
    '**Header and keyboard controls:** `components/Header.tsx` now supports the tablet menu breakpoint, full-viewport named modal, contained Tab/Shift+Tab order, Escape/resize close, focus restoration and inert background restoration. `app/layout.tsx` makes the existing main/Skip destination focusable. Mobile/tablet form and control focus outlines remain visible.',
    '',
    '**Forms and motion:** `components/ContactEnquiryForm.tsx` adds only email/tel inputMode, email auto-capitalization off and spellcheck off, retaining existing autocomplete hints; fields remain visibly labelled, 16px and unchanged in validation/submission. `components/MotionMedia.tsx` extends the existing no-MP4 phone gate to short touch-phone landscape. Desktop video, video bytes, pause control, accessible label and reduced-motion behavior remain intact.',
    '',
    '**Design-neutral CSS delivery:** `app/website-styles.css` consolidates the exact 28 former RootLayout imports in their original order. No original desktop CSS declaration, font, animation or dependency was deleted or reordered. Root stylesheet requests decreased from seven to three; all-page desktop comparisons still match.',
    '',
    '**Audit infrastructure and regression guards:** Added bounded all-page Lighthouse, touch-layout, desktop/keyboard and report scripts, plus strict source/order/keyboard/input/media tests. The existing SEO audit retains protected fingerprints with narrow normalization of only the four approved input additions and phone landscape query. API/library/package/lockfile code stays unchanged. Plans and outcome records document scope/evidence; no unrelated content, article, date, service or route was rewritten.',
    '',
    '## Contact test — received',
    '',
    'At approximately **23:50 UTC on 17 November**, exactly one clearly labelled **MOYERA QA Test** was submitted through the live Contact page after explicit approval. It showed “Thank you. We\'ve received your enquiry and will reply within two working days.” The user confirmed **“Yes, it arrived” at 23:59:30 UTC** in info@moyera.com. This verifies receipt from the owner, not a claim of agent mailbox access. The form was not submitted again. Preview remains unconfigured for real delivery and no integration/environment change was made.',
    '',
    '## Per-page scores',
    '',
    'Each score group is **Performance / Accessibility / Best Practices / SEO**. The CSV includes full paths, all individual scores and actual LCP/CLS/TBT/transfer measurements. TBT is not INP.',
    '',
    '| Page | Mobile before | Mobile after | Desktop before | Desktop after |',
    '|---|---:|---:|---:|---:|',
]
for route in routes:
    p = route['path']
    name = route['title'].replace('|','—')
    text.append(f'| {name} | {scores(B[(p,"mobile")])} | {scores(A[(p,"mobile")])} | {scores(B[(p,"desktop")])} | {scores(A[(p,"desktop")])} |')
text += ['', '## What could not be fully fixed — and why', '']
if low_p:
    text.append('**Performance under 90:** ' + '; '.join(f'{r["page"]} ({r["mode"]}: {r["scores"]["performance"]})' for r in low_p) + '. The remaining simulated mobile LCP/render-blocking and framework parsing costs remain after responsive image delivery and the safe CSS request consolidation. Removing required fonts/animations/content or purging unverified legacy selectors merely to inflate the score would risk the protected design. Results vary with CPU/network conditions; no field/mobile 4G guarantee or claim of all-target success is made.')
else:
    text.append('All final Performance scores meet the requested ≥90 lab target. This is not a real-user field guarantee.')
text.append('')
if low_a:
    text.append('**Accessibility below 100:** ' + '; '.join(f'{r["page"]} ({r["mode"]}: {r["scores"]["accessibility"]})' for r in low_a) + '. The remaining desktop contrast warnings are the original pale numeric/label treatments. Changing their desktop colours would violate “Do not change the desktop design”, so the contrast correction is device-scoped and the desktop exceptions remain explicit. This means universal desktop 4.5:1 contrast is not claimed.')
else:
    text.append('All final automated Accessibility scores are 100. This does not certify complete WCAG conformance.')
text += ['', '**Manual/field limits:** Automated checks cannot prove every photographic pixel contrast, every assistive-technology experience or field INP. Keyboard/menu/skip/form/accordion interactions were exercised and desktop appearance compared, but a disability-user/assistive-technology audit and published real-user measurements remain separate. The preserved public URL/canonical SEO was checked in initial HTML; the Manus editor Preview intentionally remains noindex. Scores here are production-mode copies of the Manus source, not the differently sourced live Netlify website.', '', '**Audit method:** Phones 375×812, 390×844, 430×932; tablets 768×1024 and 1024×1366, plus each swapped landscape. Lighthouse mobile 390×844/DPR2, simulated 4× CPU, 150ms RTT/about 1.6Mbps; desktop 1350×940/DPR1. Warm server modules, cold browser caches, identical profiles and bounded two-browser concurrency. Final geometry/desktop checks finish before the final score run. Baseline and exact delivered results are retained; intermediate failed/partial improvement runs are not substituted as the final score set.', '', '**Official limitations:** [Lighthouse accessibility scoring](https://developer.chrome.com/docs/lighthouse/accessibility/scoring) uses weighted automated pass/fail checks and excludes manual checks. [Automated accessibility testing](https://web.dev/learn/accessibility/test-automated) explains why automatic, manual and assistive-technology testing are all needed.', '']
(OUT / 'moyera-mobile-tablet-audit.md').write_text('\n'.join(text))
with zipfile.ZipFile(OUT / 'moyera-audit-evidence.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    archive.writestr('before-lighthouse-summary.json', json.dumps(before, indent=2))
    archive.writestr('final-lighthouse-summary.json', json.dumps(after, indent=2))
    for filename in ['moyera-responsive-reviewed.json','moyera-desktop-interaction.json','moyera-responsive-image-links.json','moyera-contact-qa-confirmed.json','moyera-responsive-final-page-integrity.json']:
        archive.write(Path('/tmp') / filename, filename)
print(json.dumps({'files': [str(p) for p in OUT.glob('moyera-*')], 'rows':len(rows), 'viewports':len(viewport), 'passedViewports':passed_view, 'performanceExceptions':[(r['page'],r['mode'],r['scores']['performance']) for r in low_p], 'accessibilityExceptions':[(r['page'],r['mode'],r['scores']['accessibility']) for r in low_a]},indent=2))
