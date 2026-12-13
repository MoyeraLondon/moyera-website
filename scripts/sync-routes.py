#!/usr/bin/env python3
"""Synchronise the public Preview route manifest with canonical source/content."""
from pathlib import Path
import json
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
source = (ROOT / "lib/routes.ts").read_text()
static = source.split("export const staticRoutes = [", 1)[1].split("\n];", 1)[0]
routes = [{"path": path, "title": title} for path, title in re.findall(r'path:\s*"([^"]+)"\s*,\s*title:\s*"([^"]+)"', static)]
legal = (ROOT / "lib/legal-policy.ts").read_text()
routes.extend({"path": path, "title": title} for path, title in re.findall(r'path:\s*"([^"]+)"\s*,\s*title:\s*"([^"]+)"', legal))
if "IMPLEMENTATION_SEO" in static:
    implementation = (ROOT / "lib/project-implementation.ts").read_text()
    path = re.search(r'IMPLEMENTATION_PATH\s*=\s*"([^"]+)"', implementation).group(1)
    programmes = json.loads((ROOT / "content/flagship-programmes.json").read_text())
    title = next(item["title"] for item in programmes if item["id"] == "leadership-lab") + " | MOYERA London"
    routes.append({"path": path, "title": title})
assert routes and routes[0]["path"] == "/"
canonical = (ROOT / "lib/canonical-paths.ts").read_text().split("SERVICE_PATHS:", 1)[1].split("};", 1)[0]
service_paths = dict(re.findall(r'"([^"]+)":\s*"([^"]+)"', canonical))
for item in json.loads((ROOT / "content/services.json").read_text()):
    if item["arm"] == "london":
        routes.append({"path": service_paths[item["slug"]], "title": item["title"]})
for item in json.loads((ROOT / "content/courses.json").read_text()):
    routes.append({"path": f'/academy/{item["slug"]}', "title": item["title"]})
document_slugs = set(re.findall(r'"([a-z0-9-]+)"', (ROOT / "lib/insight-document-slugs.ts").read_text().split("[", 1)[1]))
for item in json.loads((ROOT / "content/articles.json").read_text()):
    if item["category"] == "Creativity & Culture":
        continue
    title = ''.join(c for c in unicodedata.normalize('NFD', item['title']) if not unicodedata.combining(c))
    slug = re.sub(r'[^a-z0-9]+', '-', title.lower().replace('&', ' and ').replace('’', '').replace("'", '')).strip('-')
    # Article documents keep their approved slug as the URL (lib/insight-document-slugs.ts).
    if item["slug"] in document_slugs:
        slug = item["slug"]
    routes.append({"path": f'/insights/{slug}', "title": item["title"]})
# Published CMS entries are loaded at request time, so declare the route pattern
# rather than a snapshot that becomes stale after an editorial publish/unpublish.
routes.append({"path": "/insights/:slug", "title": "Published Insight"})
assert len({r["path"] for r in routes}) == len(routes)
(ROOT / "public/manus-routes.json").write_text(json.dumps({"routes": routes}, indent=2) + "\n")
print(f"Exported {len(routes)} canonical public page routes.")
