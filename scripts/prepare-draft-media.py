#!/usr/bin/env python3
"""Draft-only additive AVIF delivery and lossless image-PDF preparation.
No package, config, environment, Git, network, browser, image-display or live writes.
Existing source pixels, fallback files and legacy aliases are retained.
"""
from __future__ import annotations
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import io
import json
import re
import runpy
import shutil
import struct
import zlib
from PIL import Image, ImageOps, features, __version__ as PILLOW_VERSION
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (NameObject, NumberObject, FloatObject, DictionaryObject,
                          ArrayObject, EncodedStreamObject, DecodedStreamObject)

ROOT = Path(__file__).resolve().parents[1]
UPLOAD = Path('/home/ubuntu/upload')
DEST = ROOT / 'public/images/optimized'
REPORT = ROOT / 'scripts/draft-media-inventory.json'
BASE = runpy.run_path(str(ROOT / 'scripts/prepare-site-images.py'))
FOUNDER_BASENAME = 'moyera-london-stephane-forbes-founder-hq'
FOUNDER_SOURCE = UPLOAD / 'MOYERA-Founder-Stephane-Forbes-HQ.jpg'
FOUNDER_ALT = 'Stephane Forbes, Co-founder of MOYERA London Consulting.'
REQUESTED_WIDTHS = [400, 800, 1200, 1600]
LEGACY_WIDTHS = [320, 480, 640, 768, 900, 1024, 1280, 1600, 2400]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def payload(path, marker):
    text = path.read_text()
    return json.loads(text.split(marker, 1)[1].split(' as const', 1)[0])


def url(asset, variant, ext):
    index = {'webp': 2, 'jpg': 3, 'png': 4, 'avif': 5}[ext]
    token = variant[index] if index < len(variant) else None
    return f'/images/optimized/{asset["basename"]}-{variant[0]}-{token}.{ext}' if token else None


def encode(frame, ext, icc=None, avif_quality=50):
    options = {'icc_profile': icc} if icc else {}
    if ext == 'avif':
        options.update(quality=avif_quality, speed=6, max_threads=2, subsampling='4:2:0')
    elif ext == 'webp':
        options.update(quality=80, method=6)
    elif ext == 'jpg':
        options.update(quality=80, optimize=True, progressive=True, subsampling=2)
    else:
        options.update(optimize=True, compress_level=9)
    buffer = io.BytesIO()
    frame.save(buffer, format={'avif': 'AVIF', 'webp': 'WEBP', 'jpg': 'JPEG', 'png': 'PNG'}[ext], **options)
    return buffer.getvalue()


