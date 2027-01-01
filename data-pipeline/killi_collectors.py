#!/usr/bin/env python3
"""The records of well-known killifish collectors, for /collector: src/frontend/data/collectors.json.

    python3 data-pipeline/killi_collectors.py --data <the site's public data address> --out src/frontend/data/collectors.json

Reads GBIF's public occurrence search (killifishes and livebearers, order Cyprinodontiformes) for every way a collector's
name is written there (killi_collectors.json), with or without coordinates. The same jar is often published twice, by its
museum and by FishBase: those are joined by catalogue number. A date on a label that only says when the fish were given
("ded.") is not taken as the year of collecting. For a sensitive species the place, the coordinates and the link to the
record are left out. Run it again after a new release of the killifish map. No collector's name is guessed: a surname
is matched as a whole word, and single records that cannot be theirs are listed in killi_collectors.json with the reason.

2026-12-26: a person with `every_fish` (George Latimer Bates) has all fishes, not only killifishes. The museum in London often
names Bates only as the giver of a fish, in a field that GBIF does not search by: those records count too and are marked. Their
species are linked by the site's own list of every map (releases/species-maps.json). `--only bates` renews one person and
leaves the others as they are. Without `countries` in `every_fish` (Dirk Thys van den Audenaerde) the records are found by the
collector's name alone, wherever they are from; `names` asks GBIF for exactly these spellings, for a name that stands in too
many other records (Darwin, William James); `named_all` adds every freshwater fish the person named (ichthyologists.py).

`other_fishes` widens a killifish collector to the other fishes: the killifishes stay as they are read here, with their corrections, and the
rest is added. Among all fishes many more people share a surname, so `names` says exactly how this person is written, `only_in` where
they were and `years` when; a year outside those is a slip of the pen and is left out. `--widen` renews only this part.
"""
from __future__ import annotations

import argparse
import http.client
import json
import re
import time
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.error import HTTPError
from urllib.parse import urlencode

from eponyms import entries
from sensitive import withheld

GBIF = "https://api.gbif.org/v1"
BACKBONE = "d7dddbf4-2cf0-4f39-9b2a-bb099caae36c"
ORDER = 547  # Cyprinodontiformes in the GBIF Backbone
FAMILIES = (7658, 7337, 10592937, 3696)  # Nothobranchiidae, Aplocheilidae, Procatopodidae, Rivulidae: beyond Africa too
NAMES = Path(__file__).parents[1] / "src/frontend/data/killi-names.json"  # run killi_names.py first
PEOPLE = Path(__file__).with_name("killi_collectors.json")
FISHBASE = "FishBase"
PHILADELPHIA = "de22e531-395a-468b-8830-bd1a8ad04673"  # its fishes on GBIF, see given_back()
COL = "7ddf754f-d193-4cc9-b351-99906754a03b"  # Catalogue of Life in GBIF, whose keys the maps use
INATURALIST = "50c9509d-22c7-4a22-a47d-8c48425ef4a7"
CHORDATES = 44
GROUPS = {"Siluriformes": "Catfishes", "Cypriniformes": "Barbs and other carps", "Characiformes": "Characins", "Cichliformes": "Cichlids", "Osteoglossiformes": "Elephantfishes",
          **dict.fromkeys(("Osteoglossidae", "Arapaimidae", "Notopteridae", "Pantodontidae"), "Elephantfishes and other old lineages"),
          "Synbranchiformes": "Spiny eels", "Cyprinodontiformes": "Killifishes", "Anabantiformes": "Climbing perches and snakeheads", "Osphronemidae": "Bettas and gouramis", "Gobiiformes": "Gobies and sleepers", "Gonorynchiformes": "Shellears",
          "Atheriniformes": "Rainbowfishes and silversides", "Gymnotiformes": "Knifefishes", "Salmoniformes": "Salmon, trout and whitefishes",
          "Percidae": "Perches and darters", "Centrarchidae": "Sunfishes and black bass"}  # by order, or by family where the order holds too much


def get(url: str) -> Any:
    for wait in (2, 6, 15, 0):  # a long answer is sometimes cut off on the way
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
                return json.load(r)
        except (http.client.IncompleteRead, json.JSONDecodeError, ConnectionError, TimeoutError):
            if not wait:
                raise
            time.sleep(wait)


def jar(r: Dict[str, Any]) -> tuple:
    """What one jar is called, the same for the museum in Tervuren and for FishBase's copy of its list."""
    s = str(r.get("catalogNumber") or "")
    m = re.match(r"BE_RMCA_Vert\.(\d{4})\.(\d{3})\.P\.(\d+)", s)
    if m:
        return ("RMCA", m[1][2:] + m[2], int(m[3]))
    m = re.match(r"BE_RMCA_Vert\.P\.(\d+)", s)
    if m:
        return ("RMCA", "", int(m[1]))
    if r.get("institutionCode") == FISHBASE:
        m = re.match(r"P A(\d{4})\.(\d{4})", s)  # 2000 and later: "P A0064.0271" is 2000.064.P.0271
        if m:
            return ("RMCA", "0" + m[1], int(m[2]))
        m = re.match(r"P (\d{5})\.(\d{4})", s)
        if m:
            return ("RMCA", m[1], int(m[2]))
        m = re.match(r"P\s*-?\s*(\d{5,6})(?!\d)", s) or re.match(r"P\s*-\s*(\d{4})(?![\d.])", s)  # "P - 7084"
        if m:
            return ("RMCA", "", int(m[1]))
    return (str(r.get("datasetKey")), s or str(r.get("key")))


