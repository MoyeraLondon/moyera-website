#!/usr/bin/env python3
"""Verify draft media bytes/metadata and emit canonical-use inventory, no display."""
from pathlib import Path
import csv
import hashlib
import json
import re
import subprocess
from PIL import Image
from pypdf import PdfReader
ROOT = Path(__file__).resolve().parents[1]

def sha(data): return hashlib.sha256(data).hexdigest()

# Explicit current canonical component placements, not every archived upload.
PAGE_ROLES = {
    '/': ['home-hero-poster', 'digital-leadership', 'workflow-pilot', 'leadership-lab', 'ai-governance-review', 'marble'],
    '/what-we-do': ['services', 'digital-leadership', 'workflow-pilot', 'leadership-lab', 'ai-governance-review', 'delivery'],
    '/about': ['about', 'mission', 'vision', 'founder', 'marble'],
    '/our-story': ['founder'],
    '/insights': ['insights', 'insights-ai-value', 'insights-ai-governance', 'insights-change-adoption'],
    '/training-development': ['training-development', 'brushstroke'],
    '/digital-transformation-implementation': ['digital-transformation', 'brushstroke'],
    '/ai-strategy-governance': ['ai-strategy-governance', 'brushstroke'],
    '/privacy-policy': ['legal-privacy'],
    '/cookies': ['legal-cookies'],
    '/contact': ['marble'],
}
GLOBAL_ROLES = ['logo']
# Header/footer and the Home Method panel choose the actual tone, not all archived variants.
METHOD_ROLES = [f'method-{step}-purple' for step in ['listen', 'align', 'build', 'prove', 'sustain']]
PAGE_ROLES['/'] += METHOD_ROLES

