#!/usr/bin/env python3
"""Use the camera-rendered JPEG inside RAW when full-size; preserve framing/colour and input."""
import argparse
import io
from pathlib import Path
import rawpy
from PIL import Image, ImageCms, ImageOps

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--max-side', type=int, default=1920)
    args = parser.parse_args()
    with rawpy.imread(str(args.input)) as raw:
        try:
            thumbnail = raw.extract_thumb()
            image = Image.open(io.BytesIO(thumbnail.data)) if thumbnail.format == rawpy.ThumbFormat.JPEG else Image.fromarray(thumbnail.data)
            image = ImageOps.exif_transpose(image)
            if max(image.size) < args.max_side:
                image = Image.fromarray(raw.postprocess(use_camera_wb=True, output_color=rawpy.ColorSpace.sRGB))
        except (rawpy.LibRawNoThumbnailError, rawpy.LibRawUnsupportedThumbnailError):
            image = Image.fromarray(raw.postprocess(use_camera_wb=True, output_color=rawpy.ColorSpace.sRGB))
        if image.info.get('icc_profile'):
            source_profile = ImageCms.ImageCmsProfile(io.BytesIO(image.info['icc_profile']))
            image = ImageCms.profileToProfile(image, source_profile, ImageCms.createProfile('sRGB'), outputMode='RGB')
        image = image.convert('RGB')
        original_size = image.size
        image.thumbnail((args.max_side, args.max_side), Image.Resampling.LANCZOS)
        # Explicitly empty metadata: camera/GPS/person identifiers are not published.
        image.info.clear()
        args.output.parent.mkdir(parents=True, exist_ok=True)
        image.save(args.output, format='WEBP', quality=91, method=6, exif=b'')
        print(f'Camera composition {original_size} -> {image.size}; metadata stripped; original untouched.')
