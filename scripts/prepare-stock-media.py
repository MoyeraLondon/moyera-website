"""Prepare the two licensed Pexels stock clips for silent web backgrounds."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import subprocess
import requests

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "media-work"
OUT = WORK / "web"
WORK.mkdir(exist_ok=True)
OUT.mkdir(exist_ok=True)
CLIPS = {
    "london": "https://videos.pexels.com/video-files/7140928/7140928-uhd_2560_1440_24fps.mp4",
    "studios": "https://videos.pexels.com/video-files/12991847/12991847-uhd_2560_1440_30fps.mp4",
}

def prepare(item):
    name, url = item
    original = WORK / f"{name}-original.mp4"
    if not original.exists():
        print(f"Downloading {name} licensed stock clip", flush=True)
        response = requests.get(url, timeout=60)
        response.raise_for_status()
        original.write_bytes(response.content)
    info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(original)], text=True))
    video = next(s for s in info["streams"] if s["codec_type"] == "video")
    print(name, "source", video["width"], video["height"], "seconds", info["format"]["duration"], flush=True)
    target = OUT / f"{name}-ambient.mp4"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(original), "-an", "-vf", "scale=1280:-2", "-c:v", "libx264", "-preset", "fast", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target)], check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "1", "-i", str(target), "-frames:v", "1", "-quality", "85", str(OUT / f"{name}-poster.webp")], check=True)
    print(name, "web clip bytes", target.stat().st_size, flush=True)

with ThreadPoolExecutor(max_workers=2) as pool:
    list(pool.map(prepare, CLIPS.items()))
print("Both stock clips and posters are ready for project-storage upload.", flush=True)
