#!/usr/bin/env python3
"""What visitors see of the registry: src/frontend/data/connections.json.

    python3 data-pipeline/registry_site.py            writes the file (a test fails while it is out of date)

`pages`: for each page of a person, group or expedition its confirmed links, read from its own side, and the species whose first specimen
(first-specimens.json) has the person's name on the label. `specimens`: for each species the people on that label who have a page. `attributed`: whom Bionomia names as its collector
(attributions.json, accepted), with their number there and the page here if there is one.
A name leads to a person only if it is confirmed in registry/names.json, and only at the museums, years and countries given there.
`registry-pages.json`: the museums and publications, for /museum and /publication.
scripts/build_dist.py puts each part into the file of its page. Run it again after any change to the registry or to first-specimens.json.
"""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from typing import Any, Dict, List

from registry import DATA, HOME, LISTS, address as read_at, both_ways, implied, load, plain, things

BIONOMIA = "https://bionomia.net/"
from registry_match import SPLIT, people_in, turned, untitled

OUT = DATA / "connections.json"
RECORDS = DATA / "registry-pages.json"  # the museums and publications, for /museum and /publication
OWN = {"institution": "/museum?id=", "publication": "/publication?id="}
SPECIES = "/?report=species&species="


def fits(n: Dict[str, Any], specimen: Dict[str, Any]) -> bool:
    """Whether a confirmed name holds for this specimen. One without a year fits; one without a museum or country fits only a name without that limit."""
    y = specimen.get("y")
    return (not n.get("museums") or specimen.get("m") in n["museums"]) and (not n.get("countries") or specimen.get("land") in n["countries"]) \
        and not (y and n.get("years") and not n["years"][0] <= y <= n["years"][1])


def on_label(specimen: Dict[str, Any], names: Dict[str, List[Dict[str, Any]]]) -> List[tuple]:
    """The people on one label, each with the words that stand for them there."""
    written = specimen.get("w", "")
    if not people_in(written):  # "C. & R. Eigenmann": nobody can be told apart
        return []
    out = []
    for piece in (p.strip(" ,;") for p in SPLIT.split(written.replace("and others", ""))):
        n = next((n for n in names.get(plain(untitled(turned(piece))), []) if fits(n, specimen)), None)
        if n:
            out.append((piece, n["entity"]))
    return out


def records(evidence: List[Dict[str, Any]], most: int = 2) -> List[List[str]]:
    """One or two of the specimens behind a link that a rule found; none of a sensitive species, whose record is hidden."""
    of: Dict[str, List[str]] = {}
    for e in evidence:
        if e.get("species") and str(e.get("record", "")).startswith("gbif:"):
            of.setdefault(e["species"], [f"specimen of {e['species']}", f"https://www.gbif.org/occurrence/{e['record'][5:]}"])
    return list(of.values())[:most]


def attributed(reg: Dict[str, Any], specimens: Dict[str, Dict[str, Any]]) -> Dict[str, List[tuple]]:
    """For each species whom Bionomia names as the collector of the first specimen, as accepted, with their number there. It holds for the
    one record only: when another specimen takes its place, nothing is said."""
    of: Dict[str, List[tuple]] = defaultdict(list)
    for a in reg.get("attributions", []):
        if a["review"] == "confirmed" and a["says"] == "them" and a["role"] == "collected":
            of[a["record"]].append((a["entity"], a["agent"].split(":")[1]))
    return {k: of[f"gbif:{s['g']}"] for k, s in specimens.items() if s.get("g") and not s.get("x") and f"gbif:{s['g']}" in of}