def prepare_asset(task):
    asset, source, legacy = task
    asset = dict(asset)
    source_bytes = source.read_bytes()
    source_hash = sha(source_bytes)
    with Image.open(io.BytesIO(source_bytes)) as original:
        original.load()
        image, icc = BASE['colour_image'](original) if asset['kind'] == 'photo' else (ImageOps.exif_transpose(original), original.info.get('icc_profile'))
        limit = 1000 if asset['role'] == 'founder' else (2400 if asset['banner'] else 1600)
        if asset['kind'] == 'png':
            limit = asset['width']
        maximum = min(limit, image.width)
        old = {v[0]: list(v) + [None] * (6 - len(v)) for v in legacy}
        candidates = [] if asset['kind'] == 'png' else REQUESTED_WIDTHS + LEGACY_WIDTHS
        widths = sorted({w for w in [*old, *candidates, maximum] if w <= maximum})
        variants = []
        outputs = []
        for width in widths:
            height = max(1, round(image.height * width / image.width))
            frame = image if image.size == (width, height) else image.resize((width, height), Image.Resampling.LANCZOS)
            row = old.get(width, [width, height, None, None, None, None])
            assert row[1] == height, f'Unexpected ratio drift for {asset["role"]} at {width}'
            for ext in (['png'] if asset['kind'] == 'png' else ['avif', 'webp', 'jpg']):
                index = {'webp': 2, 'jpg': 3, 'png': 4, 'avif': 5}[ext]
                existing = url(asset, row, ext)
                if ext != 'avif' and existing and (ROOT / 'public' / existing.lstrip('/')).is_file():
                    target = ROOT / 'public' / existing.lstrip('/')
                    data = target.read_bytes()
                else:
                    # The detailed Services stock banner needs a lower AVIF
                    # quantizer to meet the <150KB delivery aim at native 2048.
                    avif_quality = 40 if asset['role'] == 'services' else 50
                    data = encode(frame, ext, icc, avif_quality)
                    row[index] = sha(data)[:12]
                    target = ROOT / 'public' / url(asset, row, ext).lstrip('/')
                    if not target.exists():
                        target.write_bytes(data)
                    else:
                        assert target.read_bytes() == data
                with Image.open(io.BytesIO(data)) as check:
                    check.load()
                    assert check.size == (width, height)
                    assert check.format == {'avif': 'AVIF', 'webp': 'WEBP', 'jpg': 'JPEG', 'png': 'PNG'}[ext]
                outputs.append({'url': '/' + str(target.relative_to(ROOT / 'public')), 'width': width, 'height': height,
                                'format': ext, 'bytes': len(data), 'sha256': sha(data)})
            variants.append(row)
        asset.update(width=maximum, height=variants[-1][1], variants=variants)
        assert sha(source.read_bytes()) == source_hash
        audit = {'role': asset['role'], 'basename': asset['basename'], 'sourceFile': str(source),
                 'sourceSha256': source_hash, 'sourceWidth': original.width, 'sourceHeight': original.height,
                 'maxWidth': limit, 'width': maximum, 'height': asset['height'],
                 'alt': asset['alt'], 'title': 'MOYERA London Consulting – ' + (asset['alt'] or decorative_label(asset['role'])),
                 'decorative': asset['decorative'], 'kind': asset['kind'], 'banner': asset['banner'],
                 'aliases': asset['aliases'], 'outputs': outputs}
    print(f'{asset["role"]}: {len(widths)} widths, {maximum}×{asset["height"]}, {len(outputs)} files', flush=True)
    return asset, audit


def decorative_label(role):
    if role == 'marble': return 'Decorative marble texture'
    if role == 'brushstroke': return 'Decorative brushstroke texture'
    if role == 'shell': return 'Decorative shell artwork'
    if role.startswith('method-'): return 'Decorative method icon'
    return 'Decorative artwork'


def brochure():
    """Copy the current four supplied PDFs byte-for-byte, never rebuild old brochure pages."""
    records = json.loads((ROOT / 'content/programme-brochures.json').read_text())
    for record in records.values():
        source = UPLOAD / record['filename']
        target = ROOT / 'public' / record['url'].lstrip('/')
        assert sha(source.read_bytes()) == record['sha256']
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(source.read_bytes())
        assert len(PdfReader(target).pages) == record['pages']
    result = dict(records['leadership-lab'])
    result['programmes'] = list(records.values())
    result['verification'] = 'Four owner-supplied PDFs copied byte-for-byte, SHA256 verified; no content, layout or PDF tagging modifications.'
    return result


