"""Crop the supplied Lab group inward to remove the left fridge sign.

Only geometric cropping is performed. An approved lettering-cleaned input may
be used; this utility never retouches people or creates image content.
Usage: python3 scripts/crop-leadership-lab.py INPUT OUTPUT.webp
"""
from pathlib import Path
import sys
from PIL import Image

source, destination = map(Path, sys.argv[1:3])
if source.resolve() == destination.resolve():
    raise ValueError("Keep the input photograph unchanged.")
with Image.open(source) as image:
    width, height = image.size
    left = round(width * 0.10)
    top = round(height * 0.02)
    crop_width = 4 * (min(round(width * 0.84), width - left) // 4)
    crop_height = crop_width // 4 * 3
    top = min(top, height - crop_height)
    box = (left, top, left + crop_width, top + crop_height)
    result = image.crop(box)
    destination.parent.mkdir(parents=True, exist_ok=True)
    result.save(destination, format="WEBP", lossless=True)
    print(f"Crop {box}: {result.width} × {result.height} -> {destination}")
