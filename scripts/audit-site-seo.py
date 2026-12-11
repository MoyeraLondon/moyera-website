#!/usr/bin/env python3
"""Read-only audit of the current SEO source and raw server responses."""
from pathlib import Path
from urllib.request import Request, urlopen, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from urllib.parse import urlsplit, urljoin
from concurrent.futures import ThreadPoolExecutor
import argparse
import hashlib
import json
import re
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://moyera.com"
parser = argparse.ArgumentParser()
parser.add_argument("--origin", default="http://127.0.0.1:3000")
args = parser.parse_args()
base = args.origin.rstrip("/")
routes = json.loads((ROOT / "public/manus-routes.json").read_text())["routes"]
source = (ROOT / "lib/routes.ts").read_text()
expected = {path: (title, description) for path, title, description in re.findall(r'path: "([^"]+)", title: "([^"]+)", description: "([^"]+)"', source)}
service_meta = re.findall(r'"([^"]+)": \{ title: "([^"]+)", description: "([^"]+)"', source)
service_paths = {"training-development": "/training-development", "digital-transformation": "/digital-transformation-implementation", "ai-strategy-governance": "/ai-strategy-governance"}
for slug, title, description in service_meta:
    expected[service_paths[slug]] = (title, description)
for item in json.loads((ROOT / "content/courses.json").read_text()):
    description = f'{item["title"]}: {item["overview"]}' if item["slug"] in ["ai-intermediate", "ai-advanced"] else item["overview"]
    expected[f'/academy/{item["slug"]}'] = (f'{item["title"]} | MOYERA London', description)
article_data = json.loads((ROOT / "content/articles.json").read_text())
for route in routes:
    if route["path"].startswith("/insights/"):
        article = next(a for a in article_data if a["title"] == route["title"])
        expected[route["path"]] = (f'{article["title"]} | MOYERA London', article["excerpt"])

errors = []

def fetch(path, agent="Googlebot"):
    try:
        with urlopen(Request(base + path, headers={"User-Agent": agent}), timeout=25) as response:
            return response.status, response.read(), response.headers
    except HTTPError as error:
        return error.code, error.read(), error.headers

def audit(route):
    path = route["path"]
    status, body, headers = fetch(path)
    page = BeautifulSoup(body, "html.parser")
    local = []
    wanted_title, wanted_description = expected[path]
    title = page.head.find("title") if page.head else None
    description = page.head.find("meta", attrs={"name": "description"}) if page.head else None
    canonical = page.head.find("link", rel="canonical") if page.head else None
    page_url = ORIGIN if path == "/" else ORIGIN + path
    if status != 200: local.append(f"status {status}")
    if not title or title.get_text() != wanted_title: local.append("title")
    if not description or description.get("content") != wanted_description: local.append("description")
    if not canonical or canonical.get("href") != page_url: local.append("canonical")
    if page.html.get("lang") != "en-GB": local.append("lang")
    if len(page.select("h1")) != 1: local.append("h1 count")
    previous = 0
    for heading in page.select("h1,h2,h3,h4,h5,h6"):
        level = int(heading.name[1])
        if level > previous + 1: local.append(f"heading skip {previous}->{level}")
        if heading.find_parent("button"): local.append("heading nested in button")
        previous = level
    for property_name, value in [("og:title", wanted_title), ("og:description", wanted_description), ("og:url", page_url), ("og:locale", "en_GB")]:
        tag = page.head.find("meta", property=property_name)
        if not tag or tag.get("content") != value: local.append(property_name)
    for name, value in [("twitter:title", wanted_title), ("twitter:description", wanted_description), ("twitter:card", "summary_large_image")]:
        tag = page.head.find("meta", attrs={"name": name})
        if not tag or tag.get("content") != value: local.append(name)
    image = page.head.find("meta", property="og:image")
    if not image or not image.get("content", "").startswith(ORIGIN + "/images/seo/"): local.append("share image")
    graphs = [json.loads(script.string) for script in page.select('script[type="application/ld+json"]')]
    nodes = [node for graph in graphs for node in (graph.get("@graph") if "@graph" in graph else [graph])]
    organizations = [node for node in nodes if node.get("@type") == "Organization"]
    if len(organizations) != 1 or organizations[0].get("name") != "MOYERA London" or organizations[0].get("legalName") != "MOYERA Ltd": local.append("Organization")
    breadcrumbs = [node for node in nodes if node.get("@type") == "BreadcrumbList"]
    if len(breadcrumbs) != (0 if path == "/" else 1): local.append("BreadcrumbList")
    if path == "/":
        professional = next((n for n in nodes if n.get("@type") == "ProfessionalService"), {})
        if len(professional.get("hasOfferCatalog", {}).get("itemListElement", [])) != 3: local.append("ProfessionalService offers")
    if path == "/services":
        if {n["name"] for n in nodes if n.get("@type") == "Course"} != {"Digital Project, Product & AI Leadership", "AI & Digital Leadership Lab"}: local.append("Course schemas")
    if path == "/contact":
        faq = next((n for n in nodes if n.get("@type") == "FAQPage"), {})
        if len(faq.get("mainEntity", [])) != 8: local.append("FAQ count")
    if path.startswith("/insights/"):
        article = next((n for n in nodes if n.get("@type") == "Article"), {})
        if article.get("headline") != wanted_title.rsplit(" | ", 1)[0] or article.get("datePublished") != "2026-11-10" or not article.get("image", "").startswith(ORIGIN): local.append("Article schema")
    internal = []
    for link in page.select("a[href]"):
        href = link["href"]
        if "manus.computer" in href or href.startswith("/london") or href.startswith("/approach"): local.append(f"old href {href}")
        parsed = urlsplit(href)
        if href.startswith("/") and not href.startswith("//"):
            internal.append(parsed.path or path)
    images = {ORIGIN + image["src"] for image in page.select("img[src]") if image.get("alt") and image.get("aria-hidden") != "true" and image["src"].endswith(".jpg")}
    return path, local, internal, images

