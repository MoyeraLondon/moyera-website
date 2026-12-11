"""Extract the owner's five Method icon silhouettes without redrawing them.

Input is the supplied 1458 x 660 reference. Common 125px crops preserve
original stroke pixels and edge coverage; only the requested ink colours
are changed. The source screenshot is never modified.
"""
from pathlib import Path
from PIL import Image
import numpy as np

SOURCE = Path('/home/ubuntu/upload/Screenshot2026-11-15at18.22.21.png')
DEST = Path(__file__).resolve().parents[1] / 'public' / 'brand' / 'method'
NAMES = ['listen', 'align', 'build', 'prove', 'sustain']
LEFTS = [73, 336, 599, 862, 1125]
TOP = 266
SIZE = 125
PURPLE = np.array([78, 53, 84], dtype=np.float64)

source = Image.open(SOURCE).convert('RGB')
assert source.size == (1458, 660), 'Reference dimensions changed; reverify crop coordinates.'
DEST.mkdir(parents=True, exist_ok=True)
for name, left in zip(NAMES, LEFTS):
    pixels = np.asarray(source.crop((left, TOP, left + SIZE, TOP + SIZE)), dtype=np.float64)
    # Antialiased source foreground against white; recover the original coverage
    # from the darkest colour in each exact crop, without vector tracing/redrawing.
    flat = pixels.reshape(-1, 3)
    colours, counts = np.unique(flat.astype(np.uint8), axis=0, return_counts=True)
    dark = np.all(colours < 180, axis=1)
    ink = colours[dark][np.argmax(counts[dark])].astype(np.float64)
    coverage = np.clip(np.mean((255.0 - pixels) / (255.0 - ink), axis=2), 0, 1)
    alpha = np.rint(coverage * 255).astype(np.uint8)
    for tone, rgb in [('purple', PURPLE), ('white', np.array([255, 255, 255]))]:
        rgba = np.zeros((SIZE, SIZE, 4), dtype=np.uint8)
        rgba[:, :, :3] = rgb.astype(np.uint8)
        rgba[:, :, 3] = alpha
        path = DEST / f'method-{name}-{tone}.png'
        Image.fromarray(rgba).save(path)
        print(path)
    assert alpha.any() and not alpha[0].any() and not alpha[-1].any(), name
