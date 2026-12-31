#!/usr/bin/env python3
"""Places on the people's pages that do not fit: a list to look through, never a correction.

    python3 data-pipeline/place_audit.py --out place-audit.csv

Reads the records of /collector and the type specimens of /ichthyologists as they are in src/frontend/data and asks four things:

- `point`: do the museum's coordinates lie in the country that the museum gives? Tested against simplified outlines, so only points more
  than NEAR degrees outside count, and small islands and the sea are left out.
- `words`: do the same words for a place stand under different countries, on one person's page or on several?
- `alone`: is it one of at most two records in a country, for a person with FEW records or more elsewhere, and does the country not touch
  any of the others? A traveler can have been there: this is a question.
- `label`: does the shared table of old place names (label-places.json) put the place in another country than the museum?

What somebody has looked into stands in label-places.json with the answer and its source, which the table repeats: a record with an empty
`answer` is an open question. The museum's own words are never changed; ours are shown beside them.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional, Tuple

DATA = Path(__file__).parents[1] / "src/frontend/data"
NEAR, FEW = 0.35, 40
Ring = List[Tuple[float, float]]


def decode(text: str) -> List[Ring]:
    """The rings of country-shapes.txt (place_shapes.py writes them, minimap.ts reads them the same way)."""
    units, *rings = text.split(" ")
    out = []
    for s in rings:
        ring, i, lat, lon = [], 0, 0, 0
        while i < len(s):
            step = []
            for _ in range(2):
                v = shift = 0
                while True:
                    b = ord(s[i]) - 63
                    i += 1
                    v |= (b & 0x1F) << shift
                    shift += 5
                    if b < 0x20:
                        break
                step.append(~(v >> 1) if v & 1 else v >> 1)
            lat, lon = lat + step[0], lon + step[1]
            ring.append((lon / int(units), lat / int(units)))
        if len(ring) > 2:
            out.append(ring)
    return out


def countries(path: Path = DATA / "country-shapes.txt") -> Dict[str, List[Ring]]:
    rows = (line.split("\t", 1) for line in path.read_text("utf-8").splitlines() if "\t" in line)
    return {code: decode(text) for code, text in rows if re.fullmatch(r"[A-Z]{2}", code)}


def inside(lon: float, lat: float, ring: Ring) -> bool:
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def away(lon: float, lat: float, rings: List[Ring]) -> float:
    """How far a point lies outside a country, in degrees; 0 inside."""
    if any(inside(lon, lat, r) for r in rings):
        return 0.0
    best = 999.0
    for r in rings:
        for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
            dx, dy = x2 - x1, y2 - y1
            t = max(0.0, min(1.0, ((lon - x1) * dx + (lat - y1) * dy) / (dx * dx + dy * dy))) if dx or dy else 0.0
            best = min(best, ((x1 + t * dx - lon) ** 2 + (y1 + t * dy - lat) ** 2) ** 0.5)
    return best


def country_at(lon: float, lat: float, shapes: Dict[str, List[Ring]]) -> str:
    return next((c for c, rings in shapes.items() if any(inside(lon, lat, r) for r in rings)), "")


def words(text: Any) -> str:
    plain = unicodedata.normalize("NFKD", str(text or "")).encode("ascii", "ignore").decode().lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", plain).split())


def rows(data: Path = DATA) -> Iterator[Dict[str, Any]]:
    """Every record with a place on a person's page. Places kept back, by the file or by careful-species.json, are not looked at."""
    two = lambda name: " ".join(name.lower().split()[:2])
    careful = json.loads((data / "careful-species.json").read_text("utf-8"))
    names = {two(n) for n in [*careful["species"].values(), *careful["withheld"]]}
    shown = lambda key, name: key not in careful["species"] and two(name) not in names
    for p in json.loads((data / "collectors.json").read_text("utf-8"))["people"]:
        for r in p["records"]:
            if not r.get("x") and not r.get("a") and shown(r.get("k", ""), r["s"]):
                yield {"page": f"/collector?who={p['id']}", "s": r["s"], "c": r["c"], "p": r.get("p", ""), "xy": None if r.get("v") else r.get("xy"), "g": r.get("g"), "m": r["m"], "n": r.get("n", "")}
    for f in sorted(data.glob("ichthyologist-*.json")):
        p = json.loads(f.read_text("utf-8"))
        for s in p["species"]:
            for t in s.get("t", []):
                if not t.get("x") and shown(s.get("k", ""), s["s"]):
                    yield {"page": f"/ichthyologists?who={p['id']}", "s": s["s"], "c": t["c"], "p": t.get("p", ""), "xy": None, "g": t.get("g"), "m": t.get("h", ""), "n": t.get("n", "")}


