#!/usr/bin/env python3
"""What the lists "Named after ..." on the people's pages say of each name, from registry/eponyms.json.

    python3 data-pipeline/eponyms.py            puts it into collectors.json and the ichthyologist-<id>.json files (offline, a second)

The two scripts that make those files call `entry` too, so that it stays when a page is renewed. An entry of "after" is
{"s": the name in the list, "note", "k": today's species on our maps} and, from the registry:
  rank   "genus", "species" or "subspecies": the part of the name that honors the person
  n      the honoring name, where it is not `s` ("Boulengerochromis" for "Boulengerochromis microlepis")
  by     author and year of that very name, for a genus those of the genus
  now    the species it is counted as today, which honors somebody else: `k` leads there, and says nothing of this person
  moved  the same name in today's genus, where the list has the older one
  sure   1 where the etymology itself says "probably"
  for    whom it honors, where it is more than this person, or somebody of the family
  src    where the etymology was read
"""
from __future__ import annotations

import json
from typing import Any, Dict, List

from registry import DATA, cards, eponym_of, load


def entry(reg: Dict[str, Any], entity: str, row: Dict[str, Any]) -> Dict[str, Any]:
    e = eponym_of(reg, entity, row["s"]) or {}
    more = {"rank": e.get("rank"), "n": e.get("name") if e.get("name") != row["s"] else None, "by": e.get("by"), "now": e.get("now"), "moved": e.get("moved"),
            "sure": 1 if e.get("certainty") else None, "for": e.get("for"), "src": e.get("source")}
    return {**{k: row[k] for k in ("s", "note", "k") if k in row}, **{k: v for k, v in more.items() if v}}


def entries(kind: str, person: str, rows: List[Dict[str, Any]], reg: Dict[str, Any] | None = None) -> List[Dict[str, Any]]:
    reg = reg or load()
    entity = next((e["id"] for e in reg["entities"] if [kind, person] in e.get("pages", [])), "")
    return [entry(reg, entity, r) for r in rows]


def main() -> int:
    reg, n = load(), 0
    path = DATA / "collectors.json"
    text = path.read_text(encoding="utf-8")
    doc = json.loads(text)
    for p in doc["people"]:  # only the lists are touched; the file keeps its form
        old = json.dumps(p["after"], ensure_ascii=False, separators=SEP[path_form(text)])
        p["after"] = entries("collector", p["id"], p["after"], reg)
        n += len(p["after"])
        new = json.dumps(p["after"], ensure_ascii=False, separators=SEP[path_form(text)])
        if old != new:
            assert text.count(f'"after"{SEP[path_form(text)][1]}{old}') >= 1, p["id"]
            text = text.replace(f'"after"{SEP[path_form(text)][1]}{old}', f'"after"{SEP[path_form(text)][1]}{new}', 1)
    assert json.loads(text) == doc
    path.write_text(text, encoding="utf-8")
    for kind, person in cards():
        f = DATA / f"ichthyologist-{person}.json"
        if kind != "ichthyologists" or not f.exists():
            continue
        text = f.read_text(encoding="utf-8")
        one = json.loads(text)
        if one.get("after"):
            s = SEP[path_form(text)]
            old = json.dumps(one["after"], ensure_ascii=False, separators=s)
            one["after"] = entries(kind, person, one["after"], reg)
            n += len(one["after"])
            assert old in text, person
            f.write_text(text.replace(old, json.dumps(one["after"], ensure_ascii=False, separators=s), 1), encoding="utf-8")
    print(n, "names")
    return 0


SEP = {"wide": (", ", ": "), "close": (",", ":")}


def path_form(text: str) -> str:
    return "wide" if '": ' in text[:200] else "close"


if __name__ == "__main__":
    raise SystemExit(main())
