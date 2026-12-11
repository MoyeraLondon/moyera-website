#!/usr/bin/env python3
"""Import the supplied privacy DOCX without rewriting its policy wording.

Usage: python3 scripts/prepare-privacy-policy.py [source.docx] [output.json]
Only the document body is imported: repeated headers/footers are omitted, but
the original body masthead remains visible inside the existing legal layout. Empty Word
spacing paragraphs are not content blocks. Source runs, including their spaces,
are retained verbatim. Indented, unnumbered ListParagraphs continue the preceding
bullet; they must not acquire an invented bullet marker.
"""

import argparse
import json
import re
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
NS = {"w": W[1:-1]}
IDS = (
    "who-we-are", "the-personal-data-we-collect", "how-we-collect-it",
    "how-we-use-it-and-our-lawful-basis", "marketing", "who-we-share-it-with",
    "international-transfers", "how-long-we-keep-it", "security-and-ai-tools",
    "children-and-young-people", "cookies", "your-rights", "complaints",
)
TITLES = (
    "Who we are", "The personal data we collect", "How we collect it",
    "How we use it and our lawful basis", "Marketing", "Who we share it with",
    "International transfers", "How long we keep it", "Security and AI tools",
    "Children and young people", "Cookies", "Your rights", "Complaints",
)
TABLE_LABELS = (
    "Registered company details", "Purposes and lawful bases for using personal data",
    "Personal data retention periods and reasons",
)
TABLE_CLASSES = (
    "legal-registered-table", "legal-basis-table", "legal-retention-table",
)


def value(element, path, default=None):
    found = element.find(path, NS)
    return found.get(W + "val", default) if found is not None else default


def flag(run, name):
    found = run.find(f"w:rPr/w:{name}", NS)
    return found is not None and found.get(W + "val", "true") not in (
        "false", "0", "off",
    )


def paragraph(element, list_definitions):
    runs = []
    for run in element.findall(".//w:r", NS):
        text = "".join(
            node.text or "" if node.tag == W + "t"
            else "\t" if node.tag == W + "tab" else "\n"
            for node in run
            if node.tag in (W + "t", W + "tab", W + "br", W + "cr")
        )
        if text:
            runs.append({"text": text, "bold": flag(run, "b"), "italic": flag(run, "i")})
    result = {"type": "paragraph", "text": "".join(run["text"] for run in runs), "runs": runs}
    num_id = value(element, "w:pPr/w:numPr/w:numId")
    if num_id and num_id != "0":
        level = int(value(element, "w:pPr/w:numPr/w:ilvl", "0"))
        result["list"] = {"numId": num_id, "level": level, **list_definitions[(num_id, level)]}
    indent = element.find("w:pPr/w:ind", NS)
    if value(element, "w:pPr/w:pStyle") == "ListParagraph" and not num_id and indent is not None:
        result["continuation"] = True
        result["indentTwips"] = int(indent.get(W + "left", "0"))
    return result


def group_lists(paragraphs):
    blocks = []
    for item in paragraphs:
        if item["type"] == "paragraph" and not item["text"]:
            continue
        metadata = item.get("list")
        if metadata:
            kind = "unordered" if metadata["format"] == "bullet" else "ordered"
            if not blocks or blocks[-1]["type"] != "list" or blocks[-1]["numId"] != metadata["numId"]:
                blocks.append({"type": "list", "kind": kind, "numId": metadata["numId"], "items": []})
            blocks[-1]["items"].append({"paragraph": item, "continuations": []})
        elif item.get("continuation"):
            assert blocks and blocks[-1]["type"] == "list", "Continuation without preceding list"
            blocks[-1]["items"][-1]["continuations"].append(item)
        else:
            blocks.append(item)
    return blocks


