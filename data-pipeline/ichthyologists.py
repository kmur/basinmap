#!/usr/bin/env python3
"""The people who named the fishes or looked after them, for /ichthyologists: one file each, src/frontend/data/ichthyologist-<id>.json, and ichthyologists.json for the front page.

    python3 data-pipeline/ichthyologists.py --data <the site's public data address> --out src/frontend/data [--only trewavas]

Three sources: the names with the person as author, from the Catalogue of Life (ChecklistBank); the maps on which each species
is (releases/species-maps.json); and the type specimens in the Natural History Museum in London, from GBIF, which say where a
fish came from and who sent it. Only freshwater fishes are listed; the others are counted. A type specimen counts for a species
only if it stands under the person's own name for that species: a type of a later synonym is another fish. For a
sensitive species the place and the record are left out. People, biographies and sources are in ichthyologists.json, edited by
hand: `surname` may be a pattern, with the word to search for in `search`; `leave_out` is a pattern of species that a namesake named, and
`namesakes` leaves out the counts of other animals where they can't be told apart. `invented` lists fishes that never existed, which are told apart and never counted. `types_in` names the only museums whose types can be the person's, for the oldest authors, or none. With `every_museum` the type specimens of all museums on GBIF count, for people who did not work in London. A new person is one entry there and one line in src/frontend/sitepages.ts.
"""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlencode

from eponyms import entries
from killi_collectors import COL, ORDER, ask, every, fish_orders, get, giver, in_chunks, museum, place, written_names
from sensitive import withheld

CHECKLISTBANK = "https://api.checklistbank.org"
CATALOGUE = "3LXR"  # the newest extended release of the Catalogue of Life
LONDON = "7e380070-f762-11e1-a439-00145eb45e9a"
PEOPLE = Path(__file__).with_name("ichthyologists.json")
FISHES = {"Teleostei", "Actinopterygii", "Chondrichthyes", "Elasmobranchii", "Holocephali", "Dipneusti", "Dipnoi", "Petromyzontida", "Myxini"}
TYPES = ["Type", "Syntype", "Holotype", "Lectotype", "Paralectotype", "Paratype", "Neotype"]
GROUPS = {"cichlidae": "Cichlids", "siluriformes": "Catfishes", "characiformes": "Characins", "cyprinidae": "Carps and minnows", "gobionidae": "Carps and minnows", "tincidae": "Carps and minnows",
          "default": "Killifishes and livebearers", "nemacheilidae": "Loaches", "hillstream-loaches": "Loaches", "cobitidae": "Loaches", "synbranchiformes": "Eels and spiny eels", "anguillidae": "Eels and spiny eels",
          "gobies": "Gobies and sleepers", "eleotridae": "Gobies and sleepers", "ancient-fishes": "Elephantfishes and other old lineages", "lungfishes": "Elephantfishes and other old lineages",
          "salmonidae": "Salmon, trout and whitefishes", "gouramis-snakeheads": "Climbing perches and snakeheads", "gymnotiformes": "Knifefishes",
          "melanotaeniidae": "Rainbowfishes and silversides", "blue-eyes": "Rainbowfishes and silversides", "atherinopsidae": "Rainbowfishes and silversides",
          "percidae": "Perches and darters", "centrarchidae": "Sunfishes and black bass", "catostomidae": "Carps and minnows"}
KINDS = {"mussels": ("Freshwater mussels", {"Unionida"}, [9301143]), "frogs": ("Poison frogs", {"Dendrobatidae", "Aromobatidae"}, [6732, 3075]),
         "crayfishes": ("Crayfishes", {"Astacidae", "Cambaridae", "Cambaroididae", "Parastacidae"}, [8022, 4479, 9271464, 8670])}  # other animals with a map: group, names in the Catalogue, keys in GBIF
