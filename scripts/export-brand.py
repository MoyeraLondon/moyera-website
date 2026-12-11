#!/usr/bin/env python3
"""Export web assets from the owner's exact supplied mark, without redrawing/cropping it."""
from pathlib import Path
import json
import subprocess
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / 'public' / 'brand'
MASTER = BRAND / 'moyera-boxed-supplied-transparent.png'

def export_brand():
    original = Image.open(MASTER).convert('RGBA')
    alpha = original.getchannel('A')
    for tone, colour in [('white', '#FFFFFF'), ('lilac', '#E2D6E6')]:
        variation = Image.new('RGBA', original.size, colour)
        variation.putalpha(alpha)
        variation.save(BRAND / f'moyera-boxed-supplied-{tone}-transparent.png', optimize=True)
    for name, size in [('favicon-v5.png', 64), ('apple-touch-icon-v5.png', 180), ('avatar-v5.png', 512)]:
        canvas = Image.new('RGBA', original.size, '#FFFFFF')
        canvas.alpha_composite(original)
        canvas.resize((size, size), Image.Resampling.LANCZOS).save(BRAND / name, optimize=True)
    social = Image.new('RGB', (1200, 630), '#F0EAF5')
    logo = original.resize((560, 560), Image.Resampling.LANCZOS)
    social.paste(logo, ((1200-560)//2, (630-560)//2), logo)
    social.save(BRAND / 'social-card-v5.png', optimize=True)
    palette = {'White': '#FFFFFF', 'Dark purple': '#422B50', 'Plum': '#51405B', 'Shell purple': '#A68AAF', 'Pale lilac': '#C6B2CA', 'Pearl lavender': '#E2D6E6', 'Light lavender': '#F0EAF5', 'Soft lilac': '#E7DBEE'}
    for name in ['palette.json','shell-palette.json']:
        (BRAND / name).write_text(json.dumps(palette, indent=2) + '\n')
    subprocess.run(['python3', str(ROOT / 'scripts' / 'sync-routes.py')], cwd=ROOT, check=True)
    print('Exported supplied-identity variants, v5 icons/social image and the unchanged page-route set.')

if __name__ == '__main__':
    export_brand()
