#!/usr/bin/env python3
"""Size, food, place in the water and journeys of the fishes on the maps, for the filters on a river's species list:
src/frontend/data/fish-traits.json. Beside it, fish-water.json: the water temperature, pH and hardness FishBase reports.

    pip install pyarrow
    python3 data-pipeline/fish_traits.py --data <the site's public data address> --work DIR --out src/frontend/data/fish-traits.json

From FishBase (Froese and Pauly, eds., version 04/2025), as published for rfishbase on huggingface.co: CC BY-NC 4.0, so
for non-commercial use, and kept in a file of its own. Only what FishBase holds for the species itself is used: its
estimates from relatives are left out, and the site counts such species as unknown. Files already in DIR are kept. Run it
again after new maps, or for a newer FishBase.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from dams import fetch
from species_lite import SKIP, get

SOURCE = "https://huggingface.co/datasets/cboettig/fishbase/resolve/main/data/fb/v25.04/parquet"
TABLES = {"species": ["SpecCode", "Genus", "Species", "Length", "LTypeMaxM", "LengthFemale", "DemersPelag", "AnaCat"],
          "synonyms": ["SpecCode", "SynGenus", "SynSpecies", "Status"],
          "estimate": ["SpecCode", "MaxLengthTL"],
          "ecology": ["SpecCode", "Herbivory2", "DietTroph", "FoodTroph"],
          "stocks": ["SpecCode", "Level", "TempMin", "TempMax", "pHMin", "pHMax", "dHMin", "dHMax"]}
WATER = (("TempMin", "TempMax", -2, 45), ("pHMin", "pHMax", 2.5, 11), ("dHMin", "dHMax", 0, 60))  # what a fish can live in
JOURNEYS = {"anadromous": "u", "catadromous": "d", "amphidromous": "b", "diadromous": "b", "potamodromous": "r", "non-migratory": "n"}


def codes_by_name(species: list, synonyms: list) -> dict:
    """Scientific name -> FishBase number: its own names first, then older ones that mean one species only."""
    out = {f"{r['Genus']} {r['Species']}": r["SpecCode"] for r in species}
    older: dict = {}
    for r in synonyms:
        if r["SpecCode"]:
            older.setdefault(f"{r['SynGenus']} {r['SynSpecies']}", set()).add(r["SpecCode"])
    for name, codes in older.items():
        if name not in out and len(codes) == 1:
            out[name] = next(iter(codes))
    return out


def size(row: dict, total: float | None) -> int:
    """Greatest length known, in cm (whole fish where FishBase can convert it; a ray's width as it is); 0: not known."""
    known = [v for v in (row["Length"], row["LengthFemale"]) if v]
    if not known:
        return 0
    if row["LTypeMaxM"] in ("SL", "FL", "NG") and total and max(known) <= total <= 1.6 * max(known):
        return max(1, round(total))
    return max(1, round(max(known)))


def food(rows: list) -> str:
    """p plants and detritus, m both, a animals; "" when no study of the species is entered. FishBase's own limits."""
    said = Counter("p" if r["Herbivory2"].startswith("mainly plants") else "a" if r["Herbivory2"].startswith("mainly animals") else "m"
                   for r in rows if r["Herbivory2"])
    if said:
        return said.most_common(1)[0][0]
    levels = [r["DietTroph"] or r["FoodTroph"] for r in rows if r["DietTroph"] or r["FoodTroph"]]
    if not levels:
        return ""
    level = sum(levels) / len(levels)
    return "p" if level < 2.2 else "m" if level < 2.8 else "a"


def place(row: dict) -> str:
    """b on the bottom, n near the bottom and above it, o open water; "" otherwise."""
    said = str(row["DemersPelag"] or "").strip().lower()
    return "b" if said in ("demersal", "bathydemersal") else "n" if said == "benthopelagic" else "o" if said.startswith("pelagic") else ""


def journey(row: dict) -> str:
    """u comes up from the sea to spawn, d goes down to it, b between the two, r within rivers, n none; "" not known."""
    return JOURNEYS.get(str(row["AnaCat"] or "").strip().lower(), "")


def traits(names: dict, tables: dict) -> dict:
    """names: our key -> scientific name. -> {key: [size, food, place, journey]}, empty ends left out."""
    code = codes_by_name(tables["species"], tables["synonyms"])
    rows = {r["SpecCode"]: r for r in tables["species"]}
    total = {r["SpecCode"]: r["MaxLengthTL"] for r in tables["estimate"]}
    eats: dict = {}
    for r in tables["ecology"]:
        eats.setdefault(r["SpecCode"], []).append(r)
    out = {}
    for key, name in sorted(names.items()):
        row = rows.get(code.get(" ".join(name.split()[:2])))
        if not row:
            continue
        line = [size(row, total.get(row["SpecCode"])), food(eats.get(row["SpecCode"], [])), place(row), journey(row)]
        while line and not line[-1]:
            line.pop()
        if line:
            out[key] = line
    return out


def pair(low, high, least: float, most: float) -> list:
    """A range as FishBase gives it, one end alone too; [None, None] when it cannot be right."""
    known = [v for v in (low, high) if v is not None]
    if not known or known != sorted(known) or known[0] < least or known[-1] > most or known[-1] == 0:
        return [None, None]
    return [v if v is None else round(v, 1) + 0.0 if v % 1 else int(v) for v in (low, high)]


def water(names: dict, tables: dict) -> dict:
    """names: our key -> scientific name. -> {key: [temperature from, to, pH from, to, hardness from, to]}: only what FishBase
    enters for the species as a whole, never filled in from relatives or from where it lives."""
    code = codes_by_name(tables["species"], tables["synonyms"])
    rows = {r["SpecCode"]: r for r in tables["stocks"] if str(r["Level"] or "").lower() == "species in general"}
    out = {}
    for key, name in sorted(names.items()):
        row = rows.get(code.get(" ".join(name.split()[:2])))
        line = [v for low, high, least, most in WATER for v in pair(row[low], row[high], least, most)] if row else []
        while line and line[-1] is None:
            line.pop()
        if line:
            out[key] = line
    return out


def main() -> None:
    import pyarrow.parquet as pq

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    a.work.mkdir(parents=True, exist_ok=True)
    tables = {t: pq.read_table(fetch(f"{SOURCE}/{t}.parquet", a.work / f"{t}.parquet"), columns=c).to_pylist() for t, c in TABLES.items()}
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]
    names: dict = {}
    with ThreadPoolExecutor(6) as ex:
        for d, index in zip(maps, ex.map(lambda d: get(a.data, f"/releases/{d['version']}/species_index.json"), maps)):
            had = len(names)
            for s in index["species"]:
                names.setdefault(s["key"], s["name"])
            print(d["id"], len(names) - had, "more")
    found = traits(names, tables)
    doc = {"schema": "basinmap-fish-traits/1", "license": "CC BY-NC 4.0", "about": "key: [greatest length in cm (0 not known), food p plants and detritus, m both, a animals, place b bottom, n near the bottom, o open water, journey u up from the sea to spawn, d down to the sea, b between the two, r within rivers, n none]. FishBase, Froese, R. and D. Pauly, eds., version 04/2025, www.fishbase.org. Made by data-pipeline/fish_traits.py.",
           "species": found}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('],"', '],\n"') + "\n", encoding="utf-8")
    print(len(found), "of", len(names), "species;", [sum(1 for v in found.values() if len(v) > i and v[i]) for i in range(4)], "with size, food, place, journey;", a.out.stat().st_size // 1024, "KB")
    given = water(names, tables)
    doc = {"schema": "basinmap-fish-water/1", "license": "CC BY-NC 4.0", "about": "key: [water temperature from, to (Celsius), pH from, to, hardness from, to (German degrees)] as reported in FishBase, null where it gives none. FishBase, Froese, R. and D. Pauly, eds., version 04/2025, www.fishbase.org. Made by data-pipeline/fish_traits.py.",
           "species": given}
    by_water = a.out.with_name("fish-water.json")
    by_water.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('],"', '],\n"') + "\n", encoding="utf-8")
    print(len(given), "species with", [sum(1 for v in given.values() if any(x is not None for x in v[i:i + 2])) for i in (0, 2, 4)], "temperature, pH, hardness;", by_water.stat().st_size // 1024, "KB")
    (a.work / "missing.txt").write_text("\n".join(sorted(n for k, n in names.items() if k not in found)))


if __name__ == "__main__":
    main()
