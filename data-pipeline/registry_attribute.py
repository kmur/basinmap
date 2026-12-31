#!/usr/bin/env python3
"""What an outside source says of a person and a specimen, once the owner has accepted it (Bionomia, 2026-12-31).

    python3 data-pipeline/registry_attribute.py --accept <reviewed.csv> --links <reviewed links.csv> --by <name>

Rows with "yes" under `answer` go into registry/attributions.json: the GBIF record, the person by the Wikidata number, the version read. Somebody without
a card gets a number of their own and no page; the site then leads to the person's page at the source. The volunteers who made the attributions are
private people: the public file says only whether the version names them (`made_by`), and the reviewed list with their numbers stays private.
A link rests on species in `species`, "; " between them; it counts only if every one of them has an accepted attribution to that person.
Run registry_site.py afterwards.
"""
from __future__ import annotations

import argparse
import csv
import json
from datetime import date
from pathlib import Path
from typing import Any, Dict, List

from registry import DATA, HOME, cards, load, problems, write

NAMED, UNNAMED = "a contributor named in that version", "not stated in that version"


def rows_of(path: Path) -> List[Dict[str, str]]:
    with open(path, encoding="utf-8-sig", newline="") as f:
        return [r for r in csv.DictReader(f) if r.get("answer", "").strip().lower() == "yes"]


def accept(rows: List[Dict[str, str]], links: List[Dict[str, str]], reg: Dict[str, Any], by: str, on: str, wikidata: Dict[str, str], first: Dict[str, Dict[str, Any]], species: Dict[str, str]) -> Dict[str, List[Dict[str, Any]]]:
    """The new entities, attributions and links. `wikidata`: number to entity, for those who have a card."""
    known = {**{e["same"]["wikidata"]: e["id"] for e in reg["entities"] if e.get("same", {}).get("wikidata")}, **wikidata}
    named = {e["name"]: e["id"] for e in reg["entities"]}
    top = max(int(e["id"][3:]) for e in reg["entities"])
    new: Dict[str, List[Dict[str, Any]]] = {"entities": [], "attributions": [], "relations": []}
    of: Dict[tuple, Dict[str, Any]] = {}
    had = {(a["agent"], a["record"]) for a in reg["attributions"]}
    for r in rows:
        q = r["wikidata"]
        if q not in known:
            top += 1
            known[q] = f"bm-{top:04d}"
            new["entities"].append({"id": known[q], "type": "person", "name": r["person"], "same": {"wikidata": q, "bionomia": 1}, "years": {"text": f"{r['born']}–{r['died']}", "of": "life", "from": int(r["born"]), "to": int(r["died"])}})
        record, s = f"gbif:{r['gbif']}", first[r["species key"]]
        if s.get("x") or s.get("g") != int(r["gbif"]):
            raise SystemExit(f"{record} is not the first specimen the site shows for {r['species key']}")
        of[q, species[r["species key"]]] = {"species": species[r["species key"]], "taxon": r["species key"], "record": record, "kind": s["t"], "museum": s.get("m", ""), "says": f"type specimen collected by {r['person']}, according to Bionomia", "sensitive": False}
        if (f"wikidata:{q}", record) in had:
            continue
        a = {"source": "bionomia", "entity": known[q], "record": record, "role": "collected", "says": "them", "agent": f"wikidata:{q}", "made_by": NAMED if r["made_on"] else UNNAMED, "made_on": r["made_on"],
             "version": r["version"], "read": r["read"], "review": "confirmed", "by": by, "on": on}
        new["attributions"].append({k: v for k, v in a.items() if v})
    n = max([int(r["id"][2:]) for r in reg["relations"]] or [0])
    for r in links:
        path = [of[r["wikidata"], s] for s in r["species"].split("; ")]
        n += 1
        shown = [s["species"] for s in path[:3]]
        note = f"{len(path)} species: {', '.join(shown)}{f' and {len(path) - 3} more' if len(path) > 3 else ''}"
        page = {"title": "Bionomia", "url": f"https://bionomia.net/{r['wikidata']}"}
        new["relations"].append({"id": f"r-{n:04d}", "type": "named-from", "from": named[r["namer"]], "to": known[r["wikidata"]], "note": note, "origin": "derived", "rule": "types-attributed", "review": "confirmed", "by": by, "on": on,
                                 "evidence": [page, *({"title": f"specimen of {s['species']}", "url": f"https://www.gbif.org/occurrence/{s['record'][5:]}", **s} for s in path[:2])], "path": path})
    return new


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--accept", type=Path, required=True)
    ap.add_argument("--links", type=Path, required=True)
    ap.add_argument("--by", required=True)
    a = ap.parse_args()
    reg, site = load(), cards()
    wikidata = {site[tuple(p)]["wikidata"]: e["id"] for e in reg["entities"] if e["type"] == "person" for p in e.get("pages", []) if site[tuple(p)].get("wikidata")}
    first = json.loads((DATA / "first-specimens.json").read_text(encoding="utf-8"))["species"]
    species = {s[0]: s[1] for g in json.loads((DATA / "genera.json").read_text(encoding="utf-8"))["genera"].values() for s in g.get("s", [])}
    new = accept(rows_of(a.accept), rows_of(a.links), reg, a.by, date.today().isoformat(), wikidata, first, species)
    for k, more in new.items():
        reg[k] = [*reg[k], *more]
    wrong = problems(reg, site)
    if wrong:
        raise SystemExit("\n".join(wrong[:20]))
    for k in new:
        path = HOME / f"{k}.json"
        write(path, {**json.loads(path.read_text(encoding="utf-8")), k: reg[k]}, k)
    print(", ".join(f"{len(v)} {k}" for k, v in new.items()), "added; now run registry_site.py")


if __name__ == "__main__":
    main()
