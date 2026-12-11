#!/usr/bin/env python3
"""Extract the supplied Insights PDF's sticky-note photo without altering its pixels.

The PDF is a flattened 4320×5700 JPEG reference. Crop the known photo rectangle,
not text or placeholder cards, and save it losslessly for prepare-site-images.py.
No colour treatment is baked in here; the website applies its grayscale CSS.
"""
from pathlib import Path
import argparse
import subprocess
import tempfile
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_PDF = Path('/home/ubuntu/upload/Insightspageredesign.pdf')
OUTPUT = ROOT / 'public/images/sources/moyera-london-insights-change-adoption-source.png'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf', nargs='?', type=Path, default=DEFAULT_PDF)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='moyera-insights-') as tmp:
        prefix = Path(tmp) / 'page'
        subprocess.run(['pdfimages', '-png', str(args.pdf), str(prefix)], check=True)
        with Image.open(Path(tmp) / 'page-000.png') as page:
            if page.size != (4320, 5700):
                raise ValueError(f'Unexpected PDF raster size: {page.size}; photo crop needs review.')
            # Supplied reference coordinates at 1080px wide; each edge is inside the photo.
            x_scale, y_scale = page.width / 1080, page.height / 1425
            left, top, right, bottom = (90, 879, 371, 1054)
            crop = page.crop((round(left*x_scale), round(top*y_scale),
                              round(right*x_scale), round(bottom*y_scale)))
            OUTPUT.parent.mkdir(parents=True, exist_ok=True)
            crop.save(OUTPUT, format='PNG', optimize=True)
            print(f'{OUTPUT}: {crop.width}×{crop.height}; lossless photo-region extraction')


if __name__ == '__main__':
    main()
