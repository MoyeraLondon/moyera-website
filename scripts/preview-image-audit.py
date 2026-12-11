#!/usr/bin/env python3
"""Read-only audit of generated images, Preview HTML and the actual sitemap."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen
import hashlib
import json
import os
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
source = (ROOT / "lib/site-images.ts").read_text()
start = source.index("[", source.index("const SITE_IMAGE_DATA ="))
assets = json.JSONDecoder().raw_decode(source[start:])[0]
errors = []
for asset in assets:
    bound = 2400 if asset["banner"] else 1600
    if asset["kind"] == "photo" and asset["width"] > bound:
        errors.append(f"Oversize photo: {asset['role']}")
    for name, metadata in asset["outputs"].items():
        path = ROOT / "public/images" / name
        if not path.is_file():
            errors.append(f"Missing output: {name}")
        elif hashlib.sha256(path.read_bytes()).hexdigest() != metadata["sha256"]:
            errors.append(f"Output digest mismatch: {name}")
photos = {a["role"]: a for a in assets if a["kind"] == "photo" and not a["decorative"]}
paths = [r["path"] for r in json.loads((ROOT / "public/manus-routes.json").read_text())["routes"]]

def page(path):
    with urlopen("http://127.0.0.1:3000" + path, timeout=60) as response:
        canonical = urlparse(response.geturl()).path
        soup = BeautifulSoup(response.read(), "html.parser")
    roles = list(dict.fromkeys(img["data-site-image"] for img in soup.select("main img[data-site-image]") if img["data-site-image"] in photos))
    unknown = [img.get("src") for img in soup.select("main img") if not img.has_attr("data-site-image")]
    return path, canonical, roles, unknown

with ThreadPoolExecutor(max_workers=4) as pool:
    pages = list(pool.map(page, paths))
actual = {path: roles for path, _, roles, _ in pages if roles}
canonical_roles = {canonical: roles for _, canonical, roles, _ in pages}
unknown = {path: urls for path, _, _, urls in pages if urls}
Path("/tmp/moyera-image-page-roles.json").write_text(json.dumps(actual, indent=2) + "\n")
origin = (os.environ.get("SITE_URL") or json.loads((ROOT / "content/site.json").read_text())["publicOrigin"]).rstrip("/")
ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9", "i": "http://www.google.com/schemas/sitemap-image/1.1"}
with urlopen("http://127.0.0.1:3000/sitemap.xml", timeout=60) as response:
    xml = response.read()
Path("/tmp/moyera-sitemap-final.xml").write_bytes(xml)
rows = ET.fromstring(xml).findall("s:url", ns)
sitemap = {row.findtext("s:loc", namespaces=ns): [img.findtext("i:loc", namespaces=ns) for img in row.findall("i:image", ns)] for row in rows}
for path, roles in canonical_roles.items():
    expected = [origin + photos[role]["jpeg"] for role in roles]
    if sitemap.get(origin + path) != expected:
        errors.append(f"Sitemap photos differ from rendered canonical page: {path}")
if any("technology-risk-advisory" in url for url in sitemap):
    errors.append("Retired service remains in sitemap")
report = {"assets": len(assets), "outputs": sum(len(a["outputs"]) for a in assets), "errors": errors, "actual_page_roles": actual, "canonical_photo_pages": sum(bool(roles) for roles in canonical_roles.values()), "sitemap_pages": len(sitemap), "sitemap_image_entries": sum(map(len, sitemap.values())), "unmapped_main_images": unknown, "passed": not errors}
print(json.dumps(report, indent=2))
raise SystemExit(0 if report["passed"] else 1)
