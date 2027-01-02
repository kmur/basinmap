#!/usr/bin/env python3
"""Every genus with its species, for /genus and for the links on genus names: src/frontend/data/genera.json.

    python3 data-pipeline/genera.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/genera.json

Reads only files the site already publishes (datasets.json, each map's species_index.json and taxonomy_aliases.json) and three
of src/frontend/data: species-lite.json (everyday names), fish-names.json (fishes on no map) and killi-names.json (old names).
Run it again after new maps, after species_lite.py. build_dist.py cuts it into /genera/<first two letters>.json.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from species_lite import SKIP, USUAL, get

DATA = Path(__file__).parents[1] / "src/frontend/data"
# everyday words and people's names that the alias lists hold and the rule below lets through
NOT_GENERA = {"Batman", "Bonnes", "Buits", "Buscks", "Buyuk", "Cave", "Kaklk", "Kantaka", "Korthaus", "Peru", "Somphongs", "Somphongss", "Sri", "Sultan", "Tarpon"}
# the mammals map holds a chosen list, so the other species of its genera are named here (Catalogue of Life 2026-10-16 XR): key, name, 1 = extinct
MAMMALS_ELSEWHERE = [("6YVS3", "Sotalia guianensis", 0), ("58863", "Trichechus manatus", 0), ("3VZKR", "Lontra felina", 0), ("VQFPD", "Lontra weiri", 1),
                     ("3N7RV", "Hydromys hussoni", 0), ("PTWT2", "Hydromys lutrilla", 0), ("3N7S5", "Hydromys neobritannicus", 0), ("3N7S8", "Hydromys ziegleri", 0),
                     ("PS39B", "Hippopotamus antiquus", 1), ("3M2JC", "Hippopotamus laloumena", 1), ("3M2JD", "Hippopotamus lemerlei", 1), ("PS3DF", "Hippopotamus madagascariensis", 1)]
WATCH = "invasive-watch"  # it repeats other maps' species: used for those that no other map has
GENUS = re.compile(r"^[A-Z][a-z]{2,}(?:-[a-z]+)?$")


def genus_of(name: str) -> str:
    """"" for a hybrid or anything else that does not begin with a genus and a species."""
    words = re.sub(r"^([A-Z][a-z-]+) \([A-Z][a-z]+\) ", r"\1 ", name).split()  # Cambarellus (Pandicambarus) puer: the subgenus is no part of the pair
    return words[0] if len(words) > 1 and GENUS.match(words[0]) and re.match(r"^[a-z-]{2,}$", words[1]) and words[1] not in ("x", "sp", "cf", "aff") else ""


def missing_families() -> dict:
    """genus -> family, for the maps whose species list leaves the family blank (genusfamilies.ts, which the site reads too)."""
    text = (DATA.parent / "genusfamilies.ts").read_text(encoding="utf-8")
    return {g: f for f, names in re.findall(r'^  (\w+): "([A-Za-z ]+)",$', text, re.M) for g in names.split()}


def genera(maps: list, lite: dict, off_map: dict, killi: list) -> dict:
    """maps: [(id, species rows, aliases)]. Each genus: f families, that of most species first; s species on our maps [key, name, everyday name, records, Red List,
    map, 1 = name not settled]; m its maps with the number of species recorded there, most first; x species on no map [key, name, 1 = extinct];
    o species once placed in it and elsewhere now [key or "", today's name, [names it had here]]."""
    out: dict = {}
    missing = missing_families()
    row = lambda g: out.setdefault(g, {"f": [], "s": {}, "m": {}, "x": [], "o": {}})
    now: dict = {}
    of: dict = defaultdict(Counter)  # the species of each genus by family: two animals can share a genus name, and one may be filed wrongly
    for mid, species, _ in sorted(maps, key=lambda m: m[0] == WATCH):
        for s in species:
            g, key, n = genus_of(s["name"]), str(s["key"]), s.get("occurrence_count") or 0
            if not g:
                continue
            now[key] = s["name"]
            r = row(g)
            family = s.get("family") or missing.get(g)
            if family and family not in r["f"]:
                r["f"].append(family)
            if family:
                of[g].update([family] * (2 if n else 1))  # a species with records counts double
            had = r["s"].get(key)
            if had and mid == WATCH:
                continue
            if n:
                r["m"][mid] = r["m"].get(mid, 0) + 1
            if not had or n > had[3]:
                iucn = s.get("iucn") or ""
                r["s"][key] = [key, s["name"], (lite.get(key) or [USUAL.get(s["name"], "") if not n else ""])[0], n, "" if iucn == "NE" else iucn, mid, int(bool(s.get("provisional")))]
    for key, (name, family, flags) in off_map.get("species", {}).items():
        g = genus_of(name)
        if g and key not in now and not flags & 1:
            r = row(g)
            r["x"].append([key, name, int(bool(flags & 2))])
            if off_map["families"][family] not in r["f"]:
                r["f"].append(off_map["families"][family])

    for key, name, gone in MAMMALS_ELSEWHERE:
        if genus_of(name) in out and key not in now:
            out[genus_of(name)]["x"].append([key, name, gone])

    def once(old: str, key: str, today: str) -> None:
        g = genus_of(old)
        if g and g not in NOT_GENERA and today and g != today.split()[0]:
            names = row(g)["o"].setdefault(today, [key, today, []])[2]
            if old not in names:
                names.append(old)

    # the alias lists hold everyday names too ("larsons cling goby"), not all of them told apart: a name with a word that everyday
    # names end in, and no species has as its own, is one of those
    ends = Counter(v.lower().split()[-1] for _, species, _ in maps for s in species for v in s.get("vernacular") or [] if v.strip())
    own = {w for name in now.values() for w in name.lower().split()[1:]}
    latin = re.compile(r"(?:us|um|is|ii|ae|oides|ops|ata|osa)$")  # "Aulonocara stuartgranti maleri": hobby names end in Latin too
    plain_words = {w for w, n in ends.items() if n > 1 and not latin.search(w)} - own | {"fish", "chub", "crayfish", "crawfish"}

    for _, species, aliases in maps:
        everyday = {v.lower().strip() for s in species for v in s.get("vernacular") or []}
        for old, key in aliases.items():
            if old not in everyday and not plain_words & set(old.split()):
                once(old[:1].upper() + old[1:], str(key), now.get(str(key), ""))
    for s in killi:
        for old in [s.get("f") or "", *s["n"]]:
            once(old, s.get("k") or "", s["s"])
    for r in out.values():  # 2027-01-02: an unsettled name without a record beside the same name with its own key
        names: dict = {}
        for key, s in list(r["s"].items()):
            names.setdefault(s[1], []).append(s)
        for same in names.values():
            if len(same) > 1:
                best = max(same, key=lambda s: (s[3], not s[6]))
                for s in same:
                    if s is not best and not s[3]:
                        del r["s"][s[0]]
    return {g: {k: v for k, v in {"f": sorted(r["f"], key=lambda f: -of[g][f]), "s": sorted(r["s"].values(), key=lambda s: s[1]), "m": sorted(r["m"].items(), key=lambda m: (-m[1], m[0])),
                                  "x": sorted(r["x"], key=lambda s: s[1]), "o": sorted(([k, t, sorted(n)[:3]] for k, t, n in r["o"].values()), key=lambda o: o[1])}.items() if v}
            for g, r in sorted(out.items())}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    read = lambda name: json.loads((DATA / name).read_text(encoding="utf-8"))
    sets = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]

    def one(d: dict):
        layers = get(a.data, d.get("manifest_path") or "/releases/manifest.json")["layers"]
        aliases = get(a.data, layers["taxonomy_aliases"])["aliases"] if layers.get("taxonomy_aliases") else {}
        return d["id"], get(a.data, layers["species_index"])["species"], aliases

    with ThreadPoolExecutor(6) as ex:
        maps = list(ex.map(one, sets))
    found = genera(maps, read("species-lite.json")["species"], read("fish-names.json"), read("killi-names.json")["species"])
    doc = {"schema": "basinmap-genera/1", "about": " ".join(genera.__doc__.split()), "maps": {d["id"]: d["title"] for d in sets}, "genera": found}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n"') + "\n", encoding="utf-8")
    print(len(found), "genera,", sum("s" in g for g in found.values()), "on our maps,", sum(not g.keys() & {"s", "x"} for g in found.values()), "only old")


if __name__ == "__main__":
    main()
