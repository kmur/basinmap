#!/usr/bin/env python3
"""How each species reached science: src/frontend/data/first-specimens.json, for "How this fish reached science" on the species reports.

    python3 data-pipeline/first_specimens.py --data <the site's public data address> --out src/frontend/data/first-specimens.json

One type specimen for each species on our maps, read from GBIF: who collected or gave it, when, where, and in which museum it is.
The specimen that fixes the name goes before the others of the first description. About five minutes. Run it after new maps, and
after killi_collectors.py, whose records say which specimens belong to somebody with a page.

What is not taken, because it would tell another story:
- a type of a later name that is counted as this species today (`own`), and a neotype, which was chosen long after the name;
- a specimen caught after the name was published, which cannot be a type of it;
- an undated specimen that its museum lists only under a later combination: it may be a type of another name.
A giver is not a collector (`d`), and the year in which London entered a fish (`e`) is not the year in which it was caught (`y`).
For a sensitive species the place, the number and the link to the record are left out (`x`), as on the pages about people.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import urlencode

from ichthyologists import LONDON, YOUNG, stem, tidy
from killi_collectors import COL, GBIF, entered, get, giver, in_chunks, museum, patient, place

DATA = Path(__file__).parents[1] / "src/frontend/data"
BEST = ["Holotype", "Lectotype", "Syntype", "Type", "Paralectotype", "Paratype"]  # what says most about the name first
COPIES = {"FishBase", "SEAOBIS", "iNaturalist", "WoRMS Editorial Board"}  # lists of other people's specimens
NO_MUSEUM = re.compile(r"Plazi|ZooKeys|Journal|^Vertebrate Zoology$|Zoosystematics|Evolutionary Systematics|SysTax|OBIS|National Museum of Nature and Science, Japan|Comisi[oó]n nacional|SwissNatColl|Asociación Colombiana")
SAME = {"c461e0ec-aaa8-4601-bae9-4b08d6e804f1": "MZUSP", "SNSB-ZSM": "ZSM", "ZSM/Mol": "ZSM", "ZMB/Moll": "ZMB", "RBINS-Scientific Heritage": "RBINS", "IRSNB": "RBINS", "BMNH": "NHMUK", "RMNH": "ZMA", "MNHNP": "MNHN"}  # one museum, several codes
NOBODY = re.compile(r"^(?:|\W+|n/?a|s\.? ?n\.?|unknown.*|inconnu.*|anon.*|not (?:recorded|given|stated).*|no (?:data|collector).*|collector unknown|desconhecido|sem coletor|unbekannt.*|undetermined|museum|native.*|local .*|various)$", re.I)


def written(authorship: str) -> tuple:
    """The first author and the year of "(Boulenger, 1911)"; "Boulenger in Günther, 1864" is Boulenger's."""
    plain = authorship.replace("(", "").replace(")", "")
    year = re.search(r"\b(1[789]\d\d|20\d\d)\b", plain)
    first = re.split(r",| & | and | in | et |\d", plain)[0].strip().split(" ")
    return first[-1].casefold(), int(year[1]) if year else 0


def own(r: Dict[str, Any]) -> bool:
    """The record stands under the first name of the species, in whatever genus: same last word, same author, same year."""
    c = (r.get("classifications") or {}).get(COL) or {}
    a, b = c.get("usage") or {}, c.get("acceptedUsage") or c.get("usage") or {}
    author, year = written(b.get("authorship") or "")
    last = lambda u: stem((u.get("specificEpithet") or "") if u.get("rank") == "SPECIES" else (u.get("infraspecificEpithet") or u.get("specificEpithet") or ""))
    if not year or not last(b) or last(a) != last(b) or written(a.get("authorship") or "") != (author, year):
        return False
    status, held = kind(r), str(r.get("institutionCode") or "")
    if not status or held in COPIES or year < YOUNG.get(held, 0) or held == "ROM" and status == "Type":
        return False
    typified = str(r.get("typifiedName") or "").split()
    if len(typified) > 1 and last(b) not in {stem(w.strip("(),")) for w in typified[1:4]}:
        return False
    caught = r.get("year")
    if caught:
        return 1700 < caught <= year
    moved = (a.get("authorship") or "").startswith("(")
    return r.get("datasetKey") == LONDON or not moved