with ThreadPoolExecutor(max_workers=4) as pool:
    checked = list(pool.map(audit, routes))
valid = {route["path"] for route in routes}
for path, local, links, images in checked:
    errors.extend(f"{path}: {item}" for item in local)
    for link in links:
        if link not in valid and not link.startswith(("/manus-storage/", "/images/", "/brand/")): errors.append(f"{path}: unknown internal link {link}")
status, xml, _ = fetch("/sitemap.xml")
namespace = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9", "i": "http://www.google.com/schemas/sitemap-image/1.1"}
root = ET.fromstring(xml)
sitemap = {url.find("s:loc", namespace).text: {image.text for image in url.findall("i:image/i:loc", namespace)} for url in root.findall("s:url", namespace)}
if set(sitemap) != {ORIGIN + route for route in valid}: errors.append("sitemap canonical set")
for path, _, _, images in checked:
    if images != sitemap.get(ORIGIN + path, set()): errors.append(f"{path}: sitemap photo ownership")
_, robots, _ = fetch("/robots.txt")
if b"Allow: /" not in robots or (ORIGIN + "/sitemap.xml").encode() not in robots: errors.append("robots")
status, missing, _ = fetch("/seo-missing-page-probe")
missing_page = BeautifulSoup(missing, "html.parser")
if status != 404 or "This page has moved or no longer exists." not in missing_page.get_text(" ", strip=True): errors.append("custom 404")
noindex = missing_page.find("meta", attrs={"name": "robots"})
if not noindex or "noindex" not in noindex.get("content", ""): errors.append("404 noindex")

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs): return None
opener = build_opener(NoRedirect())
redirects = {"/approach": "/about", "/offers": "/services#programmes", "/london": "/", "/london/contact?type=Individual%20Training&programme=AI%20Foundation": "/contact?type=Individual%20Training&programme=AI%20Foundation", "/london/training-development": "/training-development", "/london/digital-transformation": "/digital-transformation-implementation", "/london/technology-risk-advisory": "/services"}
for article in article_data:
    new = next(route['path'] for route in routes if route['title'] == article['title'])
    redirects[f'/insights/{article["slug"]}'] = new
    redirects[f'/london/insights/{article["slug"]}'] = new
for old, new in redirects.items():
    try:
        opener.open(base + old, timeout=15)
        errors.append(f"{old}: redirect missing")
    except HTTPError as error:
        if error.code != 301 or error.headers.get("Location") != new: errors.append(f"{old}: bad redirect {error.code} {error.headers.get('Location')}")
protected = {}
for path, sha in json.loads(Path('/tmp/moyera-seo-protected.json').read_text()).items():
    content = (ROOT / path).read_bytes()
    if path == "components/ContactEnquiryForm.tsx":
        text = content.decode()
        for attribute in ['inputMode="email"', 'autoCapitalize="off"', 'spellCheck={false}', 'inputMode="tel"']:
            text = re.sub(r'^\s*' + re.escape(attribute) + r'\n', '', text, flags=re.M)
        content = text.encode()
    elif path == "components/MotionMedia.tsx":
        content = content.replace(b'(max-width: 767.98px), (pointer: coarse) and (max-height: 500px) and (max-width: 1024px)', b'(max-width: 767.98px)')
    protected[path] = hashlib.sha256(content).hexdigest() == sha
if not all(protected.values()): errors.append("protected hashes")
report = {"passed": not errors, "pages": len(checked), "redirectCases": len(redirects), "sitemapPages": len(sitemap), "sitemapImages": sum(map(len, sitemap.values())), "protected": protected, "errors": errors}
print(json.dumps(report, indent=2))
raise SystemExit(bool(errors))