def collected(by: str, year: Optional[int]) -> Optional[int]:
    """The year of collecting. "leg." is collected, "ded." is given to the museum."""
    m = re.search(r"\bleg\b(.*?)(?:\bded\b|$)", by)
    if m:
        y = re.search(r"\b(1[89]\d\d|20\d\d)\b", m[1])
        return int(y[1]) if y else None if "ded" in by else year
    return None if re.search(r"\bded\b", by) else year


def another_collected(by: str, match: str) -> bool:
    """"Todd leg. 1964, Roloff ded. 1966": Todd collected it, Roloff passed it on."""
    before = re.split(r"\bleg\b", by)[0]
    return bool(before.strip()) and before != by and not re.search(match, before, re.I)


def place(text: str) -> str:
    """The most exact part of "Guinea;;Guinée (Conakry);Ballay"."""
    parts = [p.strip() for p in str(text or "").split(";") if p.strip()]
    return "" if not parts or parts[-1].lower() == "no data" else parts[-1][:160]


def museum(held: str, number: str) -> str:
    """One short name for each: "CIMC, UFRJ" is CIMC, "University of Texas Biodiversity Collections (UTBC)" UTBC."""
    if number.startswith("MCNG"):
        return "MCNG"  # published by INBIO-VE
    short = re.search(r"\((\w+)\)$", held)
    held = short[1] if short else held.split(",")[0]
    return {"P": "RMCA", "MRAC": "RMCA", "Bavarian State Collection of Zoology": "ZSM"}.get(held, held)


def harvested(r: Dict[str, Any]) -> Optional[int]:
    """The museum in Geneva writes the date beside the place: "Date de récolte: 01.05.1970 - 31.05.1970"."""
    m = re.search(r"Date de récolte: \d\d\.\d\d\.(\d{4})", str(r.get("verbatimLocality") or ""))
    return int(m[1]) if m else None


def join(rs: List[Dict[str, Any]], match: str) -> Dict[str, Any]:
    """One row from the records of one jar: the museum's own first, gaps filled from the other."""
    rs = sorted(rs, key=lambda r: (r.get("institutionCode") == FISHBASE, r["key"]))
    first = lambda f: next((v for v in (f(r) for r in rs) if v not in (None, "")), None)
    by = str(first(lambda r: r.get("recordedBy")) or "")
    text = " ".join(str(r.get(k) or "") for r in rs for k in ("locality", "verbatimLocality", "occurrenceRemarks"))
    number = str(rs[0].get("catalogNumber") or "")
    lone = rs[0].get("institutionCode") == FISHBASE
    held = "RMCA" if lone and jar(rs[0])[0] == "RMCA" else number.split(" ")[0] if lone else rs[0].get("institutionCode") or ("ZMA" if number.startswith("ZMA") else "")
    return {"key": rs[0]["key"], "name": first(lambda r: r.get("species")) or first(lambda r: r.get("genus")) or "", "cc": first(lambda r: r.get("countryCode")) or "",
            "place": first(lambda r: place(r.get("locality"))) or "", "year": first(lambda r: collected(str(r.get("recordedBy") or ""), r.get("year"))) or first(harvested),
            "by": by, "museum": museum(str(held), number), "number": number, "type": first(lambda r: r.get("typeStatus")) or "",
            "xy": next(([round(r["decimalLongitude"], 3), round(r["decimalLatitude"], 3)] for r in rs if r.get("decimalLatitude") is not None), None),
            "aquarium": bool(re.search(r"\baquarium\b|\bcaptivité\b", text, re.I)) and "In aquarium until" not in text, "fishbase": lone}


MATCHED: Dict[str, Dict[str, Any]] = {}  # GBIF's answers, a name comes many times


