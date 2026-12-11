#!/usr/bin/env python3
"""Encode the confirmed Pexels Consultancy clip and extract a faithful poster."""
import argparse
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("input", type=Path)
parser.add_argument("output_dir", type=Path)
parser.add_argument("--poster-time", default="2")
args = parser.parse_args()
args.output_dir.mkdir(parents=True, exist_ok=True)
video = args.output_dir / "london-advisory-african-team-v4.mp4"
poster = args.output_dir / "london-advisory-african-team-poster-v4.webp"
subprocess.run(["ffmpeg", "-y", "-i", str(args.input), "-an", "-vf", "scale='min(1600,iw)':-2", "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(video)], check=True)
subprocess.run(["ffmpeg", "-y", "-ss", args.poster_time, "-i", str(video), "-frames:v", "1", "-c:v", "libwebp", "-quality", "85", str(poster)], check=True)
print(video)
print(poster)
