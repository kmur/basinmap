#!/usr/bin/env python3
"""Native or introduced, by published lists: src/frontend/data/nativity-<region>.json, one for each HydroBASINS region.

    python3 data-pipeline/nativity.py --work WORK --names basin_names_WORK --data https://staging.basinmap.org/api/r2 --out src/frontend/data

WORK holds, unpacked:
  tedesco/  Tedesco and others 2017, A global database on freshwater fish species occurrence in drainage basins
            (Scientific Data 4:170141, doi 10.1038/sdata.2017.141; figshare 10.6084/m9.figshare.c.3739145, CC0):
            native or exotic fishes of 3,119 river basins, each river as one basin
  usgs/     Daniel and Neilson 2022, Native ranges of freshwater fishes of North America (USGS, doi 10.5066/P9C4N10N,
            CC0): <Genus>_<species>_range_<date>.csv, native or introduced by 8-digit watershed
names: the folder of basin_names_inputs.py (HydroBASINS shapes in x/).

Each level 6 basin takes the river of the first list that holds most of it, and the 8-digit watersheds that cover a
tenth of it or more (the site's own HUC-8 cross-reference). Only species that basinmap.org has records of in that river
are kept. A name that a list spells with another genus is matched where the species' name is the same, no other species
of the list has it, and the two share at least half their rivers; the page then says under which name it is listed.
Mussels, crayfish and frogs are in neither list. Reading the shapes takes about two minutes; they are kept in WORK.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import shapely

from basin_maps import base36
from basin_names import load_basins
from species_lite import ROVERS, SEA_GENERA, SKIP, SETTLED, get, rover

NOT_FISH = {"crayfish", "unionida", "dendrobatidae", "atyidae", "crocodilians"}
# lists older than the split of a species: the name they used for the fish of both
SPLIT = {"Micropterus nigricans": "Micropterus salmoides", "Amia ocellicauda": "Amia calva"}
NOT_SAME = {"Sternarchella calhamazon", "Ichthyborus congolensis"}  # the list has other fishes by these epithets: Pachyurus calhamazon, Eutropius congolensis
# the same fish under a genus that our maps do not have, where another family has the same epithet too
SAME = {"Gila coriacea": "Moapa coriacea", "Pseudaspius brandtii": "Tribolodon brandtii", "Aphyocypris arcus": "Yaoshanicus arcus", "Gobiocyproides rarus": "Gobiocypris rarus",
        "Acanthobrama microlepis": "Acanthalburnus microlepis", "Garra elegans": "Hemigrammocapoeta elegans", "Garra nana": "Hemigrammocapoeta nana", "Garra typhlops": "Iranocypris typhlops",
        "Garra vinciguerrae": "Discognathus vinciguerrae", "Oxynoemacheilus longipinnis": "Ilamnemacheilus longipinnis", "Hemidoras boulengeri": "Opsodoras boulengeri",
        "Hemidoras stuebelii": "Opsodoras stuebelii", "Tenellus ternetzi": "Opsodoras ternetzi", "Makunaima multidens": "Astyanacinus multidens", "Diapoma uruguayense": "Cyanocharax uruguayensis",
        "Corydoras multiradiatus": "Brochis multiradiatus", "Rineloricaria steinbachi": "Ixinandria steinbachi", "Deuterodon heterostomus": "Probolodus heterostomus",
        "Salmostoma punjabense": "Salmophasia punjabensis", "Nemacheilus zonatus": "Neomacheilus zonatus"}
RIVER_SHARE, WIDE_SHARE, HUC_SHARE = 0.5, 0.7, 10
# a fish that the world list knows from other rivers and does not name in this one, with only a few records here: "few".
# Only for rivers where the list names most fishes that our maps have more than a few records of, and where people have
# looked so often (records for each of those fishes) that a few records mean something: not the Congo or the Orinoco.
FEW, RARE, RARE_SHARE, NAMED_SHARE, NAMED_MIN, LOOKED = 4, 10, 0.005, 0.7, 10, 150
# at home in the tidal end of rivers, which lists of river fishes often leave out: their silence says nothing
MOUTHS = {"Ambassis", "Nesogobius", "Prototroctes", "Retropinna", "Leptocottus", "Menidia", "Pomatoschistus", "Dormitator", "Mugil", "Platichthys", "Syngnathus", "Fundulus luciae", "Fundulus majalis", "Fundulus heteroclitus",
          "Cyprinodon variegatus", "Acipenser brevirostrum", "Acipenser oxyrinchus", "Acipenser sturio",
          # 2026-12-26: the maps of mullets, snooks and tarpons, pipefishes, soles, flounders, noodlefishes, anchovies, sharks and rays, hardyheads; ROVERS are in species_lite.py
          "Rhinomugil", "Typhlus", "Doryichthys", "Brachirus", "Cynoglossus", "Dagetichthys", "Synaptura", "Synclidopus", "Achirus", "Monochir", "Gymnachirus", "Trinectes", "Passer", "Rhombosolea", "Plecoglossus", "Hemisalanx", "Neosalangichthys", "Neosalanx",
          "Parasalanx", "Protosalanx", "Salangichthys", "Metasalanx", "Salanx", "Anchovia", "Anchoviella", "Lycengraulis", "Pterengraulis", "Coilia", "Ilisha", "Pellona", "Setipinna", "Thryssa", "Clupeonella", "Gilchristella", "Dayella", "Ehirava", "Hemitrygon", "Urogymnus", "Atherina", "Leptatherina", "Ctenogobius", "Gobioides", "Erotelis", "Harengula", "Ariopsis", "Cathorops", "Membras"} | ROVERS | SEA_GENERA - {"Coregonus", "Stenodus", "Lethenteron", "Margaritifera"}
BIG = 300_000  # km2: "native to the Mississippi" does not say where in it


def stem(name: str) -> str:
    return re.sub(r"(us|a|um|is|e|i|ii|er|ra|rum|on|os)$", "", name.split(" ")[-1])


def dbf(path: Path) -> list:
    import struct
    d = path.read_bytes()
    n, head, size = struct.unpack("<IHH", d[4:12])
    fields, i = [], 32
    while d[i] != 13:
        fields.append((d[i:i + 11].split(b"\0")[0].decode(), d[i + 16]))
        i += 32
    out = []
    for k in range(n):
        at, row = head + k * size + 1, {}
        for name, width in fields:
            row[name] = d[at:at + width].decode("utf-8", "replace").strip()
            at += width
        out.append(row)
    return out


def shapes(path: Path) -> list:
    """Polygons of a shapefile; rings are outer when clockwise."""
    import struct
    d, i, out = path.read_bytes(), 100, []
    while i < len(d):
        size = struct.unpack(">I", d[i + 4:i + 8])[0]
        j = i + 8
        parts, points = struct.unpack("<II", d[j + 36:j + 44])
        at = [*struct.unpack(f"<{parts}I", d[j + 44:j + 44 + 4 * parts]), points]
        xy = np.frombuffer(d, "<f8", points * 2, j + 44 + 4 * parts).reshape(-1, 2)
        rings = [shapely.Polygon(xy[a:b]) for a, b in zip(at, at[1:]) if b - a > 3]
        outer = [r for r in rings if not shapely.is_ccw(r.exterior)] or rings
        inner = [r for r in rings if shapely.is_ccw(r.exterior)] if len(outer) < len(rings) else []
        g = shapely.union_all(shapely.make_valid(np.array(outer)))
        out.append(shapely.difference(g, shapely.union_all(shapely.make_valid(np.array(inner)))) if inner else g)
        i += 8 + size * 2
    return out


def rivers_of_basins(work: Path, names: Path) -> dict:
    """{level 6 basin: [Pfafstetter code, km2, river of the first list or ""]}, by points inside the basin."""
    cache = work / "rivers-of-basins.json"
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    base = next((work / "tedesco").glob("**/Basin*.shp"))
    called = [r["BasinName"] for r in dbf(base.with_suffix(".dbf"))]
    tree = shapely.STRtree(shapes(base))
    recs, geoms = load_basins(names / "x", 6)
    out = {}
    for rec, g in zip(recs, geoms):
        x0, y0, x1, y1 = g.bounds
        n = 9
        xs, ys = np.meshgrid(x0 + (np.arange(n) + .5) * (x1 - x0) / n, y0 + (np.arange(n) + .5) * (y1 - y0) / n)
        shapely.prepare(g)
        pts = shapely.points(xs.ravel(), ys.ravel())
        pts = pts[shapely.contains(g, pts)]
        pts = pts if len(pts) else np.array([g.representative_point()])
        top = Counter(tree.query(pts, predicate="within")[1].tolist()).most_common(1)
        out[str(rec["HYBAS_ID"])] = [str(rec["PFAF_ID"]), float(rec["SUB_AREA"]), called[top[0][0]] if top and top[0][1] >= RIVER_SHARE * len(pts) else ""]
    cache.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def shortest(codes: dict) -> dict:
    """{code: value} -> the fewest beginnings of codes that say the same: the longest that fits a code wins; -1: none."""
    out: dict = {}

    def walk(prefix: str, rows: list, said) -> None:
        values = Counter(v for _, v in rows)
        if len(values) == 1:
            v = rows[0][1]
            if v != said:
                out[prefix] = v
            return
        v = values.most_common(1)[0][0]
        if v != said:
            out[prefix] = v
        below = defaultdict(list)
        for c, x in rows:
            below[c[:len(prefix) + 1]].append((c, x))
        for p, r in sorted(below.items()):
            walk(p, r, v)

    first = defaultdict(list)
    for c, v in codes.items():
        first[c[:1]].append((c, v))
    for p, r in sorted(first.items()):
        walk(p, r, -1)
    return out


def ranges(numbers: list) -> str:
    """[3, 4, 5, 9] -> "3-5 9", base 36."""
    out, run = [], []
    for n in sorted(numbers):
        if run and n == run[-1] + 1:
            run.append(n)
            continue
        if run:
            out.append(run)
        run = [n]
    if run:
        out.append(run)
    return " ".join(base36(r[0]) + (f"-{base36(r[-1])}" if len(r) > 1 else "") for r in out)


def readable(river: str) -> str:
    """The list's own basin names, "Rio.Grande.USA" -> "Rio Grande"."""
    t = re.sub(r"\.(USA|Can|Atlantic|UK|Qc|QC|Argentina|Texas|Chile|Brazil|Canada|France|Spain|Mexico|Nicaragua)$", "", river)
    return {"Saint.Laurent": "Saint Lawrence", "Saint.Jean.USA": "Saint John", "Penboscot": "Penobscot", "Rhone": "Rhône", "Parana": "Paraná"}.get(river, t.replace(".", " ").strip())


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--names", required=True, type=Path)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    maps = [m for m in json.loads((a.out / "basin-maps.json").read_text(encoding="utf-8"))["maps"] if m[0] not in SKIP and m[0] not in NOT_FISH]
    ask = [(m[0], f"/releases/{m[1]}/{f}.json") for m in maps for f in ("species_index", "species_basins")]
    with ThreadPoolExecutor(8) as pool:
        docs = list(pool.map(lambda x: get(a.data, x[1]), ask))
    names, family, seen, records = {}, {}, defaultdict(set), defaultdict(Counter)
    for (mid, path), doc in zip(ask, docs):
        if path.endswith("species_index.json"):
            for s in doc["species"]:
                names[s["key"]], family[s["key"]] = s["name"], s.get("family", "")
        else:
            for k, rows in doc["species"].items():
                seen[k] |= {str(r[0]) for r in rows}
                for r in rows:
                    records[k][str(r[0])] = max(records[k][str(r[0])], int(r[2]))  # the watch list repeats other maps
    crosswalk = get(a.data, "/releases/huc8/l06.json")["basins"]
    states = {k: str(v[1]) for k, v in get(a.data, "/releases/huc8/units.json")["units"].items()}
    # the USGS ranges stop at the border: only basins mostly in the United States can be "outside" one
    crosswalk = {b: h for b, h in crosswalk.items() if sum(x[1] for x in h if set(re.split(r"[,\s]+", states.get(str(x[0]).zfill(8), ""))) - {"CN", "MX", ""}) >= 50}
    basins = rivers_of_basins(a.work, a.names)

    world: dict = defaultdict(dict)
    with open(next((a.work / "tedesco").glob("**/Occurrence_Table.csv")), encoding="latin-1") as fh:
        for r in list(csv.reader(fh, delimiter=";"))[1:]:
            if len(r) < 7 or r[6] != "valid" or r[2] not in ("native", "exotic"):
                continue
            for n in {r[1].replace(".", " ").strip(), r[5].replace(".", " ").strip()}:
                had = world[n].get(r[0])
                world[n][r[0]] = r[2][0] if had in (None, r[2][0]) else "b"  # b: two entries that disagree
    ours, genus = set(names.values()), {}
    for k, n in names.items():
        genus.setdefault(n.split(" ")[0], family[k])
    same = defaultdict(list)
    for n in ours:
        same[stem(n)].append(n)
    others = defaultdict(list)
    for n in world:
        if n not in ours and " " in n:
            others[stem(n)].append(n)

    def listed(k: str, here: set) -> str:
        n = names[k]
        if n in world or "×" in n:
            return n if n in world else ""
        if n in SPLIT or n in SAME:
            return SPLIT.get(n) or SAME[n]
        # a genus we do not know could be of any family: "Aristichthys nobilis" is a carp, not the whitefish Coregonus nobilis
        twins = [x for x in same[stem(n)] if x != n and genus.get(x.split(" ")[0]) != family[k]]
        if n in NOT_SAME:
            return None
        fit = {m for m in others.get(stem(n), []) if (genus.get(m.split(" ")[0]) or ("" if twins else family[k])) == family[k] and len(here & set(world[m])) >= max(1, len(here) / 2)}
        return fit.pop() if len(fit) == 1 else ""

    usgs: dict = {}
    for f in sorted((a.work / "usgs").glob("*_range_*.csv")):
        species = " ".join(f.name.split("_range_")[0].replace("_x_", "_").split("_")[:2])
        with open(f, encoding="utf-8-sig", errors="replace") as fh:
            for r in csv.DictReader(fh):
                row = {str(k).strip().lower(): str(v).strip() for k, v in r.items() if k}
                code, origin = row.get("huc8", ""), row.get("origin", "").lower()
                if code.isdigit() and origin in ("native", "introduced"):
                    code, had = code.zfill(8), usgs.setdefault(species, {}).get(code.zfill(8))
                    usgs[species][code] = "n" if "n" in (had, origin[0]) else "i"

    regions = defaultdict(set)  # the regions of the world a river of the first list lies in
    for b, (_, _, river) in basins.items():
        regions[river].add(b[0])
    native_in = {n: set().union(*(regions.get(r, set()) for r, v in rows.items() if v != "e")) for n, rows in world.items()}

    in_river: dict = defaultdict(Counter)  # {species: {river: records}}
    for k, rows in records.items():
        for b, n in rows.items():
            if b in basins and basins[b][2]:
                in_river[k][basins[b][2]] += n
    called = {k: listed(k, {basins[b][2] for b in where if b in basins} - {""}) for k, where in seen.items() if k in names}

    def mouth(k: str) -> bool:
        return any(x in MOUTHS for x in (called[k], called[k].split(" ")[0], names[k]))

    named, asked, looked = Counter(), Counter(), Counter()
    for k, rows in in_river.items():
        for river, n in rows.items():
            if n > FEW and called.get(k) and native_in.get(called[k]) and not mouth(k):
                asked[river] += 1
                looked[river] += n
                named[river] += river in world[called[k]]
    good = {r for r, n in asked.items() if n >= NAMED_MIN and named[r] >= NAMED_SHARE * n and looked[r] >= LOOKED * n}

    print("well recorded and well listed:", len(good), "rivers", {r: looked[r] // asked[r] for r in ("Rhine", "Mississippi", "Fraser", "Sacramento", "Congo", "Amazon") if asked[r]}, {r: round(named[r] / asked[r], 2) for r in ("Rhine", "Mississippi", "Fraser", "Sacramento") if asked[r]})

    def few(k: str, river: str) -> bool:
        n, whole = in_river[k][river], sum(records[k].values())
        name = called.get(k)
        if not name or mouth(k):
            return False
        return river in good and river not in world[name] and "n" in world[name].values() and 0 < n and (n <= FEW or (n <= RARE and n < RARE_SHARE * whole))

    by_region = defaultdict(list)
    for b, (code, _, _) in basins.items():
        by_region[b[0]].append((code, b))
    said = Counter()
    for region, rows in sorted(by_region.items()):
        rows.sort()
        river_no: dict = {}
        codes = {}
        for code, b in rows:
            river = basins[b][2]
            codes[code] = river_no.setdefault(river, len(river_no)) if river else -1
        land, whole = defaultdict(Counter), {}
        for code, b in rows:
            land[code[:3]][codes[code]] += basins[b][1]
        for p, c in land.items():
            v, n = c.most_common(1)[0]
            if v >= 0 and n >= WIDE_SHARE * sum(c.values()):
                whole[p] = v
        area = Counter()
        for code, b in rows:
            area[codes[code]] += basins[b][1]
        big = sorted(v for v, n in area.items() if v >= 0 and n >= BIG)
        us = [(code, b) for code, b in rows if b in crosswalk]
        us_no = {b: i for i, (_, b) in enumerate(us)}
        species: dict = {}
        for k, where in seen.items():
            here = {b for b in where if b[0] == region and b in basins}
            if not here:
                continue
            n = names.get(k)
            if not n:
                continue
            name = called[k]
            row = ["", "", "", "", ""]  # native rivers, introduced rivers, rivers with both; USGS native, introduced
            for i, v in enumerate("neb"):
                row[i] = ranges([river_no[r] for r in {basins[b][2] for b in here} - {""} if name and world[name].get(r) == v])
                said[v] += len(row[i].split())
            own = usgs.get(n) or usgs.get(SPLIT.get(n, ""))
            if own:
                near = {b: {own.get(str(h[0]).zfill(8)) for h in crosswalk[b] if h[1] >= HUC_SHARE} for b in us_no}
                row[3] = ranges([us_no[b] for b, v in near.items() if "n" in v])
                row[4] = ranges([us_no[b] for b, v in near.items() if "i" in v and "n" not in v])
                row[3] = row[3] or ("-" if us_no else "")  # "-": its range is mapped, and it is elsewhere
            far = "x" if name and native_in[name] and region not in native_in[name] and not (rover(n) and len(here) >= SETTLED) else ""  # native only to other regions
            odd = ranges([river_no[r] for r in {basins[b][2] for b in here} - {""} if few(k, r)])
            said["few"] += len(odd.split())
            if any(row) or far or odd:
                other = name if name and name != n else ""
                species[n] = [*row, other, far, odd] if odd else [*row, other, far] if far else [*row, other] if other else row if row[3] or row[4] else row[:3] if row[2] else row[:2] if row[1] else row[:1]
        doc = {"schema": "basinmap-nativity/1", "about": "Native or introduced by river (Tedesco and others 2017) and by watershed (USGS 2022). Made by data-pipeline/nativity.py; numbers are base 36.",
               "rivers": [readable(r) for r in river_no], "at": shortest(codes), "wide": whole, "big": big, "us": [int(c) for c, _ in us], "species": dict(sorted(species.items()))}
        text = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
        (a.out / f"nativity-{region}.json").write_text(text + "\n", encoding="utf-8")
        print(region, len(species), "species,", len(river_no), "rivers,", len(text.encode()) // 1024, "KB", flush=True)
    print(dict(said), len(usgs), "species of USGS")


if __name__ == "__main__":
    main()