def given_back(records: List[Dict[str, Any]], ex: ThreadPoolExecutor) -> List[Dict[str, Any]]:
    """The names of the fishes in Philadelphia. Since 2026-12-26 the museum writes the family where the species belongs, and GBIF
    knows no more than that; genus and species still stand in the record as the museum sent it. GBIF finds today's name for them."""
    def named(r: Dict[str, Any]) -> Dict[str, Any]:
        if r.get("datasetKey") != PHILADELPHIA or r.get("genus"):
            return r
        sent = {k.rsplit("/", 1)[-1]: v for k, v in patient(f"{GBIF}/occurrence/{r['key']}/verbatim").items() if isinstance(v, str)}
        genus, word = sent.get("genus", ""), re.fullmatch(r"([a-z-]{3,})( [a-z-]{3,})?", sent.get("specificEpithet", ""))
        if not genus or genus.startswith("("):  # "(Bathypotamichthys MS)" was never published
            return r
        name = f"{genus} {word[1]}" if word else genus  # "cf. wolfei", "n. sp. 2": the genus only
        url = f"https://api.gbif.org/v2/species/match?{urlencode({'scientificName': name, 'family': r.get('family', ''), 'checklistKey': COL})}"
        found = MATCHED[url] = MATCHED.get(url) or patient(url)
        if found.get("diagnostics", {}).get("matchType") not in ("EXACT", "VARIANT"):
            print("not matched for sure:", name, found.get("diagnostics", {}).get("matchType"), found.get("usage", {}).get("name"))
            return {**r, "genus": genus, "species": name if word else None}
        usage, line = found["usage"], found["classification"]
        if not word:
            line = [{**c, "name": genus} if c["rank"] == "GENUS" else c for c in line]  # an unnamed Colomesus is no Sphoeroides
        rank = {c["rank"]: c["name"] for c in line}
        return {**r, "genus": rank.get("GENUS"), "species": rank.get("SPECIES"), "scientificName": usage["name"], "acceptedScientificName": (found.get("acceptedUsage") or usage)["name"], "classifications": {COL: {"classification": line}}}
    return list(ex.map(named, records))


INITIALS = re.compile(r"^(?:[A-Z]{1,3}|(?:[A-Z]\.?[ -]?){1,5})$")
FIRST = {"Donald", "Ulf", "Dirk", "Lothar", "Vollrad"}  # "Hannerz, Ulf" is one person
NOBODY = {"al", "et al", "etc", "e.a", "others", "mitreisende", "local fishermen", "local fisherman", "commercial local fishermen", "villagers", "class", "local residents"}


def beside(by: str, match: str) -> List[str]:
    """The others on the label, by surname: "Clausen, H.S.; Scheel, J." has Clausen beside Scheel. Initials alone are no name."""
    out: List[str] = []
    by = re.sub(r"(?<=\w)\.?\s*\[[^\]]*\]$", lambda m: "" if re.search(match, m[0], re.I) else m[0], by)  # "M. Hohn [Catherwood Peru Expedition]"
    for n in re.split(r"\s*[&;|/,]\s*|\bu\.\s*|\s(?:and|et|y)\s", re.split(r"\bleg\b", by)[0]):
        n = re.sub(r"^(?:Dr|Prof)\.?\s+", "", re.sub(r"\s*\([^)]*\)", "", n.strip())).strip()
        if INITIALS.match(n) or n in FIRST:
            continue
        n = re.sub(r"^(?:[A-Z]{1,3}[. ]\s*|[A-Z]\.)+(?=\w)", "", n)  # "D. C. Taphorn", "MR Britto"
        n = re.sub(r"(?:\s+(?:[A-Z]\.){0,2}[A-Z]\.?)+$", "", n).strip(" .")  # "Scheel J.", "Collier G.E."
        if re.search(r"\d", n):
            continue  # "Parker-Import 1975"
        if len(re.sub(r"[^A-Za-zÀ-ÿ]", "", n)) > 2 and n.lower() not in NOBODY and not re.search(match, n, re.I):
            n = n.title() if n.isupper() else n[0].upper() + n[1:]
            if n not in out:
                out.append(n)
    return out


def settle(rows: List[Dict[str, Any]], people: List[Dict[str, Any]], spelling: Dict[str, str]) -> None:
    """One spelling for each person beside: "Ruud Wildekamp", "Purzl" and "gery" are Wildekamp, Pürzl and Géry."""
    accents = lambda n: sum(ord(c) > 127 for c in n)
    fold = lambda n: unicodedata.normalize("NFKD", n).encode("ascii", "ignore").decode().lower()
    best: Dict[str, str] = {}
    for r in rows:
        r.update({"w": [spelling.get(n, n) for n in r["w"]]} if "w" in r else {})
        for n in r.get("w", []):
            best[fold(n)] = max(best.get(fold(n), n), n, key=accents)  # "Goncalves" is Gonçalves
    for r in rows:
        r.update({"w": [best[fold(n)] for n in r["w"]]} if "w" in r else {})
    alone = {n for r in rows for n in r.get("w", []) if " " not in n}
    for r in rows:
        if "w" in r:
            r["w"] = list(dict.fromkeys(next((p["short"] for p in people if "&" not in p["short"] and re.search(p["match"], n, re.I)), n.split()[-1] if n.split()[-1] in alone else n) for n in r["w"]))


def names_of(match: str, written: List[str]) -> List[str]:
    return sorted(n for n in written if re.search(match, n, re.I))


def giver(r: Dict[str, Any]) -> str:
    """Who gave the fish to the museum in London: a field of its own list, inside dynamicProperties."""
    try:
        return str(json.loads(r.get("dynamicProperties") or "{}").get("donorName") or "")
    except (ValueError, AttributeError):
        return ""


def entered(number: str) -> Optional[int]:
    """The year in which the museum in London entered a fish: 1904 in "1904.7.1.131-140". Not the year of collecting."""
    m = re.match(r"(1[89]\d\d)\.\d+\.\d+\.\d+", number)
    return int(m[1]) if m else None