def kind(r: Dict[str, Any]) -> str:
    """Harvard keeps what a specimen was before: "Lectotype|Syntype" is a lectotype, "Syntype|Paralectotype" a paralectotype today."""
    now = str(r.get("typeStatus") or "").split("|")
    return next((k for k in ("Lectotype", "Paralectotype", *BEST) if k in now), "")


def collector(r: Dict[str, Any]) -> str:
    """Who collected it, as the museum writes the name, tidied; "" for nobody."""
    who = re.sub(r"\s+", " ", str(r.get("recordedBy") or "")).strip(" ,;|")
    who = re.sub(r"^\[?(?:leg|coll|col)\.?:? ", "", who.strip("[]"), flags=re.I)
    names = [n for n in (tidy(x.strip()) for x in re.split(r"\s*[|;]\s*", who)) if not NOBODY.match(n)] if not re.fullmatch(r"[^;]+;[^;]*;[^;]*;", who) else [tidy(who)]
    who = ", ".join(dict.fromkeys(names))
    who = (who.title() if who.isupper() or who.islower() else who).rstrip(" .*-") + ("." if re.search(r"\b(?:Jr|Sr|[A-Z])\.$", who) else "")
    return "" if NOBODY.match(who) or re.search(r"@|https?:|\d{3}", who) else who if len(who) <= 90 else ", ".join(names[:3])[:90].rsplit(",", 1)[0] + " and others"


def held(r: Dict[str, Any]) -> str:
    """The museum's short name; its publisher's key on GBIF where the record has none, or only the name of a collection."""
    short = museum(str(r.get("institutionCode") or ""), str(r.get("catalogNumber") or ""))
    code = "ZMA" if str(r.get("catalogNumber") or "").startswith(("ZMA.", "RMNH.")) else short if len(short) > 1 else r.get("publishingOrgKey") or ""
    return SAME.get(code, code)


def museums(rows: List[Dict[str, Any]], records: List[Dict[str, Any]]) -> Dict[str, str]:
    """The full name for each short one: that of whoever published most of its records, unless that is a journal or a country's
    network, which publish the specimens of many museums."""
    by: Dict[str, Counter] = defaultdict(Counter)
    for r in records:
        by[held(r)][r.get("publishingOrgKey")] += 1
    codes = sorted({x["m"] for x in rows if x.get("m")})
    names = {o: get(f"https://api.gbif.org/v1/organization/{o}")["title"].strip() for o in {by[m].most_common(1)[0][0] for m in codes}}
    return {m: names[by[m].most_common(1)[0][0]] for m in codes if not NO_MUSEUM.search(names[by[m].most_common(1)[0][0]])}


def rank(r: Dict[str, Any]) -> tuple:
    """The type that says most of the name, then the record that says most of the fish."""
    return (BEST.index(kind(r)), -sum(bool(x) for x in (collector(r) or giver(r), r.get("year"), r.get("locality"))), str(r.get("catalogNumber") or ""), r["key"])


def row(rs: List[Dict[str, Any]], known: List[Any], people: Dict[int, Dict[str, Any]]) -> Dict[str, Any]:
    """One species: its best specimen, and of how many jars of that kind."""
    rs = sorted(rs, key=rank)
    r = rs[0]
    t = kind(r)
    out: Dict[str, Any] = {"t": t, "m": held(r)}
    if t not in ("Holotype", "Lectotype"):  # one specimen; a second record is a copy of the first
        out.update({"l": n for n in [sum(kind(x) == t for x in rs)] if n > 1})
        if (r.get("individualCount") or 0) > 0:
            out["c"] = r["individualCount"]
    out["land"] = r.get("countryCode") or ""
    who, gave = collector(r), re.sub(r"\s+", " ", giver(r)).strip()
    page = people.get(r["key"])
    if page and page.get("w") and page.get("trip"):
        who = ", ".join(page["w"])
    if who:
        out["w"] = who
    elif gave and not NOBODY.match(gave):
        out.update({"w": tidy(gave), "d": 1})
    if page:
        out["who"] = [page["id"], page["name"]]
    if r.get("year"):
        out["y"] = r["year"]
    elif r.get("datasetKey") == LONDON and entered(str(r.get("catalogNumber") or "")):
        out["e"] = entered(str(r["catalogNumber"]))
    if len(known) > 2 and known[2].get("sensitive"):
        out["x"] = 1
    else:
        out.update({"p": place(r.get("locality")), "g": r["key"], "n": str(r.get("catalogNumber") or "")})
    return {k: v for k, v in out.items() if v not in ("", None)}


