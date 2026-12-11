#!/usr/bin/env python3
"""Extract the approved Word source without app imports or third-party packages.

Usage: python3 tests/extract-privacy-word-source.py INPUT.docx OUTPUT.json
The fixture is source-owned, never regenerated from renderer data or SSR output.
Only nonempty document-body paragraphs and table cells are policy wording;
headers/footers and empty spacer paragraphs are not policy content.
"""
import hashlib
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def paragraph(node):
    runs = []
    for run in node.iter(W + "r"):
        pieces = []
        for child in run:
            if child.tag == W + "t":
                pieces.append(child.text or "")
            elif child.tag == W + "tab":
                pieces.append("\t")
            elif child.tag in (W + "br", W + "cr"):
                pieces.append("\n")
        text = "".join(pieces)
        if not text:
            continue
        bold = run.find(W + "rPr/" + W + "b")
        is_bold = bold is not None and bold.get(W + "val", "true") not in ("0", "false", "off")
        if runs and runs[-1]["bold"] == is_bold:
            runs[-1]["text"] += text
        else:
            runs.append({"text": text, "bold": is_bold})
    style = node.find(W + "pPr/" + W + "pStyle")
    return {
        "type": "paragraph",
        "style": style.get(W + "val", "") if style is not None else "",
        "text": "".join(run["text"] for run in runs),
        "runs": runs,
    }


def extract(path):
    source = Path(path)
    with ZipFile(source) as archive:
        body = ET.fromstring(archive.read("word/document.xml")).find(W + "body")
    blocks = []
    for node in body:
        if node.tag == W + "p":
            item = paragraph(node)
            if item["text"].strip():
                blocks.append(item)
        elif node.tag == W + "tbl":
            rows = [
                [[paragraph(p) for p in cell.findall(W + "p") if paragraph(p)["text"].strip()]
                 for cell in row.findall(W + "tc")]
                for row in node.findall(W + "tr")
            ]
            blocks.append({"type": "table", "rows": rows})
    headings = [block["text"] for block in blocks
                if block["type"] == "paragraph" and block["style"] == "Heading1"]
    assert [int(re.match(r"(\d+)\. ", heading).group(1)) for heading in headings] == list(range(1, 14))
    assert sum(block["type"] == "table" for block in blocks) == 3
    return {"sourceFilename": source.name,
            "sourceSha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "headings": headings, "blocks": blocks}


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    output = Path(sys.argv[2])
    output.write_text(json.dumps(extract(sys.argv[1]), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Extracted approved source to {output}")