def connections(reg: Dict[str, Any], specimens: Dict[str, Dict[str, Any]], species: Dict[str, str], listed: Dict[str, set]) -> Dict[str, Any]:
    reg = {**reg, "entities": [e for e in reg["entities"] if e["type"] not in ("dam", "lake-group")]}  # told of by lake.html and lakes.html themselves, from lake_registry.json
    ents, lakes = things(reg), {x["id"]: x["name"] for x in json.loads((HOME.parent / "lake_registry.json").read_text(encoding="utf-8"))["lakes"]}
    address = lambda p: LISTS[p[0]][1] + p[1]  # noqa: E731
    own = {i: [address(p) for p in e.get("pages", [])] or [OWN[e["type"]] + i for _ in [0] if e["type"] in OWN] for i, e in ents.items()}
    # where somebody without a page is told of: the expedition they led, or the page they share
    told = {i: [address(p) for p in e.get("see", [])] + [address(p) for g in ents.values() if i in g.get("members", []) for p in g.get("pages", [])] for i, e in ents.items() if not own[i]}
    for i, e in ents.items():  # a collection and a single specimen are told of on the page of their museum
        home = e.get("of") if e["type"] == "collection" else ents.get(i[4:].split("/")[0], {}).get("of") if e["type"] == "specimen" else None
        if home:
            told[i] = own[home]
    where = {i: own[i] or told.get(i, []) for i in ents}
    for t in {s["taxon"] for s in reg.get("specimens", []) if s.get("taxon")}:  # a species has its report
        ents[t], own[t], where[t] = {"type": "taxon", "name": species.get(t[6:], t)}, [], [SPECIES + t[6:]]
    for i in {i for r in [*reg["relations"], *implied(reg)] for i in (r["from"], r["to"]) if i.startswith("lake:")}:  # a lake has its page and its name from lake_registry.json
        ents[i], own[i] = {"type": "lake", "name": lakes[i[5:]]}, ["/lake?id=" + i[5:]]
        where[i] = own[i]
    called = lambda i: title(ents[i])  # noqa: E731
    # one without any page here is found at the source that names them
    outside = {i: BIONOMIA + e["same"]["wikidata"] for i, e in ents.items() if not where[i] and e.get("same", {}).get("bionomia")}
    pages: Dict[str, Dict[str, list]] = defaultdict(lambda: {"links": [], "first": []})
    order = {t: n for n, t in enumerate(reg["links"])}
    ways = {i: [r for r in rows if r["type"] not in ("created", "impounds")] for i, rows in both_ways(reg).items() if i in ents}
    for g in ents.values():  # the people of a group
        for m in g.get("members", []):
            if own[m] and own[g["id"]]:
                ways.setdefault(m, []).append({"type": "", "label": "is one of", "other": g["id"], "evidence": []})
                ways.setdefault(g["id"], []).append({"type": "", "label": "includes", "other": m, "evidence": []})
    for i, rows in ways.items():
        if ents[i]["type"] == "taxon":  # its report tells this with the first specimen
            continue
        for r in sorted(rows, key=lambda r: (order.get(r["type"], 99), r["label"])):
            for page in where[i]:
                there = where[r["other"]]
                if not own[i] and page in there:  # the same is said there from the other side
                    continue
                row = {"p": "" if own[i] else called(i), "k": r["label"], "n": called(r["other"]), "u": (there[0] if there[0] != page else "") if there else outside.get(r["other"], ""), "w": r.get("note", ""),
                       "s": [[e["title"], e["url"]] for e in r["evidence"] if e.get("title") and e.get("url")] or records(r["evidence"]), "d": int(r.get("origin") == "derived"), "c": {"probable": 1, "possible": 2}.get(r.get("certainty"), 0)}
                pages[page]["links"].append({k: v for k, v in row.items() if v})
    names: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for n in reg["names"]:
        names[plain(n["name"])].append(n)
    seen: Dict[str, list] = {}
    for key, s in specimens.items():
        people = [(piece, i) for piece, i in on_label(s, names) if where[i]]
        if people:
            seen[key] = [[piece, ents[i]["name"], where[i][0]] for piece, i in people]
        for i in dict.fromkeys(i for _, i in people):
            if own[i] and key not in listed.get(own[i][0], ()):
                pages[own[i][0]]["first"].append([species[key], key, *([1] if s.get("d") else [])])
    said = attributed(reg, specimens)
    for key, rows in said.items():
        for i, _ in rows:
            if own[i] and own[i][0].startswith(("/collector", "/ichth")) and key not in listed.get(own[i][0], ()) and all(f[1] != key for f in pages[own[i][0]]["first"]):
                pages[own[i][0]]["first"].append([species[key], key, 2])
    for p in pages.values():
        p["first"].sort()
    return {"schema": "basinmap-connections/1", "pages": {k: {x: y for x, y in v.items() if y} for k, v in sorted(pages.items())}, "specimens": seen,
            "attributed": {k: [[ents[i]["name"], q, *own[i][:1]] for i, q in rows] for k, rows in said.items()}}


def title(e: Dict[str, Any]) -> str:
    """How a thing is called in a list: a publication with its year, a specimen by what it is and its number."""
    if e["type"] == "publication":
        return f"{e['name']} ({e['year']})"
    if e["type"] == "specimen":
        return f"{e['what']} of {e['name']}, {e['id'].split('/')[1]}"
    return f"{e['name']}, {e['city']}" if e["type"] == "institution" and e["city"] not in e["name"] else e["name"]  # two of them are the National Museum of Natural History


