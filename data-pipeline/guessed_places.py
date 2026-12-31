#!/usr/bin/env python3
"""Records whose place is only a country: src/frontend/data/guessed-places.json.

    python3 data-pipeline/guessed_places.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/guessed-places.json

One dataset on GBIF (iBOL, records mined from GenBank) gives a record known only as "China" the middle of China, 38.07 N
104.69 E, a point in the Tengger Desert. GBIF's own check for such points misses it, and its downloads leave out the field
that says so. The map builds counted 251 fishes in that desert basin, and 1,853 species in basins of 196 countries. The points
are in guessed_places.json. This asks GBIF which species have how many records at each (one question a point, half a minute)
and which of them each map counts there, so the site leaves them out of its basins without new map builds (guessedplaces.ts).

Later builds leave these records out of basins themselves (far_records.py), so `maps` names the releases this file is for.
The pipeline scripts read species_basins.json through species_lite.get, which leaves the same records out.
"""
from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
COL = "7ddf754f-d193-4cc9-b351-99906754a03b"  # the Catalogue of Life checklist on GBIF, whose keys the maps use


def ask(params: list) -> dict:
    url = "https://api.gbif.org/v1/occurrence/search?" + urllib.parse.urlencode([("checklistKey", COL), *params])
    for wait in (3, 8, 20, 0):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except (urllib.error.URLError, TimeoutError):
            if not wait:
                raise
            time.sleep(wait)
    return {}


def taxa_of(predicate: dict) -> list:
    """The groups a map's GBIF download asked for."""
    if not predicate or predicate.get("type") == "not":
        return []
    if predicate.get("key") == "TAXON_KEY":
        return [str(v) for v in predicate.get("values") or [predicate.get("value")]]
    return [t for p in predicate.get("predicates", []) for t in taxa_of(p)]


def unnamed_at(dataset: str, lat: float, lon: float, taxa: list) -> int:
    """Records of these groups at a point that are not named to a species."""
    out = 0
    for i in range(0, len(taxa), 60):
        doc = ask([("limit", 0), ("datasetKey", dataset), ("decimalLatitude", lat), ("decimalLongitude", lon), *(("taxonKey", t) for t in taxa[i:i + 60]), ("facet", "speciesKey"), ("facetLimit", 1000)])
        out += doc["count"] - sum(c["count"] for f in doc.get("facets", []) for c in f["counts"])
    return max(0, out)


def species_at(dataset: str, lat: float, lon: float) -> dict:
    """{species key: records} of the dataset at one point. GBIF gives at most 1,000 values a question."""
    out: dict = {}
    while True:
        doc = ask([("limit", 0), ("datasetKey", dataset), ("decimalLatitude", lat), ("decimalLongitude", lon), ("facet", "speciesKey"),
                   ("facetLimit", 1000), ("facetOffset", len(out))])
        got = {c["name"]: c["count"] for f in doc.get("facets", []) for c in f["counts"]}
        out.update(got)
        if len(got) < 1000:
            return out


def by_basin(points: list) -> dict:
    """points: [country, lat, lon, level 3, level 6, level 8, {key: records}] -> {level 6 basin: {key: records}}"""
    out: dict = defaultdict(dict)
    for p in points:
        for k, n in p[6].items():
            if p[4]:
                out[str(p[4])][k] = out[str(p[4])].get(k, 0) + n
    return out


def sound(species: dict, guessed: dict) -> dict:
    """species_basins.json's {key: [[basin, first year, records, introduced]]} without the records at such points."""
    if not guessed:
        return species
    out = {}
    for key, rows in species.items():
        if any(key in guessed.get(str(r[0]), ()) for r in rows):
            rows = [[r[0], r[1], n, *r[3:]] for r in rows if (n := r[2] - guessed.get(str(r[0]), {}).get(key, 0)) > 0]
        out[key] = rows
    return out


def placed(index: list, points: list) -> list:
    """The rows of species_index.json with only the records that have a place."""
    n: dict = defaultdict(int)
    for p in points:
        for k, v in p[6].items():
            n[k] += v
    return [{**s, "occurrence_count": max(0, int(s.get("occurrence_count") or 0) - n[s["key"]])} if n.get(s["key"]) else s for s in index]