def first_name(rs: List[Dict[str, Any]]) -> str:
    """The name under which the species was described, where a record still has it: its author stands without brackets."""
    names = Counter()
    for r in rs:
        c = r["classifications"][COL]
        a, b = c["usage"], c.get("acceptedUsage") or c["usage"]
        if a.get("rank") == "SPECIES" and (b.get("authorship") or "").startswith("(") and not (a.get("authorship") or "(").startswith("("):
            names[f"{a['genericName']} {a['specificEpithet']}"] += 1
    return names.most_common(1)[0][0] if names else ""


def read(ex: ThreadPoolExecutor, keys: List[str], types: List[str]) -> List[Dict[str, Any]]:
    """All type specimens of these species. GBIF turns pages beyond 100,000 away, far more than any part here has."""
    def some(part: List[str]) -> List[Dict[str, Any]]:
        got: Dict[int, Dict[str, Any]] = {}
        n = 1
        for size in (300, 170, 230):  # its pages overlap and then leave records out
            at = 0
            while at < n:
                page = patient(f"{GBIF}/occurrence/search?" + urlencode({"taxonKey": part, "checklistKey": COL, "typeStatus": types, "limit": size, "offset": at}, doseq=True))
                n = page["count"]
                got.update((r["key"], r) for r in page["results"])
                at += size
            if len(got) >= n:
                break
        return list(got.values())
    return [r for rs in ex.map(some, in_chunks(keys, 120)) for r in rs]


def by_species(records: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    out: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in records:
        ranks = {c["rank"]: c["key"] for c in ((r.get("classifications") or {}).get(COL) or {}).get("classification") or []}
        if ranks.get("SPECIES") and own(r):
            out[ranks["SPECIES"]].append(r)
    return out


def with_a_page(collectors: Path) -> Dict[int, Dict[str, Any]]:
    """The records of the people on /collector, by their number on GBIF: a link is made by the record, never by the surname."""
    trips = {f.stem[11:] for f in collectors.parent.glob("expedition-*.json")}
    return {r["g"]: {"id": p["id"], "name": p["name"], "trip": p["id"] in trips, "w": r.get("w")} for p in json.loads(collectors.read_text("utf-8"))["people"] for r in p["records"] if r.get("g")}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data", required=True, help="the site's public data address")
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    maps = get(f"{a.data.rstrip('/')}/releases/species-maps.json")["species"]
    people = with_a_page(DATA / "collectors.json")
    with ThreadPoolExecutor(4) as ex:
        found = by_species(read(ex, list(maps), BEST[:-1]))
        found.update(by_species(read(ex, [k for k in maps if k not in found], BEST[-1:])))
    out = {}
    for key in sorted(found):
        if key in maps:
            out[key] = row(found[key], maps[key], people)
            first = first_name(found[key])
            if first and first != maps[key][0]:
                out[key]["o"] = first
    names = museums(list(out.values()), [r for rs in found.values() for r in rs])
    for v in out.values():
        if len(v.get("m", "")) == 36 and v["m"] not in names:  # the key of a journal, not a museum
            del v["m"]
    a.out.write_text('{"schema":"basinmap-first-specimens/1","read":"%s","museums":%s,"species":{\n' % (date.today().isoformat(), json.dumps(names, ensure_ascii=False))
                     + ",\n".join(f"{json.dumps(k)}:{json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in out.items()) + "\n}}\n", encoding="utf-8")
    print(len(out), "of", len(maps), "species;", Counter(v["t"] for v in out.values()), {k: sum(k in v for v in out.values()) for k in ("w", "d", "who", "y", "e", "x", "o")})


if __name__ == "__main__":
    main()