def table(data: Path = DATA) -> List[Dict[str, Any]]:
    path = data / "label-places.json"
    return json.loads(path.read_text("utf-8"))["places"] if path.exists() else []


def plain(text: Any) -> str:
    """Lower case without accents, as labelplaces.ts writes a label before it looks."""
    return "".join(c for c in unicodedata.normalize("NFKD", str(text or "")) if not unicodedata.combining(c)).lower()


def on_label(places: List[Dict[str, Any]], text: str, country: str, g: Any = None) -> Optional[Dict[str, Any]]:
    """The entry for a record, as labelplaces.ts finds it: by its number on GBIF, or by the words of its label and the country it has."""
    t = plain(text)
    return next((q for q in places if g in q.get("g", ()) or q.get("find") and country in q["in"] and re.search(q["find"], t)), None)


DISPUTED = {("AR", "FK")}  # the Falklands: museums give either


def astray(xy: Any, given: str, ours: List[str], shapes: Dict[str, List[Ring]]) -> str:
    """Why a point cannot be the place of its record, or "": 0, 0, or clearly outside the country the museum gives and the one we read on the label."""
    if not xy or not xy[0] and not xy[1]:
        return "0, 0 stands for no point" if xy else ""
    lands = [c for c in {given, *ours} if c in shapes]
    if not lands or given and given not in shapes and given != "ZZ" or any(away(xy[0], xy[1], shapes[c]) <= NEAR for c in lands):
        return ""
    there = country_at(xy[0], xy[1], shapes)
    return f"the point lies in {there}" if there and (given, there) not in DISPUTED else ""


def audit(found: List[Dict[str, Any]], shapes: Dict[str, List[Ring]], places: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    add = lambda kind, r, why: out.append({"question": kind, "why": why, **r})
    for r in found:
        q = on_label(places, r["p"], r["c"], r["g"])
        why = astray(r["xy"], r["c"], q["c"] if q else [], shapes)
        if why:
            add("point", r, why)
        if q and r["c"] not in q["c"]:
            add("label", r, f"{q['now']}: {' or '.join(q['c'])}")
    by: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in found:
        w = words(r["p"])
        if len(w) > 5 and r["c"] and r["c"] != "ZZ":
            by[w].append(r)
    for same in by.values():
        n = Counter(r["c"] for r in same)
        if len(n) > 1:
            most = n.most_common(1)[0]
            for r in same:
                if r["c"] != most[0]:
                    add("words", r, f"{most[1]} other records with these words are under {most[0]}")
    touch = lambda a, b: a in shapes and b in shapes and any(away(x, y, shapes[b]) < 0.3 for ring in shapes[a] for x, y in ring[::3])
    pages: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in found:
        pages[r["page"]].append(r)
    for mine in pages.values():
        n = Counter(r["c"] for r in mine if r["c"])
        if not mine[0]["page"].startswith("/collector") or sum(n.values()) < FEW:
            continue  # people who named fishes had them sent from everywhere
        main = [c for c, k in n.items() if k > 2]
        for c in [c for c, k in n.items() if k <= 2 and c != "ZZ"]:
            if not any(touch(c, m) for m in main):
                for r in mine:
                    if r["c"] == c:
                        add("alone", r, f"one of {n[c]} in {c}, among {sum(n.values())}")
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    places = table()
    found = audit(list(rows()), countries(), places)
    answer = lambda r: on_label(places, r["p"], r["c"], r["g"])
    with a.out.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["question", "page", "species", "country_given", "locality_as_written", "longitude", "latitude", "museum", "catalogNumber", "gbif_record", "why", "answer", "source"])
        for r in found:
            q = answer(r)
            w.writerow([r["question"], r["page"], r["s"], r["c"], r["p"], *(r["xy"] or ("", "")), r["m"], r["n"], f"https://www.gbif.org/occurrence/{r['g']}" if r["g"] else "", r["why"], *((f"{q['now']} ({'/'.join(q['c'])}, {q['sure']}): {q['why']}", q["source"][1]) if q else ("", ""))])
    n = Counter((r["question"], "answered" if answer(r) else "open") for r in found)
    print(len(found), dict(n))


if __name__ == "__main__":
    main()