def update_founder_site_manifest():
    path = ROOT / 'lib/site-images.ts'
    text = path.read_text()
    entries = payload(path, 'const SITE_IMAGE_DATA = ')
    for entry in entries:
        if entry['role'] != 'founder': continue
        original = dict(entry)
        outputs = {}
        with Image.open(FOUNDER_SOURCE) as supplied:
            image, icc = BASE['colour_image'](supplied)
            image = image.resize((1000, round(image.height * 1000 / image.width)), Image.Resampling.LANCZOS)
            for ext in ['jpg', 'webp', 'avif']:
                target = ROOT / 'public/images' / f'{FOUNDER_BASENAME}.{ext}'
                data = encode(image, ext, icc)
                target.write_bytes(data)
                outputs[target.name] = {'bytes': len(data), 'sha256': sha(data)}
        entry.update(webp=f'/images/{FOUNDER_BASENAME}.webp', jpeg=f'/images/{FOUNDER_BASENAME}.jpg',
                     width=1000, height=image.height, alt=FOUNDER_ALT,
                     originalSources=[str(FOUNDER_SOURCE)],
                     aliases=list(dict.fromkeys([*entry['aliases'], original['jpeg'], original['webp']])),
                     replacementSources=list(dict.fromkeys([*entry['replacementSources'], *original['originalSources']])),
                     sourceFile=str(FOUNDER_SOURCE), sourceSha256=sha(FOUNDER_SOURCE.read_bytes()),
                     sourceFormat='JPEG', sourceMode='RGB', sourceWidth=1536, sourceHeight=2048,
                     outputs=outputs, note='Owner-approved HQ JPG; full original 3:4 pixels retained, maximum width 1000, CSS-only black-and-white/frame crop. Legacy source aliases remain approved replacement keys; all prior files retained.')
    start = text.index('const SITE_IMAGE_DATA = ') + len('const SITE_IMAGE_DATA = ')
    end = text.index(' as const satisfies', start)
    path.write_text(text[:start] + json.dumps(entries, ensure_ascii=False, indent=2) + text[end:])
    # Protect all other fields and formatting by replacing only the founder image value.
    site = ROOT / 'content/site.json'
    old = site.read_text()
    before = json.loads(old)
    changed, count = re.subn(r'("founder"\s*:\s*\{[^}]*?"image"\s*:\s*)"[^"]*"',
                            lambda m: m[1] + json.dumps(f'/images/{FOUNDER_BASENAME}.jpg'), old, count=1)
    assert count == 1
    after = json.loads(changed)
    before['founder']['image'] = after['founder']['image']
    assert before == after
    site.write_text(changed)