def less(species: dict, guessed: dict, points: list, parent: dict, threatened: set) -> dict:
    """What a map's basins count too much: {basin of level 3, 6 or 8: [records, species, threatened species]}."""
    small: dict = defaultdict(set)
    for p in points:
        small[str(p[4])].add(str(p[5]))
    out: dict = defaultdict(lambda: [0, 0, 0])
    for key, rows in species.items():
        n = {str(r[0]): int(r[2]) for r in rows}
        off = {b: min(k, guessed[b][key]) for b, k in n.items() if key in guessed.get(b, ())}
        for b, k in off.items():
            top = parent.get(b, "")
            for at in (b, *(small[b] if len(small[b]) == 1 else ()), *([top] if top else ())):
                out[at][0] += k
                if at != top and k == n[b]:
                    out[at][1] += 1
                    out[at][2] += key in threatened
        for top in {parent.get(b, "") for b in off} - {""}:
            if all(off.get(x) == n[x] for x in n if parent.get(x, "") == top):
                out[top][1] += 1
                out[top][2] += key in threatened
    return dict(out)


def main() -> None:
    from species_lite import SKIP, read  # `read`: as published, with these records still in

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    src = json.loads((HERE / "guessed_places.json").read_text(encoding="utf-8"))
    names = json.loads((HERE.parent / "src/frontend/data/basin-names-world.json").read_text(encoding="utf-8"))["basins"]
    top = {str(b[1]): str(b[0]) for b in names if len(str(b[1])) == 3}
    parent = {str(b[0]): top.get(str(b[1])[:3], "") for b in names if len(str(b[1])) == 6}
    maps = [d for d in read(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]

    def one(d: dict) -> tuple:
        root = f"/releases/{d['version']}"
        query = read(a.data, d.get("manifest_path") or "/releases/manifest.json")["provenance"].get("gbif_query") or {}
        return read(a.data, f"{root}/species_index.json")["species"], read(a.data, f"{root}/species_basins.json")["species"], taxa_of(query.get("predicate"))

    with ThreadPoolExecutor(8) as ex:
        found = list(ex.map(lambda p: species_at(src["dataset"], p[1], p[2]), src["points"]))
        docs = list(ex.map(one, maps))
    own = {k for _i, rows, _t in docs for k in rows}
    points = [[*p, {k: n for k, n in sorted(f.items()) if k in own}] for p, f in zip(src["points"], found)]
    points = [p for p in points if p[6]]
    guessed = by_basin(points)
    over = {d["id"]: less(rows, guessed, points, parent, {s["key"] for s in index if s.get("iucn") in ("CR", "EN", "VU")}) for d, (index, rows, _t) in zip(maps, docs)}
    pairs = [(d["id"], p, taxa) for d, (_i, rows, taxa) in zip(maps, docs) for p in points if p[4] and taxa and any(k in rows for k in p[6])]
    unnamed: dict = defaultdict(dict)
    with ThreadPoolExecutor(8) as ex:
        for (mid, p, _t), n in zip(pairs, ex.map(lambda x: unnamed_at(src["dataset"], x[1][1], x[1][2], x[2]), pairs)):
            if n:
                unnamed[mid][p[4]] = unnamed[mid].get(p[4], 0) + n
                for at in p[3:6]:
                    over[mid].setdefault(at, [0, 0, 0])[0] += n
    lost: dict = {}  # how many basins each species loses altogether
    for _i, rows, _t in docs:
        for key, r in rows.items():
            if gone := sum(int(x[2]) <= guessed.get(str(x[0]), {}).get(key, 0) for x in r):
                lost[key] = gone
    doc = {"schema": "basinmap-guessed-places/1", "about": "Records whose place is only a country, given its middle by one dataset. points: [country, latitude, longitude, basin of level 3, 6 and 8, {species: records}]; less: what each map's basins count too much, [records, species, threatened species]; unnamed: records there that are not named to a species, by map and level 6 basin; lost: basins that a species is in by such records alone. Made by data-pipeline/guessed_places.py.",
           "asked": time.strftime("%Y-%m-%d"), "dataset": src["dataset"], "maps": {d["id"]: d["version"] for d in maps}, "points": points, "lost": dict(sorted(lost.items())), "unnamed": unnamed, "less": {m: dict(sorted(v.items())) for m, v in over.items() if v}}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace("}],[", "}],\n[") + "\n", encoding="utf-8")
    level6 = [v for m in over.values() for b, v in m.items() if b[1:3] == "06"]
    print(len(points), "points", sum(v[0] for v in level6), "records", sum(v[1] for v in level6), "species in a basin for no other record", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
