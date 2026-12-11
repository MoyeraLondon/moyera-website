#!/usr/bin/env python3
"""Production-only all-page Lighthouse audit; no project dependencies changed."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import json
from pathlib import Path
import subprocess
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--origin', required=True)
parser.add_argument('--label', required=True)
parser.add_argument('--output', required=True)
parser.add_argument('--concurrency', type=int, default=2)
parser.add_argument('--pages', nargs='*')
args = parser.parse_args()
output = Path(args.output)
output.mkdir(parents=True, exist_ok=True)
routes = json.loads((ROOT/'public/manus-routes.json').read_text())['routes']
if args.pages: routes = [r for r in routes if r['path'] in args.pages]
cli = next(Path('/home/ubuntu/.npm/_npx').glob('*/node_modules/lighthouse/cli/index.js'))

for route in routes:
    with urlopen(args.origin.rstrip('/')+route['path'], timeout=30) as response: response.read()

def audit(item):
    index, route, mode = item
    target = output / f'{args.label}-{index:02d}-{mode}.json'
    command = ['node', str(cli), args.origin.rstrip('/')+route['path'], '--quiet', '--only-categories=performance,accessibility,best-practices,seo', '--throttling-method=simulate', '--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage', '--output=json', f'--output-path={target}']
    if mode == 'mobile':
        command += ['--form-factor=mobile', '--screenEmulation.mobile=true', '--screenEmulation.width=390', '--screenEmulation.height=844', '--screenEmulation.deviceScaleFactor=2', '--throttling.rttMs=150', '--throttling.throughputKbps=1638.4', '--throttling.cpuSlowdownMultiplier=4']
    else:
        command += ['--preset=desktop', '--form-factor=desktop', '--screenEmulation.mobile=false', '--screenEmulation.width=1350', '--screenEmulation.height=940', '--screenEmulation.deviceScaleFactor=1', '--throttling.rttMs=40', '--throttling.throughputKbps=10240', '--throttling.cpuSlowdownMultiplier=1']
    try:
        subprocess.run(command, check=True, timeout=180, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        report = json.loads(target.read_text())
        audits = report['audits']
        scores = {key: round(value['score']*100) if value['score'] is not None else None for key, value in report['categories'].items()}
        issues = []
        for key, audit in audits.items():
            if audit.get('score') is not None and audit['score'] < 1 and audit.get('scoreDisplayMode') not in ('informative','notApplicable','manual'):
                issues.append({'id': key, 'title': audit['title'], 'score': audit['score'], 'details': audit.get('details', {})})
        return {'page': route['path'], 'title': route['title'], 'mode': mode, 'scores': scores, 'lcpMs': audits['largest-contentful-paint'].get('numericValue'), 'cls': audits['cumulative-layout-shift'].get('numericValue'), 'tbtMs': audits['total-blocking-time'].get('numericValue'), 'transferBytes': audits['total-byte-weight'].get('numericValue'), 'issues': issues, 'raw': str(target), 'runtimeError': report.get('runtimeError')}
    except Exception as error:
        return {'page': route['path'], 'mode': mode, 'error': str(error), 'raw': str(target)}

items = [(index, route, mode) for index, route in enumerate(routes) for mode in ('mobile','desktop')]
results = []
started = time.time()
with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
    futures = [pool.submit(audit, item) for item in items]
    for future in as_completed(futures):
        result = future.result(); results.append(result)
        print(f"{args.label} {len(results)}/{len(items)} {result['mode']} {result['page']} {result.get('scores', result.get('error'))}", flush=True)
        (output/f'{args.label}-summary.json').write_text(json.dumps(sorted(results,key=lambda r:(r['page'],r['mode'])),indent=2)+'\n')
print(f'Completed {len(results)} audits in {time.time()-started:.1f}s', flush=True)