GROUPS.update({"unionida": "Freshwater mussels", "crayfish": "Crayfishes", "dendrobatidae": "Poison frogs"})
YOUNG = {"MCP": 1967, "INPA": 1952, "UFRGS": 1970, "MAPA": 1970, "MCN": 1955, "MUCP": 1990}  # museums younger than many a name, whose "types" of it are others
FAMILIES = {"Osphronemidae": "Bettas and gouramis"}  # a group of its own within its map
RIVER_FAMILIES = {"Cyprinidae", "Cichlidae", "Mochokidae", "Nemacheilidae"}  # where the Catalogue says nothing of the water


def year_of(authorship: str, surname: str, years: List[int]) -> Optional[int]:
    """The year of a name by the person, or None: another of that surname lived later. "Boulenger in Günther, 1864" is Boulenger's."""
    m = re.search(r"(1[789]\d\d|20\d\d)", authorship)
    before = authorship.split(" in ")[0]
    if not m or not re.search(rf"(?<![\w-]){surname}(?![\w-])", before):
        return None
    y = int(m[1])
    return y if years[0] <= y <= years[1] else None


def own_year(authorship: str, p: Dict[str, Any]) -> Optional[int]:
    """`year_of`, without the names of another author of that surname and those years, known by the company they keep (`not_with`)."""
    return None if p.get("not_with") and re.search(p["not_with"], authorship) else year_of(authorship, p["surname"], p["active"])


def stem(epithet: str) -> str:
    """The same for "affine" and "affinis", whose ending follows the genus, and for "batesi" and "batesii" or "ansorgei" and "ansorgii",
    which are one name: museums keep the first spelling, the Catalogue has today's."""
    short = re.sub(r"(?:ensis|ense|us|um|is|on|os|ii|ei|a|e|i)$", "", epithet.lower())
    return re.sub(r"er$", "r", short)  # niger and nigrum, but satur and satura too


WHY = ("spelling", "used", "older", "own", "younger", "unsure")  # the reasons in `gone`; the page has the words for them


def why_gone(usage: Dict[str, Any], y: int, p: Dict[str, Any]) -> str:
    """Why the Catalogue no longer uses a name, as far as its own marks and the years tell. "spelling": another spelling of a name in use, so no
    species of its own. "used": the name of an earlier author, met in this person's books. "older" and "own": the same fish had a name already,
    from somebody else or from this person. "younger": today's name is the later one, and the Catalogue does not say why. "unsure": it says the
    name can stand for more than one species."""
    name, now = usage["name"], usage["accepted"]["name"]
    says = str(name.get("remarks") or "").casefold()
    a, b = name["scientificName"].split()[1], now["scientificName"].split()[1]
    alike = stem(a) == stem(b) or SequenceMatcher(None, a, b).ratio() > 0.9
    m = re.search(r"1[789]\d\d|20\d\d", now.get("authorship") or "")
    then = int(m[0]) if m else 0
    mine = own_year(now.get("authorship") or "", p) is not None
    if name.get("nomStatus") == "orthographic variant" or "misspelling" in says or alike and mine and abs(then - y) < 2:
        return "spelling"
    if "ambiguous" in usage["status"] or "ambiguous" in says or "misapplied" in usage["status"] or not then:
        return "unsure"
    if then > y:
        return "younger"
    return "own" if mine else "used" if alike else "older"


def is_fish(usage: Dict[str, Any]) -> bool:
    return any(c["name"] in FISHES for c in usage["classification"])


def kind_of(usage: Dict[str, Any], kinds: List[str]) -> str:
    """Which of the person's `kinds` of animals this is; most people have fishes only."""
    if "fishes" in kinds and is_fish(usage):
        return "fishes"
    names = {c["name"] for c in usage["classification"]}
    return next((k for k in kinds if k in KINDS and names & KINDS[k][1]), "")


def own_type(r: Dict[str, Any], epithet: str, surname: str, named: int) -> bool:
    """The type stands under the person's own name of this species. The museum in London files it under the name it is a type of, and
    lists today's name beside: that one doesn't count, it may be a type of a later synonym. Other museums give only today's name, so
    there a fish caught after the name was published is left out, and so are FishBase's copies."""
    name = str(r.get("scientificName") or "")
    if r.get("institutionCode") == "FishBase" or r.get("typeStatus") not in TYPES or r.get("datasetKey") != LONDON and (r.get("year") or 0) > named:
        return False
    if named < YOUNG.get(str(r.get("institutionCode")), 0) or r.get("institutionCode") == "ROM" and r["typeStatus"] == "Type":  # bones from digs in Toronto and Egypt
        return False
    return bool(re.search(rf"(?<![\w-]){surname}(?![\w-])", name)) and any(stem(w.strip("(),")) == stem(epithet) for w in name.split()[1:4])


