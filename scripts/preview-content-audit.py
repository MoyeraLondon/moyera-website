#!/usr/bin/env python3
"""Read-only Preview content/link audit; never submits forms or sends email."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit, urldefrag, urljoin
from urllib.request import urlopen
import json
import re
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:3000'
FORBIDDEN = re.compile(r'technology\s*(?:&|and)\s*risk\s*advisory|technology\s+risk|technology\s+advisory|AI-enabled marketing|UI/UX foundations|Social media and digital skills|60-day follow-up session', re.I)

def get_page(path):
    try:
        with urlopen(BASE + path, timeout=30) as response:
            html = response.read().decode('utf-8')
            final = urlsplit(response.url).path
        soup = BeautifulSoup(html, 'html.parser')
        main = soup.find('main') or soup
        text = main.get_text(' ', strip=True)
        ids = {x['id'] for x in soup.select('[id]')}
        return path, {'final': final, 'soup': soup, 'ids': ids,
                      'forbidden': list(dict.fromkeys(FORBIDDEN.findall(text)))}
    except Exception as error:
        return path, {'error': str(error)}

def main():
    routes = [x['path'] for x in json.loads((ROOT / 'public/manus-routes.json').read_text())['routes']]
    with ThreadPoolExecutor(max_workers=4) as pool:
        pages = dict(pool.map(get_page, routes))
    result = {'routes': len(routes), 'page_errors': [], 'forbidden_text': [], 'broken_links': [], 'protected_files': {}}
    for path, page in pages.items():
        if 'error' in page:
            result['page_errors'].append({'path': path, 'error': page['error']})
            continue
        if page['forbidden']:
            result['forbidden_text'].append({'path': path, 'matches': page['forbidden']})
    destinations = {}
    for path, page in pages.items():
        if 'error' in page:
            continue
        for link in page['soup'].select('a[href]'):
            href = link['href']
            if not href.startswith(('/', '#')) or href.startswith('//'):
                continue
            target = urlsplit(urljoin(BASE + page['final'], href))
            if target.path.startswith(('/api/', '/manus-storage/', '/images/', '/brand/')):
                continue
            destinations.setdefault(target.path, []).append((path, target.fragment))
    missing = [path for path in destinations if path not in pages]
    with ThreadPoolExecutor(max_workers=4) as pool:
        pages.update(dict(pool.map(get_page, missing)))
    for target, origins in destinations.items():
        page = pages[target]
        if 'error' in page:
            result['broken_links'].append({'target': target, 'error': page['error']})
        else:
            for source, fragment in origins:
                if fragment and fragment not in page['ids']:
                    result['broken_links'].append({'source': source, 'target': target + '#' + fragment})
    protected = Path('/tmp/moyera-preview-protected.json')
    if protected.exists():
        result['protected_files'] = {path: sha256((ROOT / path).read_bytes()).hexdigest() == digest
                                     for path, digest in json.loads(protected.read_text()).items()}
    result['passed'] = not any(result[key] for key in ['page_errors', 'forbidden_text', 'broken_links']) and all(result['protected_files'].values())
    output = Path('/tmp/moyera-preview-content-audit.json')
    output.write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))
    raise SystemExit(0 if result['passed'] else 1)

if __name__ == '__main__':
    main()
