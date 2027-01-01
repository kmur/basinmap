#!/usr/bin/env python3
"""The names of states and provinces, for records without coordinates: src/frontend/data/state-names.json.

    python3 data-pipeline/state_names.py WORK/ne_10m_admin_1_states_provinces.dbf

Natural Earth v5.1.2 (public domain), the source of country-shapes.txt, whose keys it uses: run it again with place_shapes.py.
{country: {name: "key key"}}, the names folded as unmapped.ts folds them. A name can stand for several units: "Mahajanga", a former
province of Madagascar, for the six regions it was cut into, and "Scotland" for its counties; the map then shows them all.
scripts/build_dist.py cuts it into one file a country. Takes a second.
"""
from __future__ import annotations

import collections
import json
import re
import sys
import unicodedata
from pathlib import Path

from admin1 import STATE_KEY, read_dbf

DATA = Path(__file__).resolve().parents[1] / "src/frontend/data"
# the names of the units themselves, in the languages that museums write
NAMES = ("name", "name_alt", "name_local", "name_en", "name_de", "name_es", "name_fr", "name_it", "name_nl", "name_pt", "woe_name", "woe_label", "gn_name")
KIND = re.compile(r"\b(state|province|provincia|prefecture|region|regiao|district|department|departamento|departement|dept|dep|depto|oblast|krai|kray|county|estado|territory|governorate|sheng|ken|prov|pref|edo|municipality|autonomous|of|de|del|do|da|du|la|d)\b")
# parts of a country named by a direction are no place on a label ("South", "Eastern")
VAGUE = re.compile(r"^(north|south|east|west|central|centre|center|northern|southern|eastern|western|northeast|northwest|southeast|southwest|north east|north west|south east|south west|midwest|interior|coast|coastal|highlands|islands|capital)( (central|east|west|region))*$")
# China as the collectors of 1900 to 1950 spelled it
OLD = {"CN": {"anhwei": "anhui", "chekiang": "zhejiang", "chihli": "hebei", "fukien": "fujian", "honan": "henan", "hopei": "hebei", "hopeh": "hebei", "hupeh": "hubei", "hupei": "hubei", "kansu": "gansu", "kiangsi": "jiangxi",
              "kiangsu": "jiangsu", "kwangsi": "guangxi", "kwangtung": "guangdong", "kweichow": "guizhou", "shansi": "shanxi", "shantung": "shandong", "shensi": "shaanxi", "szechuan": "sichuan", "szechwan": "sichuan",
              "heilungkiang": "heilongjiang", "kirin": "jilin", "sinkiang": "xinjiang", "tsinghai": "qinghai"}}


def fold(text: str) -> str:
    """As `foldState` in unmapped.ts: plain letters, without the word for the kind of unit."""
    t = re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()).strip()
    return " ".join(KIND.sub(" ", t).split()) or t


def build(rows: list, drawn: set) -> dict:
    seen = collections.Counter(r.get("iso_3166_2", "").strip() for r in rows)
    out: dict = collections.defaultdict(lambda: collections.defaultdict(set))
    for r in rows:
        iso, country = r.get("iso_3166_2", "").strip(), r.get("iso_a2", "")
        key = iso if seen[iso] == 1 and STATE_KEY.match(iso) else r.get("adm1_code", "")
        if key not in drawn or not re.fullmatch("[A-Z]{2}", country):
            continue
        names = {n for f in NAMES for n in re.split(r"[|,/]", r.get(f, ""))}
        if r.get("geonunit") and r["geonunit"] != r.get("admin"):
            names.add(r["geonunit"])  # Scotland
        for n in names:
            if len(fold(n)) > 2 or (country in ("US", "CA", "AU", "BR") and re.fullmatch("[A-Z]{2,3}", n)):
                out[country][fold(n)].add(key)
        if r.get("region") and not VAGUE.match(fold(r["region"])):
            out[country]["~" + fold(r["region"])].add(key)
    for country, names in out.items():
        for r in [n for n in names if n.startswith("~")]:  # a region only where no unit has its name
            keys = names.pop(r)
            if len(r) > 3:
                names.setdefault(r[1:], keys)
        for old, new in OLD.get(country, {}).items():
            if new in names:
                names.setdefault(old, names[new])
    whole = {c: len(set().union(*names.values())) for c, names in out.items()}  # "China" is no state of China
    return {c: {n: " ".join(sorted(k)) for n, k in sorted(names.items()) if n and (len(k) < whole[c] or whole[c] == 1)} for c, names in sorted(out.items())}


def main() -> None:
    drawn = {line.split("\t")[0] for line in (DATA / "country-shapes.txt").read_text("utf-8").splitlines()}
    doc = build(read_dbf(Path(sys.argv[1]).read_bytes()), drawn)
    path = DATA / "state-names.json"
    path.write_text("{\n" + ",\n".join(f"{json.dumps(c)}: {json.dumps(n, ensure_ascii=False, separators=(',', ':'))}" for c, n in doc.items()) + "\n}\n", "utf-8")
    print(f"{len(doc)} countries, {sum(map(len, doc.values())):,} names, {path.stat().st_size / 1e3:.0f} KB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main()