def tidy(who: str) -> str:
    """One way to write a name: "Eigenmann, Carl H.; et al", "Haseman;John;;" and "Poll M." are Carl H. Eigenmann, John Haseman and M. Poll."""
    who = re.sub(r"[\s,;]*(?:,? and party|et al\.?|and others)$", "", who, flags=re.I).strip()
    who = re.sub(r"^(?:Inconnu|Unknown|Anonymous|No data|Not recorded)\b\s*(?:and\s+)?", "", who, flags=re.I)
    who = re.sub(r"^(\w+) \w+, M\.$", r"\1 museum", who)
    if re.fullmatch(r"[^;]+;[^;]*;[^;]*;", who):
        last, first, middle, _ = who.split(";")
        who = " ".join(x for x in (first, middle, last) if x)
    m = re.fullmatch(r"((?:[a-z]+ )*[A-Z][\w'’-]+), ([A-Z][^,;&|]*)", who) or re.fullmatch(r"([A-Z][\w'’-]{2,}) ((?:[A-Z]\.?[ -]?){1,3})(?: ?\(.*\))?", who)
    if m and " and " not in who.lower():
        who = f"{m[2].strip()} {m[1]}"
    m = re.fullmatch(r"([A-Z]{2,3}) ([A-Z][a-z].+)", who)
    who = f"{' '.join(m[1])} {m[2]}" if m else who
    return re.sub(r"\b([A-Z])\.?(?=[ A-Z]) ?", lambda x: f"{x[1]}. ", who) if re.match(r"^(?:[A-Z]\b|[A-Z]\.|\w+ [A-Z]\b)", who) else who


def one_person(names: List[str]) -> Dict[str, str]:
    """The fullest way each name is written: "C. Eigenmann" and "C. H. Eigenmann" are Carl H. Eigenmann, if no other C. Eigenmann is there."""
    known: Dict[tuple, List[str]] = {}
    for n in names:
        words = n.split()
        if 1 < len(words) < 5 and not re.search(r"[&;,|]| and ", n) and all(w[0].isupper() for w in words):
            known.setdefault((words[-1], words[0][0]), []).append(n)
    out: Dict[str, str] = {}
    for same in known.values():
        best = max(same, key=lambda n: (len(n.split()[0].strip(".")) > 1, len(n)))
        first, middle = best.split()[0].strip("."), [w[0] for w in best.split()[1:-1]]
        for n in same:
            f, mid = n.split()[0].strip("."), [w[0] for w in n.split()[1:-1]]
            if (len(f) == 1 or f == first) and mid == middle[:len(mid)]:
                out[n] = best
    return out


def sender(r: Dict[str, Any], spelling: Dict[str, str]) -> str:
    """Who collected the fish, else who gave it: "Mr  Osbert Salvin" is Osbert Salvin."""
    who = str(r.get("recordedBy") or "").strip() or giver(r).strip()
    who = re.sub(r"\s+", " ", re.sub(r"\bF\.?R\.?S\.?", "", who)).strip(" ,|").replace("|", " and ")
    who = re.sub(r"^(?:(?:Mr|Dr|Herr|Professor)\.?\s+)+", "", who)
    who = who.title() if who.islower() else who  # Paris writes "goudot"
    if who in spelling:
        return spelling[who]
    who = tidy(who)
    return spelling.get(who, who)


