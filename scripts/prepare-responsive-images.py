#!/usr/bin/env python3
"""Prepare responsive delivery from unchanged originals; never crop or overwrite them.
Photos: q80 WebP/progressive JPEG. Transparent artwork: lossless PNG.
The approved Leadership Lab whiteboard derivatives are used byte-for-byte,
including their 1920×1280 full size, without re-encoding.
Runtime data excludes provenance; full hashes remain in the private source audit.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import io
import json
import runpy
from PIL import Image, ImageOps, __version__ as PILLOW_VERSION

ROOT = Path(__file__).resolve().parents[1]
BASE = runpy.run_path(str(ROOT / "scripts/prepare-site-images.py"))
DEST = ROOT / "public/images/optimized"
QUALITY = 80


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def extra_spec(role: str, basename: str, source: str, alt: str, decorative: bool):
    return dict(role=role, basename=basename, input=source, alt=alt,
                decorative=decorative, kind="photo", banner=True,
                aliases=[], redirects=[])


def delivery_aliases(spec: dict):
    """Retain public source and role lookup keys without exposing local uploads."""
    extensions = ["png"] if spec["kind"] == "png" else ["jpg", "webp"]
    aliases = [spec["role"], spec["input"], *spec["aliases"], *spec["redirects"]]
    aliases.extend(f"/images/{spec['basename']}.{ext}" for ext in extensions)
    return list(dict.fromkeys(p for p in aliases if not p.startswith("/home/")))


def prepare_approved(spec: dict):
    """Publish the approved Lab variants exactly as supplied, without re-encoding."""
    approved = BASE["approved_variants"](spec)
    variants, outputs = [], {}
    source_hashes = {}
    for width, height, paths in approved:
        hashes = {}
        for extension, fmt in (("webp", "WEBP"), ("jpg", "JPEG")):
            source = paths[extension]
            encoded = source.read_bytes()
            content_hash = sha(encoded)
            source_hashes[source] = content_hash
            token = content_hash[:12]
            name = f"{spec['basename']}-{width}-{token}.{extension}"
            output = DEST / name
            if not output.exists() or output.read_bytes() != encoded:
                output.write_bytes(encoded)
            hashes[extension] = token
            outputs[name] = dict(width=width, height=height, format=fmt,
                                 bytes=len(encoded), sha256=content_hash)
        variants.append([width, height, hashes["webp"], hashes["jpg"], None])
    for source, expected in source_hashes.items():
        assert sha(source.read_bytes()) == expected, f"Approved derivative changed: {source}"
    source = BASE["input_path"](spec["input"])
    width, height, _ = approved[-1]
    delivery = dict(role=spec["role"], basename=spec["basename"], alt=spec["alt"],
                    decorative=spec["decorative"], kind=spec["kind"],
                    banner=spec["banner"], width=width, height=height,
                    aliases=delivery_aliases(spec), variants=variants)
    audit = dict(role=spec["role"], sourceFile=str(source), sourceSha256=source_hashes[source],
                 sourceWidth=width, sourceHeight=height, quality=None,
                 maxWidth=width, outputs=outputs)
    print(f"Responsive {spec['role']}: {len(variants)} approved widths, maximum {width}px", flush=True)
    return delivery, audit


def prepare(spec: dict):
    if spec.get("approvedVariants"):
        return prepare_approved(spec)
    source = BASE["input_path"](spec["input"])
    original_bytes = source.read_bytes()
    original_hash = sha(original_bytes)
    with Image.open(io.BytesIO(original_bytes)) as original:
        original.load()
        if spec["kind"] == "png":
            image = ImageOps.exif_transpose(original)
            if image.mode not in ("RGB", "RGBA", "L", "LA"):
                image = image.convert("RGBA" if "transparency" in image.info else "RGB")
            limit = 512 if spec["role"].startswith("logo") else original.width
            candidate_widths = [32, 64, 128, 256, 512]
            icc = original.info.get("icc_profile")
        else:
            image, icc = BASE["colour_image"](original)
            limit = 1000 if spec["role"] == "founder" else (2400 if spec["banner"] else 1600)
            candidate_widths = [320, 480, 640, 768, 900, 1024, 1280, 1600, 2400]
        full_width = min(limit, image.width)
        widths = sorted({w for w in candidate_widths if w <= full_width} | {full_width})
        variants, outputs = [], {}
        for width in widths:
            height = max(1, round(image.height * width / image.width))
            resized = image if image.size == (width, height) else image.resize(
                (width, height), Image.Resampling.LANCZOS)
            hashes = {"webp": None, "jpg": None, "png": None}
            formats = [("png", "PNG")] if spec["kind"] == "png" else [("webp", "WEBP"), ("jpg", "JPEG")]
            for extension, fmt in formats:
                buffer = io.BytesIO()
                options = {"icc_profile": icc} if icc else {}
                if fmt == "WEBP":
                    options.update(quality=QUALITY, method=6)
                elif fmt == "JPEG":
                    options.update(quality=QUALITY, optimize=True, progressive=True, subsampling=2)
                else:
                    options.update(optimize=True, compress_level=9)
                resized.save(buffer, format=fmt, **options)
                encoded = buffer.getvalue()
                content_hash = sha(encoded)
                token = content_hash[:12]
                name = f"{spec['basename']}-{width}-{token}.{extension}"
                output = DEST / name
                if not output.exists() or output.read_bytes() != encoded:
                    output.write_bytes(encoded)
                with Image.open(io.BytesIO(encoded)) as check:
                    check.load()
                    assert check.format == fmt and check.size == (width, height)
                hashes[extension] = token
                outputs[name] = dict(width=width, height=height, format=fmt,
                                     bytes=len(encoded), sha256=content_hash)
            variants.append([width, height, hashes["webp"], hashes["jpg"], hashes["png"]])
        assert sha(source.read_bytes()) == original_hash, f"Original changed: {source}"
        delivery = dict(role=spec["role"], basename=spec["basename"], alt=spec["alt"],
                        decorative=spec["decorative"], kind=spec["kind"],
                        banner=spec["banner"], width=full_width,
                        height=variants[-1][1], aliases=delivery_aliases(spec), variants=variants)
        audit = dict(role=spec["role"], sourceFile=str(source), sourceSha256=original_hash,
                     sourceWidth=original.width, sourceHeight=original.height,
                     quality=None if spec["kind"] == "png" else QUALITY,
                     maxWidth=limit, outputs=outputs)
        print(f"Responsive {spec['role']}: {len(widths)} widths, maximum {full_width}px", flush=True)
        return delivery, audit


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    specs = [dict(spec) for spec in BASE["ASSETS"]]
    specs += [
        extra_spec("home-hero-poster", "moyera-london-home-hero-poster",
                   "/manus-storage/moyera-london-hero-poster_05ee3f4f.jpg",
                   "MOYERA Method animation: Listen, Align, Build, Prove, Sustain", False),
        extra_spec("london-hero-poster", "moyera-london-london-advisory-hero-poster",
                   "/manus-storage/london-advisory-african-team-poster-v4_e82359b0.webp", "", True),
    ]
    for spec in specs:
        if spec.get("approvedVariants"):
            BASE["approved_variants"](spec)
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(prepare, specs))
    data = [result[0] for result in results]
    header = '''// Generated by scripts/prepare-responsive-images.py. No provenance in browser data.
export type ImageVariant = readonly [width: number, height: number, webpHash: string | null, jpegHash: string | null, pngHash: string | null];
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
    rows = ",\n".join("  " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in data)
    (ROOT / "lib/image-delivery-data.ts").write_text(header + rows + "\n] as const satisfies readonly ImageDeliveryAsset[];\n")
    audit = dict(encoder=f"Pillow {PILLOW_VERSION}", quality=QUALITY,
                 assets=[result[1] for result in results])
    (ROOT / "docs/responsive-image-manifest.json").write_text(json.dumps(audit, indent=2, ensure_ascii=False) + "\n")
    outputs = sum(len(result[1]["outputs"]) for result in results)
    print(f"PASS: {len(data)} roles / {outputs} validated responsive outputs; originals unchanged.", flush=True)


if __name__ == "__main__":
    main()