def prepare(source):
    with ZipFile(source) as archive:
        body = ET.fromstring(archive.read("word/document.xml")).find("w:body", NS)
        numbering = ET.fromstring(archive.read("word/numbering.xml"))
        definitions = {}
        for num in numbering.findall("w:num", NS):
            abstract_id = value(num, "w:abstractNumId")
            abstract = numbering.find(f"w:abstractNum[@w:abstractNumId='{abstract_id}']", NS)
            for level in abstract.findall("w:lvl", NS):
                definitions[(num.get(W + "numId"), int(level.get(W + "ilvl")))] = {
                    "format": value(level, "w:numFmt"), "marker": value(level, "w:lvlText", ""),
                }
        header = ET.fromstring(archive.read("word/header1.xml"))
        print_header = "".join(node.text or "" for node in header.findall(".//w:t", NS))
        policy = {
            "source": Path(source).name, "sourcePrintHeader": print_header,
            "sourceDraft": "DRAFT" in print_header,
            "masthead": [], "version": None, "introduction": [], "sections": [],
        }
        current = policy["introduction"]
        table_index = 0
        substantive_source = []
        for element in body:
            if element.tag == W + "p":
                p = paragraph(element, definitions)
                if not p["text"]:
                    continue
                substantive_source.append(p)
                if p["text"] in ("COMPANY POLICY", "Privacy policy"):
                    policy["masthead"].append(p)
                    continue
                if p["text"].startswith("Version "):
                    policy["version"] = p
                    continue
                if value(element, "w:pPr/w:pStyle") == "Heading1":
                    match = re.fullmatch(r"(\d+)\. (.+)", p["text"])
                    assert match, f"Unexpected heading: {p['text']}"
                    number = int(match[1])
                    section = {
                        "number": match[1] + ".", "indexNumber": f"{number:02d}",
                        "id": IDS[number - 1], "title": match[2], "heading": p, "blocks": [],
                    }
                    policy["sections"].append(section)
                    current = section["blocks"]
                else:
                    current.append(p)
            elif element.tag == W + "tbl":
                rows = []
                for row in element.findall("w:tr", NS):
                    cells = []
                    for cell in row.findall("w:tc", NS):
                        paragraphs = [paragraph(p, definitions) for p in cell.findall("w:p", NS)]
                        cells.append({"text": "\n".join(p["text"] for p in paragraphs), "paragraphs": paragraphs})
                        substantive_source.extend(paragraphs)
                    rows.append(cells)
                current.append({
                    "type": "table", "label": TABLE_LABELS[table_index],
                    "className": TABLE_CLASSES[table_index], "rows": rows,
                })
                table_index += 1
        policy["introduction"] = group_lists(policy["introduction"])
        for section in policy["sections"]:
            section["blocks"] = group_lists(section["blocks"])
        assert tuple(section["title"] for section in policy["sections"]) == TITLES
        assert table_index == 3
        assert policy["version"]["text"] == "Version 0.5 · 18 November 2026"
        assert policy["introduction"][0]["text"].startswith('This policy explains how Moyera Ltd ("MOYERA", "we", "us")')
        # This specific document has only level-0 bullets; the suppliers sentence
        # is an unmarked continuation at 500 twips, NOT a new nested bullet.
        listed = [p for p in substantive_source if "list" in p]
        assert all(p["list"]["format"] == "bullet" and p["list"]["level"] == 0 for p in listed)
        continuations = [p for p in substantive_source if p.get("continuation")]
        assert len(continuations) == 1 and continuations[0]["text"] == "They act only on our instructions."
        # Compare every substantive paragraph, including every table cell and
        # original heading, after restructuring. All source run boundaries and
        # emphasis must survive, not just a concatenated-text approximation.
        assert [p["text"] for p in policy["masthead"]] == ["COMPANY POLICY", "Privacy policy"]
        recovered = [*policy["masthead"], policy["version"]]
        def recover(blocks):
            for block in blocks:
                if block["type"] == "paragraph":
                    recovered.append(block)
                elif block["type"] == "list":
                    for item in block["items"]:
                        recovered.append(item["paragraph"])
                        recovered.extend(item["continuations"])
                else:
                    for row in block["rows"]:
                        for cell in row:
                            recovered.extend(cell["paragraphs"])
        recover(policy["introduction"])
        for section in policy["sections"]:
            recovered.append(section["heading"])
            recover(section["blocks"])
        assert recovered == substantive_source, "Source paragraph/run mismatch"
        print(f"Verified {len(recovered)} exact paragraphs (including table cells), {len(listed)} bullets, 13 sections and 3 tables.")
        return policy


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", default="/home/ubuntu/upload/MOYERA_Privacy_Policy_v0.5.docx")
    parser.add_argument("output", nargs="?", default=str(Path(__file__).resolve().parents[1] / "content/privacy-policy.json"))
    args = parser.parse_args()
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(prepare(args.source), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {output}")


if __name__ == "__main__":
    main()
