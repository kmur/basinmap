#!/usr/bin/env python3
"""people-index.json: the one small file by which every page of the site recognizes a person who has a page here (src/frontend/people.ts).

    python3 data-pipeline/people_index.py            (looks for clashes; build_dist.py writes the file itself)

It holds nothing of its own. Who exists, and at which address: registry/entities.json. How museums write them: the confirmed rows of
registry/names.json. What they named: the checked lists on their own pages. So a new person needs no step here: the next build knows them.

    people   [name, years, address of the page about naming, address of the page about collecting or drawing]; "" where there is none
    authors  [person, surnames, keys of species, years, names]: see `authors()`
    labels   {label as the museum writes it: [[person, museums, countries, first year, last year], ...]}
"""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from pathlib import Path
from typing import Any, Dict, List, Tuple

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "src" / "frontend" / "data"
SPECIAL = {"(?:Myers|Daly)": ["Myers", "Daly"], "(?:Buytaert|Wachters)": ["Buytaert", "Wachters"], "Hobbs(?! III)": ["Hobbs"], "Thys": ["Thys van den Audenaerde", "Thys"]}
SECOND = "Eigenmann & Eigenmann"  # of the two, Rosa is the second


def read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def stem(name: str) -> str:
    """The last word of a name without its ending, which follows the genus, and without accents: the same in people.ts."""
    word = "".join(c for c in unicodedata.normalize("NFD", name.split()[-1].lower()) if not unicodedata.combining(c))
    return re.sub(r"(?:ensis|ense|us|um|is|er|on|os|a|e|i)$", "", word)


def lists(data: Path) -> Dict[Tuple[str, str], List[Dict[str, Any]]]:
    """Every name on the checked list of each page: s, k (key of today's species), y, and `was` for one that is no species today."""
    out: Dict[Tuple[str, str], List[Dict[str, Any]]] = {}
    for f in sorted(data.glob("ichthyologist-*.json")):
        d = read(f)
        out["ichthyologists", d["id"]] = [*d.get("species", []), *({**g, "k": "", "was": 1} for g in d.get("gone", [])), *({**g, "k": ""} for g in d.get("genera", []))]
    for p in read(data / "collectors.json").get("people", []):
        out["collector", p["id"]] = [{**n, "y": int(m[1])} for n in p.get("named", []) if (m := re.search(r"\b(1[789]\d\d|20\d\d)\b", n.get("by", "")))]
    return out


def authors(at: Dict[Tuple[str, str], int], data: Path, here: Path) -> List[List[Any]]:
    """How the author of a name is told. Sure by the key of the species, or by the name itself and its year, if it is on the person's own list.
    `years`: any name by that surname in a year in which the person's list has one too; left out for the surnames that others who named
    animals shared (`namesakes`, `leave_out`, `not_with` in ichthyologists.json) and for the people of killi_collectors.json, whose namesakes
    nobody has looked for (a Costa of 2021 is not Wilson Costa): then only the lists count."""
    out = []
    for page, file in (("ichthyologists", "ichthyologists.json"), ("collector", "killi_collectors.json")):
        for p in read(here / file).get("people", []):
            rows, who = lists_of(data).get((page, p["id"]), []), at.get((page, p["id"]))
            if who is None or not rows:
                continue
            surnames = [SECOND] if p["surname"] == SECOND else SPECIAL.get(p["surname"], [p["surname"]])
            shared = page == "collector" or any(p.get(k) for k in ("namesakes", "leave_out", "not_with"))
            out.append([who, surnames, " ".join(sorted({r["k"] for r in rows if r.get("k")})), "" if shared else " ".join(str(y) for y in sorted({r["y"] for r in rows if r.get("y")})),
                        "|".join(sorted({f"{stem(r['s'])} {r['y']}" for r in rows if r.get("y")})) if shared or p["surname"] == SECOND else ""])
    return out


_lists: Dict[Path, Any] = {}


def lists_of(data: Path) -> Dict[Tuple[str, str], List[Dict[str, Any]]]:
    if data not in _lists:
        _lists[data] = lists(data)
    return _lists[data]


def people_index(data: Path = DATA, here: Path = HERE) -> Dict[str, Any]:
    entities = [e for e in read(here / "registry" / "entities.json").get("entities", []) if e.get("pages") and not e.get("merged_into")]
    cards = {("ichthyologists", p["id"]): p for p in read(data / "ichthyologists.json").get("people", [])}
    cards.update({("collector", p["id"]): p for p in read(data / "collectors.json").get("people", [])})
    cards.update({("illustrators", p["id"]): p for p in read(data / "illustrators.json").get("people", [])})
    people, at, number = [], {}, {}
    for e in entities:
        pages = [tuple(p) for p in e["pages"] if tuple(p) in cards]  # no link to a page that is not there
        if not pages:
            continue
        number[e["id"]] = len(people)
        at.update({p: len(people) for p in pages})
        url = lambda kinds: next((f"/{k}?who={i}" for k, i in pages if k in kinds), "")
        people.append([e["name"], cards[pages[0]].get("years", "") if e["type"] in ("person", "group") else "", url(("ichthyologists",)), url(("collector", "illustrators"))])
    labels: Dict[str, List[Any]] = {}
    for n in read(here / "registry" / "names.json").get("names", []):
        if n.get("identity") == "confirmed" and n["entity"] in number:
            labels.setdefault(n["name"], []).append([number[n["entity"]], " ".join(n.get("museums", [])), " ".join(n.get("countries", [])), *(n.get("years") or [0, 0])])
    doc = {"people": people, "authors": authors(at, data, here), "labels": labels}
    return {"v": hashlib.sha256(json.dumps(doc, sort_keys=True).encode()).hexdigest()[:10], **doc}


def problems(doc: Dict[str, Any], here: Path = HERE) -> List[str]:
    """What would make the resolver choose wrongly or lead nowhere."""
    out, names = [], [p[0] for p in doc["people"]]
    out += [f"{n}: two people of this name" for n in sorted({n for n in names if names.count(n) > 1})]
    out += [f"{p[0]}: no page" for p in doc["people"] if not (p[2] or p[3])]
    urls = [u for p in doc["people"] for u in p[2:] if u]
    out += [f"{u}: two people have this address" for u in sorted({u for u in urls if urls.count(u) > 1})]
    for label, rows in doc["labels"].items():
        if len({r[0] for r in rows}) > 1 and any(set(a[1].split()) & set(b[1].split()) for a in rows for b in rows if a[0] != b[0]):
            out.append(f"{label}: the same museum writes two people so")
    numbers: Dict[str, set] = {}
    for file in ("ichthyologists.json", "killi_collectors.json", "illustrators.json"):
        for p in read(here / file).get("people", []):
            if p.get("wikidata"):
                numbers.setdefault(p["wikidata"], set()).add(p["name"])
    out += [f"{q}: one Wikidata number for {' and '.join(sorted(n))}" for q, n in numbers.items() if len(n) > 1]
    return out


if __name__ == "__main__":
    index = people_index()
    for line in problems(index):
        print(line)
    print(f"{len(index['people'])} people, {len(index['authors'])} of them authors, {len(index['labels'])} labels, {len(json.dumps(index, ensure_ascii=False, separators=(',', ':'))) // 1024} KB, version {index['v']}")
