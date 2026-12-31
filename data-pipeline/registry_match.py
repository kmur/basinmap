#!/usr/bin/env python3
"""Which names on specimen labels may be people we already have: a list for a person to answer, never an answer.

    python3 data-pipeline/registry_match.py --out <a private folder outside the repository>

Reads only the files of the site (first-specimens.json, collectors.json, ichthyologist-<id>.json): nothing is fetched, nothing of the site
is changed. Each row is one written name and one person, with what speaks for and against. `answer` is empty; after "yes"
(or `accept --batch A` for a whole batch: A the name itself fits, B less of the name but more beside it, C to be looked at one by one)
`registry.py accept` adds the name to the registry. A name nobody fits is counted, not listed: it may be a private person.

What a program can say here, and no more:
  probable    the forename, or two initials, fit; or less fits, but the fishes are already on the person's page, or the person named them.
              The years fit, and nobody else in the registry or on the labels could be meant
  ambiguous   only a surname or one initial, or a second person fits too
  rejected    the fishes were caught before the person was twelve or after they had died
How sure a name is says nothing about any link (registry.py: IDENTITY and REVIEW are two things).
"""
from __future__ import annotations

import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, Iterable, List, Tuple

from registry import DATA, ROOT, agree, cards, load, parts, plain, private_place, span, turned, untitled

SPLIT = re.compile(r"\s*(?:,(?! ?(?:Jr|Sr|S\.M))|;|\||&| and | et | y )\s*")
ASIDE = re.compile(r"^(?:for|teste|leg|per|via|ex|fide|\W)", re.I)  # "teste Conrad", "[leg: L. Agassiz": no name to weigh others against
FITS = ["surname", "initial", "initials", "forename", "same"]
ORDER = {"probable": 0, "ambiguous": 1, "rejected": 2}


def people_in(written: str) -> List[str]:
    """"S. E. Meek, S. F. Hildebrand" are two people; "C. & R. Eigenmann" is left whole, since half of it has no surname."""
    names = [untitled(turned(n.strip(" ,;"))) for n in SPLIT.split(written.replace("and others", "")) if n.strip()]
    whole = [n for n in names if parts(n)[1] and not re.fullmatch(r"(?:[A-Z]\.? ?)+", n)]
    return whole if len(whole) == len(names) else []


def seen(data: Path = DATA) -> List[Dict[str, Any]]:
    """Every specimen with a written name, once: its name, species, year, museum, country, and whether the person is already linked."""
    out: Dict[Tuple[Any, str], Dict[str, Any]] = {}

    def add(key: Any, name: str, **more: Any) -> None:
        for one in people_in(name):
            row = out.setdefault((key, one), {"name": one, "key": key, "alone": one == name})
            row.update({k: v for k, v in more.items() if v and not row.get(k)})

    read = lambda n: json.loads((data / n).read_text(encoding="utf-8"))  # noqa: E731
    for sp, r in read("first-specimens.json")["species"].items():
        if r.get("w"):
            add(r.get("g") or f"type of {sp}", r["w"], species=sp, year=r.get("y"), museum=r.get("m"), land=r.get("land"), gave=r.get("d"), linked=(r.get("who") or [""])[0], first=1)
    on_page: Dict[Any, set] = defaultdict(set)
    for p in read("collectors.json")["people"]:
        for r in p["records"]:
            if r.get("g"):
                on_page[r["g"]].add(p["id"])
            for w in r.get("w", []):
                add(r.get("g") or (p["id"], r.get("s"), r.get("y")), w, species=r.get("k"), year=r.get("y"), museum=r.get("m"), land=r.get("c"))
    for f in sorted(data.glob("ichthyologist-*.json")):
        for s in json.loads(f.read_text(encoding="utf-8")).get("species", []):
            for r in s.get("t", []):
                if r.get("w"):
                    add(r.get("g") or f"type of {s.get('k')}", r["w"], species=s.get("k"), year=r.get("y"), museum=r.get("h"), land=r.get("c"), gave=r.get("d"))
    for (key, _), row in out.items():
        row["pages"] = on_page.get(key, set())
    return list(out.values())


def judge(name: str, person: Dict[str, Any], rows: List[Dict[str, Any]], rivals: Iterable[str], named: Iterable[str], lands: Iterable[str] = ()) -> Dict[str, Any]:
    """What speaks for and against one written name being this person."""
    fit = agree(name, person["name"])
    life = person.get("years") or {}
    years = sorted(r["year"] for r in rows if r.get("year"))
    late = [y for y in years if life.get("of") == "life" and ((life.get("to") and y > life["to"]) or (life.get("from") and y < life["from"] + 12))]
    # Only the first specimens of all species tell: the lists of types were made from the species each person named
    firsts = [r for r in rows if r.get("first") and r.get("species")]
    own = sum(r["species"] in set(named) for r in firsts)
    paged = sum(bool(r.get("on_page")) for r in rows)
    rivals = sorted(set(rivals))
    say = [{"same": "the full name", "forename": "the forename", "initials": "all the initials", "initial": "one initial", "surname": "the surname only"}[fit]]
    if years:
        say.append(f"{len(years) - len(late)} of {len(years)} dated specimens fit the person’s years" if life.get("of") == "life" else "no life dates to compare")
    if paged:
        say.append(f"{paged} of {len(rows)} are on the person’s page already")
    if own:
        say.append(f"named {own} of the {len(firsts)} species whose first specimen it is")
    lands = set(lands)
    away = [r for r in rows if lands and r.get("land") and r["land"] not in lands and not r.get("on_page")]
    basis = "; ".join(say)
    if away:
        say.append(f"{len(away)} from countries that are not on the person’s page: {', '.join(sorted({r['land'] for r in away})[:5])}")
    if rivals:
        say.append("could also be " + ", ".join(rivals[:4]))
    backed = (paged >= 3 and paged * 10 >= len(rows) * 9) or (fit == "initial" and own >= 3 and own * 3 >= len(firsts))
    if len(late) * 2 > len(years) and (len(late) > 1 or not own):
        state = "rejected"
    elif not rivals and not late and len(away) * 2 <= len(rows) and (backed or fit in ("same", "forename", "initials")):
        state = "probable"
    else:
        state = "ambiguous"
    good = [y for y in years if y not in late]
    return {"state": state, "fit": fit, "for_and_against": "; ".join(say), "basis": basis, "outside": len(late), "years": f"{good[0]}–{good[-1]}" if good else ""}