def species_row(usage: Dict[str, Any], year: int, maps: Dict[str, Any], kind: str = "fishes") -> Dict[str, Any]:
    u, key = usage["usage"], usage["usage"]["id"]
    known = maps["species"].get(key)
    row = {"s": u["name"]["scientificName"], "a": u["name"]["authorship"], "y": year}
    if u["status"] != "accepted":
        row["u"] = 1  # the Catalogue lists the name as provisional
    if known:
        most = max(known[1], key=lambda m: (maps["maps"][m[0]]["id"] != "invasive-watch", m[1]))
        row.update({"k": key, "m": maps["maps"][most[0]]["id"], "r": most[1], "b": most[2]})
    row["o"] = KINDS[kind][0] if kind in KINDS else FAMILIES.get(next((c["name"] for c in usage["classification"] if c["rank"] == "family"), "")) or GROUPS.get(row.get("m", ""), "Other fishes")
    return row


def lives_in_rivers(usage: Dict[str, Any], maps: Dict[str, Any]) -> bool:
    env = usage["usage"].get("environments") or []
    family = next((c["name"] for c in usage["classification"] if c["rank"] == "family"), "")
    return "freshwater" in env or (not env and (usage["usage"]["id"] in maps["species"] or family in RIVER_FAMILIES))


