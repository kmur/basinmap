#!/usr/bin/env python3
"""Which people of the site have a public page on Bionomia: compares `bionomia` in the three people files with Bionomia's own search.

    python3 data-pipeline/bionomia_links.py [--out <file outside the repository>]

Changes nothing. One question a person, one a second (about four minutes); run it now and then by hand, never from a page or a scheduled build.
A person is matched by the Wikidata number, or by the ORCID that Wikidata gives for that number, never by the name alone: a page under
the same name is only reported ("same name"), for somebody to look at. A page that is not public is not linked.
"""
from __future__ import annotations

import argparse
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List

from registry import ROOT, cards, plain, private_place

API = "https://api.bionomia.net/user.json?q="
AGENT = {"User-Agent": "basin-links/1.0"}


def ask(url: str) -> Any:
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=40) as r:
        return json.load(r)


def orcids(numbers: List[str]) -> Dict[str, str]:
    q = f"SELECT ?i ?o WHERE {{ VALUES ?i {{{' '.join('wd:' + n for n in numbers)}}} ?i wdt:P496 ?o }}"
    rows = ask("https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(q))["results"]["bindings"]
    return {r["i"]["value"].rsplit("/", 1)[1]: r["o"]["value"] for r in rows}


def verdict(card: Dict[str, Any], found: List[Dict[str, Any]], orcid: str = "") -> Dict[str, Any]:
    """What Bionomia has of one person: `page` public, hidden or none; `id` the number it stands under; `namesakes` others of the same name."""
    ids = [i for i in (card.get("wikidata"), orcid) if i]
    mine = [f for f in found if str(f.get("uri", "")).rsplit("/", 1)[-1] in ids]
    best = next((f for f in mine if f.get("is_public")), mine[0] if mine else None)
    last = plain(card["name"]).split()[-1]
    same = [f for f in found if f not in mine and plain(f.get("fullname") or "").split()[-1:] == [last] and plain(f["fullname"])[:1] == plain(card["name"])[:1]]
    return {"page": ("public" if best.get("is_public") else "hidden") if best else "none", "id": str(best["uri"]).rsplit("/", 1)[-1] if best else "",
            "namesakes": [[f["fullname"], f["uri"], f.get("lifespan") or "", bool(f.get("is_public"))] for f in same]}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", type=Path)
    a = ap.parse_args()
    site = cards(ROOT)
    known = orcids([c["wikidata"] for c in site.values() if c.get("wikidata")])
    out = []
    for key, c in site.items():
        o = known.get(c.get("wikidata", ""), "")
        name = c["name"]
        found = ask(API + urllib.parse.quote(name))
        out.append({"card": "/".join(key), "name": name, "years": c.get("years", ""), "wikidata": c.get("wikidata", ""), "orcid": o, "linked": bool(c.get("bionomia")), **verdict(c, found, o)})
        time.sleep(1)
    if a.out:
        private_place(a.out).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    for r in out:
        if r["linked"] != (r["page"] == "public"):
            print("link it" if r["page"] == "public" else "no public page, but linked", r["card"], r["name"], r["id"])
    for r in out:
        if r["page"] != "public" and any(n[3] for n in r["namesakes"]):
            print("same name", r["card"], r["name"], r["years"], [n for n in r["namesakes"] if n[3]])
    print(len(out), "cards;", {k: sum(r["page"] == k for r in out) for k in ("public", "hidden", "none")})


if __name__ == "__main__":
    main()
