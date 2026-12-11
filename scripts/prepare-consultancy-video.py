#!/usr/bin/env python3
"""Encode licensed Consultancy source footage and a real-frame poster without altering subjects."""
import argparse
import subprocess
from pathlib import Path

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output_dir', type=Path)
    parser.add_argument('--poster-time', default='2')
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    video = args.output_dir / 'london-advisory-male-led-v3.mp4'
    poster = args.output_dir / 'london-advisory-male-led-poster-v3.webp'
    subprocess.run(['ffmpeg', '-y', '-i', str(args.input), '-an', '-vf', "scale='min(1600,iw)':-2", '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(video)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    subprocess.run(['ffmpeg', '-y', '-ss', args.poster_time, '-i', str(video), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '85', str(poster)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(video, flush=True)
    print(poster, flush=True)