def one_spelling(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The Catalogue keeps misspellings as names: "Tilapia honorum" and "Tilapia hornorum" of one year are one, with both spellings. The one it
    calls a misspelling goes second."""
    out: List[Dict[str, Any]] = []
    for r in sorted(rows, key=lambda r: r.get("why") == "spelling"):
        same = next((o for o in out if (o["now"], o["y"]) == (r["now"], r["y"]) and SequenceMatcher(None, o["s"], r["s"]).ratio() > 0.92), None)
        if same:
            same["also"] = [*same.get("also", []), r["s"]]
        else:
            out.append(r)
    return sorted(out, key=lambda r: r["s"])


def philadelphia_kept(doc: Dict[str, Any], old: Dict[str, Any]) -> None:
    """Philadelphia's fishes lost their species names on GBIF on 2026-12-26. Until they are back, its type specimens stay as we last read them."""
    if any(t.get("h") == "ANSP" for s in doc["species"] for t in s.get("t", [])):
        return
    had = {s["s"]: [t for t in s.get("t", []) if t.get("h") == "ANSP"] for s in old.get("species", [])}
    for s in doc["species"]:
        if had.get(s["s"]):
            s["t"] = [*s.get("t", []), *had[s["s"]]]


def rank_one(p: Dict[str, Any], usages: List[Dict[str, Any]], maps: Dict[str, Any]) -> List[Dict[str, Any]]:
    """The person's genera of living fishes in use, if fresh water holds one of their species. How many species: see `sizes`."""
    ours = {v[0].split()[0] for v in maps["species"].values()}
    out = []
    for u in usages:
        name = u["usage"]["name"]
        y = own_year(name.get("authorship") or "", p)
        kind = kind_of(u, p.get("kinds", ["fishes"]))
        if y and kind and u["usage"]["status"] == "accepted" and not u["usage"].get("extinct") and (kind != "fishes" or name["scientificName"] in ours or u["usage"].get("environments") == ["freshwater"]):
            out.append({"s": name["scientificName"], "a": name["authorship"], "y": y, "id": u["usage"]["id"]})
    return out


def sizes(genera: List[Dict[str, Any]], ex: ThreadPoolExecutor) -> List[Dict[str, Any]]:
    """With how many species each genus holds today; one without any is left out."""
    def count(g: Dict[str, Any], **more: str) -> int:
        return int(get(f"{CHECKLISTBANK}/dataset/{CATALOGUE}/nameusage/search?{urlencode({'TAXON_ID': g['id'], 'rank': 'species', 'status': 'accepted', 'limit': 0, **more})}").get("total") or 0)

    def one(g: Dict[str, Any]) -> int:  # most living species have no mark, so the extinct ones are taken off
        return count(g) - count(g, extinct="true")
    rows = [{"s": g["s"], "a": g["a"], "y": g["y"], "n": n} for g, n in zip(genera, ex.map(one, genera)) if n]
    return sorted(rows, key=lambda g: (-g["n"], g["s"]))


def build(p: Dict[str, Any], usages: List[Dict[str, Any]], types: List[Dict[str, Any]], maps: Dict[str, Any], today: str) -> Dict[str, Any]:
    if p.get("leave_out"):  # names by somebody else of that surname
        usages = [u for u in usages if not re.search(p["leave_out"], " ".join(str(n["name"]["scientificName"]) for n in (u["usage"], u["usage"].get("accepted")) if n))]
    kinds = p.get("kinds", ["fishes"])
    fishes = [u for u in usages if kind_of(u, kinds)]
    accepted = {}
    sea = 0
    invented = {name for row in p.get("invented", []) for name in (row[0], *row[2:])}  # fishes that never were, told to the author as a joke
    fishes = [u for u in fishes if u["usage"]["name"]["scientificName"] not in invented]
    for u in fishes:
        y = own_year(u["usage"]["name"].get("authorship") or "", p)
        if y and u["usage"]["status"] in ("accepted", "provisionally accepted"):
            kind = kind_of(u, kinds)
            if kind != "fishes" and u["usage"].get("extinct") and u["usage"]["id"] not in maps["species"]:
                continue  # a fossil: those that died out in our time have records
            if kind != "fishes" or lives_in_rivers(u, maps):
                accepted[u["usage"]["id"]] = species_row(u, y, maps, kind)
            else:
                sea += 1
    own = {k: stem(r["s"].split()[1]) for k, r in accepted.items()}
    gone: Dict[str, Dict[str, Any]] = {}
    for u in fishes:  # names no longer used: as first written, with the year of the person's own work
        name = u["usage"]["name"]
        written = name.get("authorship") or ""
        y = own_year(written, p)
        now = u["usage"].get("accepted")
        if not y or not now or "synonym" not in u["usage"]["status"] or written.startswith("("):
            continue
        key, words = now["id"], name["scientificName"].split()
        respelled = name.get("nomStatus") == "orthographic variant" and words[1].lower() != now["name"]["scientificName"].split()[1]
        if len(words) < 2 or own.get(key) == stem(words[1]) and not respelled or key not in accepted and key not in maps["species"]:
            continue
        gone[name["scientificName"]] = {"s": name["scientificName"], "y": y, "now": now["name"]["scientificName"], "why": why_gone(u["usage"], y, p), **({"k": key} if key in maps["species"] else {})}
    for r in types:
        ranks = {c["rank"]: c for c in ((r.get("classifications") or {}).get(COL) or {}).get("classification") or []}
        key = ranks.get("SPECIES", {}).get("key")
        if key not in accepted or p.get("types_in") is not None and r.get("institutionCode") not in p["types_in"] or not own_type(r, accepted[key]["s"].split()[1], p["surname"], accepted[key]["y"]):
            continue
        known = maps["species"].get(key)
        careful = bool(known and len(known) > 2 and known[2].get("sensitive") or withheld((accepted[key]["s"], r.get("scientificName") or "")))
        t = {"t": r["typeStatus"], "c": r.get("countryCode") or ""}
        who = sender(r, p.get("spelling", {}))
        if who:
            t["w"] = who
            if not str(r.get("recordedBy") or "").strip():
                t["d"] = 1  # known only as the giver
        if careful:
            t["x"] = 1
        else:
            t.update({"p": place(r.get("locality")), "g": r["key"], "n": str(r.get("catalogNumber") or ""), "h": museum(str(r.get("institutionCode") or ""), "")})
        accepted[key].setdefault("t", []).append(t)
    all_types = [t for a in accepted.values() for t in a.get("t", []) if t.get("w")]
    full = one_person(sorted({t["w"] for t in all_types}))
    for t in all_types:
        t["w"] = full.get(t["w"], t["w"])
    other = Counter()
    for u in usages:
        classes = {c["name"] for c in u["classification"]}
        kind = "Mammals" if "Mammalia" in classes else "Birds" if "Aves" in classes else "Frogs and other amphibians" if "Amphibia" in classes else "Reptiles" if classes & {"Reptilia", "Squamata", "Testudines"} else ""
        if "kinds" in p and not kind:  # for these people `also` names what is surely theirs
            kind = "Snails and other molluscs, living and fossil" if "Mollusca" in classes else "Insects" if "Insecta" in classes else "Other crustaceans" if classes & {"Malacostraca", "Ostracoda", "Copepoda", "Branchiopoda"} else ""
        if p.get("also") is not None and kind not in p["also"] or kind_of(u, kinds):
            continue
        if kind and u["usage"]["status"] in ("accepted", "provisionally accepted") and own_year(u["usage"]["name"].get("authorship") or "", p):
            other[kind] += 1
    key_of = {v[0]: k for k, v in maps["species"].items()}
    return {"schema": "basinmap-ichthyologist/1", "read": today, **{k: p[k] for k in ("id", "name", "short", "years", "bio", "sources", "see", "kinds", "did", "wikidata", "bionomia", "bionomia_of") if k in p}, **who_when(p),
            "species": sorted(accepted.values(), key=lambda r: r["s"]), "gone": one_spelling(sorted(gone.values(), key=lambda r: r["s"])),
            "also": [] if p.get("namesakes") else [*([["Fishes of the sea", sea]] if "fishes" in kinds else []), *sorted(map(list, other.items()), key=lambda kv: -kv[1])], "note": p.get("note", ""),
            "after": entries("ichthyologists", p["id"], [{"s": s, "note": note, **({"k": key_of[s]} if s in key_of else {})} for s, note in p.get("after", [])]), **({"everywhere": 1} if p.get("every_museum") else {}), **({"invented": [row[:2] for row in p["invented"]], "invented_story": p["invented_story"]} if p.get("invented") else {})}


def names_by(surname: str, rank: str = "species") -> List[Dict[str, Any]]:
    """Every name of that rank with the surname in its authors. Names that sort alike change places between two pages, so that some never
    come (Lev Berg lost six species): other page sizes are read until none is missing."""
    got: Dict[str, Dict[str, Any]] = {}
    total = 0
    for size in (200, 170, 230, 110, 190):
        offset = 0
        while True:
            r = get(f"{CHECKLISTBANK}/dataset/{CATALOGUE}/nameusage/search?{urlencode({'q': surname, 'content': 'AUTHORSHIP', 'rank': rank, 'sortBy': 'NAME', 'limit': size, 'offset': offset})}")
            page, total = r.get("result") or [], int(r.get("total") or 0)
            got.update((str(u["usage"]["id"]), u) for u in page)
            offset += size
            if r.get("last", True) or not page:
                break
        if len(got) >= total:
            break
    else:
        print("missing", total - len(got), "of", total, "names", surname, rank)
    return list(got.values())


def types_of(surname: str, ex: ThreadPoolExecutor, everywhere: bool = False, kinds: List[str] = ["fishes"]) -> List[Dict[str, Any]]:
    """London's type specimens of the person's kinds of animals, or those of every museum, with the surname anywhere in the record. The Backbone has no class for bony fishes."""
    where = {"q": surname, **({} if everywhere else {"datasetKey": LONDON})}
    others = [key for k in kinds if k in KINDS for key in KINDS[k][2]]
    found = every(ex, taxonKey=others, typeStatus=TYPES, **where) if others else []
    if "fishes" not in kinds:
        return found
    where["phylumKey"] = 44
    facets = ask("occurrence/search", limit=0, facet="orderKey", facetLimit=500, **where)["facets"]
    orders = [c["name"] for c in facets[0]["counts"]] if facets else []
    fishes = [o for o, d in zip(orders, ex.map(lambda o: ask(f"species/{o}"), orders)) if d.get("class") in (None, "Elasmobranchii", "Dipneusti", "Petromyzonti")]
    return found + (every(ex, taxonKey=fishes, typeStatus=TYPES, **where) if fishes else [])


def collected_by(who: Any, ex: ThreadPoolExecutor, kinds: List[str] = ["fishes"]) -> Dict[str, Any]:
    """Fishes the person collected, by country, for those who also travelled. `who` is a list of names as GBIF has them, or
    {"search": surname, "match": pattern}, which finds the names; `names` then holds the 15 most used, for a link."""
    if isinstance(who, list):
        fishes = [r for r in every(ex, recordedBy=who, phylumKey=44) if not r.get("class")]
        return {"names": who, "records": len(fishes), "countries": Counter(r.get("countryCode") or "" for r in fishes).most_common()}
    orders = [*fish_orders(), ORDER] if "fishes" in kinds else [key for k in kinds for key in KINDS[k][2]]
    names = [n for n in written_names(5000, q=who["search"], taxonKey=orders) if len(n) < 200 and not re.search(r"\bR/V\b", n) and re.search(who["match"], n, re.I)]  # the most used first; some ships have the names of people
    countries: Counter = Counter()
    records = 0
    for r in ex.map(lambda some: ask("occurrence/search", limit=0, taxonKey=orders, recordedBy=some, facet="country", facetLimit=300), in_chunks(names, 6)):
        records += r["count"]
        countries.update({c["name"]: c["count"] for c in (r["facets"][0]["counts"] if r["facets"] else [])})
    return {"names": names[:15], **({"ways": len(names)} if len(names) > 15 else {}), "records": records, "countries": [c for c in countries.most_common() if c[0] not in who.get("wrong_country", ())]}


def who_when(p: Dict[str, Any]) -> Dict[str, Any]:
    """Nationalities only where a source gives them; the years of work stand in for the decades of somebody who named nothing."""
    return {**({"nation": p["nation"]} if p.get("nation") else {}), "active": p["active"]}


def summary(doc: Dict[str, Any]) -> Dict[str, Any]:
    named = {r["y"] // 10 * 10 for r in doc["species"] + doc["gone"] + doc.get("genera", [])}
    return {**{k: doc[k] for k in ("id", "name", "short", "years", "kinds", "did") if k in doc}, "nation": doc.get("nation", []), "decades": sorted(named) or list(range(doc["active"][0] // 10 * 10, doc["active"][1] + 1, 10)), "species": len(doc["species"]), "genera": len(doc.get("genera", [])), "gone": len(doc["gone"]), "types": sum(1 for s in doc["species"] if s.get("t")),
            "by": Counter(s["o"] for s in doc["species"]).most_common() or [(KINDS[k][0], 0) for k in doc.get("kinds", []) if k in KINDS],  # none named: 0 keeps them in their group
            "groups": [g for g, _n in Counter(s["o"] for s in doc["species"]).most_common() if g != "Other fishes"][:3]}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data", required=True, help="the site's public data address")
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--only", help="read these people again (ids with commas) and leave the others as they are")
    a = ap.parse_args()
    maps = get(f"{a.data.rstrip('/')}/releases/species-maps.json")
    people = json.loads(PEOPLE.read_text("utf-8"))["people"]
    docs = []
    with ThreadPoolExecutor(6) as ex:
        for p in people:
            path = a.out / f"ichthyologist-{p['id']}.json"
            if a.only and p["id"] not in a.only.split(","):
                docs.append(json.loads(path.read_text("utf-8")))
                continue
            doc = build(p, names_by(p.get("search", p["surname"])), types_of(p.get("search", p["surname"]), ex, bool(p.get("every_museum")), p.get("kinds", ["fishes"])), maps, date.today().isoformat())
            doc["genera"] = sizes(rank_one(p, names_by(p.get("search", p["surname"]), "genus"), maps), ex)
            if p.get("collected"):
                doc["collected"] = collected_by(p["collected"], ex, p.get("kinds", ["fishes"]))
            if path.exists():
                philadelphia_kept(doc, json.loads(path.read_text("utf-8")))
            path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
            docs.append(doc)
            print(p["id"], "species", len(doc["species"]), "on a map", sum("k" in s for s in doc["species"]), "gone", len(doc["gone"]), "with types", sum("t" in s for s in doc["species"]), doc["also"], "after", [x["s"] for x in doc["after"] if "k" not in x])
    front = {"schema": "basinmap-ichthyologists/1", "people": [summary(d) for d in docs]}
    (a.out / "ichthyologists.json").write_text(json.dumps(front, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