def main():
    assert ROOT == Path('/home/ubuntu/moyera-draft-21-22'), 'This preparation is restricted to the isolated draft'
    assert features.check('avif') and features.check('webp')
    DEST.mkdir(parents=True, exist_ok=True)
    assert FOUNDER_SOURCE.is_file()
    assets = payload(ROOT / 'lib/image-delivery-data.ts', 'export const IMAGE_DELIVERY_ASSETS = ')
    specs = {s['role']: s for s in BASE['ASSETS']}
    poster_sources = {'home-hero-poster': '/manus-storage/moyera-london-hero-poster_05ee3f4f.jpg',
                      'london-hero-poster': '/manus-storage/london-advisory-african-team-poster-v4_e82359b0.webp'}
    tasks = []
    for asset in assets:
        if asset['role'].startswith('legal-'): continue
        legacy = asset['variants']
        if asset['role'] == 'founder':
            old_aliases = [url(asset, v, ext) for v in legacy for ext in ['jpg', 'webp', 'avif']]
            asset = dict(asset)
            asset.update(basename=FOUNDER_BASENAME, alt=FOUNDER_ALT,
                         aliases=list(dict.fromkeys([*asset['aliases'], *[a for a in old_aliases if a],
                              '/images/' + FOUNDER_BASENAME + '.jpg', '/images/' + FOUNDER_BASENAME + '.webp',
                              '/images/' + FOUNDER_BASENAME + '.avif', FOUNDER_SOURCE.name, str(FOUNDER_SOURCE),
                              str(UPLOAD / 'ChatGPTImageNov17,2026at02_01_51PM.png')])))
            source, legacy = FOUNDER_SOURCE, legacy if assets[[a['role'] for a in assets].index('founder')]['basename'] == FOUNDER_BASENAME else []
        else:
            source = BASE['input_path'](specs[asset['role']]['input'] if asset['role'] in specs else poster_sources[asset['role']])
        tasks.append((asset, source, legacy))
    pdf_asset = payload(ROOT / 'lib/pdf-insight-image-data.ts', 'export const PDF_INSIGHT_IMAGE = ')
    tasks.append((pdf_asset, ROOT / 'public/manus-storage/moyera-purple-portrait_9e44ab53.jpg', pdf_asset['variants']))
    legal_original = payload(ROOT / 'lib/legal-image-data.ts', 'export const LEGAL_IMAGES = ')
    for key, label, alt in [('privacy', 'privacy-policy', 'Close-up of a laptop keyboard, MOYERA London privacy policy'),
                            ('cookies', 'cookies-policy', 'Computer workstation in a server room, MOYERA London cookies policy')]:
        basename = f'moyera-london-{label}-hero'
        oldrows = legal_original[key]['variants']
        asset = dict(role=f'legal-{key}', basename=basename, alt=alt, decorative=False, kind='photo', banner=True,
                     aliases=list(dict.fromkeys([f'legal-{key}', *[row[ext] for row in oldrows for ext in ['jpg', 'webp']],
                                                f'/images/legal/{basename}.avif'])), width=1920, height=legal_original[key]['height'], variants=[])
        tasks.append((asset, UPLOAD / f'{basename}.jpg', []))
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(prepare_asset, tasks))
    general = [a for a, _ in results if a['role'] != pdf_asset['role']]
    header = '''// Generated by scripts/prepare-draft-media.py; legacy fallback hashes are preserved.
export type ImageVariant = readonly [width: number, height: number, webpHash: string | null, jpegHash: string | null, pngHash: string | null, avifHash?: string | null];
export interface ImageDeliveryAsset {
  readonly role: string;
  readonly basename: string;
  readonly alt: string;
  readonly decorative: boolean;
  readonly kind: "photo" | "png";
  readonly banner: boolean;
  readonly width: number;
  readonly height: number;
  readonly aliases: readonly string[];
  readonly variants: readonly ImageVariant[];
}
export const IMAGE_DELIVERY_ASSETS = [
'''
    rows = ',\n'.join('  ' + json.dumps(a, ensure_ascii=False, separators=(',', ':')) for a in general)
    (ROOT / 'lib/image-delivery-data.ts').write_text(header + rows + '\n] as const satisfies readonly ImageDeliveryAsset[];\n')
    updated_pdf = next(a for a, _ in results if a['role'] == pdf_asset['role'])
    (ROOT / 'lib/pdf-insight-image-data.ts').write_text('// Generated by scripts/prepare-draft-media.py.\nimport type { ImageDeliveryAsset } from "./image-delivery-data";\n\nexport const PDF_INSIGHT_IMAGE = ' + json.dumps(updated_pdf, ensure_ascii=False, indent=2) + ' as const satisfies ImageDeliveryAsset;\n')
    legal = {}
    for key in ['privacy', 'cookies']:
        asset = next(a for a, _ in results if a['role'] == 'legal-' + key)
        old = {v['width']: v for v in legal_original[key]['variants']}
        variants = []
        for row in asset['variants']:
            item = {'width': row[0], 'height': row[1]}
            for ext in ['avif', 'webp', 'jpg']:
                prior = old.get(row[0], {}).get(ext)
                retain = ext != 'avif' and prior and (ROOT / 'public' / prior.lstrip('/')).is_file()
                ref = prior if retain else url(asset, row, ext)
                item[ext] = ref
                item[ext + 'Bytes'] = (ROOT / 'public' / ref.lstrip('/')).stat().st_size
            variants.append(item)
        legal[key] = dict(width=asset['width'], height=asset['height'], alt=asset['alt'],
                          title='MOYERA London Consulting – ' + asset['alt'], role=asset['role'], variants=variants)
    (ROOT / 'lib/legal-image-data.ts').write_text('// Generated by scripts/prepare-draft-media.py; original fallback paths retained.\nexport const LEGAL_IMAGES = ' + json.dumps(legal, ensure_ascii=False, indent=2) + ' as const;\n')
    update_founder_site_manifest()
    record = dict(encoder='Pillow ' + PILLOW_VERSION, quality={'avif': 50, 'servicesBannerAvif': 40, 'webp': 80, 'jpg': 80},
                  requestedWidths=REQUESTED_WIDTHS, assets=[audit for _, audit in results], brochure=brochure(),
                  exceptions=['No genuinely equivalent approved SVG logo/icon exists in the draft; approved alpha PNGs retained.',
                              'Brochure is image-only: exact source pixels preserved; no verified transcript, OCR or PDF/UA claimed.',
                              'Font families/styles are design-protected; see draft-media-notes.md for audit and safe recommendations.'])
    record['summary'] = dict(roles=len(results), photoRoles=sum(a['kind'] == 'photo' for a, _ in results),
                            deliveredFiles=sum(len(a['outputs']) for a in record['assets']),
                            deliveredBytes=sum(o['bytes'] for a in record['assets'] for o in a['outputs']))
    REPORT.write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n')
    print('PASS:', json.dumps(record['summary']), 'brochure pages:', len(record['brochure']['pages']), flush=True)


if __name__ == '__main__':
    main()
