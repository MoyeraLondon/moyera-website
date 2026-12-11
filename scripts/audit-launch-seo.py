#!/usr/bin/env python3
"""Read-only launch indexing and canonical-route audit; never submits a form."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import re
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, ProxyHandler, HTTPRedirectHandler
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
PUBLIC_ORIGIN = "https://moyera.com"
parser = argparse.ArgumentParser()
parser.add_argument("--origin", default="http://127.0.0.1:3001")
parser.add_argument("--output", default="/tmp/moyera-launch-production-audit.json")
args = parser.parse_args()
base = args.origin.rstrip("/")

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = build_opener(ProxyHandler({}), NoRedirect())

def fetch(path):
    try:
        with opener.open(Request(base + path, headers={"User-Agent": "Googlebot"}), timeout=20) as response:
            return response.status, response.read(), response.headers
    except HTTPError as error:
        return error.code, error.read(), error.headers

routes = json.loads((ROOT / "public/manus-routes.json").read_text())["routes"]
paths = {route["path"] for route in routes}
errors = []

def audit_page(route):
    path = route["path"]
    status, body, headers = fetch(path)
    soup = BeautifulSoup(body, "html.parser")
    canonical = (soup.select_one('link[rel="canonical"]') or {}).get("href", "")
    og = (soup.select_one('meta[property="og:url"]') or {}).get("content", "")
    robots = [(tag.get("name", ""), tag.get("content", "")) for tag in soup.select('meta[name="robots"], meta[name="googlebot"]')]
    xrobots = headers.get("X-Robots-Tag", "")
    title = soup.title.get_text() if soup.title else ""
    description = (soup.select_one('meta[name="description"]') or {}).get("content", "")
    local = []
    if status != 200:
        local.append(f"HTTP {status}")
    if canonical.rstrip("/") != (PUBLIC_ORIGIN + path).rstrip("/"):
        local.append("wrong canonical")
    if og.rstrip("/") != (PUBLIC_ORIGIN + path).rstrip("/"):
        local.append("wrong Open Graph URL")
    if "noindex" in (" ".join(value for _, value in robots) + " " + xrobots).lower():
        local.append("public noindex")
    if not title or not description:
        local.append("missing title/description")
    if len(soup.select("h1")) != 1:
        local.append("H1 count")
    breadcrumbs = []
    for script in soup.select('script[type="application/ld+json"]'):
        value = json.loads(script.string)
        breadcrumbs.extend(node for node in value.get("@graph", [value]) if node.get("@type") == "BreadcrumbList")
    if path != "/":
        if len(breadcrumbs) != 1 or breadcrumbs[0]["itemListElement"][-1]["item"] != PUBLIC_ORIGIN + path:
            local.append("wrong BreadcrumbList")
    for anchor in soup.select("a[href]"):
        href = anchor["href"]
        parsed = urlsplit(href)
        if parsed.path in ["/approach", "/london"] or parsed.path.startswith("/london/"):
            local.append(f"legacy internal link {href}")
        if href.startswith("/") and not href.startswith("//") and parsed.path and parsed.path not in paths and parsed.path != "/privacy" and not parsed.path.startswith(("/images/", "/manus-storage/", "/brand/")):
            local.append(f"unknown link {href}")
    for tag in soup.select("script,style"):
        tag.decompose()
    return {"path": path, "url": PUBLIC_ORIGIN + path, "status": status, "canonical": canonical, "ogUrl": og, "robots": robots, "xRobotsTag": xrobots, "title": title, "description": description, "bodyText": soup.get_text(" ", strip=True), "errors": local}

with ThreadPoolExecutor(max_workers=4) as pool:
    pages = list(pool.map(audit_page, routes))
for page in pages:
    errors.extend(f'{page["path"]}: {error}' for error in page["errors"])
for field in ["title", "description"]:
    if len({page[field] for page in pages}) != len(pages):
        errors.append(f"duplicate {field}")

status, body, _ = fetch("/sitemap.xml")
ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
sitemap_urls = [node.findtext("s:loc", namespaces=ns) for node in ET.fromstring(body)]
if status != 200 or set(sitemap_urls) != {page["url"] for page in pages} or len(sitemap_urls) != len(pages):
    errors.append("sitemap is not exactly the unique final public pages")
status, body, _ = fetch("/robots.txt")
robots_txt = body.decode()
if status != 200 or "Allow: /" not in robots_txt or f"Sitemap: {PUBLIC_ORIGIN}/sitemap.xml" not in robots_txt:
    errors.append("robots.txt public allowance or sitemap")

source = (ROOT / "lib/canonical-paths.ts").read_text().split("export const STATIC_REDIRECTS", 1)[1].split("};", 1)[0]
redirects = dict(re.findall(r'"([^\"]+)": "([^\"]+)"', source))
for path in paths:
    if path != "/":
        redirects.setdefault("/london" + path, path)
for course in json.loads((ROOT / "content/courses.json").read_text()):
    redirects[f'/london/academy/{course["slug"]}'] = f'/academy/{course["slug"]}'
for slug in ["ai-marketing", "ui-ux", "social-digital-marketing"]:
    redirects[f"/london/academy/{slug}"] = "/academy"
for article in json.loads((ROOT / "content/articles.json").read_text()):
    new = next(route["path"] for route in routes if route.get("title") == article["title"])
    redirects[f'/london/insights/{article["slug"]}'] = new
redirects["/london/contact?type=Individual%20Training&programme=AI%20Foundation"] = "/contact?type=Individual%20Training&programme=AI%20Foundation"
redirect_rows = []
for old, destination in sorted(redirects.items()):
    status, _, headers = fetch(old)
    actual = headers.get("Location", "")
    redirect_rows.append({"source": old, "status": status, "destination": actual})
    if status != 301 or actual != destination:
        errors.append(f"{old}: expected 301 {destination}, got {status} {actual}")

not_found_source = (ROOT / "app/404/page.tsx").read_text()
if not re.search(r"robots:\s*\{\s*index:\s*false", not_found_source):
    errors.append("genuine 404 noindex not preserved in source")

baseline = Path("/tmp/moyera-about-url-baseline.json")
protected = {}
if baseline.exists():
    original = json.loads(baseline.read_text())
    protected = {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest() == sha for path, sha in original["protected"].items()}
    about = next(page for page in pages if page["path"] == "/about")
    if about["bodyText"] != original["body"] or not all(protected.values()):
        errors.append("About content or protected files changed")
for page in pages:
    page.pop("bodyText")
if (ROOT / "public/_redirects").read_text() != "/approach   /about   301\n":
    errors.append("wrong Netlify About rule")
report = {"passed": not errors, "origin": args.origin, "pages": pages, "sitemapUrls": sitemap_urls, "robotsTxt": robots_txt, "redirects": redirect_rows, "protected": protected, "errors": errors}
Path(args.output).write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps({"passed": not errors, "publicPages": len(pages), "redirectCases": len(redirect_rows), "protected": protected, "errors": errors}, indent=2))
raise SystemExit(bool(errors))