ROMAN = ("I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII")


def number_date(find: str, r: Dict[str, Any]) -> str:
    """The date inside a museum's number of the catch: "LANG CHAPIN-13-VIII" is August 1913, "LANG CHAPIN-14-II-14" 14 February 1914."""
    m = re.match(find, str(r.get("fieldNumber") or "")) if find else None
    if not m or m[2] not in ROMAN:
        return ""
    return f"19{m[1]}-{ROMAN.index(m[2]) + 1:02d}" + (f"-{m[3]}" if m[3] else "")


def ranks(r: Dict[str, Any]) -> Dict[str, Dict[str, str]]:
    """Order, family and species in the Catalogue of Life, whose keys the maps use."""
    found = ((r.get("classifications") or {}).get(COL) or {}).get("classification") or []
    return {c["rank"]: c for c in found}


def lacking(r: Dict[str, Any], rule: Dict[str, Any]) -> bool:
    """A record of another list or journey. `datasets`: only these, for a museum that publishes the same jars in two lists. `needs` [[name on
    the label, words of the place, box]]: a member's fishes are the expedition's only where the label names one of its stations; another
    expedition of the same people numbered stations too, so a record needs a year of the journey or a point inside the box."""
    if r.get("datasetKey") not in rule.get("datasets", (r.get("datasetKey"),)):
        return True
    for name, words, (west, south, east, north) in rule.get("needs", ()):
        if re.search(name, str(r.get("recordedBy") or ""), re.I):
            x, y = r.get("decimalLongitude"), r.get("decimalLatitude")
            there = west <= x <= east and south <= y <= north if x is not None and y is not None else bool(r.get("year"))
            return not re.search(words, str(r.get("locality") or ""), re.I) or not there
    return False


def at_station(r: Dict[str, Any], station: str) -> str:
    """The part of the place that names the station; the museum in Brussels writes places in verbatimLocality alone, the exact part first."""
    parts = [x.strip() for x in str(r.get("locality") or "").split(";") if x.strip()]
    return next((x[:160] for x in reversed(parts) if re.search(station, x, re.I)), "") or place(r.get("locality")) or " ".join(str(r.get("verbatimLocality") or "").split(" ;")[0].split(";")[0].split())[:160]


def all_fishes(p: Dict[str, Any], records: List[Dict[str, Any]], maps: Dict[str, Any], leave_out: Dict[str, str]) -> List[Dict[str, Any]]:
    """The rows of a person with `every_fish`: also the fish they only gave, and the river, group and village of each."""
    rule = p["every_fish"]
    jars: Dict[tuple, List[Dict[str, Any]]] = {}
    for r in records:
        if r.get("datasetKey") == INATURALIST or r.get("basisOfRecord") == "MACHINE_OBSERVATION":
            continue  # a namesake with a phone, whose name is private; an X-ray of a jar that is in the list already
        if str(r["key"]) not in leave_out and not lacking(r, rule) and (re.search(p["match"], str(r.get("recordedBy") or ""), re.I) or re.search(p["match"], giver(r), re.I)):
            jars.setdefault(jar(r), []).append(r)
    rows = []
    for rs in jars.values():
        j = join(rs, p["match"])
        j["place"] = next(filter(None, (at_station(r, rule["station"]) for r in rs)), "") if "station" in rule else j["place"]
        cls = next((c for c in map(ranks, rs) if "SPECIES" in c), None) or ranks(rs[0])
        k = cls.get("SPECIES", {}).get("key", "")
        if j["place"] in rule.get("misplaced", {}):  # the museum's point lies in the wrong country
            j["cc"], j["xy"] = rule["misplaced"][j["place"]][0], None
        known = maps.get(k)
        hidden = withheld((cls.get("SPECIES", {}).get("name", ""), j["name"]))
        water = next((str(r["waterBody"]) for r in rs if r.get("waterBody")), "")
        text = f"{j['place']} {water}"
        row = {"s": known[0] if known else cls.get("SPECIES", {}).get("name") or cls.get("GENUS", {}).get("name") or j["name"], "c": rule["country"].get(j["cc"], [j["cc"]])[0], "m": j["museum"],
               "o": GROUPS.get(cls.get("FAMILY", {}).get("name", "")) or GROUPS.get(cls.get("ORDER", {}).get("name", ""), "Other fishes")}
        if known:
            row["k"] = k
        if rule.get("strict") and j["year"] and not rule["years"][0] <= j["year"] <= rule["years"][1] or re.search(rule.get("elsewhere") or "(?!)", j["place"], re.I):
            continue  # the same person on another journey
        j["cc"] = next((cc for find, cc in rule.get("country_of_place", ()) if re.search(find, j["place"], re.I)), j["cc"])
        if j["xy"] and any(re.search(find, j["place"], re.I) and max(abs(j["xy"][0] - x), abs(j["xy"][1] - y)) < (near or [0.6])[0] for find, x, y, _why, *near in rule.get("wrong_points", ())):
            j["xy"] = None  # the museum's point lies at another place of the same name
        j["year"] = j["year"] or next((int(d[:4]) for d in (number_date(rule.get("number_date", ""), r) for r in rs) if d), None)
        first, last = rule.get("years", (0, 9999))
        if j["year"] and first <= j["year"] <= last:
            row["y"] = j["year"]  # other years are those of the museum's book
        if j["type"]:
            row["t"] = j["type"]
        if j["aquarium"] and rule.get("aquarium", True):
            row["a"] = 1
        if not any(re.search(p["match"], str(r.get("recordedBy") or ""), re.I) for r in rs):
            row["d"] = 1  # the museum names the person only as the giver
        year = entered(j["number"])
        if year and year <= rule["until"]:
            row["e"] = year
        if hidden:
            row.update({"x": 1, "p": hidden["place"]})  # its authors keep the site back: the province only
        elif known and len(known) > 2 and known[2].get("sensitive"):
            row["x"] = 1  # its place and its record are not given
        else:
            row.update({"g": j["key"], "n": j["number"], "p": j["place"]})
            river = next((name for name, find, *_ in rule["rivers"] if re.search(find, text, re.I)), None)
            if river:
                row["b"] = river
            spot = next((xy for find, xy, _why in rule["villages"] if re.search(find, j["place"], re.I)), None)
            if j["xy"] or spot:
                row["xy"] = j["xy"] or spot
            if spot and not j["xy"]:
                row["v"] = 1  # placed at the village it names, not by the museum
        if j["fishbase"]:
            row["f"] = 1
        others = list(dict.fromkeys(rule.get("called", {}).get(n, n) for n in beside(j["by"], p["match"]) if not n.startswith(p.get("short", "?")) and n not in rule.get("not_beside", ())))  # "van den Audenaerde, D Thys" is one person
        if others:
            row["w"] = others
        rows.append(row)
    return sorted(rows, key=lambda r: (" " not in r["s"], r["s"], r.get("e") or 9999, r.get("p", ""), r.get("g", 0)))