def propose(reg: Dict[str, Any], site: Dict[Tuple[str, str], Any], rows: List[Dict[str, Any]], named: Dict[str, List[str]], lands: Dict[str, List[str]] = {}) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    people = [{**e, "years": e.get("years") or next((span(site[tuple(p)].get("years", "")) for p in e.get("pages", [])), {})} for e in reg["entities"] if e["type"] == "person"]
    known = {(n["entity"], n["name"]) for n in reg["names"]}
    by_name: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        by_name[r["name"]].append(r)
    labels: Dict[str, List[str]] = defaultdict(list)  # surname -> the names on the labels
    for n in by_name:
        labels[parts(n)[1]].append(n)
    by_surname: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for p in people:
        by_surname[parts(p["name"])[1]].append(p)
    pages = {i: e["id"] for e in reg["entities"] for k, i in e.get("pages", []) if k == "collector"}
    out, count = [], Counter()
    for name, rs in by_name.items():
        fits = [p for p in by_surname.get(parts(name)[1], []) if agree(name, p["name"])]
        if not fits:
            count["names nobody in the registry fits"] += 1
            continue
        for p in fits:
            if (p["id"], name) in known:
                continue
            # others who could be meant: people of the registry, and fuller names on the labels that are surely not this person
            fit = FITS.index(agree(name, p["name"]))
            others = [q["name"] for q in fits if q is not p and FITS.index(agree(name, q["name"])) >= fit]
            others += [n for n in labels[parts(name)[1]] if len((parts(n)[0] or [""])[0]) > 1 and not ASIDE.match(n) and not agree(n, p["name"]) and agree(name, n) and FITS.index(agree(name, n)) >= fit
                       and not any(agree(n, q) for q in others)]
            rs = [{**r, "on_page": p["id"] in {pages.get(i) for i in r.get("pages", ())}} for r in rs]
            j = judge(name, p, rs, others, named.get(p["id"], []), lands.get(p["id"], ()))
            firsts = {r["species"] for r in rs if r.get("first") and not r.get("linked")}
            batch = "C" if j["state"] == "ambiguous" else "-" if j["state"] == "rejected" else "A" if FITS.index(j["fit"]) > 1 else "B"
            out.append({"batch": batch, "state": j["state"], "entity": p["id"], "person": p["name"], "name": name, "fit": j["fit"], "specimens": len(rs), "species_reports": len(firsts),
                        "given": sum(bool(r.get("gave")) for r in rs), "years": j["years"], "outside_years": j["outside"],
                        "museums": " ".join(m for m, _ in Counter(r["museum"] for r in rs if r.get("museum")).most_common()),
                        "countries": " ".join(c for c, _ in Counter(r["land"] for r in rs if r.get("land")).most_common(6)),
                        "for_and_against": j["for_and_against"], "example": next((f"https://www.gbif.org/occurrence/{r['key']}" for r in rs if isinstance(r["key"], int)), ""),
                        "basis": j["basis"], "answer": "", "note": ""})
    out.sort(key=lambda r: (ORDER[r["state"]], r["batch"], plain(parts(r["person"])[1]), -r["specimens"]))
    return out, dict(count)


def named_by(reg: Dict[str, Any], data: Path = DATA) -> Dict[str, List[str]]:
    """The species each person of /ichthyologists named, by key."""
    out = {}
    for e in reg["entities"]:
        for k, i in e.get("pages", []):
            f = data / f"ichthyologist-{i}.json"
            if k == "ichthyologists" and f.exists():
                out[e["id"]] = [s["k"] for s in json.loads(f.read_text(encoding="utf-8")).get("species", []) if s.get("k")]
    return out


def countries(reg: Dict[str, Any], data: Path = DATA) -> Dict[str, List[str]]:
    """The countries of the records on each collector's page. Records elsewhere may have been left out there on purpose, as a namesake's."""
    pages = {i: e["id"] for e in reg["entities"] for k, i in e.get("pages", []) if k == "collector"}
    return {pages[p["id"]]: sorted({r["c"] for r in p["records"] if r.get("c")}) for p in json.loads((data / "collectors.json").read_text(encoding="utf-8"))["people"] if p["id"] in pages}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, required=True)
    out = private_place(ap.parse_args().out, ROOT)
    reg = load()
    rows, count = propose(reg, cards(), seen(), named_by(reg), countries(reg))
    out.mkdir(parents=True, exist_ok=True)
    with (out / "identity-proposals.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(dict(Counter(r["state"] for r in rows)), count)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
