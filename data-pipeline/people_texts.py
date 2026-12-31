#!/usr/bin/env python3
"""The hand-written texts of people into the site's files, without asking GBIF or the Catalogue of Life again.

    python3 data-pipeline/people_texts.py [--check]

Biographies, sources, notes and links stand in ichthyologists.json and killi_collectors.json beside this file. The full programs
read a person's fishes as well, which takes long and changes the numbers; after a change to the words only, run this. After a
merge in which the site's one-line files clash, take either side of those and run it.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any, Dict

HERE = Path(__file__).parent
DATA = HERE.parent / "src" / "frontend" / "data"
TEXTS = ("bio", "sources")


def put(site: Dict[str, Any], hand: Dict[str, Any]) -> bool:
    """Whether anything changed."""
    new = {k: hand[k] for k in TEXTS if k in hand and hand[k] != site.get(k)}
    site.update(new)
    return bool(new)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--check", action="store_true", help="change nothing; fail if a text differs")
    a = ap.parse_args()
    changed = []
    for p in json.loads((HERE / "ichthyologists.json").read_text("utf-8"))["people"]:
        f = DATA / f"ichthyologist-{p['id']}.json"
        doc = json.loads(f.read_text("utf-8"))
        if put(doc, p):
            changed.append(p["id"])
            if not a.check:
                f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    hand = {p["id"]: p for p in json.loads((HERE / "killi_collectors.json").read_text("utf-8"))["people"]}
    f = DATA / "collectors.json"
    doc = json.loads(f.read_text("utf-8"))
    some = [p["id"] for p in doc["people"] if p["id"] in hand and put(p, hand[p["id"]])]
    if some and not a.check:
        f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    changed += some
    print(len(changed), "changed:", ", ".join(changed))
    if a.check and changed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
