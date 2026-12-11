#!/usr/bin/env python3
"""Re-encode sourced stock media; keep originals, complete still-image bounds and attribution."""
from pathlib import Path
import subprocess
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'media-work' / 'refresh'
OUT = ROOT / 'public' / 'images' / 'stock'

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for source, name in [('consultation-original.jpg', 'consultation-v2'), ('studios-original.jpeg', 'studio-lighting-v2')]:
        image = Image.open(WORK / source).convert('RGB')
        image.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
        image.save(OUT / f'{name}.webp', quality=87, method=6)
        print(name, image.size, flush=True)
    source = ROOT / 'media-work' / 'advisory' / 'source.mp4'
    video = WORK / 'london-advisory-v2.mp4'
    subprocess.run(['ffmpeg', '-y', '-i', str(source), '-an', '-vf', 'scale=1600:-2', '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(video)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    poster = WORK / 'london-advisory-poster-v2.webp'
    subprocess.run(['ffmpeg', '-y', '-ss', '2', '-i', str(video), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '85', str(poster)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print('Prepared advisory footage and matching poster', flush=True)
