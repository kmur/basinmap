#!/usr/bin/env python3
"""The Catalogue of Life identifier of each genus with a species on our maps: src/frontend/data/genera.json, "id".

    python3 data-pipeline/genus_ids.py [DIR for the answers]      (after genera.py)

2027-01-01. Never looked up by name, since a name can belong to two genera. The classification of one of its species, by that
species' own identifier, names the genus above it (ChecklistBank, latest extended release, the one GBIF uses). An identifier
is kept only when that genus carries the same name. A genus without one gets no direct link on its page.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

FILE = Path(__file__).resolve().parents[1] / "src/frontend/data/genera.json"
ASK = "https://api.checklistbank.org/dataset/3LXR/taxon/{}/classification"


def genus_above(key: str) -> tuple:
    for wait in (0, 2, 8):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(ASK.format(key), timeout=30) as r:
                return next(((c["id"], c["name"]) for c in json.load(r) if c.get("rank") == "genus"), ("", ""))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return "", ""
        except OSError:
            pass
    return None, ""


def main() -> None:
    work = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/genus-ids")
    work.mkdir(parents=True, exist_ok=True)
    kept = work / "answers.json"
    known = json.loads(kept.read_text("utf-8")) if kept.exists() else {}
    doc = json.loads(FILE.read_text("utf-8"))
    todo = {n: g["s"][0][0] for n, g in doc["genera"].items() if g.get("s") and g["s"][0][0] not in known}
    names = list(todo)
    for at in range(0, len(names), 200):
        part = names[at:at + 200]
        with ThreadPoolExecutor(8) as pool:
            for n, (key, name) in zip(part, pool.map(lambda n: genus_above(todo[n]), part)):
                if key is not None:
                    known[todo[n]] = [key, name]
        kept.write_text(json.dumps(known), encoding="utf-8")
        print(at + len(part), "of", len(names), flush=True)
    n_ids = 0
    for n, g in doc["genera"].items():
        g.pop("id", None)
        key, name = known.get(g["s"][0][0], ["", ""]) if g.get("s") else ["", ""]
        if key and name == n:
            g["id"] = key
            n_ids += 1
    FILE.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n"') + "\n", encoding="utf-8")
    print(n_ids, "genera with an identifier")


if __name__ == "__main__":
    main()
