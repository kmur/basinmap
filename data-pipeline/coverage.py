#!/usr/bin/env python3
"""How well the records cover each genus and family, and why a species has none on our maps: src/frontend/data/coverage.json.

    python3 data-pipeline/coverage.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/coverage.json

Run after genera.py, with any new map. Reads the maps' published files and asks GBIF, about 700 questions in two minutes (the
Red List status of a species without records is asked once and kept in the file; --again asks anew):
  how many records each species has, and how many of them with a place (149 questions for all maps);
  for genera and families whose records are few or crowded (`uneven`), which datasets, kinds of record and countries they are;
  the Red List status of species without records on a map, which the map builds do not look up.
The site makes its sentences from these numbers (coverage.ts); nothing here is a score. Every number is a count that can be
repeated on GBIF. What a count cannot say (why nobody looked, whether a fish is gone) is said nowhere.

Definitions. Recognized: the Catalogue of Life accepts the name and does not call the species extinct. Mapped: a record on our
map, one whose place is not only a country (guessed_places.py). A place that can be used: coordinates in which GBIF finds no fault.
"""
from __future__ import annotations

import argparse
import json
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from genera import genus_of, missing_families
from guessed_places import COL, taxa_of
from species_lite import get

SKIP = {"siluriformes-base", "invasive-watch"}  # a test copy; the watch list repeats other maps' records
# why a recognized species is not on the map: what GBIF holds of it
NONE, NO_PLACE, COUNTRY, OTHER = 0, 1, 2, 3
CROWDED, ONE_BASIN, ENOUGH, FEW_SPECIES = 0.9, 0.8, 50, 5
_quota = threading.Semaphore(6)


def ask(path: str, params: list):
    url = f"https://api.gbif.org{path}?" + urllib.parse.urlencode(params)
    for wait in (2, 6, 15, 40, 0):
        try:
            with _quota, urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as err:
            if err.code == 404:
                return None
            if err.code not in (429, 500, 502, 503, 504) or not wait:
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if not wait:
                raise
        time.sleep(wait)


def facets(params: list) -> tuple[int, dict]:
    doc = ask("/v1/occurrence/search", [("checklistKey", COL), ("limit", 0), ("occurrenceStatus", "PRESENT"), *params]) or {}
    return int(doc.get("count") or 0), {f["field"]: [(c["name"], c["count"]) for c in f["counts"]] for f in doc.get("facets", [])}


def by_species(taxa: list, more: list) -> dict:
    """{species key: records}; GBIF gives at most 1,000 species an answer."""
    out: dict = {}
    for i in range(0, len(taxa), 60):
        at = 0
        while True:
            _n, f = facets([*(("taxonKey", t) for t in taxa[i:i + 60]), ("facet", "speciesKey"), ("facetLimit", 1000), ("facetOffset", at), *more])
            got = f.get("SPECIES_KEY", [])
            out.update(got)
            if len(got) < 1000:
                break
            at += 1000
    return out


def red_list(key: str) -> str:
    doc = ask("/v2/species/match", [("checklistKey", COL), ("usageKey", key)]) or {}
    if str((doc.get("usage") or {}).get("key") or "") != key:
        return ""
    return next((str(s["statusCode"]) for s in doc.get("additionalStatus") or [] if str(s.get("datasetAlias")).upper() == "IUCN" and s.get("statusCode")), "")


def reason(gbif: int, usable: int, country: int) -> int:
    return NONE if not gbif else OTHER if usable > country else COUNTRY if country else NO_PLACE


def measure(rows: list, basins: dict) -> dict:
    """rows: [[key, records on its map, GBIF records, of them with a place, reason or None]]; basins: {key: {basin: records}}."""
    on = sorted((r for r in rows if r[1]), key=lambda r: -r[1])
    there: Counter = Counter()
    for r in on:
        there.update(basins.get(r[0], {}))
    why = Counter(r[4] for r in rows if not r[1])
    return {"n": len(rows), "on": len(on), "why": [why[i] for i in range(4)], "rec": sum(r[1] for r in on), "top": [[r[0], r[1]] for r in on[:2]],
            "basins": len(there), "most": list(there.most_common(1)[0]) if there else [], "in": sum(there.values()), "gbif": sum(r[2] for r in rows), "usable": sum(r[3] for r in rows)}


def uneven(m: dict) -> bool:
    """Should a page speak of it? coverage.ts has the same rule, and says which part of it holds."""
    if m["n"] < FEW_SPECIES:
        return False
    crowded = m["rec"] >= ENOUGH and m["on"] > 2 and sum(t[1] for t in m["top"]) >= CROWDED * m["rec"] and m["basins"] >= 5 and m["most"][1] >= ONE_BASIN * m["in"]
    return m["n"] - m["on"] >= m["n"] / 2 or crowded


