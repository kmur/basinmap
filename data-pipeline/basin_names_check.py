#!/usr/bin/env python3
"""Puts hand corrections into src/frontend/data/basin-names-world.json. Run it after basin_names.py; it can be run again.

    python3 data-pipeline/basin_names_check.py --hydrobasins <folder with the HydroBASINS level 3 and 6 shapefiles>

basin_names.py names a basin only where a source has a river's name on the spot. That left the largest rivers without a
name exactly where people look first: at their mouths, where the sources write "delta" or nothing ("River near Valencia"
for the Orinoco). Three things put that right:

1. basin_names_large.tsv: the level 3 basins, named by hand;
2. basin_names_rivers.tsv: rivers of level 6 basins that were missing or wrong, by hand;
3. a rule for the rest: a basin without a river takes the river that flows into it when that river also has its name
   further down, or when it brings 60% or more of the land.

After that the titles, "Tributary of the ..." and "Flows to the ..." of every basin touched are written again.
"""
from __future__ import annotations

import argparse
import json
import re
import struct
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import hydrobasins  # noqa: E402
from whole_rivers import river_of  # noqa: E402

DATA = HERE.parent / "src/frontend/data"
MOUTH_SHARE = 0.6
# one river, two spellings in the sources, or a name that lost letters on the way
RENAMED = {
    "Huang": "Yellow River", "Ertis": "Irtysh", "Dicle": "Tigris", "Kiz?lirmak": "Kızılırmak", "Klarlven": "Klarälven",
    "Gta lv": "Göta älv", "ngermanlven": "Ångermanälven", "Skelleftelven": "Skellefteälven", "Mlzes": "Mélèzes",
    "Verkhniy Yenisey": "Yenisei", "Ile": "Ili", "Balak": "Barak", "Ro Grande de Santiago": "Río Grande de Santiago",
    "Santa Mara": "Santa María", "Prypyat": "Pripyat", "Mahäna Nadï": "Mahanadi", "Godävari": "Godavari", "Bajang": "Rajang",
    "Masi": "Musi", "Olenëk": "Olenyok", "R. des Outaouais": "Ottawa", "Di’er Songhua": "Second Songhua", "Jiparaná": "Ji-Paraná",
    "Shabeelle": "Shebelle", "Shebele": "Shebelle", "Pend Orielle": "Pend Oreille", "Itonomas": "Itonamas", "Vuoksa": "Vuoksi",
}
# nameless on purpose: the river that flows in is not the one people know there, and no source settles it
LEAVE = {"482201", "431663", "852043", "852045", "282907", "568901", "568903", "713270", "434295", "567011", "567013", "452205", "644013",
         "455810", "455830", "455851", "455853", "455855", "455857", "455859"}
# where the made file has a mouth or a mapped stream instead of the sea or lake itself
SEAS = {
    "Flows to the Boca Grande": "Flows to the Atlantic Ocean",
    "Flows to the Turkana": "Flows to Lake Turkana", "Flows to the Chad": "Flows to Lake Chad", "Flows to the Great Salt": "Flows to the Great Salt Lake",
    "Flows to the Eyre North": "Flows to Lake Eyre",
}
MOUTHS = {"434100": "Flows to the East China Sea", "622100": "Flows to the Atlantic Ocean", "725100": "Flows to the Gulf of Saint Lawrence",
          "462110": "Flows to the Aral Sea"}  # the lowest basin of a river, where its made context is wrong
# rivers that end in a lake which HydroBASINS counts to the river below it, and lakes without an outlet
LAKES = {
    **{c: "Flows to Lake Malawi · Zambezi basin" for c in ("122240", "122260", "122282", "122284", "122289")},
    "725578": "Flows to Lake Huron · Saint Lawrence basin",
    **{c: "Inland basin, no outlet to the sea" for c in ("752313", "752315", "752317")},
    "294000": "Inland basin, no outlet to the sea", "432800": "Inland basin, no outlet to the sea",
}
WHOLE = {"452100": "Ganges and Brahmaputra", "664051": "Altiplano"}  # what the whole basin is called, where not by its lowest river
TAIL = re.compile(r"(?: (?:near|at) (?=\S)|,? \d+ km ).+$")
WAYS = ("Lower ", "Middle ", "Upper ")


