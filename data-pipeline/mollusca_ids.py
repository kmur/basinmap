#!/usr/bin/env python3
"""The freshwater mussels of our map in MolluscaBase: src/frontend/data/mollusca-ids.json {ids: {our key: AphiaID}}, and which
family each of their genera belongs to. Read from ChecklistBank's copy of MolluscaBase (dataset 1130, CC BY), which carries the
AphiaIDs of MolluscaBase and WoRMS. A species gets a number only when MolluscaBase accepts exactly its name, or lists it as a
synonym that leads to one accepted name whose page then opens; its author's year must not contradict ours. Nothing is matched by
likeness. The families are printed for src/frontend/genusfamilies.ts, because the Catalogue of Life leaves those of most mussels blank.

  python data-pipeline/mollusca_ids.py SPECIES_INDEX.json"""
import json
import re
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path

API = "https://api.checklistbank.org/dataset/1130/nameusage/search"
ORDER = "urn:lsid:marinespecies.org:taxname:160326"  # Unionida
OUT = Path(__file__).resolve().parents[1] / "src" / "frontend" / "data" / "mollusca-ids.json"
number = lambda lsid: int(str(lsid).rsplit(":", 1)[-1])
year = lambda s: (re.findall(r"1[789]\d\d|20\d\d", str(s or "")) or [""])[-1]


def pages(**q):
    at = 0
    while True:
        url = API + "?" + "&".join(f"{k}={v}" for k, v in {"TAXON_ID": ORDER, "limit": 1000, "offset": at, **q}.items())
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "basinmap build"}), timeout=120) as r:
            doc = json.load(r)
        yield from doc.get("result") or []
        at += 1000
        if at >= doc.get("total", 0):
            return


def match(rows, usages):
    """{key: AphiaID} of our species; usages: [(name, author, id)] of accepted names."""
    by = defaultdict(list)
    for name, author, number_ in usages:
        by[name].append((author, number_))
    out = {}
    for r in rows:
        hits = by.get(r["name"], [])
        if len(hits) == 1 and (not year(hits[0][0]) or not year(r.get("authorship")) or year(hits[0][0]) == year(r.get("authorship"))):
            out[str(r["key"])] = hits[0][1]
    return out


def main():
    rows = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["species"]
    usages, family = [], {}
    for x in pages(rank="species", status="accepted"):
        n = x["usage"]["name"]
        usages.append((n["scientificName"], n.get("authorship", ""), number(x["id"])))
        up = {c["rank"]: c["name"] for c in x.get("classification") or []}
        if up.get("family") and up.get("genus"):
            family.setdefault(up["genus"], up["family"])
    ids = match(rows, usages)
    OUT.write_text(json.dumps({"schema": "basinmap-mollusca-ids/1", "about": "Our key of a mussel: its AphiaID in MolluscaBase and WoRMS. From ChecklistBank's copy of MolluscaBase (CC BY 4.0), made by data-pipeline/mollusca_ids.py.", "ids": dict(sorted(ids.items()))}, separators=(",", ":")) + "\n", encoding="utf-8")
    blank = {r["genus"] for r in rows if r.get("genus") and not r.get("family") and r.get("occurrence_count")}
    fams = defaultdict(list)
    for g in sorted(blank):
        if g in family:
            fams[family[g]].append(g)
    print(f"{len(ids)} of {len(rows)} species, {sum(1 for r in rows if r.get('occurrence_count') and str(r['key']) in ids)} of {sum(1 for r in rows if r.get('occurrence_count'))} with records")
    for f, gs in sorted(fams.items()):
        print(f'  {f}: "{" ".join(gs)}",')
    print("no family:", sorted(blank - set(family)))
    for r in rows:
        if r.get("family") and family.get(r["genus"]) and family[r["genus"]] != r["family"]:
            print("differs:", r["genus"], r["family"], family[r["genus"]])


if __name__ == "__main__":
    main()