def sources(keys: list) -> dict:
    """Where the records with a place of these species come from: [dataset, records] (three), kinds of record, countries (three)."""
    sets, kinds, lands, total = Counter(), Counter(), Counter(), 0
    for i in range(0, len(keys), 100):
        n, f = facets([*(("taxonKey", k) for k in keys[i:i + 100]), ("hasCoordinate", "true"), ("hasGeospatialIssue", "false"), ("facet", "datasetKey"), ("facet", "basisOfRecord"), ("facet", "country"), ("facetLimit", 60)])
        total += n
        sets.update(dict(f.get("DATASET_KEY", [])))
        kinds.update(dict(f.get("BASIS_OF_RECORD", [])))
        lands.update(dict(f.get("COUNTRY", [])))
    return {"of": total, "sets": [list(x) for x in sets.most_common(3)], "kinds": [list(x) for x in kinds.most_common(3)], "lands": [list(x) for x in lands.most_common(3)]}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--again", action="store_true", help="ask for the Red List status of every species anew")
    a = ap.parse_args()
    old = json.loads(a.out.read_text(encoding="utf-8")) if a.out.exists() else {}
    here = a.out.parent
    sets = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]
    nowhere = Counter()
    for p in json.loads((here / "guessed-places.json").read_text(encoding="utf-8"))["points"]:
        nowhere.update(p[6])

    def one(d: dict) -> tuple:
        man = get(a.data, d.get("manifest_path") or "/releases/manifest.json")
        root = f"/releases/{d['version']}"
        taxa = taxa_of((man["provenance"].get("gbif_query") or {}).get("predicate"))
        assert taxa, d["id"]
        # species the map lists without dots are not in its GBIF query (datasets.py no_points)
        taxa += [str(x["key"]) for x in (man["counts"].get("record_rules") or {}).get("no_points") or []]
        return (get(a.data, f"{root}/species_index.json")["species"], get(a.data, f"{root}/species_basins.json")["species"], by_species(taxa, []),
                by_species(taxa, [("hasCoordinate", "true"), ("hasGeospatialIssue", "false")]))

    with ThreadPoolExecutor(6) as ex:
        read = list(ex.map(one, sets))
    best: dict = {}  # each species once, from the map with most of its records, as genera.py has it
    basins: dict = {}
    gbif, usable = Counter(), Counter()
    for index, rows, every, placed in read:
        for k, n in every.items():
            gbif[k] = max(gbif[k], n)
        for k, n in placed.items():
            usable[k] = max(usable[k], n)
        for s in index:
            n = int(s.get("occurrence_count") or 0)
            if s["key"] not in best or n > best[s["key"]][0]:
                best[s["key"]] = (n, s)
                basins[s["key"]] = {str(r[0]): int(r[2]) for r in rows.get(s["key"], [])}
    missing = missing_families()
    genera, families, extinct, species = defaultdict(list), defaultdict(list), Counter(), {}
    for key, (n, s) in sorted(best.items()):
        g = genus_of(s["name"])
        if not g or s.get("provisional"):
            continue
        if s.get("extinct"):
            extinct[g] += 1
            if not n:
                species[key] = [gbif[key], usable[key], -1]
            continue
        why = None if n else reason(gbif[key], usable[key], nowhere[key])
        row = [key, n, gbif[key], max(0, usable[key] - nowhere[key]), why]
        genera[g].append(row)
        families[s.get("family") or missing.get(g) or ""].append(row)
        if not n:
            species[key] = [gbif[key], usable[key], why]
    families.pop("", None)
    known = {} if a.again else {k: v[3] for k, v in old.get("species", {}).items() if len(v) > 3}
    todo = [k for k in species if k not in known]
    print(len(species), "species without a mapped record,", len(todo), "to ask for on the Red List", flush=True)
    with ThreadPoolExecutor(6) as ex:
        known.update(zip(todo, ex.map(red_list, todo)))
        out = {part: {name: measure(rows, basins) for name, rows in sorted(of.items())} for part, of in (("genera", genera), ("families", families))}
        flagged = [(part, name) for part in out for name, m in out[part].items() if uneven(m) and m["usable"]]
        for (part, name), src in zip(flagged, ex.map(lambda f: sources([r[0] for r in (genera if f[0] == "genera" else families)[f[1]] if r[3]]), flagged)):
            out[part][name]["src"] = src
            if src["of"] and dict(src["kinds"]).get("FOSSIL_SPECIMEN", 0) >= src["of"] / 2:  # a family the Catalogue does not call extinct
                out[part][name]["fossil"] = 1
        ids = sorted({s[0] for part, name in flagged for s in out[part][name]["src"]["sets"]})
        titles = dict(zip(ids, ex.map(lambda i: str((ask(f"/v1/dataset/{i}", []) or {}).get("title") or i), ids)))
    for g, n in extinct.items():
        out["genera"].setdefault(g, measure([], {}))["gone"] = n
    doc = {"schema": "basinmap-coverage/1", "about": "Counts, not scores: see data-pipeline/coverage.py. genera and families: n recognized living species, on with a mapped record, why the others have none [no GBIF record, records without a usable place, only a country, other], rec mapped records, top the two species with most, basins with records (level 6), most [the basin with most, records], in records in basins, gbif all GBIF records, usable those with a place, gone extinct species, fossil 1 = most records are fossils, src where the records come from. species: those without a mapped record [GBIF records, with coordinates, reason as in `why` or -1 extinct, Red List].",
           "asked": time.strftime("%Y-%m-%d"), "maps": {d["id"]: d["version"] for d in sets}, "datasets": titles, **out, "species": {k: [*v, known.get(k, "")] for k, v in species.items()}}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n"').replace('],"', '],\n"') + "\n", encoding="utf-8")
    print(len(out["genera"]), "genera,", sum(p == "genera" for p, _ in flagged), "uneven;", len(out["families"]), "families,", sum(p == "families" for p, _ in flagged), "uneven;", Counter(v[2] for v in species.values()), a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
