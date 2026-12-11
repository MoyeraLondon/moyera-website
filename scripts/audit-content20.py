#!/usr/bin/env python3
"""Audit the content-20 offering against an external pre-edit baseline."""
from pathlib import Path
from urllib.request import build_opener, ProxyHandler
from concurrent.futures import ThreadPoolExecutor
from bs4 import BeautifulSoup
import hashlib
import json
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/home/ubuntu/content20-audit')
ORIGIN = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:3000'
PATH = '/services/project-implementation-change-adoption'
baseline = json.loads((BASE / 'baseline.json').read_text())
before = json.loads((BASE / 'pages-before.json').read_text())
copy = json.loads((ROOT / 'content/project-implementation.json').read_text())
errors = []
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
protected = {name: sha(ROOT / name) == old for name, old in baseline['protected'].items()}
errors.extend('Protected source changed: ' + name for name, good in protected.items() if not good)
public = {str(p.relative_to(ROOT)): sha(p) for p in (ROOT / 'public').rglob('*') if p.is_file()}
asset_names = set(baseline['public']) - {'public/manus-routes.json'}
asset_changed = [name for name in asset_names if public.get(name) != baseline['public'][name]]
asset_added = sorted(set(public) - set(baseline['public']))
errors.extend('Existing public asset changed: ' + name for name in asset_changed)
errors.extend('Public asset added: ' + name for name in asset_added)

def page(path):
    opener = build_opener(ProxyHandler({}))
    with opener.open(ORIGIN + path, timeout=30) as response:
        soup = BeautifulSoup(response.read(), 'html.parser')
    return path, soup

routes = json.loads((ROOT / 'public/manus-routes.json').read_text())['routes']
pages = dict(ThreadPoolExecutor(max_workers=4).map(page, [entry['path'] for entry in routes]))
changed_pages = []
for path, old in before.items():
    soup = pages[path]
    actual = {
        'title': soup.title.get_text(),
        'description': soup.select_one('meta[name=description]')['content'],
        'canonical': soup.select_one('link[rel=canonical]')['href'],
        'og': soup.select_one('meta[property="og:url"]')['content'],
    }
    for key, value in actual.items():
        if value != old[key]:
            errors.append(f'Other-page SEO changed: {path} {key}')
    images = [list((i.get('data-site-image'), i.get('src'), i.get('alt'), i.get('width'), i.get('height'), i.get('style'))) for i in soup.select('main img')]
    if images != old['images']:
        errors.append('Existing page image attributes changed: ' + path)
    text = soup.select_one('main').get_text(' ', strip=True)
    if text != old['text']:
        changed_pages.append(path)
    if 'AI & Digital Leadership Lab' in text:
        errors.append('Retired visible title remains: ' + path)
    for script in soup.select('script[type="application/ld+json"]'):
        if 'AI & Digital Leadership Lab' in script.get_text():
            errors.append('Retired schema remains: ' + path)
    if len(soup.select('main h1')) != 1:
        errors.append('H1 count: ' + path)
allowed = {'/', '/services', '/contact', '/ai-strategy-governance'}
errors.extend('Unrelated body copy changed: ' + path for path in changed_pages if path not in allowed)
new = pages[PATH]
new_text = new.select_one('main').get_text(' ', strip=True)
assertions = [copy['title'], copy['heroSubtitle'], copy['challenge'], *copy['audience'], *copy['deliverables'], *copy['outcomes'], copy['closingTitle'], copy['closingText']]
assertions += [item['text'] for item in copy['stages']] + [item['answer'] for item in copy['faqs']]
errors.extend('New page copy missing: ' + text for text in assertions if text not in new_text)
if len(new.select('main h1')) != 1:
    errors.append('New page must have one H1')
if new.title.get_text() != 'Project Implementation & Change Adoption | MOYERA London':
    errors.append('New SEO title mismatch')
if new.select_one('link[rel=canonical]')['href'] != 'https://moyera.com' + PATH:
    errors.append('New canonical mismatch')
root = ET.fromstring(build_opener(ProxyHandler({})).open(ORIGIN + '/sitemap.xml', timeout=30).read())
ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
entry = next((url for url in root.findall('s:url', ns) if url.findtext('s:loc', namespaces=ns) == 'https://moyera.com' + PATH), None)
if entry is None or not entry.findtext('s:lastmod', '', ns).startswith('2026-11-18'):
    errors.append('New sitemap date/entry mismatch')
result = {'passed': not errors, 'pages': len(pages), 'changed_existing_pages': changed_pages, 'unchanged_existing_seo': len(before), 'unchanged_public_assets': len(asset_names), 'protected': protected, 'errors': errors}
print(json.dumps(result, indent=2))
raise SystemExit(1 if errors else 0)
