#!/usr/bin/env python3
"""Measure local production pages with Lighthouse, not the development Preview.
Installs no project dependencies. npx uses only its external tooling cache.
LCP/CLS/TBT are lab outputs: TBT is not INP and these are not field guarantees.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import subprocess
from urllib.request import urlopen

parser = argparse.ArgumentParser()
parser.add_argument("--origin", required=True)
parser.add_argument("--label", required=True)
parser.add_argument("--output", required=True)
parser.add_argument("--runs", type=int, default=1)
args = parser.parse_args()
output = Path(args.output)
output.mkdir(parents=True, exist_ok=True)
records = []
for page in ["/", "/services", "/approach", "/insights"]:
    name = page.strip("/") or "home"
    for run in range(args.runs):
        # Warm server modules only; each Lighthouse browser still starts cold.
        with urlopen(args.origin.rstrip("/") + page, timeout=30) as response:
            response.read()
        target = output / f"{args.label}-{name}-{run + 1}.json"
        print(f"Measuring {args.label} {page}, run {run + 1}…", flush=True)
        command = ["npx", "--yes", "--package=lighthouse", "lighthouse",
                   args.origin.rstrip("/") + page, "--quiet", "--only-categories=performance",
                   "--form-factor=mobile", "--screenEmulation.mobile=true",
                   "--screenEmulation.width=390", "--screenEmulation.height=844",
                   "--screenEmulation.deviceScaleFactor=2", "--throttling-method=simulate",
                   "--throttling.rttMs=150", "--throttling.throughputKbps=1638.4",
                   "--throttling.cpuSlowdownMultiplier=4",
                   "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
                   "--output=json", f"--output-path={target}"]
        subprocess.run(command, check=True, timeout=180)
        report = json.loads(target.read_text())
        audits = report["audits"]
        requests = audits["network-requests"]["details"]["items"]
        record = dict(label=args.label, page=page, run=run + 1,
                      performance=report["categories"]["performance"]["score"],
                      lcpMs=audits["largest-contentful-paint"]["numericValue"],
                      cls=audits["cumulative-layout-shift"]["numericValue"],
                      tbtMs=audits["total-blocking-time"]["numericValue"],
                      transferBytes=audits["total-byte-weight"]["numericValue"],
                      mp4Requests=[r["url"] for r in requests if ".mp4" in r["url"]],
                      thirdPartyRequests=[r["url"] for r in requests if not r["url"].startswith(args.origin)],
                      settings=report["configSettings"])
        records.append(record)
        print(json.dumps({k: v for k, v in record.items() if k != "settings"}), flush=True)
(output / f"{args.label}-summary.json").write_text(json.dumps(records, indent=2) + "\n")