# the country with most of the land, where the made file has the one of a single island
MOST_LAND = {"152": "ES", "134": "GQ", "545": "KI", "551": "TV"}


def island_groups(basins: list, large: dict, context: dict) -> int:
    """2027-01-02: HydroBASINS joins scattered islands in one basin, which level 6 does not divide further. Named after one stream
    ("Ribeira de João Gomes, with nearby coast", on Madeira), it put guppies of Fuerteventura beside a river in Portugal. Such a
    basin is called by its islands, as its level 3 basin is, and has the country with most of its land."""
    n = 0
    for b in basins:
        code = str(b[1])
        row = large.get(code[:3]) if len(code) == 3 or code.endswith("000") and len(code) == 6 else None
        if not row or not row[2].startswith("Islands"):
            continue
        b[4] = MOST_LAND.get(code[:3], b[4])
        if len(code) == 6:
            b[2], b[5] = row[1], "h"
            context[str(b[0])] = row[2]
            b[6:] = [[a for a in row[3].split("|") if a]] if row[3] else []
            n += 1
    return n


def fold(v: str) -> str:
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFD", v) if not unicodedata.combining(c)).lower()


def is_place(river: str) -> bool:
    """A lake or a pan: a basin on its shore says where, not "Lower"."""
    return bool(re.search(r"\b(Lake|Lac|Ciénaga|Lagoa|Lagoon|Pans?|Salar|Salinas|Mar|Sea|Bay)\b", river))


def the(river: str) -> str:
    bare = re.match(r"(Lake|Lac|Salar|Mar|Lagoa) ", river) or re.search(r" (Lake|Lagoon|Pan|Bay)$", river) and river != "Great Salt Lake"
    return river if bare else f"the {river}"


def tail_of(name: str) -> str:
    """'River near Arborg' -> ' near Arborg'; 'Nile, 9 km south of Esna' -> ', 9 km south of Esna'; '' without a place."""
    m = TAIL.search(name)
    if not m or m.group().endswith(" at its mouth") or m.group() == " at its mouth":
        return ""
    t = m.group()
    return f",{t}" if re.match(r" \d+ km", t) else t


def centres(folder: Path) -> dict:
    """basin -> ' at 66.4° N, 121.1° W', the middle of its box, for a stretch of river without a town."""
    out = {}
    for f in folder.rglob("*.shp"):
        if not re.search(r"(lev)?06", str(f)):
            continue
        shp, shx = f.read_bytes(), f.with_suffix(".shx").read_bytes()
        rows = hydrobasins.read_dbf(f.with_suffix(".dbf").read_bytes())
        for row, (off, _) in zip(rows, struct.iter_unpack(">2i", shx[100:])):
            x0, y0, x1, y1 = struct.unpack_from("<4d", shp, off * 2 + 12)
            x, y = (x0 + x1) / 2, (y0 + y1) / 2
            out[str(int(row["HYBAS_ID"]))] = f" at {abs(y):.1f}° {'N' if y >= 0 else 'S'}, {abs(x):.1f}° {'E' if x >= 0 else 'W'}"
    return out


def read_table(path: Path, columns: int) -> list[list[str]]:
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            rows.append((line.split("\t") + [""] * columns)[:columns])
    return rows


class Rivers:
    """Level 6 basins with what flows into what."""

    def __init__(self, basins: list, land: dict):
        self.rows = {str(b[0]): b for b in basins if len(str(b[1])) == 6}
        self.land = land
        self.code = {str(b[1]): i for i, b in self.rows.items()}
        self.down = {i: str(int(land[i]["NEXT_DOWN"])) for i in self.rows}
        self.down = {i: (n if n in self.rows else "") for i, n in self.down.items()}
        ups: dict = {}
        for i, n in self.down.items():
            ups.setdefault(n, []).append(i)
        self.main = {i: max(ups.get(i, []), key=lambda x: land[x]["UP_AREA"], default="") for i in self.rows}

    def area(self, i: str) -> float:
        return self.land[i]["UP_AREA"]

    def stem(self, a: str, b: str) -> list[str]:
        """The basins on the main stem from code a up to code b."""
        out, j = [], self.code[a]
        while j:
            out.append(j)
            if j == self.code[b]:
                return out
            j = self.main[j]
        raise SystemExit(f"{b} is not on the main stem above {a}")


