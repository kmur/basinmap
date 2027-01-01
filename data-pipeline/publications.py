#!/usr/bin/env python3
"""Which species were first described in which publication of registry/publications.json: src/frontend/data/publication-species.json.

    python3 data-pipeline/publications.py --data https://data.basinmap.org

The Catalogue of Life cites the original description of a species, and each map's release has these citations (species_refs.json). A
publication's `cited` says how such a citation begins. Nothing is guessed from an author and a year: two papers of one year would be mixed up.
The file names the version of every map it was read from. Run it after adding a publication, or after new maps.
"""
from __future__ import annotations

import argparse
import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from typing import Any, Dict, List

from registry import DATA, letters, load

OUT = DATA / "publication-species.json"


def described(publications: List[Dict[str, Any]], citations: Dict[str, str], names: Dict[str, str]) -> Dict[str, List[List[str]]]:
    """For each publication [[species key, today's name]], of the species that have a page on the site."""
    starts = [(letters(c), p["id"]) for p in publications for c in p.get("cited", [])]
    out: Dict[str, List[List[str]]] = {}
    for key, text in citations.items():
        said = letters(text)
        for start, i in starts:
            if said.startswith(start) and key in names:
                out.setdefault(i, []).append([key, names[key]])
    return {i: sorted(rows, key=lambda r: r[1]) for i, rows in sorted(out.items())}


def read_citations(base: str) -> tuple:
    get = lambda path: json.load(urllib.request.urlopen(urllib.request.Request(base + path, headers={"User-Agent": "basinmap-build"}), timeout=120))  # noqa: E731

    def one(d: Dict[str, Any]) -> tuple:
        m = get(d["manifest_path"])
        path = m["layers"].get("species_refs")
        path = path.get("path") if isinstance(path, dict) else path
        return f"{d['id']}@{m['current_version']}", {k: r["citation"] for k, r in get(path)["species"].items() if r.get("citation")} if path else {}
    with ThreadPoolExecutor(4) as pool:
        read = list(pool.map(one, get("/releases/datasets.json")["datasets"]))
    return sorted(v for v, c in read if c), {k: c for _, cites in read for k, c in cites.items()}


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--data", required=True)
    versions, citations = read_citations(a.parse_args().data.rstrip("/"))
    names = {s[0]: s[1] for g in json.loads((DATA / "genera.json").read_text(encoding="utf-8"))["genera"].values() for s in g.get("s", [])}
    found = described(load()["publications"], citations, names)
    row = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))  # noqa: E731
    OUT.write_text(f'{{"schema":"basinmap-publication-species/1","read":"{date.today()}","from":{row(versions)},"species":{{\n' + ",\n".join(f"{row(i)}:{row(v)}" for i, v in found.items()) + "\n}}\n", encoding="utf-8")
    print({i: len(v) for i, v in found.items()}, sum(map(len, found.values())))
    print("none found for", [p["id"] for p in load()["publications"] if p.get("cited") and p["id"] not in found])
