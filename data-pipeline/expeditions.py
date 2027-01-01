#!/usr/bin/env python3
"""An expedition's stops in the order of their dates, for its page on /collector.

expeditions.json names the expedition and how its museum numbers the stops; collectors.json (killi_collectors.py, run that
first) has its records. This reads the same records on GBIF for what collectors.json leaves out, the number of the stop and
the full date, and writes src/frontend/data/expedition-<id>.json:
  stops      [{n: number, p: place as the museum writes it, xy, d: date as on GBIF, how: "day", "month", "year" or "",
               w: who collected there, g: GBIF keys of the records}], dated ones first, by date
  kept       the page of each museum, by the name the site gives it
  stations   1 where the expedition numbered its stops itself (`in_place`): the page shows those numbers
  suggested  (with `in_place`) records without coordinates at a station that another museum places: [{g, s, k, n: station, m: museum, p: its own words for the place, xy, day}]
  described  [{s: today's name, by: author and year, n: records that are types}]
With `in_place` the number stands in the words of the place ("île Kavala, stat. 93, baie de Bracone"), not in a field of its own.
Where the museum has no numbers for the stops, `places` of expeditions.json makes them: [words of the label, name, dates, point]. With dates
(from the expedition's own list) a place is one stop; without, it is one for every month in which something was caught there. `day` makes
one stop of a day's catches in one river.
A date is the one most records of the stop have. Records whose place is withheld have no key in collectors.json, so they are in
no stop.

  python3 data-pipeline/expeditions.py --out src/frontend/data [--only catherwood]        (a minute)"""
import argparse
import json
import re
import time
import unicodedata
from calendar import monthrange
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Callable, Dict, List

from ichthyologists import ORDER, ask, fish_orders, written_names
from killi_collectors import given_back, number_date

HERE = Path(__file__).resolve().parent
PEOPLE = HERE.parent / "src/frontend/data/collectors.json"


def precision(date: str) -> str:
    """"1865-09-04/1865-09-07" is known to the day, "1865-09-01/1865-09-30" and "1865-09" to the month, "1865" to the year."""
    first, _, last = date.partition("/")
    if re.fullmatch(r"\d{4}-\d\d", date):
        return "month"
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", first):
        return "year" if re.fullmatch(r"\d{4}", date) else ""
    if not last or last == first:
        return "day"
    if first[:7] == last[:7]:
        return "month" if first.endswith("-01") and int(last[8:]) == monthrange(int(first[:4]), int(first[5:7]))[1] else "day"
    a, b = (int(x[:4]) * 12 + int(x[5:7]) for x in (first, last))
    return "day" if b - a == 1 and int(last[8:]) < int(first[8:]) else ""  # a few days over the end of a month; longer says too little


def most(values: List[Any]) -> Any:
    return Counter(values).most_common(1)[0][0] if values else None


def stops_of(rows: List[Dict[str, Any]], records: Dict[int, Dict[str, Any]], rule: Dict[str, Any]) -> List[Dict[str, Any]]:
    by: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        m = (re.search(rule["station"], str(r.get("locality") or r.get("verbatimLocality") or ""), re.I) if rule.get("in_place") else re.match(rule["station"], r.get("fieldNumber") or ""))
        if m and m[1] not in rule["skip"] and r["key"] in records:
            by[m[1]].append(r)
    out = []
    for n, some in by.items():
        mine = [records[r["key"]] for r in some]
        spot = most([tuple(r["xy"]) for r in mine if r.get("xy") and not all(float(v).is_integer() for v in r["xy"])])
        date = most([r["eventDate"] for r in some if precision(r.get("eventDate") or "") in ("day", "month")]) or most([r["eventDate"] for r in some if r.get("eventDate")]) or ""
        date = rule.get("dates", {}).get(n, date)  # where the museum's date is a slip of the pen, that of the expedition's printed list
        if date and int(date[:4]) not in rule["years"]:
            date = ""
        out.append({"n": n, "p": (most([m["p"] for r, m in zip(some, mine) if r.get("locality")]) or most([m["p"] for m in mine]) if rule.get("in_place") else most([r["locality"] for r in some if r.get("locality")])) or "", **({"xy": list(spot)} if spot else {}), "d": date, "how": precision(date),
                    "w": who(mine), "g": sorted(r["key"] for r in some)})
    return in_order(out)


