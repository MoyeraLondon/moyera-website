#!/usr/bin/env python3
"""Create descriptive photo aliases only; never rewrite originals or video assets.

Run from any directory: python3 scripts/prepare-site-images.py
Requires the existing Pillow installation. No network, package/config, deployment,
Git, generative changes, image display, or browser operations are performed.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import shutil
import struct
from pathlib import Path

from PIL import Image, ImageCms, ImageOps, __version__ as PILLOW_VERSION, features

ROOT = Path(__file__).resolve().parents[1]
UPLOAD = Path('/home/ubuntu/upload')
QUALITY = 80


def photo(role, suffix, source, alt, *, banner=False, decorative=False, aliases=(), redirects=(), note=''):
    return dict(role=role, basename='moyera-london-' + suffix, input=source,
                alt=alt, banner=banner, decorative=decorative,
                aliases=list(aliases), redirects=list(redirects), kind='photo', note=note)


def png(role, suffix, source, aliases=(), *, alt='MOYERA London', decorative=False, note=None):
    return dict(role=role, basename='moyera-london-' + suffix, input=source,
                alt=alt, banner=False, decorative=decorative,
                aliases=list(aliases), redirects=[], kind='png',
                note=note or 'Approved currently referenced logo; PNG copied byte-for-byte, including alpha and dimensions.')


def approved_leadership_lab_photo():
    # These are the owner-approved deliverables, not source material to re-encode.
    basename = 'moyera-london-project-implementation-change-adoption'
    prefix = '/images/' + basename
    spec = photo('leadership-lab', 'project-implementation-change-adoption',
                 prefix + '.webp',
                 'Colleagues collaborating at a whiteboard on project implementation and change adoption',
                 banner=True,
                 aliases=['programme-leadership-lab', 'project-implementation-change-adoption',
                          prefix + '-768.webp', prefix + '-768.jpg',
                          prefix + '-1280.webp', prefix + '-1280.jpg'],
                 note='Owner-approved implementation image and existing derivatives; use their bytes without re-encoding.')
    spec['approvedSize'] = [1920, 1280]
    spec['approvedVariants'] = [
        {'width': 768, 'webp': prefix + '-768.webp', 'jpg': prefix + '-768.jpg'},
        {'width': 1280, 'webp': prefix + '-1280.webp', 'jpg': prefix + '-1280.jpg'},
        {'width': 1920, 'webp': prefix + '.webp', 'jpg': prefix + '.jpg'},
    ]
    return spec


# Descriptions are taken from the supplied brief and existing source alt/provenance
# records, NOT from automated visual recognition. A role alias never invents a scene.
ASSETS = [
    photo('digital-leadership', 'digital-project-product-ai-leadership',
          '/manus-storage/pexels-mizunokozuki-12903168_fde2e3c5.webp',
          'Two professionals planning a digital project at a whiteboard',
          aliases=['programme-digital-leadership', str(UPLOAD / 'pexels-mizunokozuki-12903168.webp')]),
    photo('workflow-pilot', 'digital-workflow-pilot',
          '/manus-storage/pexels-n-voitkevich-7173047_53d08591.webp',
          'Professional mapping a workflow improvement on a glass wall',
          aliases=['programme-workflow-pilot', str(UPLOAD / 'pexels-n-voitkevich-7173047.webp')]),
    approved_leadership_lab_photo(),
    photo('legacy-ai-digital-leadership-lab', 'ai-digital-leadership-lab',
          '/manus-storage/pexels-ninthgrid-2149521550-30688593-clean-crop_da6db571.webp',
          'Leaders discussing AI and digital strategy in a small group',
          aliases=['/brand/pexels-ninthgrid-2149521550-30688593-clean-crop.webp'],
          note='Use the approved existing cleaned 1932×1449 crop, not the uncleaned upload; no new crop or retouching.'),
    photo('ai-governance-review', 'ai-governance-readiness-review',
          '/manus-storage/pexels-mikhail-nilov-9304671_00036e2e.webp',
          'Colleagues reviewing AI governance findings on a tablet',
          aliases=['programme-ai-governance-review', str(UPLOAD / 'pexels-mikhail-nilov-9304671.webp')]),
    photo('services', 'consulting-and-training-services',
          '/manus-storage/pexels-canvastudio-3194521_d5eff4ed.webp',
          'Team working together on laptops around a table', banner=True,
          aliases=['services-page-hero', str(UPLOAD / 'pexels-canvastudio-3194521.webp')]),
    photo('delivery', 'how-delivery-works',
          '/manus-storage/moyera-delivery-conversation-bw_f5c0e07a.webp',
          'Consultant in conversation with a client',
          aliases=['how-delivery-works', str(UPLOAD / 'moyera-delivery-conversation-bw.webp')]),
    photo('training-development', 'training-and-development',
          '/manus-storage/pexels-yankrukov-7794078_fae072cc.webp',
          'Facilitator leading a training workshop at a flipchart',
          aliases=['training', str(UPLOAD / 'pexels-yankrukov-7794078.webp')]),
    photo('digital-transformation', 'digital-transformation-implementation',
          '/manus-storage/pexels-yankrukov-7794078_fae072cc.webp',
          'Facilitator leading a training workshop at a flipchart',
          aliases=['digital', 'digital-transformation-implementation'],
          note='Intentional second filename for the SAME approved workshop. Sticky-note photograph was not supplied; no sticky-note alt or generative substitution.'),
    photo('ai-strategy-governance', 'ai-strategy-governance',
          '/manus-storage/pexels-theo-decker-5955023_2be6b62a.webp',
          'Two colleagues reviewing an AI strategy document',
          aliases=['ai', str(UPLOAD / 'pexels-theo-decker-5955023.webp')]),
    photo('about', 'about',
          '/manus-storage/pexels-thatguy-65-21692974-15500150_730d5ce3.webp',
          'Two colleagues in conversation', banner=True,
          aliases=['about-page-hero', str(UPLOAD / 'pexels-thatguy-65-21692974-15500150.webp')]),
    photo('mission', 'mission',
          '/manus-storage/diego-ph-fIq0tET6llw-unsplash_47c18f7d.webp',
          'Hand holding a lightbulb, representing new ideas',
          aliases=[str(UPLOAD / 'diego-ph-fIq0tET6llw-unsplash.webp')]),
    photo('vision', 'vision',
          '/manus-storage/ben-white-gEKMstKfZ6w-unsplash_8170586f.webp',
          'Person carrying a globe, representing organisations everywhere',
          aliases=[str(UPLOAD / 'ben-white-gEKMstKfZ6w-unsplash.webp')]),
    photo('insights', 'insights', str(UPLOAD / 'pexels-sora-shimazaki-5668762.webp'),
          'Consultant explaining a chart on a whiteboard to colleagues', banner=True,
          aliases=['insights-page-hero'],
          redirects=['/manus-storage/pexels-cottonbro-6334779_4966d113.webp', str(UPLOAD / 'pexels-cottonbro-6334779.webp')],
          note='Explicit approved replacement: old Insights source keys redirect to the new Sora Shimazaki upload; old file is retained untouched.'),
    photo('insights-ai-governance', 'insights-ai-governance', str(UPLOAD / 'pexels-sora-shimazaki-5668762.webp'),
          'Consultant explaining a chart on a whiteboard to colleagues',
          aliases=['article-ai-governance'],
          note='Reuse the supplied high-resolution whiteboard photograph shown in the approved Insights PDF, with an article-sized maximum width of 1600.'),
    photo('insights-change-adoption', 'insights-change-adoption', '/images/sources/moyera-london-insights-change-adoption-source.png',
          'Professional arranging sticky notes on a wall during change planning',
          aliases=['article-change-adoption'],
          note='Photo region extracted losslessly from the supplied Insightspageredesign.pdf by prepare-insights-photo.py; no placeholder article text or other card content is included.'),
    photo('founder', 'stephane-forbes-founder', str(UPLOAD / 'ChatGPTImageNov17,2026at02_01_51PM.png'),
          'Stéphane Forbes, founder of MOYERA London, presenting on AI',
          aliases=['stephane-forbes-founder'],
          redirects=['/manus-storage/stephane-speaking-final-bw_36e9ebb5.jpg', str(UPLOAD / 'stephane-speaking-final-bw.jpg')],
          note='Explicit approved replacement: the new colour PNG is the input. Keep colour in output bytes and apply grayscale only in page CSS. Previous portrait keys redirect to this new upload; old file retained.'),
    photo('marble', 'marble-texture',
          '/manus-storage/pexels-didsss-6404196_85041911.webp', '',
          banner=True, decorative=True,
          aliases=['contact', 'contact-page-hero', 'marble-texture', str(UPLOAD / 'pexels-didsss-6404196.webp')]),
    photo('brushstroke', 'brushstroke-texture',
          '/manus-storage/pexels-mrish_marina_alekseevna-20195869-7057418_12e05ae2.webp', '',
          decorative=True,
          aliases=['brushstroke-texture', str(UPLOAD / 'pexels-mrish_marina_alekseevna-20195869-7057418.webp')]),
    photo('shell', 'shell',
          '/manus-storage/async-images/TxGXV2Gz7FFtPFtPMR5PHu/image-1.webp', '',
          decorative=True, aliases=['shellImage'],
          note='Existing AI-generated conceptual artwork, retained without regeneration. Current request treats shell as decorative even in legacy portfolio uses.'),
    photo('fabric', 'conceptual-fabric-study',
          '/manus-storage/async-images/TxGXV2Gz7FFtPFtPMR5PHu/image-2.webp',
          'Conceptual ivory fabric sculpture against a plum architectural background',
          aliases=['studiosImage', 'drape'],
          note='Existing AI-generated conceptual artwork; description from ProjectVisual metadata, no new generation.'),
    photo('advisory-context', 'professional-team-discussion',
          '/manus-storage/consultation-v2_2f417dab.webp',
          'Illustrative stock photograph of a diverse professional group, including Black professionals, discussing ideas around a conference table.',
          aliases=['/images/stock/consultation-v2.webp'],
          note='Description from content/site.json. Use only for ordinary editorial stills; do not alter MotionMedia or its fallback/poster sources.'),
    photo('creative-process', 'outdoor-shoot-preparation',
          '/manus-storage/moyera-studios-creative-process-v3_eaa09835.webp',
          'Behind-the-scenes creative process: a person adjusting another person’s white head wrap during an outdoor shoot.',
          aliases=['/images/moyera-studios-creative-process-v3.webp'],
          note='Owner-supplied existing camera-rendered derivative; description from content/site.json.'),
    photo('experience-existing', 'creative-process-photograph', '/images/experience-existing.webp',
          'Owner-supplied creative process photograph.',
          note='Bounded description from existing gallery alt; do not invent a more specific subject.'),
    photo('experience-moyera', 'seaside-creative-collaboration', '/images/experience-moyera.webp',
          'Two people creating together outdoors by the sea.',
          note='Description from existing gallery alt.'),
    photo('experience-landscape', 'outdoor-patterned-wrap-portrait', '/images/experience-landscape.webp',
          'A child wearing a patterned wrap outdoors in bright light.',
          note='Description from existing gallery alt, not inferred from the misleading landscape basename.'),
    png('logo', 'logo', '/brand/moyera-boxed-supplied-transparent.png',
        aliases=['logo-purple', 'logo-plum', '/brand/moyera-boxed-plum-transparent.png']),
    png('logo-lilac', 'logo-lilac', '/brand/moyera-boxed-supplied-lilac-transparent.png'),
    png('logo-white', 'logo-white', '/brand/moyera-boxed-supplied-white-transparent.png',
        aliases=['/brand/moyera-boxed-white-transparent.png']),
]

# Exact current MethodIcon source mappings. These small, transparent artworks are
# lossless PNG exceptions, not photographs; their adjacent method labels name them.
METHOD_ICON_SOURCES = {
    'listen': {'purple': 'afe22b27', 'white': 'a37a4ef4'},
    'align': {'purple': 'ce0c2a7d', 'white': '55d8c0c1'},
    'build': {'purple': 'd2044a03', 'white': '129fe4e2'},
    'prove': {'purple': 'e01416bb', 'white': '2fbdc972'},
    'sustain': {'purple': '9cd11d4f', 'white': 'b7efba9d'},
}
for step, tones in METHOD_ICON_SOURCES.items():
    for tone, token in tones.items():
        suffix = f'method-{step}-{tone}'
        ASSETS.append(png(suffix, suffix, f'/manus-storage/{suffix}_{token}.png',
                          aliases=[f'/brand/method/{suffix}.png'], alt='', decorative=True,
                          note='Exact current MethodIcon artwork; PNG copied byte-for-byte, including 125×125 geometry and original alpha. Empty alt/aria-hidden matches the existing adjacent method label.'))


def input_path(source):
    if source.startswith('/home/'):
        return Path(source)
    return ROOT / 'public' / source.lstrip('/')


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def approved_variants(spec):
    """Validate the supplied WebP/JPEG pairs and return their paths and geometry."""
    variants = []
    for variant in spec['approvedVariants']:
        paths = {ext: input_path(variant[ext]) for ext in ('webp', 'jpg')}
        dimensions = []
        for ext, path in paths.items():
            with Image.open(path) as image:
                image.load()
                if image.format != {'webp': 'WEBP', 'jpg': 'JPEG'}[ext]:
                    raise ValueError(f'{path}: unexpected image format {image.format}')
                dimensions.append(image.size)
        if dimensions[0] != dimensions[1] or dimensions[0][0] != variant['width']:
            raise ValueError(f'Approved implementation derivative geometry differs: {paths}')
        variants.append((variant['width'], dimensions[0][1], paths))
    full_width, full_height, full_paths = variants[-1]
    if full_paths['webp'] != input_path(spec['input']):
        raise ValueError('Approved implementation input must be the full-width WebP')
    if [full_width, full_height] != spec['approvedSize']:
        raise ValueError(f"Approved implementation image must be {spec['approvedSize'][0]}×{spec['approvedSize'][1]}")
    output_base = ROOT / 'public/images' / spec['basename']
    if full_paths['webp'] != output_base.with_suffix('.webp') or full_paths['jpg'] != output_base.with_suffix('.jpg'):
        raise ValueError('Approved full-size derivatives must match the output basename')
    for width, height, paths in variants:
        if height != max(1, round(full_height * width / full_width)):
            raise ValueError(f'Approved implementation aspect ratio differs: {paths}')
    return variants


def validate_spec():
    names, roles = set(), set()
    for spec in ASSETS:
        name = spec['basename']
        if not re.fullmatch(r'moyera-london-[a-z0-9]+(?:-[a-z0-9]+)*', name):
            raise ValueError(f'Unsafe basename: {name}')
        if name in names:
            raise ValueError(f'Duplicate basename: {name}')
        names.add(name)
        if spec['role'] in roles:
            raise ValueError(f"Duplicate role: {spec['role']}")
        roles.add(spec['role'])
        if not input_path(spec['input']).is_file():
            raise FileNotFoundError(input_path(spec['input']))
        if spec.get('approvedVariants'):
            approved_variants(spec)
    if not features.check('webp'):
        raise RuntimeError('Installed Pillow lacks WebP support; no package changes are made.')


def colour_image(image):
    """Preserve composition/colour, normalize orientation, never flatten real alpha."""
    result = ImageOps.exif_transpose(image)
    if 'A' in result.getbands() and result.getchannel('A').getextrema()[0] < 255:
        raise ValueError('Unexpected transparent photo: refusing destructive JPEG flattening.')
    icc = result.info.get('icc_profile')
    if icc:
        src_profile = ImageCms.ImageCmsProfile(io.BytesIO(icc))
        target = ImageCms.createProfile('sRGB')
        result = ImageCms.profileToProfile(result, src_profile, target, outputMode='RGB')
        profile_data = bytearray(ImageCms.ImageCmsProfile(target).tobytes())
        # LittleCMS inserts a wall-clock creation time in the ICC header. A fixed
        # metadata date avoids byte drift on reruns; colour transform is unchanged.
        profile_data[24:36] = struct.pack('>6H', 2000, 1, 1, 0, 0, 0)
        profile = bytes(profile_data)
    else:
        result = result.convert('RGB')
        profile = None
    return result, profile


def transform(spec):
    original = input_path(spec['input'])
    source_hash = digest(original)
    output_base = ROOT / 'public/images' / spec['basename']
    if spec.get('approvedVariants'):
        width, height, paths = approved_variants(spec)[-1]
        with Image.open(original) as image:
            source_format, source_mode = image.format, image.mode
            source_dimensions = list(image.size)
        return dict(role=spec['role'], webp='/images/' + paths['webp'].name,
                    jpeg='/images/' + paths['jpg'].name, png=None,
                    width=width, height=height, alt=spec['alt'], decorative=spec['decorative'],
                    kind=spec['kind'], originalSources=[spec['input']],
                    aliases=spec['aliases'], replacementSources=spec['redirects'],
                    sourceFile=str(original.relative_to(ROOT)) if original.is_relative_to(ROOT) else str(original),
                    sourceSha256=source_hash, sourceFormat=source_format, sourceMode=source_mode,
                    sourceWidth=source_dimensions[0], sourceHeight=source_dimensions[1],
                    banner=spec['banner'], quality=None,
                    outputs={p.name: {'bytes': p.stat().st_size, 'sha256': digest(p)} for p in paths.values()},
                    note=spec['note'])
    with Image.open(original) as image:
        image.load()
        source_format, source_mode = image.format, image.mode
        source_dimensions = list(image.size)
        if spec['kind'] == 'png':
            if source_format != 'PNG':
                raise ValueError(f'{original}: not PNG; refusing extension-only rename')
            output = output_base.with_suffix('.png')
            shutil.copyfile(original, output)
            if digest(output) != source_hash:
                raise AssertionError(f'PNG byte-copy mismatch: {output}')
            width, height = image.size
            webp, jpeg, png_path = None, None, '/images/' + output.name
            output_paths = [output]
        else:
            result, icc = colour_image(image)
            max_width = 2400 if spec['banner'] else 1600
            if result.width > max_width:
                height = max(1, round(result.height * max_width / result.width))
                result = result.resize((max_width, height), Image.Resampling.LANCZOS)
            width, height = result.size
            webp_output, jpeg_output = output_base.with_suffix('.webp'), output_base.with_suffix('.jpg')
            kwargs = {'icc_profile': icc} if icc else {}
            result.save(webp_output, format='WEBP', quality=QUALITY, method=6, **kwargs)
            result.save(jpeg_output, format='JPEG', quality=QUALITY, optimize=True,
                        progressive=True, subsampling=2, **kwargs)
            webp, jpeg, png_path = '/images/' + webp_output.name, '/images/' + jpeg_output.name, None
            output_paths = [webp_output, jpeg_output]
    # Verify format bytes, complete decode, dimensions and unchanged originals,
    # without any image display. Re-check EXIF orientation is not baked twice.
    for output in output_paths:
        with Image.open(output) as check:
            check.load()
            expected_format = {'webp': 'WEBP', 'jpg': 'JPEG', 'png': 'PNG'}[output.suffix[1:]]
            assert check.format == expected_format, (output, check.format)
            assert check.size == (width, height), (output, check.size)
    assert digest(original) == source_hash, f'Original changed: {original}'
    return dict(role=spec['role'], webp=webp, jpeg=jpeg, png=png_path,
                width=width, height=height, alt=spec['alt'], decorative=spec['decorative'],
                kind=spec['kind'], originalSources=[spec['input']],
                aliases=spec['aliases'], replacementSources=spec['redirects'],
                sourceFile=str(original.relative_to(ROOT)) if original.is_relative_to(ROOT) else str(original),
                sourceSha256=source_hash, sourceFormat=source_format, sourceMode=source_mode,
                sourceWidth=source_dimensions[0], sourceHeight=source_dimensions[1],
                banner=spec['banner'], quality=None if spec['kind'] == 'png' else QUALITY,
                outputs={p.name: {'bytes': p.stat().st_size, 'sha256': digest(p)} for p in output_paths},
                note=spec['note'])


TS_HEADER = '''// Generated by scripts/prepare-site-images.py; update asset specifications there.
// Original files and video/poster assets are never overwritten by this pipeline.
export interface SiteImageAsset {
  readonly role: string;
  readonly webp: string | null;
  readonly jpeg: string | null;
  readonly png: string | null;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly decorative: boolean;
  readonly kind: "photo" | "png";
  readonly originalSources: readonly string[];
  readonly aliases: readonly string[];
  /** Approved source replacements, not byte-equivalent original aliases. */
  readonly replacementSources: readonly string[];
  readonly sourceFile: string;
  readonly sourceSha256: string;
  readonly sourceFormat: string;
  readonly sourceMode: string;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly banner: boolean;
  readonly quality: number | null;
  readonly outputs: Readonly<Record<string, { readonly bytes: number; readonly sha256: string }>>;
  readonly note: string;
}

'''
TS_FOOTER = ''';

export type SiteImageRole = typeof SITE_IMAGE_DATA[number]["role"];
/** Public entries use a stable metadata interface, including indexable outputs. */
export const SITE_IMAGE_ASSETS: readonly SiteImageAsset[] = SITE_IMAGE_DATA;
const byRole = Object.create(null) as Record<SiteImageRole, SiteImageAsset>;
for (const asset of SITE_IMAGE_DATA) byRole[asset.role] = asset;
export const SITE_IMAGES_BY_ROLE: Readonly<Record<SiteImageRole, SiteImageAsset>> =
  Object.freeze(byRole);

// Earlier entries own a duplicate ORIGINAL source key. The shared workshop defaults
// to Training; imageRole="digital-transformation" selects its distinct filename.
const lookup: Record<string, SiteImageAsset> = Object.create(null);
for (const asset of SITE_IMAGE_ASSETS) {
  const keys = [asset.role, ...asset.originalSources, ...asset.aliases,
    ...asset.replacementSources, asset.webp, asset.jpeg, asset.png];
  for (const key of keys) {
    if (key && !Object.hasOwn(lookup, key)) lookup[key] = asset;
  }
}
export const SITE_IMAGE_MANIFEST: Readonly<Record<string, SiteImageAsset>> = Object.freeze(lookup);
/** Backwards-friendly short alias for integrations. */
export const SITE_IMAGES = SITE_IMAGE_MANIFEST;

export function getSiteImage(src?: string, imageRole?: string): SiteImageAsset | undefined {
  if (imageRole && Object.hasOwn(SITE_IMAGE_MANIFEST, imageRole)) return SITE_IMAGE_MANIFEST[imageRole];
  if (!src) return undefined;
  const key = src.split(/[?#]/, 1)[0];
  return Object.hasOwn(SITE_IMAGE_MANIFEST, key) ? SITE_IMAGE_MANIFEST[key] : undefined;
}

/** Decorative assets/logos/video posters are omitted from semantic page image entries. */
export const SITE_IMAGE_PAGE_ROLES: Readonly<Record<string, readonly SiteImageRole[]>> = {
  "/": ["digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review"],
  "/london": ["advisory-context"],
  "/services": ["services", "digital-leadership", "workflow-pilot", "leadership-lab", "ai-governance-review", "delivery"],
  "/approach": ["about", "mission", "vision", "founder"],
  "/about": ["about", "mission", "vision", "founder"],
  "/insights": ["insights", "insights-ai-governance", "insights-change-adoption"],
  "/london/insights": ["insights", "insights-ai-governance", "insights-change-adoption"],
  "/london/training-development": ["training-development"],
  "/london/digital-transformation": ["digital-transformation"],
  "/london/ai-strategy-governance": ["ai-strategy-governance"],
};

/** Returns real JPEG fallback URLs suitable for Next MetadataRoute.Sitemap images.
 * Call only for an existing canonical page that actually renders these images.
 * Preserve the sitemap's existing origin and route filtering; no env/config edits.
 */
export function siteImageSitemapUrls(path: string, origin: string): string[] {
  const roles = SITE_IMAGE_PAGE_ROLES[path] ?? [];
  return [...new Set(roles.map(role => SITE_IMAGES_BY_ROLE[role].jpeg)
    .filter((url): url is string => Boolean(url))
    .map(url => `${origin.replace(/\\/$/, "")}${url}`))];
}
'''

DOC_INTRO = '''# MOYERA London image SEO migration — preview only

## Scope and safety

Generated by `scripts/prepare-site-images.py` from the owner image brief, existing source/alt/provenance mappings, and the two article placements approved in `Insightspageredesign.pdf`. The conversion pipeline uses Pillow metadata, full format decoding and hashes only; it performs no network, visual generation, deployment, browser, API, GitHub, package, lockfile, environment or configuration actions. The separate `prepare-insights-photo.py` helper extracts only the approved sticky-note photograph region from the supplied PDF into a lossless PNG; the PDF and existing photo originals remain untouched. This is an additive migration, not deletion or extension-only renaming.

**Videos and posters remain outside this pipeline:** the later Home Method-animation replacement was separately authorized and uses its supplied bytes, not SiteImage conversion. Do not run a blanket img replacement over MotionMedia, favicons, social cards, inline SVG, unmapped raw icons or legacy logos. The ten currently referenced MethodIcon PNGs have explicit descriptive lossless aliases; their originals remain untouched.

## Reproduce and verify

From this project, run `python3 scripts/prepare-site-images.py`. The only outputs are `public/images/moyera-london-*`, generated `lib/site-images.ts`, and this documentation. Pillow must already be installed with WebP support. Optional `--check` compares every derivative format, dimensions and SHA-256 plus each original SHA-256 without writing. The script preflights all inputs before transforming; it never installs packages. The two new upload files must remain available for a rerun.

Photos are encoded as true WebP quality 80 and true progressive JPEG quality 80, not renamed WebP bytes. The owner-approved project-implementation image is an exception: its existing WebP and JPEG derivatives are verified and retained byte-for-byte rather than re-encoded. Banner widths are capped at 2400; other photo widths at 1600. The request specifies maximum **width**, not longest edge; narrow portraits can retain heights over 1600. No image is upscaled and aspect ratio is retained with Lanczos resampling when needed. EXIF orientation is normalized and ICC colours are converted to embedded sRGB when present. Private EXIF is omitted. Unexpected photo transparency is rejected instead of flattened. The founder retains original colour; grayscale is a renderer CSS concern. PNG logo aliases are exact byte copies, with original 2000×2000 alpha and no compression loss.

## Roles and exceptions

- Programmes use the four selected sources: whiteboard/window leadership, glass workflow, the approved implementation whiteboard for Leadership Lab, and governance tablet. The previous **cleaned crop** Lab photo is retained separately as `legacy-ai-digital-leadership-lab`; do not recrop it or use the uncleaned upload.
- Training and Digital Transformation intentionally share the existing workshop pixels. Digital has its requested descriptive filename, but its alt correctly says a facilitator leads a workshop at a flipchart. **No sticky-note photograph was supplied; do not use the fictional sticky-note alt.** The original workshop key defaults to Training. Pass `imageRole="digital-transformation"` (or `src="digital-transformation"`) for the digital filename.
- Insights uses the NEW `pexels-sora-shimazaki-5668762.webp` upload. Its previous cottonbro source key is an explicitly documented replacement redirect, not a claim that the old and new photos match.
- The featured AI-governance article reuses that whiteboard photo at a separate article-sized maximum width of 1600. The Change-adoption article uses only the sticky-note photo extracted from the supplied PDF. These are the two existing articles approved by the user; the PDF's extra dummy cards are not fabricated into articles. Grayscale is applied by the scoped Insights CSS.
- Founder uses the NEW colour `ChatGPTImageNov17,2026at02_01_51PM.png`. Previous speaker portrait source keys explicitly redirect to the new image. CSS alone must render grayscale and retain the approved crop/size; head, microphone and hand framing needs page-preview confirmation by the integrator.
- Logo selection comes from current Header → Brand → `BRAND_LOGOS` in `lib/brand.ts`, not older conflicting prose about an archived core/LONDON lockup. Use the currently visible supplied boxed PNG. No lettering, frame, suffix, geometry or colours are redrawn. Lilac/white aliases copy their currently referenced variants too. Unknown legacy logo paths intentionally stay raw.
- MethodIcon's five purple and five white PNGs use exact `moyera-london-method-{step}-{tone}.png` names, retain original 125×125 RGBA pixels byte-for-byte, and remain decorative with empty alt as in the existing component. Like transparent logos, these artworks have `webp=null`, `jpeg=null`, and a real `png` path; never manufacture opaque JPEG fallbacks.
- Marble, brushstroke and shell are decorative with `alt=""`. Fabric is a labelled pre-existing conceptual artwork, not a new photograph. Other descriptions are bounded by current source alt metadata; “experience-landscape” is correctly a patterned-wrap portrait, not an invented landscape.

## Integrate (main task owns existing files)

`SiteImage` is a React 19 img-compatible component: existing className/style, loading, decoding, dimensions, aria/data props, handlers and ref remain on the actual `<img>`. A known photo becomes `<picture class="site-image-picture"><source type="image/webp" ... /><img src="...jpg" ... /></picture>`. The JPEG fallback is a real JPEG. Its intrinsic dimensions override stale caller dimensions **only for mapped assets**. Known source metadata overrides incorrect legacy alt captions; an explicit `decorative` prop can request empty alt for a genuinely decorative use. Unknown images render a raw `<img>` preserving caller src/alt/dimensions/srcSet; no invented alt is added. An undefined src safely renders a raw img without a false URL or false alt.

Example below-fold: `<SiteImage src={scopePhoto.src} imageRole={service.slug} loading="lazy" />`. Banner: `<SiteImage src={photo.src} loading="eager" fetchPriority="high" />`. `priority` is a convenience flag that supplies eager/high only when those props are omitted. Explicit caller loading/fetchPriority wins. Default mapped-photo loading is lazy; **the component cannot infer page order**, so the first banner/image must receive eager from its parent. Logos default to normal eager loading. Leave all MotionMedia markup alone.

For new placements, use `SITE_IMAGES_BY_ROLE.insights.webp` / `SITE_IMAGES_BY_ROLE.founder.webp`, or semantic role aliases. Existing old founder/Insights keys also resolve to the replacements. Keep the replacement redirects documented if those old literals remain in source.

### CSS and accessibility integration

`SiteImage` imports `app/site-images.css`. The picture uses `display: contents`; img className and style are deliberately not moved to the wrapper. **Display contents affects layout boxes, not DOM parentage**, so original direct-child selectors still need attention. The new stylesheet supplies scoped wrapper-compatible bridges for the current banner, service-scope, programme, stock-story, Studios hero/panel and project-detail rules, including hover/reduced-motion and mobile variants. Main should eventually update selectors in their original files, for example `.service-scope-photo > img, .service-scope-photo > picture.site-image-picture > img` and `.programme-photo-card > .programme-photo, .programme-photo-card > picture.site-image-picture > .programme-photo`, preserving declaration values/media queries. Do not replace `> img` with `> picture` and expect object-fit/filter to target the photograph. Import this CSS after legacy overrides if needed.

PageHero, ProgrammePhotoCard and FlagshipProgrammeDetails currently put real photos inside `aria-hidden="true"` containers and supply empty alt. Remove the photo/container aria-hidden where the requested meaningful alt should be exposed; otherwise a correct alt is still hidden from assistive technology. Keep decorative textures, shell and redundant nav logo decorative. In Brand's labelled/decorative cases pass `decorative` explicitly rather than relying on empty alt to defeat known logo metadata.

The Insights replacement bridge resets the old enlarged cottonbro crop to a normal cover image with right-side focus, grayscale(1), and the existing 92%→60% #4E3554 overlay. Main may refine object-position after its own approved preview. The founder bridge uses grayscale only; no CSS or pipeline alters the colour original bytes. All other frame dimensions remain inherited from the existing page styles.

CSS background URLs are not automatically rewritten by a React component. Main should switch marble and brushstroke URLs in `inner-page-banners.css`, `our-values.css`, `consulting.css` and `brand-media-refinement.css` to descriptive outputs using JPEG fallback plus `image-set(url("...webp") type("image/webp"), url("...jpg") type("image/jpeg"))`, retaining current gradients and positioning. They remain decorative and do not belong in semantic image sitemap entries. The old core-logo CSS content URL in consulting.css is not the chosen Header source; if it is still visible, main should explicitly use the approved logo alias rather than changing its pixels.

### Sitemap handoff

`lib/site-images.ts` exports `SITE_IMAGE_PAGE_ROLES` and `siteImageSitemapUrls(path, origin)`, integrated by app/sitemap.ts without changing its origin or redirect filtering. Entries point to descriptive JPEG fallback files that exist locally and are owned only by pages actually rendering those photos. Insights owns its banner and both article photos; article detail pages do not display photos, so no false detail-page image entries are added. Optional archive routes belong in the map only if they actually render the photos. Video posters, decorative textures/shell and logos are excluded.

## Unknowns / deliberate exclusions

Technology Risk Advisory was retired during the main catalogue update. Its old Ron Lach source is retained untouched, but no role, descriptive output, alias, or image-sitemap route is generated for that retired service.

The unused `content/site.json` founder placeholder remains empty. `/images/stock/photography.webp`, `/images/stock/studio-lighting-v2.webp` and `/images/stock/technology.webp` are archived files without current component/content references and were not converted. The earlier cottonbro Insights image is retained but not exported as a second falsely identified Insights photo. Unused uploads, archived brand variants, app icon/social-card assets and unmapped raw icons are not guessed into photo roles. Current method PNG icons are lossless artwork, not photos. Video/poster files are not in this manifest. Licensing/identity have not been newly verified: supplied wording and previous provenance records are preserved, not expanded into claims of actual clients/staff.

## Generated asset inventory

The table records exact input and derivative dimensions. Original lookup keys are preserved in `originalSources`; intentional new-image redirects are separately recorded in `replacementSources`. Every original/new WebP/JPEG/PNG URL and each role/alias is a manifest lookup key. Original-source duplicates use the first entry; role aliases select the appropriate duplicate filename.

'''


def write_outputs(entries):
    generated = TS_HEADER + 'const SITE_IMAGE_DATA = ' + json.dumps(entries, ensure_ascii=False, indent=2) + ' as const satisfies readonly SiteImageAsset[]' + TS_FOOTER
    (ROOT / 'lib/site-images.ts').write_text(generated, encoding='utf-8')
    rows = ['| Role | Output basename | Derivative | Original | Alt / decorative |',
            '| --- | --- | --- | --- | --- |']
    provenance = ['\n## Exact provenance and integrity\n',
                  f'Encoder environment: Pillow `{PILLOW_VERSION}`, libwebp `{features.version("webp")}`, JPEG `{features.version("jpg")}`. Fixed encoder options are in the script; byte-for-byte reproducibility assumes the same Pillow/libwebp/libjpeg versions.\n']
    for spec, entry in zip(ASSETS, entries):
        rows.append(f'| `{entry["role"]}` | `{spec["basename"]}` | {entry["width"]}×{entry["height"]} | {entry["sourceWidth"]}×{entry["sourceHeight"]} | ' + ('`alt=""` (decorative)' if entry['decorative'] else entry['alt']) + ' |')
        provenance += [f'\n### {entry["role"]}\n', f'- Input: `{entry["sourceFile"]}`\n',
                       f'- Input SHA-256: `{entry["sourceSha256"]}`\n']
        for filename, metadata in entry['outputs'].items():
            provenance.append(f'- Output: `/images/{filename}` — {metadata["bytes"]} bytes; SHA-256 `{metadata["sha256"]}`\n')
        if entry['note']:
            provenance.append(f'- Provenance note: {entry["note"]}\n')
        if entry['replacementSources']:
            provenance.append('- Approved replacement redirect keys: ' + ', '.join(f'`{s}`' for s in entry['replacementSources']) + '\n')
    (ROOT / 'docs/image-seo-migration.md').write_text(DOC_INTRO + '\n'.join(rows) + '\n' + ''.join(provenance), encoding='utf-8')


def check_outputs():
    text = (ROOT / 'lib/site-images.ts').read_text(encoding='utf-8')
    payload = text.split('const SITE_IMAGE_DATA = ', 1)[1].split(' as const satisfies', 1)[0]
    entries = json.loads(payload)
    if len(entries) != len(ASSETS):
        raise AssertionError('Asset specification and manifest count differ; rerun generator.')
    count = 0
    for spec, entry in zip(ASSETS, entries):
        expected = dict(role=spec['role'], alt=spec['alt'], decorative=spec['decorative'],
                        kind=spec['kind'], originalSources=[spec['input']], aliases=spec['aliases'],
                        replacementSources=spec['redirects'], banner=spec['banner'], note=spec['note'])
        if any(entry.get(key) != value for key, value in expected.items()):
            raise AssertionError(f"Registry metadata differs from the input specification: {spec['role']}")
        original = input_path(spec['input'])
        assert digest(original) == entry['sourceSha256'], f'Original checksum differs: {original}'
        if spec.get('approvedVariants') and entry != transform(spec):
            raise AssertionError('Approved implementation image registry differs from the input specification.')
        for filename, metadata in entry['outputs'].items():
            output = ROOT / 'public/images' / filename
            assert output.stat().st_size == metadata['bytes'], output
            assert digest(output) == metadata['sha256'], output
            with Image.open(output) as image:
                image.load()
                expected = {'webp': 'WEBP', 'jpg': 'JPEG', 'png': 'PNG'}[output.suffix[1:]]
                assert image.format == expected and image.size == (entry['width'], entry['height']), output
                if entry['kind'] == 'png':
                    assert digest(output) == digest(original) and image.mode == entry['sourceMode']
                elif not spec.get('approvedVariants'):
                    assert image.width <= (2400 if entry['banner'] else 1600)
            count += 1
    print(f'PASS: {len(entries)} roles / {count} format-verified files; original hashes unchanged.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verify existing outputs and original hashes; no writes.')
    args = parser.parse_args()
    validate_spec()
    if args.check:
        check_outputs()
        return
    (ROOT / 'public/images').mkdir(parents=True, exist_ok=True)
    entries = []
    # Hash the explicitly exempt assets too, ensuring the pipeline does not touch them.
    protected = [ROOT / 'components/MotionMedia.tsx'] + list((ROOT / 'public/manus-storage').glob('*.mp4')) + list((ROOT / 'public/manus-storage').glob('*poster*'))
    protected_hashes = {path: digest(path) for path in protected}
    for spec in ASSETS:
        entry = transform(spec)
        entries.append(entry)
        print(f'Prepared {entry["role"]}: {entry["width"]}×{entry["height"]}', flush=True)
    write_outputs(entries)
    for path, before in protected_hashes.items():
        assert digest(path) == before, f'Protected video/poster/MotionMedia changed: {path}'
    check_outputs()


if __name__ == '__main__':
    main()
