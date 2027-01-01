#!/usr/bin/env python3
"""Rivers that have an article in the English Wikipedia but give no basin its name: src/frontend/data/small-rivers.json.

    python3 data-pipeline/small_rivers.py --work DIR

A basin bears the name of the river with most water at its outlet, so a tributary inside it was unknown to the search (the
Mbiné, in the basin of the Ogooué). Names, positions, countries and lengths: Wikidata (CC0), fetched into DIR once; basins: HydroBASINS
level 6. A river goes to the basin that holds its mouth, where Wikidata marks one, otherwise the point it gives. A river is left
out when that basin, or one of the same river system, is called so already, when its points lie in different parts of the
world, or when its point is not in the country that Wikidata names.
Rows: [name, HYBAS_ID, country, length in km or 0, other names]; the longest first. Some lengths are wrong in Wikidata (the Gaula of India has
578 km), so they order the list and are not shown.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

import hydrobasins
from named_after import fold

DATA = Path(__file__).resolve().parent.parent / "src/frontend/data"
AGENT = {"User-Agent": "river-name-matching/1.0 (generic batch client)", "Accept": "text/csv"}
KINDS = ("wd:Q4022", "wd:Q47521 wd:Q55659167 wd:Q573344 wd:Q1437299 wd:Q355304 wd:Q63565252 wd:Q3529419")  # river; stream, creek and the like
ARTICLE = "VALUES ?t {%s} ?r wdt:P31 ?t . ?a schema:about ?r; schema:isPartOf <https://en.wikipedia.org/>"
QUERIES = {
    "name": "SELECT DISTINCT ?r ?v WHERE { %s; schema:name ?v }",
    "coord": "SELECT DISTINCT ?r ?v ?part WHERE { %s . ?r p:P625 ?s . ?s ps:P625 ?v OPTIONAL{?s pq:P518 ?part} }",
    "land": "SELECT DISTINCT ?r ?v WHERE { %s . ?r wdt:P17 ?v }",
    "km": "SELECT DISTINCT ?r ?v WHERE { %s . ?r p:P2043/psn:P2043/wikibase:quantityAmount ?v }",
    "also": "SELECT DISTINCT ?r ?v WHERE { %s . ?r skos:altLabel ?v FILTER(LANG(?v)='en') }",
    "fr": "SELECT DISTINCT ?r ?v WHERE { %s . ?r rdfs:label ?v FILTER(LANG(?v)='fr') }",
    "es": "SELECT DISTINCT ?r ?v WHERE { %s . ?r rdfs:label ?v FILTER(LANG(?v)='es') }",
    "pt": "SELECT DISTINCT ?r ?v WHERE { %s . ?r rdfs:label ?v FILTER(LANG(?v)='pt') }",
}
SPEAK = {"fr": "FR BE CH GA CG CD CM CF TD CI SN ML NE BF BJ TG GN MG GF HT DJ DZ TN MA MR CA LU",
         "es": "ES MX GT HN SV NI CR PA CU DO PR CO VE EC PE BO CL AR UY PY GQ", "pt": "BR PT AO MZ GW CV ST TL"}
MOUTH = "Q1233637"
NEAR = 0.08  # degrees: a mouth on the coast may lie just outside the polygons


def ask(query: str, to: Path) -> None:
    for attempt in range(5):
        if to.exists():
            return
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": query}).encode(), headers=AGENT)
            body = urllib.request.urlopen(req, timeout=100).read()
            if b"\tat java." in body[-3000:]:  # cut off by the service's time limit
                raise OSError("cut off")
            to.write_bytes(body)
        except OSError as err:
            print(to.name, "again:", err, flush=True)
            time.sleep(10 * (attempt + 1))
    if not to.exists():
        raise SystemExit(f"{to.name} could not be read")


def read(work: Path, what: str) -> dict:
    out = defaultdict(list)
    for i in range(len(KINDS)):
        for row in csv.reader((work / f"wd_{what}{i}.csv").open(encoding="utf-8")):
            if row[0] != "r":
                out[row[0].rsplit("/", 1)[1]].append(row[1:])
    return out


LATIN = re.compile(r"^[A-Za-z\u00c0-\u024f\u1e00-\u1eff' .\-\u2019\u02bb\u02bc()]+$")


def plain(title: str) -> str:
    """ "Mbine River (Gabon)" -> "Mbine": as our basins are called. A creek stays a creek, a Rio a Rio."""
    t = re.sub(r"\s*\([^)]*\)", "", title).split(",")[0].strip()
    cut = re.sub(r"^(the )?river (?=\S)| river$", "", t, flags=re.I).strip()
    return cut if len(cut) > 1 else t


def bare(name: str) -> str:
    return re.sub(r"^(rio|river|riviere|fleuve) | (river|riviere)$", "", fold(name))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--out", type=Path, default=DATA / "small-rivers.json")
    a = ap.parse_args()
    a.work.mkdir(parents=True, exist_ok=True)
    ask("SELECT ?r ?v WHERE { ?r wdt:P297 ?v }", a.work / "wd_cc.csv")
    for what, query in QUERIES.items():
        for i, kinds in enumerate(KINDS):
            ask(query % (ARTICLE % kinds), a.work / f"wd_{what}{i}.csv")
    feats = []
    for region in hydrobasins.HYDROBASINS_REGIONS:
        to = a.work / f"hybas_{region}_lev06_v1c.zip"
        if not to.exists():
            urllib.request.urlretrieve(f"https://data.hydrosheds.org/file/hydrobasins/standard/{to.name}", to)
        feats += hydrobasins.load_hydrobasins(to)
    index = hydrobasins.BasinIndex(feats)
    cc = {r[0].rsplit("/", 1)[1]: r[1] for r in csv.reader((a.work / "wd_cc.csv").open()) if r[0] != "r"}
    got = {what: read(a.work, what) for what in QUERIES}

    world = json.loads((DATA / "basin-names-world.json").read_text(encoding="utf-8"))["basins"]
    hand = json.loads((DATA / "basin-names.json").read_text(encoding="utf-8"))
    rows_of = {str(r[0]): r for r in world}
    called = defaultdict(set)  # the words of a name -> codes of the basins that bear it
    cut = re.compile(r"(, part |, with |, \d+ km | (?:at|near|between|below|above) ).*$")

    def bears(name: str, pfaf: str) -> None:
        for part in re.split(r" and | & |, | of the ", re.sub(r"^(Upper|Middle|Lower) ", "", cut.sub("", name))):
            called[bare(part)].add(pfaf)
    for r in world:
        if str(r[5]) in "abchm":
            for n in [r[2], *(r[6] if len(r) > 6 else [])]:
                bears(n, str(r[1]))
    for b in hand["basins"]:
        for n in [b["name"], *(b.get("aliases") or [])]:
            if not n.startswith("Tributary of"):
                bears(n, str(b["pfaf_id"]))
    for f in hand.get("former", []):
        for n in f["names"]:
            for at in f["at"]:
                called[bare(n)].add(str(at))

    def basin(lon: float, lat: float):
        hit = index.lookup(lon, lat)
        for dx, dy in ((0, 0), *((x * NEAR, y * NEAR) for x in (-1, 0, 1) for y in (-1, 0, 1))):
            hit = index.lookup(lon + dx, lat + dy) if hit is None else hit
        return hit

    why, rows = Counter(), []
    for q, names in got["name"].items():
        name = plain(names[0][0])
        if not LATIN.match(name) or re.search(r"\b(list|rivers|basin|system|tributaries)\b", name, re.I):
            why["no name of one river"] += 1
            continue
        pts = [(part.endswith(MOUTH), *map(float, re.findall(r"-?[\d.]+(?:[eE]-?\d+)?", v)[:2])) for v, part in got["coord"].get(q, []) if v.startswith("Point(")]
        if not pts:
            why["no position"] += 1
            continue
        pts.sort(key=lambda p: not p[0])
        if not pts[0][0] and max(abs(p[2] - pts[0][2]) + min(abs(p[1] - pts[0][1]), 360 - abs(p[1] - pts[0][1])) for p in pts) > 12:
            why["positions far apart"] += 1
            continue
        hit = basin(pts[0][1], pts[0][2])
        if hit is None:
            why["in no basin"] += 1
            continue
        props = feats[hit]["properties"] if isinstance(hit, int) else hit
        id_, pfaf = str(props["hybas_id"]), str(props["pfaf_id"])
        here = (rows_of.get(id_) or [0, 0, 0, 0, ""])[4]
        lands = [cc[v[0].rsplit("/", 1)[1]] for v in got["land"].get(q, []) if v[0].rsplit("/", 1)[1] in cc]
        km = max([float(v[0]) / 1000 for v in got["km"].get(q, [])] or [0])
        km = round(km) if km < 7200 else 0
        if any(at.startswith(pfaf[:4]) or pfaf.startswith(at) or km >= 300 and at.startswith(pfaf[:1 if km >= 1000 else 2]) for at in called.get(bare(name), ())):
            why["our basins have it"] += 1
            continue
        for lang, where in SPEAK.items():  # "Mbine" is written Mbiné in Gabon
            for v in got[lang].get(q, []):
                own = re.sub(r"^(rivière|fleuve|río|rio) ", "", plain(v[0]), flags=re.I)
                if set(lands) & set(where.split()) and fold(own) == fold(name) and own != name and LATIN.match(own) and own[0].isupper() and name.isascii():
                    name = own
        also = []
        for v in got["also"].get(q, []):
            n = plain(v[0])
            if LATIN.match(n) and bare(n) != bare(name) and len(n) < 40 and bare(n) not in map(bare, also):
                also.append(n)
        land = here if here in lands or not lands else lands[0]
        rows.append([name, int(id_), land, km, also[:4], here, q, lands])
    # the basin's own country is the one of its largest part, so a mismatch counts only when no basin near by is there
    lands_of = defaultdict(set)
    for r in world:
        lands_of[str(r[1])[:4]].add(r[4])
    keep = []
    for r in rows:
        pf = str(rows_of.get(str(r[1]), [0, 0])[1])
        if r[7] and r[5] and not set(r[7]) & lands_of[pf[:4]]:
            why["not in its country"] += 1
            continue
        keep.append(r)
    seen, out = set(), []
    for r in sorted(keep, key=lambda r: (-r[3], r[0], r[1])):
        if (bare(r[0]), r[1]) in seen:
            continue
        seen.add((bare(r[0]), r[1]))
        out.append(r[:5] if r[4] else r[:4])
    a.out.write_text('{"schema":"basinmap-small-rivers/1","source":"Wikidata (CC0), rivers with an article in the English Wikipedia; data-pipeline/small_rivers.py",\n"columns":["name","hybas_id","country","km","other names"],\n"rivers":[\n'
                     + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in out) + "\n]}\n", encoding="utf-8")
    print(len(out), "rivers;", dict(why))


if __name__ == "__main__":
    main()