def fold(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()


def longest(places: List[List[Any]], label: str) -> Any:
    """The place whose words cover most of the label: "Santa Rita de Rio Preto" is not the Rio Preto."""
    found = [(len(m[0]), -i) for i, p in enumerate(places) if (m := re.search(p[0], fold(label)))]
    return places[-max(found)[1]] if found else None


def first(rivers: List[List[str]], label: str) -> Any:
    """The river that stands first: "Rio Purus (Amazonas Dr.), 9 km downriver of São Tomé" is the Purus."""
    found = [(m.end(), i) for i, r in enumerate(rivers) if (m := re.search(r[0], fold(label)))]
    return rivers[min(found)[1]] if found else None


def spot(mine: List[Dict[str, Any]]) -> Dict[str, Any]:
    xy = most([tuple(r["xy"]) for r in mine if r.get("xy") and not r.get("v") and not all(float(v).is_integer() for v in r["xy"])])
    return {"xy": list(xy)} if xy else {}


def grouped(rows: List[Dict[str, Any]], records: Dict[int, Dict[str, Any]], key: Callable[[Dict[str, Any]], Any]) -> Dict[Any, List[Dict[str, Any]]]:
    by: Dict[Any, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        k = key(r) if r["key"] in records else None
        if k:
            by[k].append(r)
    return by


def dated(r: Dict[str, Any], rule: Dict[str, Any]) -> str:
    """The date of one record as far as it is known, from the museum's number where it has none."""
    d = r.get("eventDate") or ""
    d = d if precision(d) in ("day", "month") else number_date(rule.get("number_date", ""), r) or d
    return d if d and int(d[:4]) in rule["years"] else ""


def stops_by_place(rows: List[Dict[str, Any]], records: Dict[int, Dict[str, Any]], rule: Dict[str, Any]) -> List[Dict[str, Any]]:
    def key(r: Dict[str, Any]) -> Any:
        p = longest(rule["places"], r.get("locality") or "")
        d = dated(r, rule)
        return p and (rule["places"].index(p), "" if p[2] else d[:7] if precision(d) in ("day", "month") else "")
    out = []
    for (at, month), some in grouped(rows, records, key).items():
        _find, name, date, xy = rule["places"][at]
        days = sorted(d for d in (dated(r, rule) for r in some) if precision(d) == "day")
        if month and len(days) == len(some):
            date = days[0] if days[0] == days[-1] else f"{days[0][:10]}/{days[-1][-10:]}"
        date = date or month
        mine = [records[r["key"]] for r in some]
        out.append({"n": str(at + 1), "p": name, **({"xy": xy} if xy else {} if xy == 0 else spot(mine)), "d": date, "how": precision(date) or ("day" if date else ""), "w": who(mine), "g": sorted(r["key"] for r in some)})
    return in_order(out)


def stops_by_day(rows: List[Dict[str, Any]], records: Dict[int, Dict[str, Any]], rule: Dict[str, Any]) -> List[Dict[str, Any]]:
    """A day's catches in one river. A record with the year alone has the day of the others with the same number."""
    number = lambda r: re.sub(r"\W", "", r.get("fieldNumber") or "")
    days: Dict[str, set] = defaultdict(set)
    for r in rows:
        if number(r) and precision(r.get("eventDate") or "") == "day":
            days[number(r)].add(r["eventDate"][:10])

    def key(r: Dict[str, Any]) -> Any:
        d = r.get("eventDate") or ""
        d = d[:10] if precision(d) == "day" else next(iter(days[number(r)])) if len(days.get(number(r), ())) == 1 else ""
        river = first(rule["day"], r.get("locality") or "")
        return (d, river[1]) if d and river and int(d[:4]) in rule["years"] else None
    out = []
    for (d, river), some in grouped(rows, records, key).items():
        mine = [records[r["key"]] for r in some]
        at = spot(mine)
        near = [r["locality"] for r, m in zip(some, mine) if at and m.get("xy") == at["xy"]] or [r["locality"] for r in some]
        out.append({"n": "0", "p": f"{river} [exact label: {most(near)}]", **at, "d": d, "how": "day", "w": who(mine), "g": sorted(r["key"] for r in some)})
    return in_order(out)


def who(mine: List[Dict[str, Any]]) -> List[str]:
    return [w for w, c in Counter(w for r in mine for w in r.get("w", [])).most_common(4) if c * 4 > len(mine)]


def in_order(stops: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    known = lambda s: s["how"] in ("day", "month")
    return sorted(stops, key=lambda s: (not known(s), s["d"] if known(s) else "", int(re.match(r"\d+", s["n"])[0]), s["n"]))


def without_point(rows: List[Dict[str, Any]], records: Dict[int, Dict[str, Any]], stops: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Records without coordinates that name a station which another museum's records place: a suggestion, never a place of the record.
    `day` 1 where the record's own date holds the day of the station, 0 where it says another day."""
    at = {g: s for s in stops for g in s["g"]}
    out = []
    for r in rows:
        mine, stop = records.get(r["key"]), at.get(r["key"])
        if mine and stop and "xy" in stop and not mine.get("xy"):
            first, _, last = (r.get("eventDate") or "").partition("/")
            out.append({"g": r["key"], "s": mine["s"], **({"k": mine["k"]} if mine.get("k") else {}), "n": stop["n"], "m": mine["m"], "p": mine.get("p", ""), "xy": stop["xy"], "day": int(bool(first) and first[:len(stop["d"])] <= stop["d"] <= (last or first))})
    return sorted(out, key=lambda o: (int(re.match(r"\d+", o["n"])[0]), o["n"], o["s"], o["g"]))


def described(rows: List[Dict[str, Any]], records: Dict[int, Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Species with a type among the records, by today's name; GBIF writes the author behind the name."""
    names: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        mine = records.get(r["key"])
        if mine and mine.get("t") and " " in mine["s"]:
            row = names.setdefault(mine["s"], {"s": mine["s"], **({"k": mine["k"]} if mine.get("k") else {}), "by": "", "n": 0})
            row["n"] += 1
            for full in (r.get("scientificName") or "", r.get("acceptedScientificName") or ""):
                m = re.match(re.escape(mine["s"]) + r" (\(?[A-ZÀ-Þ].*\d{4}\)?)$", full)
                row["by"] = row["by"] or (m[1] if m else "")
    return sorted(names.values(), key=lambda s: s["s"])


def read(rule: Dict[str, Any], records: Dict[int, Dict[str, Any]], ex: ThreadPoolExecutor) -> List[Dict[str, Any]]:
    orders = [*fish_orders(), ORDER]
    names = rule.get("names") or [n for n in written_names(5000, q=rule["search"], taxonKey=orders) if re.search(rule["match"], n, re.I)]

    def page(a: Any) -> Dict[str, Any]:
        for wait in (3, 8, 15, 30, 0):
            try:
                return ask("occurrence/search", limit=300, offset=a[1], taxonKey=orders, recordedBy=a[0])
            except Exception:  # GBIF turns away many quick questions
                if not wait:
                    raise
                time.sleep(wait)
        return {}
    chunks = [names[i:i + 8] for i in range(0, len(names), 8)]
    first = list(ex.map(page, [(c, 0) for c in chunks]))
    more = [(c, at) for c, r in zip(chunks, first) for at in range(300, r["count"], 300)]
    found = {x["key"]: x for r in [*first, *ex.map(page, more)] for x in r["results"]}
    types = {x["key"]: x for x in given_back([x for k, x in found.items() if records.get(k, {}).get("t")], ex)}  # only their names are used
    return list({**found, **types}.values())


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--only", help="renew this one expedition")
    a = ap.parse_args()
    out = a.out
    people = {p["id"]: p for p in json.loads(PEOPLE.read_text("utf-8"))["people"]}
    with ThreadPoolExecutor(3) as ex:
        for rule in json.loads((HERE / "expeditions.json").read_text("utf-8"))["expeditions"]:
            if a.only and rule["id"] != a.only:
                continue
            records = {r["g"]: r for r in people[rule["id"]]["records"] if "g" in r and not r.get("x")}
            rows = read(rule, records, ex)
            stops = (stops_by_place if "places" in rule else stops_by_day if "day" in rule else stops_of)(rows, records, rule)
            doc = {"schema": "basinmap-expedition/1", "id": rule["id"], **({"drawn": rule["drawn"]} if "drawn" in rule else {}), "note": rule["note"], "people": rule["people"], "works": rule["works"], **({"kept": rule["kept"]} if "kept" in rule else {}), "stops": stops, "described": described(rows, records), **({"stations": 1, "suggested": without_point(rows, records, stops)} if rule.get("in_place") else {})}
            (out / f"expedition-{rule['id']}.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
            print(rule["id"], len(rows), "records", len(doc["stops"]), "stops", Counter(s["how"] for s in doc["stops"]), len(doc["described"]), "described")


if __name__ == "__main__":
    main()