def assign(r: Rivers, river: dict, table: list, hand: set) -> dict:
    """basin -> its new river, from the table and then the rule."""
    new = {}
    for codes, name, *_ in table:
        a, _, b = codes.partition("-")
        for i in r.stem(a, b) if b else [r.code[a]]:
            new[i] = name
    now = {**river, **new}
    for i in hand:  # basin-names.json wins
        now[i] = river[i]
        new.pop(i, None)
    ruled = {}
    for i in sorted(r.rows, key=r.area):
        m = r.main[i]
        if now[i] or i in hand or re.search(r"\b(Reservoir|Dam)\b", r.rows[i][2]) or str(r.rows[i][1]) in LEAVE or not m or not now[m] or is_place(now[m]):
            continue
        j, below = i, False
        for _ in range(12):
            n = r.down[j]
            if not n or r.main[n] != j:
                break
            j = n
            if now[j] == now[m]:
                below = True
                break
        if below or r.area(m) >= MOUTH_SHARE * r.area(i):
            ruled[i] = now[i] = now[m]
    return {"hand": new, "rule": ruled, "all": now}


def titles(r: Rivers, now: dict, changed: set, hand: set, towns: dict, middle: dict) -> dict:
    """New titles for every river that a changed basin belongs to."""
    out: dict = {}
    seen: set = set()
    for start in changed:
        if start in seen or not now[start]:
            continue
        name, low = now[start], start
        while r.down[low] and r.main[r.down[low]] == low and now[r.down[low]] == name:
            low = r.down[low]
        reach = []
        while low and now[low] == name:
            reach.append(low)
            low = r.main[low]
        seen.update(reach)
        lake = is_place(name)
        inside = r.down[reach[0]] and now[r.down[reach[0]]] == name  # an arm of the same lake or river
        several = lake and sum(1 for v in now.values() if v == name) > 1
        if len(reach) == 1 and not inside and not several:
            out[reach[0]] = name
            continue
        if len(reach) <= 3 and not lake and not inside:
            for i, way in zip(reach, ("Lower ", "Upper ") if len(reach) == 2 else WAYS):
                out[i] = way + name
            continue
        used: set = set()
        for i in reach:
            t = tail_of(r.rows[i][2])
            if not t:
                town = next((x for x in towns.get(i, []) if x not in used), "")
                t = f" near {town}" if town else ""
            if not t and i == reach[0] and not r.down[i]:
                t = " at its mouth"
            if not t or t in used:
                way = "Lower " if i == reach[0] else "Upper " if i == reach[-1] else "Middle "
                if not lake and not inside and way not in used:
                    used.add(way)
                    out[i] = way + name
                    continue
                t = middle[i]
            used.add(t)
            used.add(re.sub(r"^ (near|at) ", "", t))
            out[i] = name + t
    return {i: t for i, t in out.items() if i not in hand}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--hydrobasins", required=True, type=Path)
    ap.add_argument("--dry", action="store_true", help="print the changes, write nothing")
    args = ap.parse_args()
    land = {}
    for f in args.hydrobasins.rglob("*.dbf"):
        if re.search(r"(lev)?0[36]", str(f)):
            for row in hydrobasins.read_dbf(f.read_bytes()):
                land[str(int(row["HYBAS_ID"]))] = row
    path = DATA / "basin-names-world.json"
    doc = json.loads(path.read_text(encoding="utf-8"))
    byhand = {b["hybas_id"]: b["name"] for b in json.loads((DATA / "basin-names.json").read_text(encoding="utf-8"))["basins"]}
    context = {str(b[0]): SEAS.get(doc["contexts"][b[3]], doc["contexts"][b[3]]) for b in doc["basins"]}
    before = {str(b[0]): (b[2], doc["contexts"][b[3]], b[5]) for b in doc["basins"]}

    for b in doc["basins"]:  # spellings, everywhere
        old = river_of(b[2])
        for bad, good in RENAMED.items():
            hit = re.compile(rf"(?<![\w’'-]){re.escape(bad)}(?![\w’'-])")
            if old == bad or re.search(rf"^(Tributary of the|Upper) {re.escape(bad)}\b", b[2]):
                b[2] = hit.sub(good, b[2], count=1)
            elif b[5] == "c":
                b[2] = hit.sub(good, b[2]).replace(f"{good} and {good}", good)
            i = str(b[0])
            if re.search(rf"(^(Flows|Drains) to the {re.escape(bad)}(?= ·|$))|((^|· ){re.escape(bad)} basin$)", context[i]):
                context[i] = hit.sub(good, context[i])

    middle = centres(args.hydrobasins)
    for b in doc["basins"]:  # "part 5 of 7 from the mouth" says little
        b[2] = re.sub(r", part \d+ of \d+ from the mouth$", lambda _: middle[str(b[0])], b[2])

    r = Rivers(doc["basins"], land)
    hand = {i for i in byhand if i in r.rows}
    river = {i: river_of(byhand.get(i, b[2])) if i in hand or b[5] not in "cd" else "" for i, b in r.rows.items()}
    table = read_table(HERE / "basin_names_rivers.tsv", 4)
    got = assign(r, river, table, hand)
    now = got["all"]
    changed = {i for i in r.rows if now[i] != river[i]} | set(got["hand"])
    towns: dict = {}
    for t in sorted(json.loads((DATA / "river-towns.json").read_text(encoding="utf-8"))["towns"], key=lambda t: -t[4]):
        towns.setdefault(str(t[3]), []).append(t[0])
    title = titles(r, now, changed, hand, towns, middle)

    def lands_in(i: str) -> str:
        """The first basin further down that has another river's name (or, for a nameless basin, any)."""
        j = r.down[i]
        while j and (not now[j] or now[j] == now[i]):
            j = r.down[j]
        return j

    def last(i: str) -> str:
        while r.down[i]:
            i = r.down[i]
        return i

    def whole_of(i: str) -> str:
        end = last(i)
        return WHOLE.get(str(r.rows[end][1]), now[end])

    def within(i: str, *said: str) -> str:
        """' · Amazon basin', unless that river was just named."""
        whole = whole_of(i)
        return f" · {whole} basin" if whole and whole not in said else ""

    for i, b in r.rows.items():
        if i in hand:
            continue
        if i in title:
            b[2] = title[i]
            b[5] = "h" if i in got["hand"] else ("m" if i in got["rule"] else b[5])
            into = lands_in(i)
            end = last(i)
            if not into:
                context[i] = MOUTHS.get(str(r.rows[end][1]), context[end])
                if not re.match(r"Flows to|Inland", context[i]):
                    context[i] = next((c for c in (context.get(r.main[end], ""), before[i][1]) if re.match(r"Flows to|Inland", c)), "")
            else:
                context[i] = f"Flows to {the(now[into])}" + within(i, now[into], now[i])
            continue
        if now[i]:
            into = lands_in(i)
            old = re.match(r"(Flows|Drains) to (?:the )?(.+?)(?: · (.+) basin)?$", context[i])
            if not into or not old:
                continue
            down = {now[k] for k in _below(r, i)}
            if not old[2].endswith(now[into]) and (into in changed or old[2] not in down) or (old[3] and old[3] != whole_of(i)):
                context[i] = f"{old[1]} to {the(now[into])}" + within(i, now[into], now[i])
            continue
        # a nameless one: the river it joins may have another name now
        j = r.down[i]
        while j and not now[j]:
            j = r.down[j]
        if not j:
            continue
        m = re.match(r"(?:Tributary of (?:the )?(?P<a>.+?)|Upper (?P<b>.+?) basin|(?P<c>River))(?= near | at \d| \d+ km )", b[2])
        if not m or (m["a"] or m["b"]) == now[j]:
            down = {now[k] for k in _below(r, i)} | {whole_of(i)}
            to = re.match(r"(Flows|Drains) to (?:the )?(.+?)(?: · .+)?$", context[i])
            said = re.match(r"(.+) basin$", context[i])
            if to and to[2] not in down and lands_in(i):
                into = next((k for k in _below(r, i) if now[k] and now[k] != now[j]), "")
                context[i] = f"{to[1]} to {the(now[into])}" + within(i, now[into], now[j]) if into else context[last(i)]
            elif said and not to and (said[1] not in down or str(r.rows[last(i)][1]) in WHOLE):
                context[i] = f"{whole_of(i) or now[j]} basin"
            continue
        if m["a"] and j not in changed and fold(m["a"] or m["b"]) in {fold(now[k]) for k in _below(r, i)}:
            continue
        rest = b[2][m.end():]
        b[2] = f"Tributary of {the(now[j])}{rest}"
        context[i] = f"{whole_of(i) or now[j]} basin"

    for code, said in LAKES.items():
        context[r.code[code]] = said

    aliases = {}
    for codes, _, also, *_ in table:
        a, _, z = codes.partition("-")
        for i in r.stem(a, z) if z else [r.code[a]]:
            aliases[i] = [x for x in also.split("|") if x and len(x) > 2]
    for b in sorted(doc["basins"], key=lambda b: land[str(b[0])]["UP_AREA"]):  # from the source down, as names are handed on
        i = str(b[0])
        if i in title:
            keep = aliases.get(i) or []
            if b[5] in "ab" and len(b) > 6 and not aliases.get(i):
                continue
            if river.get(i) == now[i] or i in got["rule"]:
                src = b if len(b) > 6 else r.rows[r.main[i]] if r.main[i] and now[r.main[i]] == now[i] else b
                keep = list(dict.fromkeys(keep + (src[6] if len(src) > 6 else [])))
            del b[6:]
            if keep:
                b.append(keep)

    large = {row[0]: row for row in read_table(HERE / "basin_names_large.tsv", 4)}
    for b in doc["basins"]:
        row = large.get(str(b[1]))
        if row:
            b[2], b[5] = row[1], "h"
            context[str(b[0])] = row[2]
            del b[6:]
            if row[3]:
                b.append([a for a in row[3].split("|") if a])

    island_groups(doc["basins"], large, context)
    contexts = list(dict.fromkeys(context[str(b[0])] for b in doc["basins"]))
    where = {c: n for n, c in enumerate(contexts)}
    for b in doc["basins"]:
        b[3] = where[context[str(b[0])]]
    doc["contexts"] = contexts
    doc["about"] = "Generated by data-pipeline/basin_names.py and basin_names_check.py; correct a name in basin-names.json, which wins over this file, or in basin_names_large.tsv and basin_names_rivers.tsv."
    doc["how"]["h"] = "named by hand (basin_names_large.tsv, basin_names_rivers.tsv)"
    doc["how"]["m"] = "named after the river that flows through it, known just above"
    n = 0
    for b in doc["basins"]:
        after = (b[2], context[str(b[0])], b[5])
        if after != before[str(b[0])]:
            n += 1
            if args.dry:
                print(b[1], b[4], b[5], int(land[str(b[0])]["UP_AREA"] / 1000), "|", before[str(b[0])][0], "|", before[str(b[0])][1], "=>", b[2], "|", after[1])
    print(f"{n} of {len(doc['basins'])} basins changed: {len(got['hand'])} rivers by hand, {len(got['rule'])} by the rule, {len(large)} large basins", file=sys.stderr)
    if not args.dry:
        # the same layout as basin_names.py writes: one basin a line
        path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n[") + "\n", encoding="utf-8")


def _below(r: Rivers, i: str):
    j = r.down[i]
    while j:
        yield j
        j = r.down[j]


if __name__ == "__main__":
    main()
