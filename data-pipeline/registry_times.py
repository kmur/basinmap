#!/usr/bin/env python3
"""Years that do not fit a person: a list for review, never a correction.

    python3 data-pipeline/registry_times.py --out <a private folder outside the repository>

Reads the files of the site only (offline, seconds) and writes `times.csv`. The museum's record stays as it is, and so does the page: a year may be
that of the museum's book, of a later look at the specimen, of a paper printed after somebody's death, or of a namesake. `registry.py check`
refuses the links that time forbids; this list is for what stands on the pages themselves.

  collecting   a record with the person as collector, from before the age of 15 or after the death
  giving       the same with the person as giver only: executors and widows gave collections too
  naming       a species of the person's own list, named before the age of 15 or more than 3 years after the death
  drawing      a dated drawing outside the artist's life
  label        a first specimen whose label has the person's confirmed name, outside the life
  honored      a species named after somebody long before their first known work, where we have no year of birth
"""
from __future__ import annotations

import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any, Dict, Iterable, List, Tuple

from registry import DATA, LATE, ROOT, alive, cards, lives, load, private_place, year_in
from registry_site import on_label
from registry import plain

LONG = 30  # years between an honor and the first work we know that make it doubtful, where no birth is known


def rows(reg: Dict[str, Any], life: Dict[str, Any], people: List[Dict[str, Any]], authors: Dict[str, Dict[str, Any]], drawings: Dict[str, Dict[str, Any]], first: Dict[str, Any]) -> Iterable[Tuple[str, str, int, str, str, str]]:
    of = {tuple(p): e["id"] for e in reg["entities"] for p in e.get("pages", [])}
    kind = {e["id"]: e["type"] for e in reg["entities"]}
    life = {i: v for i, v in life.items() if kind[i] == "person"}  # an expedition's years are not a life
    known: Dict[str, List[int]] = {}
    for p in people:
        i = of["collector", p["id"]]
        known.setdefault(i, []).extend([r["y"] for r in p["records"] if r.get("y")] + [year_in(s["by"]) for s in p["named"] if year_in(s["by"])])
        for r in p["records"]:
            bad = alive(life.get(i, {}), r.get("y") or 0)
            if bad and not r.get("a"):
                yield "giving" if r.get("d") or p.get("given") else "collecting", i, r["y"], bad, r["s"], f"https://www.gbif.org/occurrence/{r['g']}" if r.get("g") and not r.get("x") else ""
        for s in p["named"]:
            bad = alive(life.get(i, {}), year_in(s["by"]), LATE)
            if bad:
                yield "naming", i, year_in(s["by"]), bad, f"{s['s']} {s['by']}", ""
    for person, doc in authors.items():
        i = of["ichthyologists", person]
        for s in doc.get("species", []):
            known.setdefault(i, []).append(year_in(s["a"]))
            bad = alive(life.get(i, {}), year_in(s["a"]), LATE)
            if bad:
                yield "naming", i, year_in(s["a"]), bad, f"{s['s']} {s['a']}", ""
        for s in doc.get("gone", []):
            bad = alive(life.get(i, {}), s.get("y") or 0, LATE)
            if bad:
                yield "naming", i, s["y"], bad, f"{s['s']}, today {s['now']}", ""
    for person, doc in drawings.items():
        i = of["illustrators", person]
        for d in doc["drawings"]:
            years = [int(y) for y in re.findall(r"\b1[789]\d\d\b", d.get("date", ""))]
            bad = alive(life.get(i, {}), max(years or [0]))
            if bad:
                yield "drawing", i, max(years), bad, ", ".join(f.get("s") or f.get("lib", "") for f in d.get("fish", [])), d.get("url", "")
    names: Dict[str, List[Dict[str, Any]]] = {}
    for n in reg["names"]:
        names.setdefault(plain(n["name"]), []).append(n)
    for s in first.values():
        for _, i in on_label(s, names) if s.get("y") else []:
            bad = alive(life.get(i, {}), s["y"])
            if bad:
                yield "label", i, s["y"], bad, s.get("o", ""), f"https://www.gbif.org/occurrence/{s['g']}" if s.get("g") and not s.get("x") else ""
    for r in reg["eponyms"]:
        work = [y for y in known.get(r["entity"], []) if y]
        if not life.get(r["entity"], {}).get("from") and work and year_in(r["by"]) < min(work) - LONG:
            yield "honored", r["entity"], year_in(r["by"]), f"{min(work) - year_in(r['by'])} years before the first work we know", r["name"], r.get("source", "")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, required=True)
    out = private_place(ap.parse_args().out, ROOT)
    read = lambda n: json.loads((DATA / f"{n}.json").read_text(encoding="utf-8"))  # noqa: E731
    reg, site = load(), cards()
    found = list(rows(reg, lives(reg, site), read("collectors")["people"], {i: read(f"ichthyologist-{i}") for k, i in site if k == "ichthyologists"}, {i: read(f"illustrator-{i}") for k, i in site if k == "illustrators"},
                      read("first-specimens")["species"]))
    name = {e["id"]: e["name"] for e in reg["entities"]}
    out.mkdir(parents=True, exist_ok=True)
    with (out / "times.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["what", "person", "year", "why", "species", "record", "answer", "remark"])
        w.writerows([k, name[i], y, why, s, url, "", ""] for k, i, y, why, s, url in found)
    print(len(found), "to look at;", Counter((k, name[i]) for k, i, *_ in found).most_common(60))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