def main():
    data = json.loads((ROOT / 'scripts/draft-media-inventory.json').read_text())
    checked = 0
    for asset in data['assets']:
        source = Path(asset['sourceFile'])
        assert sha(source.read_bytes()) == asset['sourceSha256'], source
        assert asset['width'] <= min(asset['maxWidth'], asset['sourceWidth'])
        assert re.fullmatch(r'moyera-london-[a-z0-9]+(?:-[a-z0-9]+)*', asset['basename'])
        if asset['decorative']: assert asset['alt'] == ''
        assert asset['title'].startswith('MOYERA London Consulting – ')
        outputs = asset['outputs']
        widths = sorted({o['width'] for o in outputs})
        if asset['kind'] == 'photo':
            assert all(w in widths for w in [400, 800, 1200, 1600] if w <= asset['width'])
            # Every card can select a candidate <=900; no original is enlarged.
            assert min(widths) <= min(900, asset['width'])
            for w in widths:
                assert {o['format'] for o in outputs if o['width'] == w} == {'avif', 'webp', 'jpg'}
        for output in outputs:
            target = ROOT / 'public' / output['url'].lstrip('/')
            b = target.read_bytes()
            assert len(b) == output['bytes'] and sha(b) == output['sha256']
            with Image.open(target) as im:
                im.load()
                assert im.size == (output['width'], output['height'])
                assert im.format == {'avif': 'AVIF', 'webp': 'WEBP', 'jpg': 'JPEG', 'png': 'PNG'}[output['format']]
                assert not im.getexif(), f'Private EXIF in delivered output {target}'
            checked += 1
    founder = next(a for a in data['assets'] if a['role'] == 'founder')
    assert (founder['sourceWidth'], founder['sourceHeight'], founder['width'], founder['height']) == (1536, 2048, 1000, 1333)
    assert founder['alt'] == 'Stephane Forbes, Co-founder of MOYERA London Consulting.'
    site = json.loads((ROOT / 'content/site.json').read_text())
    assert site['founder']['image'] == '/images/moyera-london-stephane-forbes-founder-hq.jpg'
    baseline = json.loads(subprocess.check_output(['git', 'show', 'HEAD:content/site.json'], cwd=ROOT))
    baseline['founder']['image'] = site['founder']['image']
    assert baseline == site, 'Protected content/site.json fields changed'
    modified_public = subprocess.check_output(['git', 'diff', '--name-only', '--', 'public/images', 'public/brand', 'public/brochures', 'public/fonts', 'public/manus-storage'], cwd=ROOT).decode().strip()
    allowed_removed = {'public/manus-storage/digital-project-product-ai-leadership_f9ac46ae.pdf', 'public/brochures/moyera-project-implementation-change-adoption-brochure.pdf', 'public/manus-storage/digital-workflow-pilot_0f9774cc.pdf', 'public/brochures/ai-digital-leadership-lab.pdf', 'public/brochures/digital-project-product-ai-leadership.pdf', 'public/manus-storage/ai-digital-leadership-lab_76ecb5d0.pdf', 'public/manus-storage/ai-governance-readiness-review_e78be69a.pdf', 'public/brochures/ai-governance-readiness-review.pdf', 'public/brochures/digital-workflow-pilot.pdf'}
    assert set(modified_public.splitlines()) <= allowed_removed, f'Unrelated pre-existing public files changed: {modified_public}'
    assert all(not (ROOT / name).exists() for name in allowed_removed)
    pdf = data['brochure']
    current = json.loads((ROOT / 'content/programme-brochures.json').read_text())
    assert len(current) == 4 and pdf['programmes'] == list(current.values())
    for record in current.values():
        path = ROOT / 'public' / record['url'].lstrip('/')
        source = Path('/home/ubuntu/upload') / record['filename']
        assert path.read_bytes() == source.read_bytes()
        assert sha(path.read_bytes()) == record['sha256']
        assert len(PdfReader(path).pages) == record['pages']
    # Article's exact canonical path is derived from its existing catalogue record.
    articles = json.loads((ROOT / 'content/articles.json').read_text())
    if isinstance(articles, dict): articles = articles.get('articles', [])
    for article in articles:
        if article.get('title', '').startswith("Everyone's using AI"):
            canonical = '/insights/everyones-using-ai-almost-nobody-can-prove-its-working'
            PAGE_ROLES[canonical] = ['insights-ai-value']
    # Current method icon renderer's selected tone is checked from source.
    method = (ROOT / 'components/ConsultingMethodSection.tsx').read_text()
    if 'white' in method:
        PAGE_ROLES['/'] = [r.replace('-purple', '-white') if r.startswith('method-') else r for r in PAGE_ROLES['/']]
    roles = {r for rows in PAGE_ROLES.values() for r in rows} | set(GLOBAL_ROLES)
    used = []
    for asset in data['assets']:
        if asset['role'] not in roles: continue
        pages = ['ALL canonical pages (header/footer)'] if asset['role'] in GLOBAL_ROLES else [p for p, rows in PAGE_ROLES.items() if asset['role'] in rows]
        used.append(dict(asset, canonicalPages=pages))
    # Sharing images/favicons are crawler/UI assets, not photographs; inventory
    # them separately from the page-image picture delivery layer.
    seo_text = (ROOT / 'lib/seo-assets.ts').read_text()
    seo_urls = sorted(set(re.findall(r'"(/images/seo/[^" ]+)"', seo_text)))
    seo_assets = []
    for ref in seo_urls:
        target = ROOT / 'public' / ref.lstrip('/')
        with Image.open(target) as im:
            seo_assets.append(dict(url=ref, width=im.width, height=im.height, bytes=target.stat().st_size,
                                   sha256=sha(target.read_bytes()), role='share' if 'share' in ref else 'favicon',
                                   alt='Metadata/favicon artwork — no HTML img alt/title attribute'))
    summary = dict(canonicalUsedRoles=len(used), registeredRoles=len(data['assets']), registeredFilesChecked=checked,
                   canonicalUsedDeliveryFiles=sum(len(a['outputs']) for a in used),
                   seoIconShareAssets=len(seo_assets), brochureBytes=sum(record['bytes'] for record in current.values()),
                   inventoryBasis='Current canonical component/source placements; runtime browser request confirmation belongs to parent. No archived business route/unused upload is counted.')
    result = dict(summary=summary, pages=PAGE_ROLES, images=used, seoAssets=seo_assets, brochure=pdf, exceptions=data['exceptions'])
    (ROOT / 'scripts/draft-used-image-inventory.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    with (ROOT / 'scripts/draft-used-image-inventory.csv').open('w', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['role', 'canonical_pages', 'basename', 'alt', 'title', 'decorative', 'width', 'height', 'formats', 'width_candidates', 'max_avif_bytes'])
        for a in used:
            avif = [o['bytes'] for o in a['outputs'] if o['format'] == 'avif']
            writer.writerow([a['role'], '; '.join(a['canonicalPages']), a['basename'], a['alt'], a['title'], a['decorative'],
                             a['width'], a['height'], '/'.join(sorted({o['format'] for o in a['outputs']})),
                             '/'.join(str(w) for w in sorted({o['width'] for o in a['outputs']})), max(avif) if avif else 'PNG exception'])
    print('PASS:', json.dumps(summary))

if __name__ == '__main__': main()