def pages_of_records(reg: Dict[str, Any], specimens: Dict[str, Dict[str, Any]], doc: Dict[str, Any], described: Dict[str, list]) -> Dict[str, Any]:
    """What /museum and /publication show. The numbers of a museum are counted from the first specimens we show, never its whole collection."""
    ents = {e["id"]: e for e in reg["entities"]}
    author = {i: [*(LISTS[p[0]][1] + p[1] for p in e.get("pages", [])), *(LISTS[p[0]][1] + p[1] for p in e.get("see", []))][:1] for i, e in ents.items()}
    museums, papers = {}, {}
    for e in reg["entities"]:
        if e["type"] != "institution":
            continue
        here = {k: s for k, s in specimens.items() if s.get("m") in e["codes"]}
        who = Counter((n, u) for k in here for n, u in {(n, u) for _, n, u in doc["specimens"].get(k, [])})
        museums[e["id"]] = {**{k: e[k] for k in ("name", "city", "country", "codes", "url", "same")}, "collections": [{k: c[k] for k in ("name", "codes", "same")} for c in reg["entities"] if c["type"] == "collection" and c["of"] == e["id"]],
                            "species": len(here), "types": Counter(s["t"] for s in here.values()).most_common(), "countries": Counter(s["land"] for s in here.values() if s.get("land")).most_common(12),
                            "people": [[n, u, c] for (n, u), c in sorted(who.items(), key=lambda x: (-x[1], x[0]))[:15]]}
    for p in reg["publications"]:
        papers[p["id"]] = {**{k: p[k] for k in ("title", "year", "in", "access") if p.get(k)}, "url": read_at(p), "doi": p.get("same", {}).get("doi", ""), "authors": [[a["name"], *author.get(a.get("entity"), [])] for a in p["authors"]],
                           "species": sorted({k: [k, n] for k, n in [*described.get(p["id"], []), *([s["taxon"][6:], s["species"]] for s in reg["specimens"] if s.get("publication") == p["id"] and s.get("taxon"))]}.values(), key=lambda r: r[1])}
    return {"museums": museums, "publications": papers}


def written(doc: Dict[str, Any]) -> str:
    return '{"schema":"basinmap-registry-pages/1",' + ",".join(f'"{part}":{{\n' + ",\n".join(f"{json.dumps(k)}:{json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in rows.items()) + "\n}" for part, rows in doc.items()) + "}\n"


def made_records() -> str:
    read = lambda n: json.loads((DATA / n).read_text(encoding="utf-8"))  # noqa: E731
    return written(pages_of_records(load(), read("first-specimens.json")["species"], json.loads(made()), read("publication-species.json")["species"]))


def made() -> str:
    read = lambda n: json.loads((DATA / n).read_text(encoding="utf-8"))  # noqa: E731
    species = {s[0]: s[1] for g in read("genera.json")["genera"].values() for s in g.get("s", [])}
    # a collector's page lists every record already
    listed = {f"/collector?who={p['id']}": {r["k"] for r in p["records"] if r.get("k") and r.get("t")} for p in read("collectors.json")["people"]}
    reg, described = load(), read("publication-species.json")["species"]
    for p in reg["publications"]:  # a species whose page in the Catalogue of Life has the citation
        p["example"] = next((k for k, _ in described.get(p["id"], [])), "")
    doc = connections(reg, read("first-specimens.json")["species"], species, listed)
    row = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))  # noqa: E731
    part = lambda d: ",\n".join(f"{row(k)}:{row(v)}" for k, v in d.items())  # noqa: E731
    return f'{{"schema":"{doc["schema"]}","pages":{{\n{part(doc["pages"])}\n}},"specimens":{{\n{part(doc["specimens"])}\n}},"attributed":{{\n{part(doc["attributed"])}\n}}}}\n'


if __name__ == "__main__":
    text = made()
    OUT.write_text(text, encoding="utf-8")
    RECORDS.write_text(made_records(), encoding="utf-8")
    d = json.loads(text)
    print(sum("links" in p for p in d["pages"].values()), "pages with links,", sum("first" in p for p in d["pages"].values()), "with first specimens,", len(d["specimens"]), "species whose label leads to somebody,", len(d["attributed"]), "with a collector named by Bionomia,", len({*d["specimens"], *d["attributed"]}), "in all")