def named_by(surname: str, had: List[Dict[str, Any]], checked: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The species a person named: `had` from the Backbone, but killifishes with the authors of killi-names.json, which are corrected."""
    mine = re.compile(rf"(?<![\w-]){surname}(?![\w-])")  # not Lustosa-Costa
    known = {n for r in checked for n in (r["s"], r["f"], *r["n"])}
    out = [n for n in had if n["s"] not in known and mine.search(n["by"])]
    out += [{"s": r["s"], "by": r["a"], **({"k": r["k"]} if r.get("k") else {})} for r in checked if mine.search(r["a"])]
    return sorted(out, key=lambda n: (re.findall(r"\d{4}", n["by"])[-1:], n["s"]))


def build(people: Dict[str, Any], records: Dict[str, List[Dict[str, Any]]], names: List[Dict[str, Any]], index: Dict[str, Any], aliases: Dict[str, str], sensitive: Dict[str, Any], today: str, checked: List[Dict[str, Any]] = []) -> Dict[str, Any]:
    key_of = {s["name"].lower(): str(s["key"]) for s in index["species"]}
    accepted = {str(s["key"]): s["name"] for s in index["species"]}
    find = lambda n: key_of.get(str(n).lower()) or str(aliases.get(str(n).lower()) or "")
    out: Dict[str, Any] = {"schema": "basinmap-collectors/1", "read": today, "people": []}
    datasets: Dict[str, int] = {}
    for p in people["people"]:
        jars: Dict[tuple, List[Dict[str, Any]]] = {}
        for r in records[p["id"]]:
            if str(r["key"]) in people["leave_out"] or r["datasetKey"] in people.get("leave_out_datasets", ()) or not p.get("passed_on") and another_collected(str(r.get("recordedBy") or ""), p["match"]):
                continue
            permit = r["datasetKey"] in people.get("same_number", ())
            r = {**r, "catalogNumber": "", "year": None} if permit else r  # number and date are the permit's
            jars.setdefault(jar(r), []).append(r)
        rows = []
        for rs in jars.values():
            for r in rs:
                datasets[r["datasetKey"]] = datasets.get(r["datasetKey"], 0) + 1
            j = join(rs, p["match"])
            k = find(j["name"])
            careful = k in sensitive
            for word, (cc, _why) in people["country_of_place"].items():
                if word in j["place"].lower():
                    j["cc"] = cc
            j["cc"] = people["wrong_country"].get(p["id"], {}).get(j["cc"], [j["cc"]])[0]
            if str(j["key"]) in people["country"]:
                j["cc"], j["xy"] = people["country"][str(j["key"])][0], None
            row = {"s": accepted.get(k, j["name"]), "c": j["cc"], "m": j["museum"]}
            if k:
                row["k"] = k
            if j["year"]:
                row["y"] = j["year"]
            if j["type"]:
                row["t"] = j["type"]
            if j["aquarium"] or str(j["key"]) in people["aquarium"]:
                row["a"] = 1
            if careful:
                row["x"] = 1  # its place and its record are not given
            else:
                row.update({"g": j["key"], "n": j["number"], "p": j["place"]})
                if j["xy"]:
                    row["xy"] = j["xy"]
            if j["fishbase"]:
                row["f"] = 1
            others = beside(j["by"], p["match"])
            if others:
                row["w"] = others
            rows.append(row)
        settle(rows, people["people"], people.get("spelling", {}))
        rows.sort(key=lambda r: (" " not in r["s"], r["s"], r.get("y") or 9999, r["c"], r.get("p", ""), r.get("g", 0)))
        named: Dict[str, Dict[str, Any]] = {}
        for n in names:
            who = str(n.get("authorship") or "").strip()
            if n.get("taxonomicStatus") == "ACCEPTED" and re.search(rf"\b{p['surname']}\b", who):
                k = find(n["canonicalName"])
                named.setdefault(k or n["canonicalName"], {"s": accepted.get(k, n["canonicalName"]), "by": who, **({"k": k} if k else {})})
        out["people"].append({**{k: p[k] for k in ("id", "name", "short", "years", "nation", "bio", "sources", "wikidata", "bionomia") if k in p},
                              **({"given": 1} if p.get("passed_on") else {}), "after": entries("collector", p["id"], [{"s": s, "note": note, **({"k": find(s)} if find(s) else {})} for s, note in p["after"]]),
                              "named": named_by(p["surname"], list(named.values()), checked), "records": rows})
    out["datasets"] = sorted(datasets, key=lambda d: -datasets[d])
    return out


def patient(url: str) -> Dict[str, Any]:
    """GBIF turns away many quick questions."""
    for wait in (3, 8, 15, 30, 60):
        try:
            return get(url)
        except HTTPError as error:
            if error.code != 429 and error.code < 500:
                raise
            time.sleep(wait)
    return get(url)


def ask(path: str, **q: Any) -> Dict[str, Any]:
    return get(f"{GBIF}/{path}?{urlencode(q, doseq=True)}")


def every(ex: ThreadPoolExecutor, **where: Any) -> List[Dict[str, Any]]:
    """Every record of a search. GBIF's pages overlap and then leave records out, so other page sizes are read until none is missing."""
    n = ask("occurrence/search", limit=0, **where)["count"]
    got: Dict[int, Dict[str, Any]] = {}
    for size in (300, 170, 230, 110, 70, 290, 45):
        for page in ex.map(lambda o: ask("occurrence/search", limit=size, offset=o, **where)["results"], range(0, n, size)):
            got.update((r["key"], r) for r in page)
        if len(got) >= n:
            break
    else:
        print("missing", n - len(got), "of", n, "records", str(where)[:120])
    return given_back([got[k] for k in sorted(got)], ex)


def written_names(most: int = 10**6, **where: Any) -> List[str]:
    """The names of collectors, most used first. A search word also finds authors of species, so it can bring more names than
    GBIF will list; `most` stops before."""
    out: List[str] = []
    while True:
        facets = ask("occurrence/search", limit=0, facet="recordedBy", facetLimit=1000, facetOffset=len(out), **where)["facets"]
        got = [c["name"] for c in facets[0]["counts"]] if facets else []
        out += got
        if len(got) < 1000 or len(out) >= most:
            return out


def all_of(name: str) -> List[Dict[str, Any]]:
    with ThreadPoolExecutor(1) as one:
        return every(one, taxonKey=ORDER, recordedBy=name)


def fishes_near(p: Dict[str, Any], ex: ThreadPoolExecutor) -> List[Dict[str, Any]]:
    """Every fish whose record has the surname anywhere, in the countries where the person was. The Backbone has no class for fishes."""
    rule = p["every_fish"]
    if rule.get("spelled"):  # a museum's slip in the name: each spelling is a search of its own
        ways = [fishes_near({**p, "surname": way, "every_fish": {**rule, "spelled": []}}, ex) for way in (p["surname"], *rule["spelled"])]
        return list({r["key"]: r for found in ways for r in found}.values())
    where = {"q": p["surname"], "phylumKey": CHORDATES}
    if rule.get("names"):
        where = {"recordedBy": rule["names"], "phylumKey": CHORDATES, **({"country": rule["countries"]} if rule.get("countries") else {})}  # "Darwin" is also a city: exactly these ways of writing the name
    elif rule.get("anywhere"):
        pass  # also records without a country
    elif rule.get("countries"):
        where["country"] = rule["countries"]
    else:
        where = {"recordedBy": names_of(p["match"], written_names(**where)), "phylumKey": CHORDATES}
    orders = [c["name"] for c in ask("occurrence/search", limit=0, facet="orderKey", facetLimit=500, **where)["facets"][0]["counts"]]
    fishes = [o for o, d in zip(orders, ex.map(lambda o: ask(f"species/{o}"), orders)) if not d.get("class")]
    return every(ex, taxonKey=fishes, **where)


def other_life(p: Dict[str, Any]) -> Dict[str, Any]:
    """How much else GBIF has with the person as collector, by group, and the ways the name is written there."""
    rule = p["every_fish"]
    counts = []
    names = set()
    for title, taxon in rule["also"]:
        where = {"q": p["surname"], **({"country": rule["countries"]} if rule.get("countries") else {}), **taxon}
        facets = ask("occurrence/search", limit=0, facet="recordedBy", facetLimit=1000, **where)["facets"]
        theirs = [c for c in (facets[0]["counts"] if facets else []) if re.search(rule["written"], c["name"], re.I)]
        names |= {c["name"] for c in theirs}
        counts.append([title, sum(c["count"] for c in theirs)])
    return {"groups": sorted(counts, key=lambda c: -c[1]), "names": sorted(names)}


def all_named(p: Dict[str, Any], base: str, groups: bool = False) -> List[Dict[str, Any]]:
    """Every freshwater fish the person named whose name the Catalogue of Life still uses, not only killifishes."""
    import ichthyologists as ich  # it builds on this module

    first, last = p["every_fish"]["named_all"]
    maps = get(f"{base}/releases/species-maps.json")
    doc = ich.build({**p, "surname": p["every_fish"].get("author", p["surname"]), "active": [first, last]}, ich.names_by(p["every_fish"].get("author", p["surname"])), [], maps, "")
    return sorted(({"s": s["s"], "by": s["a"], **({"k": s["k"]} if "k" in s else {}), **({"o": s["o"]} if groups else {})} for s in doc["species"]), key=lambda n: (re.findall(r"\d{4}", n["by"])[-1:], n["s"]))


def person_with_every_fish(p: Dict[str, Any], base: str, leave_out: Dict[str, str], ex: ThreadPoolExecutor, today: str) -> tuple:
    maps = get(f"{base}/releases/species-maps.json")["species"]
    key_of = {v[0]: k for k, v in maps.items()}
    records = fishes_near(p, ex)
    rows = all_fishes(p, records, maps, leave_out)
    used = {str(r["g"]) for r in rows if "g" in r}
    datasets = sorted({r["datasetKey"] for r in records if str(r["key"]) in used})
    return {**{k: p[k] for k in ("id", "name", "short", "years", "nation", "bio", "sources", "see", "wikidata", "bionomia") if k in p}, "all": 1, "read": today, "rivers": [[name, today_, basin] for name, _find, today_, basin in p["every_fish"]["rivers"]], **({"giver": 1} if any("d" in r for r in rows) else {}), **({"note": p["every_fish"]["note"]} if p["every_fish"].get("note") else {}),
            "also": other_life(p), "after": entries("collector", p["id"], [{"s": s, "note": note, **({"k": key_of[s]} if s in key_of else {})} for s, note in p["after"]]), "named": all_named(p, base) if p["every_fish"].get("named_all") else [], "records": rows}, datasets


def in_chunks(names: List[str], n: int = 15) -> List[List[str]]:
    return [names[i:i + n] for i in range(0, len(names), n)]  # more names make the address too long for GBIF


def fish_orders() -> List[str]:
    """The Backbone has no class for bony fishes: their orders stand directly under the chordates."""
    out: List[Dict[str, Any]] = []
    while True:
        page = ask(f"species/{CHORDATES}/children", limit=500, offset=len(out))
        out += page["results"]
        if page["endOfRecords"]:
            return [str(c["key"]) for c in out if c.get("rank") == "ORDER" and c["key"] != ORDER]


def widen(person: Dict[str, Any], p: Dict[str, Any], people: Dict[str, Any], orders: List[str], maps: Dict[str, Any], base: str, ex: ThreadPoolExecutor, today: str) -> List[str]:
    """Adds the fishes that are not killifishes to `person`, as made by build(). Answers with the datasets they came from."""
    rule = p["other_fishes"]
    names = []
    for surname in rule.get("search", [p["surname"]]):
        names += names_of(rule["names"], written_names(q=surname, taxonKey=orders))
    seen: Dict[int, Dict[str, Any]] = {}
    for some in in_chunks(sorted(set(names))):
        seen.update((r["key"], r) for r in every(ex, taxonKey=orders, recordedBy=some))
    ok = lambda r: (not rule.get("only_in") or r.get("countryCode") in rule["only_in"]) and (p.get("passed_on") or not another_collected(str(r.get("recordedBy") or ""), p["match"]))
    records = [r for r in seen.values() if ok(r)]
    how = {"until": 0, "country": rule.get("wrong_country", {}), "misplaced": rule.get("misplaced", {}), "rivers": [], "villages": [], "not_beside": rule.get("not_beside", [])}
    rows = [r for r in all_fishes({**p, "every_fish": how}, records, maps, people["leave_out"]) if r["o"] != "Killifishes"]
    for r in rows:
        if "y" in r and not rule["years"][0] <= r["y"] <= rule["years"][1]:
            del r["y"]
    had = [{**r, "o": "Killifishes"} for r in person["records"] if r.get("o", "Killifishes") == "Killifishes"]
    settle(had + rows, people["people"], people.get("spelling", {}))
    person["records"] = sorted(had + rows, key=lambda r: (" " not in r["s"], r["s"], r.get("y") or 9999, r["c"], r.get("p", ""), r.get("g", 0)))
    person["named"] = [n for n in person["named"] if not n.get("o")]
    if rule.get("named"):
        known = {n["s"] for n in person["named"]}
        more = [n for n in all_named({**p, "every_fish": {"named_all": rule["named"], "author": rule.get("author", p["surname"])}}, base, True) if not n["o"].startswith("Killifishes") and n["s"] not in known | set(rule.get("not_named", ()))]  # killi-names.json has those, corrected
        person["named"] = sorted(person["named"] + more, key=lambda n: (re.findall(r"\d{4}", n["by"])[-1:], n["s"]))
    if rows or any(n.get("o") for n in person["named"]):
        person.update({"all": 1, "read": today})
    used = {str(r["g"]) for r in rows if "g" in r}
    return sorted({r["datasetKey"] for r in records if str(r["key"]) in used})


def read_killifish(people: Dict[str, Any], killi: List[Dict[str, Any]], base: str, today: str) -> Dict[str, Any]:
    layers = get(f"{base}/releases/manifest.json")["layers"]
    index, aliases, sensitive = (get(base + p) for p in (layers["species_index"], layers["taxonomy_aliases"], layers["sensitive"]["path"]))
    with ThreadPoolExecutor(6) as ex:
        jobs = [ex.submit(written_names, taxonKey=ORDER, continent="AFRICA"), *(ex.submit(written_names, taxonKey=f) for f in FAMILIES)]
        written = sorted({n for j in jobs for n in j.result()})
        records = {}
        for p in killi:
            seen = {r["key"]: r for rs in ex.map(all_of, names_of(p["match"], written)) for r in rs}
            records[p["id"]] = list(seen.values())
        names: List[Dict[str, Any]] = []
        for part in ex.map(lambda o: ask("species/search", datasetKey=BACKBONE, highertaxonKey=ORDER, rank="SPECIES", limit=1000, offset=o)["results"], range(0, 6000, 1000)):
            names += part
    return build({**people, "people": killi}, records, names, index, aliases["aliases"], sensitive["species"], today, json.loads(NAMES.read_text("utf-8"))["species"])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data", required=True, help="the site's public data address")
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--only", help="renew this one person (with every_fish) and leave the others as they are")
    ap.add_argument("--widen", help="renew the other fishes of these killifish collectors: their ids with commas, or all")
    a = ap.parse_args()
    base = a.data.rstrip("/")
    people = json.loads(PEOPLE.read_text("utf-8"))
    today = date.today().isoformat()
    whole = [p for p in people["people"] if p.get("every_fish")]
    killi = [p for p in people["people"] if not p.get("every_fish")]
    wider = [p for p in killi if p.get("other_fishes") and (not a.widen or a.widen == "all" or p["id"] in a.widen.split(","))]
    if a.widen:
        whole, doc = [], json.loads(a.out.read_text("utf-8"))
        had = {d["key"]: d for d in doc["datasets"]}
        doc["datasets"] = list(had)
    elif a.only:
        whole = [p for p in whole if p["id"] == a.only]
        if not whole:
            ap.error(f"{a.only} has no every_fish in {PEOPLE.name}")
        doc = json.loads(a.out.read_text("utf-8"))
        doc["people"] = [p for p in doc["people"] if p["id"] != a.only]
        had = {d["key"]: d for d in doc["datasets"]}
        doc["datasets"] = list(had)
    else:
        doc, had = read_killifish(people, killi, base, today), {}
    if a.only:
        wider = []
    if wider:
        orders, maps = fish_orders(), get(f"{base}/releases/species-maps.json")["species"]
    with ThreadPoolExecutor(6) as ex:
        for p in wider:
            datasets = widen(next(q for q in doc["people"] if q["id"] == p["id"]), p, people, orders, maps, base, ex, today)
            doc["datasets"] += [d for d in datasets if d not in doc["datasets"]]
        for p in whole:
            person, datasets = person_with_every_fish(p, base, people["leave_out"], ex, today)
            doc["people"].append(person)
            doc["datasets"] += [d for d in datasets if d not in doc["datasets"]]
    order = [p["id"] for p in people["people"]]
    doc["people"].sort(key=lambda p: order.index(p["id"]))
    titles = {d: get(f"{GBIF}/dataset/{d}") for d in doc["datasets"] if d not in had}
    doc["datasets"] = [had.get(d) or {"key": d, "title": titles[d]["title"], "licence": "CC0" if "zero" in titles[d]["license"] else "CC BY-NC 4.0" if "by-nc" in titles[d]["license"] else "CC BY 4.0"} for d in doc["datasets"]]
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    for p in doc["people"]:
        rs = p["records"]
        print(p["id"], len(rs), "coords", sum("xy" in r for r in rs), "types", sum("t" in r for r in rs), "careful", sum("x" in r for r in rs), "aquarium", sum("a" in r for r in rs), "named", len(p["named"]), "after", [x["s"] for x in p["after"] if "k" not in x])


if __name__ == "__main__":
    main()
