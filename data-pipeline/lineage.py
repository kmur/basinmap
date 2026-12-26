#!/usr/bin/env python3
"""What was merged into each species, and what was split off: src/frontend/data/lineage.json, drawn on the species reports.

    python3 data-pipeline/lineage.py --data <the site's public data address> --out src/frontend/data/lineage.json

From the synonyms of the Catalogue of Life (ChecklistBank). Under a minute. Run it after new maps.
- `in`: names of other fishes, each with its own author, that are counted as this species today: [name, author and year].
- `out`: forms that somebody once listed as a subspecies of it ("Epiplatys sexfasciatus togolensis") and that belong to another species
  today: [last word, author and year, today's species, its key if it is on a map].
The year is that of the name. The Catalogue does not say who moved a form or when, nor of a split that left no such name, and it follows
one opinion where specialists differ. A name in another genus alone is not a merger, and neither is a misspelling.
"""
from __future__ import annotations

import argparse
import json
import re
import unicodedata
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import urlencode

from first_specimens import written
from ichthyologists import CATALOGUE, CHECKLISTBANK, stem
from killi_collectors import get

GROUPS = ["8VR36", "LB", "CK", "VSPGJ", "6225G", "7NFLX", "7NFQ9", "B6L8S", "93G", "6QV"]  # ray-finned, cartilaginous and lungfishes, crayfishes, mussels, poison frogs
LAMPREYS = "Petromyzontiformes"
KILLIFISH = Path(__file__).parents[1] / "src/frontend/data/killi-names.json"


def synonyms(ex: ThreadPoolExecutor) -> List[Dict[str, Any]]:
    """Every synonym of species or subspecies rank in the groups that have a map."""
    base = f"{CHECKLISTBANK}/dataset/{CATALOGUE}/nameusage/search?"
    lampreys = get(base + urlencode({"q": LAMPREYS, "type": "EXACT", "content": "SCIENTIFIC_NAME", "status": "accepted", "limit": 1}))["result"]
    def page(q: tuple) -> Dict[str, Any]:
        return get(base + urlencode({"TAXON_ID": q[0], "status": "synonym", "rank": q[1], "sortBy": "NAME", "limit": 1000, "offset": q[2]}))
    parts = [(g, rank) for g in [*GROUPS, *(u["usage"]["id"] for u in lampreys)] for rank in ("species", "subspecies", "variety")]
    totals = list(ex.map(lambda p: page((*p, 0)).get("total") or 0, parts))
    pages = [(*p, at) for p, n in zip(parts, totals) for at in range(0, n, 1000)]
    return [u["usage"] for r in ex.map(page, pages) for u in r.get("result") or []]


def alike(a: str, b: str) -> float:
    """How alike two last words are, whatever their ending: 1 for the same word, "guentheri" and "güntheri" too."""
    plain = lambda w: stem(re.sub("ae|oe|ue", lambda m: m[0][0], unicodedata.normalize("NFKD", w).encode("ascii", "ignore").decode().lower()))
    return 1.0 if plain(a) == plain(b) else SequenceMatcher(None, plain(a), plain(b)).ratio()


def put(seen: Dict[tuple, List[str]], last: str, author: str, year: int, row: List[str], better: bool) -> None:
    """Adds a name once: the same word, or a like one of the same author and year, is another spelling or another genus."""
    same = next((k for k in seen if alike(k[0], last) == 1 or k[1:] == (author, year) and alike(k[0], last) >= 0.7), None)
    if same is None:
        seen[last, author, year] = row
    elif better and year <= same[2]:
        seen[same] = row


def lineage(usages: List[Dict[str, Any]], known: Dict[str, List[Any]]) -> Dict[str, Dict[str, List[List[str]]]]:
    names: Dict[str, Dict[str, Any]] = {}  # today's species, by key
    carried = defaultdict(set)  # who has been called "Epiplatys sexfasciatus": more than one, and a subspecies of it could be anybody's
    rows = []
    for u in usages:
        now, words = u.get("accepted") or {}, u["name"]["scientificName"].split()
        if not now or now["name"].get("rank") != "species" or not all(w.replace("-", "").isalpha() for w in words) or len(words) not in (2, 3):
            continue
        names[now["id"]] = now["name"]
        rows.append((words, (u["name"].get("authorship") or "").strip('"'), now["id"]))
        if len(words) == 2:
            carried[words[0], stem(words[1])].add(now["id"])
    for key, n in names.items():
        g, e = n["scientificName"].split()[:2]
        carried[g, stem(e)].add(key)
    for key, (name, *_rest) in known.items():
        carried[name.split()[0], stem(name.split()[1])].add(key)
    out: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"in": {}, "out": {}})
    for words, by, key in rows:
        author, year = written(by)
        own_author, own_year = written(names[key].get("authorship") or "")
        last, own_last = words[-1], names[key]["scientificName"].split()[1]
        if not year or not author or not by.isprintable() or re.search(r"[\u4e00-\u9fff]", by):  # Chinese lists repeat the others
            continue
        near = alike(last, own_last)
        if key in known and near < 0.85 and not (near >= 0.7 and (author, year) == (own_author, own_year)):
            put(out[key]["in"], last, author, year, [" ".join(words), by], not by.startswith("("))
        if len(words) == 3 and stem(words[2]) != stem(words[1]):
            under = carried[words[0], stem(words[1])]
            whole = next(iter(under)) if len(under) == 1 else ""
            if whole in known and whole != key and stem(known[whole][0].split()[1]) == stem(words[1]):
                put(out[whole]["out"].setdefault(key, {}), last, author, year, [last, by.strip("()"), names[key]["scientificName"], key if key in known else ""], (author, year) == (own_author, own_year))
    rows_of = lambda v: {"in": v["in"].values(), "out": [r for forms in v["out"].values() for r in forms.values()]}
    return {k: {side: sorted(rs, key=lambda r: (written(r[1])[1], r[0])) for side, rs in rows_of(v).items() if rs} for k, v in sorted(out.items()) if v["in"] or v["out"]}


def with_killifish(rows: Dict[str, Any], known: Dict[str, List[Any]], names: List[Dict[str, Any]]) -> None:
    """/killi-names has mergers that the Catalogue leaves out."""
    for n in names:
        had = rows.get(n.get("k"), {}).get("in", [])
        more = [o for o in n["o"] if n.get("k") in known and written(o[1])[1] and max([alike(o[0].split()[-1], n["s"].split()[1]), *(alike(o[0].split()[-1], h[0].split()[-1]) for h in had)]) < 0.85]
        if more:
            rows.setdefault(n["k"], {})["in"] = sorted([*had, *more], key=lambda r: (written(r[1])[1], r[0]))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data", required=True, help="the site's public data address")
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    known = get(f"{a.data.rstrip('/')}/releases/species-maps.json")["species"]
    with ThreadPoolExecutor(6) as ex:
        found = synonyms(ex)
    rows = lineage(found, known)
    with_killifish(rows, known, json.loads(KILLIFISH.read_text("utf-8"))["species"])
    a.out.write_text('{"schema":"basinmap-lineage/1","read":"%s","species":{\n' % date.today().isoformat()
                     + ",\n".join(f"{json.dumps(k)}:{json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in sorted(rows.items())) + "\n}}\n", encoding="utf-8")
    print(len(found), "synonyms;", len(rows), "species;", sum("in" in v for v in rows.values()), "with mergers,", sum("out" in v for v in rows.values()), "with a split")


if __name__ == "__main__":
    main()
