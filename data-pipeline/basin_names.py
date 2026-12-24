#!/usr/bin/env python3
"""Names for every HydroBASINS level 6 (and level 3) basin, for people: src/frontend/data/basin-names-world.json.

A by-hand step (not part of a map build): run it when the rules change, then commit the file it writes. Hand-checked
names stay in src/frontend/data/basin-names.json and win over these.

    pip install numpy scipy shapely          # only this script needs them
    python3 data-pipeline/basin_names.py --work DIR --out src/frontend/data/basin-names-world.json

DIR holds the inputs (see README.md, "Basin names"): the HydroRIVERS and HydroBASINS shapefiles, Natural Earth
rivers, countries and marine areas (GeoJSON), a GeoNames extract (gn.tsv) and Wikidata tables (wd_*.csv).

Rule: a basin takes the name of the river with the greatest long-term flow at its outlet. Evidence for a name:
  anchor   a Wikidata river whose mouth lies on that river and whose published drainage area agrees with HydroRIVERS'
           area there. It names the river upstream of its mouth, until another anchor further up takes over.
  line     a named Natural Earth river line that follows the river through the basin.
  mouth    Wikidata and GeoNames rivers whose mouth is the river's own mouth (scored; the best must stand out).
Without enough evidence the basin is described, never given a guessed river name: "Tributary of the ..." the river it
drains to, "Coast near ..." or "Land around ..." its largest town.
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely
from scipy.spatial import cKDTree

import hydrobasins

REGIONS = hydrobasins.HYDROBASINS_REGIONS
EARTH_KM = 6371.0
MIN_SCORE, MIN_LEAD = 2.6, 1.5  # for a name known only at the river's mouth: see `--check`


def xyz(lonlat):
    a = np.radians(np.asarray(lonlat, dtype=float).reshape(-1, 2))
    c = np.cos(a[:, 1])
    return np.column_stack([c * np.cos(a[:, 0]), c * np.sin(a[:, 0]), np.sin(a[:, 1])]) * EARTH_KM


def fold(s):
    s = unicodedata.normalize("NFKD", str(s or ""))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", s.replace("ł", "l").replace("ø", "o").replace("đ", "d").replace("ı", "i")).strip()


WATER_WORDS = {"river", "rivers", "rio", "riviere", "fleuve", "fiume", "rivier", "reka", "nehri", "cayi", "wadi", "oued", "ouadi", "sungai",
               "sungei", "batang", "kali", "song", "nahr", "rud", "rudkhaneh", "ye", "he", "jiang", "gawa", "kawa", "arroyo", "stream",
               "creek", "the", "de", "la", "le", "el", "al", "au", "of", "rzeka", "upa", "darya", "daria", "nam", "mae", "khwae", "menam", "maenam",
               "chu", "qu", "zangbo", "hka", "ko", "aqen", "an", "nam", "ribeirao", "ribeira", "igarape", "quebrada", "cano", "sai", "xe", "se"}
SMALL_WORDS = re.compile(r"\b(creek|brook|stream|branch|ruisseau|arroyo|quebrada|ribeirao|corrego|igarape|cano|bach|rivulet|ditch|canal|channel|drain|khlong|huai|estero|kanal|protoka|rukav|khor)\b")


def key(name):
    """What two spellings of one river share: folded, without the words for "river"."""
    name = FIXES.get(name, name)
    words = fold(name).split()
    kept = [w for w in words if w not in WATER_WORDS]
    return " ".join(kept or words)


# Natural Earth and Wikidata spellings that are wrong or cut short
FIXES = {"Tajo": "Tagus", "Mosel": "Moselle", "Maas": "Meuse", "Schelde": "Scheldt", "Severnaya Dvina": "Northern Dvina", "Amazonas": "Amazon", "Rhein": "Rhine", "Donau": "Danube", "Bravo": "Rio Grande", "Al Furat": "Euphrates", "Sapt": "Kosi", "Grande Rivire de la Baleine": "Grande Rivière de la Baleine", "Chad": "Lake Chad",
         "Sane": "Saône", "Bratul Chillia": "Danube", "Pnuco": "Pánuco", "Yenisey": "Yenisei", "Amu": "Amu Darya"}
# Level 3 basins that are one great river system, or two, by their Pfafstetter code: what people call them
GREAT = {172: "Nile", 622: "Amazon", 642: "Paraná", 342: "Lena", 322: "Yenisei", 283: "Volga", 422: "Amur",
         725: "Saint Lawrence and the Great Lakes", 712: "Nelson and Lake Winnipeg", 452: "Ganges and Brahmaputra", 443: "Chao Phraya",
         294: "Tigris and Euphrates", 482: "Tarim", 463: "Ili and Lake Balkhash", 664: "Altiplano: Lakes Titicaca and Poopó",
         624: "Tocantins and Araguaia", 564: "Murray and Darling", 129: "Okavango"}


# Rivers the sources misname or miss, by Pfafstetter code (a pattern). "" leaves the basin without a river name.
RIVER_AT = [(r"4427[1357].*|44279[13579]|4429[13579]?[13579]?0*", "Mekong"),  # above Vientiane the sources say Bassac, a branch of its delta
            (r"4458[13579]0", "Irrawaddy"), (r"822697", ""),
            (r"72591[13579]|7259[3579]0|72599[13579]", "Lake Superior")]  # the lake's basins, not the short St. Marys that drains it
# Where a river ends, where the drainage network or its confluences mislead: (name, first digits of the code)
ENDS = {("Ganges", "4"): "Flows to the Bay of Bengal", ("Kosi", "4"): "Flows to the Ganges", ("Chari", "1"): "Flows to Lake Chad", ("Columbia", "7"): "Flows to the Pacific Ocean", ("Cooper", "5"): "Flows to Lake Eyre", ("Tocantins", "6"): "Flows to Marajó Bay", ("Araguaia", "6"): "Flows to the Tocantins",
        ("Lake Superior", "7"): "Drains to Lake Huron by the St. Marys", ("Yenisei", "3"): "Flows to the Kara Sea", ("Taz", "3"): "Flows to the Gulf of Ob",
        ("Amazon", "6"): "Flows to the Atlantic Ocean", ("Yangtze", "4"): "Flows to the East China Sea", ("Nile", "1"): "Flows to the Mediterranean Sea",
        ("Euphrates", "2"): "Flows to the Persian Gulf by the Shatt al-Arab", ("Tigris", "2"): "Flows to the Persian Gulf by the Shatt al-Arab",
        ("Saint Lawrence and the Great Lakes", "7"): "Flows to the Gulf of Saint Lawrence", ("Tigris and Euphrates", "2"): "Flows to the Persian Gulf"}


def clean(name):
    """The name as shown: "Shenandoah River" -> "Shenandoah"; "Negro River (Amazon)" -> "Negro River"."""
    n = re.sub(r"\s*\([^)]*\)\s*$", "", str(name or "")).strip()
    n = re.split(r",\s", n)[0]
    n = re.sub(r"\bFk\.", "Fork", re.sub(r"\s+", " ", n)).strip()
    n = FIXES.get(n, n)
    n = re.sub(r"^([NSEW])\.? (Branch|Br\.?|Fork|Fk\.?) ", lambda m: {"N": "North", "S": "South", "E": "East", "W": "West"}[m.group(1)] + (" Branch " if m.group(2)[0] == "B" else " Fork "), n)
    m = re.match(r"^(?:River\s+)?(.+?)\s+(?:River|river)$", n)
    if m and not re.search(r"\b(Fork|Branch|Little|Big|Great|Red|White|Black|Green|Blue|Yellow|Grand|North|South|East|West|Salt|Bear|Snake)$", m.group(1)):
        return m.group(1)
    m = re.match(r"^River\s+(.+)$", n)
    return m.group(1) if m else n


def km(a, b):
    return float(np.linalg.norm(xyz([a]) - xyz([b])))


# --- inputs ------------------------------------------------------------------------------------------------

class Rivers:
    """HydroRIVERS as a tree. `chain root`: the reach at the mouth of the river a reach belongs to (upstream, the
    river follows the branch with more flow)."""

    def __init__(self, npz):
        z = np.load(npz)
        self.id, nd = z["id"], z["nd"]
        self.up, self.dis = z["up"], z["dis"]
        self.first, self.mid, self.last = (z[k].astype(float) for k in ("first", "mid", "last"))
        n = len(self.id)
        assert (np.diff(self.id) > 0).all()
        pos = np.searchsorted(self.id, nd)
        self.next = np.where(nd > 0, np.minimum(pos, n - 1), -1)
        has = np.flatnonzero(self.next >= 0)
        order = has[np.lexsort((self.up[has], self.dis[has], self.next[has]))]
        lastof = np.flatnonzero(np.diff(self.next[order], append=-2) != 0)
        self.main_up = np.full(n, -1, dtype=np.int64)
        self.main_up[self.next[order[lastof]]] = order[lastof]
        me = np.arange(n)
        is_main = (self.next >= 0) & (self.main_up[self.next] == me)
        root = np.where(is_main, self.next, me)
        while True:
            r2 = root[root]
            if (r2 == root).all():
                break
            root = r2
        self.root = root

    def chain(self, root):
        out = [root]
        while self.main_up[out[-1]] >= 0:
            out.append(int(self.main_up[out[-1]]))
        return out


def load_basins(folder, level):
    recs, geoms = [], []
    for reg in REGIONS:
        stem = Path(folder) / f"hybas_{reg}_lev{level:02d}_v1c"
        rows = hydrobasins.read_dbf(stem.with_suffix(".dbf").read_bytes())
        raw = stem.with_suffix(".shp").read_bytes()
        shx = np.frombuffer(stem.with_suffix(".shx").read_bytes(), dtype=">i4", offset=100).reshape(-1, 2)
        for r, (off, _ln) in zip(rows, shx):
            p = int(off) * 2 + 8
            nparts, npts = np.frombuffer(raw, "<i4", 2, p + 36)
            parts = np.append(np.frombuffer(raw, "<i4", nparts, p + 44), npts)
            pts = np.frombuffer(raw, "<f8", npts * 2, p + 44 + 4 * nparts).reshape(-1, 2)
            polys = [shapely.Polygon(pts[a:b]) for a, b in zip(parts, parts[1:]) if b - a >= 4]
            recs.append(dict(r, region=reg))
            geoms.append(polys[0] if len(polys) == 1 else shapely.make_valid(shapely.MultiPolygon(polys)) if polys else shapely.Point(0, 0))
    return recs, np.array(geoms, dtype=object)


def load_wikidata(folder):
    items = defaultdict(dict)
    def rows(name):
        with open(Path(folder) / f"wd_{name}.csv", encoding="utf-8", errors="replace") as fh:
            for row in csv.reader(fh):
                if len(row) == 2 and row[0].startswith("http://www.wikidata.org/entity/Q"):
                    yield row[0].rsplit("/", 1)[1], row[1]
    def pt(s):
        m = re.match(r"Point\(([-\d.eE]+) ([-\d.eE]+)\)", s)
        return (float(m.group(1)), float(m.group(2))) if m else None
    for q, v in rows("mouth"):
        if pt(v): items[q]["mouth"] = pt(v)
    for q, v in rows("coord"):
        if pt(v): items[q].setdefault("coords", []).append(pt(v))
    for q, v in rows("area"):
        try: items[q].setdefault("areas", []).append(float(v))
        except ValueError: pass
    for name in ("lab1", "lab2", "lab3"):
        for q, v in rows(name):
            if not v.startswith("Q"): items[q]["label"] = v
    for q, v in rows("sl"):
        if v.isdigit(): items[q]["links"] = int(v)
    for q, v in rows("to"):
        items[q].setdefault("to", v.rsplit("/", 1)[-1])
    return items


class Points:
    """Named points with a nearest-neighbour index."""

    def __init__(self, rows):
        self.rows = rows
        self.tree = cKDTree(xyz([(r[1], r[2]) for r in rows])) if rows else None

    def near(self, lonlat, r):
        if self.tree is None: return []
        p = xyz([lonlat])[0]
        return sorted(((float(np.linalg.norm(self.tree.data[i] - p)), self.rows[i]) for i in self.tree.query_ball_point(p, r)), key=lambda x: x[0])


def load_geonames(path):
    streams, places, islands, lakes = [], [], [], []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            c = line.rstrip("\n").split("\t")
            if len(c) < 10: continue
            row = (c[1], float(c[5]), float(c[4]), c[6], c[3], int(c[9] or 0), c[7])
            code = c[6]
            if code.startswith("STM") or code == "WAD": streams.append(row)
            elif code.startswith("PPL"): places.append(row)
            elif code in ("ISL", "ISLS"): islands.append(row)
            elif code in ("LK", "LKN", "LKS", "LGN"): lakes.append(row)
    return streams, places, islands, lakes


def ne_lines(folder):
    """Named Natural Earth river points, about every 2 km: (name, lon, lat)."""
    out = []
    for f in ("ne_10m_rivers_lake_centerlines", "ne_10m_rivers_europe", "ne_10m_rivers_north_america", "ne_10m_rivers_australia"):
        for ft in json.loads((Path(folder) / f"{f}.geojson").read_text(encoding="utf-8"))["features"]:
            p = {k.lower(): v for k, v in ft["properties"].items()}
            names = {key(n): n for n in (p.get("name"), p.get("name_en")) if n}
            if not names or not ft["geometry"] or "canal" in str(p.get("featurecla", "")).lower(): continue
            g = ft["geometry"]
            for line in ([g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]):
                for a, b in zip(line, line[1:]):
                    n = max(1, int(math.hypot((b[0] - a[0]) * math.cos(math.radians(a[1])), b[1] - a[1]) * 111 / 2))
                    for name in names.values(): out += [(name, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    return out


# --- naming a river ----------------------------------------------------------------------------------------

class Namer:
    def __init__(self, rv, wd, streams, lines):
        self.rv, self.wd = rv, wd
        self.gn = Points(streams)
        self.wm = Points([(d["label"], d["mouth"][0], d["mouth"][1], q) for q, d in wd.items() if d.get("label") and d.get("mouth")])
        self.lines = lines
        self.line_tree = cKDTree(xyz([(x, y) for _, x, y in lines]))
        self.line_keys = np.array([key(n) for n, _, _ in lines], dtype=object)
        self.line_name = {}
        for n, _, _ in lines: self.line_name.setdefault(key(n), clean(n))
        self.anchors = self.find_anchors()
        self.cache = {}
        self.at = defaultdict(set)  # river -> the Wikidata items anchored on it
        for i, (_n, q) in self.anchors.items(): self.at[int(rv.root[i])].add(q)

    def find_anchors(self):
        """reach -> (name, item) for Wikidata rivers whose mouth and drainage area both fit HydroRIVERS."""
        rv = self.rv
        big = np.flatnonzero(rv.up >= 100)
        tree = cKDTree(xyz(rv.last[big]))
        best = {}
        for q, d in self.wd.items():
            if not d.get("label") or not d.get("areas"): continue
            spots = [(d["mouth"], 0.0)] if d.get("mouth") else [(c, 0.6) for c in d.get("coords", [])]
            for area in d["areas"]:
                if area < 100: continue
                top = None
                for spot, pen in spots:
                    reach = min(12.0, 2.5 + math.sqrt(area) / 60)
                    p = xyz([spot])[0]
                    for j in tree.query_ball_point(p, reach):
                        i = int(big[j])
                        ratio = abs(math.log(rv.up[i] / area))
                        if ratio > 0.3: continue
                        cost = ratio * 5 + float(np.linalg.norm(tree.data[j] - p)) / reach + pen
                        if top is None or cost < top[0]: top = (cost, i)
                if top:
                    s = top[0] - min(1.0, math.log2(1 + d.get("links", 0)) / 6)
                    if top[1] not in best or s < best[top[1]][0]: best[top[1]] = (s, clean(d["label"]), q)
        return {i: (n, q) for i, (_, n, q) in best.items()}

    def mouth_name(self, root, blind=False):
        """The river's name from what is known at its mouth: (name, score, runner-up's score)."""
        if root in self.cache and not blind: return self.cache[root]
        rv = self.rv
        m, area = rv.last[root], float(rv.up[root])
        r = min(8.0, 2.0 + math.sqrt(area) / 60)
        score, shown = defaultdict(float), {}
        for d, (label, _x, _y, q) in self.wm.near(m, r):
            it, k = self.wd[q], key(label)
            s = 2.5 - 1.5 * d / r + min(2.0, math.log2(1 + it.get("links", 0)) / 2)
            nx = int(rv.next[root])
            if nx >= 0 and it.get("to") and it["to"] in self.at.get(int(rv.root[nx]), ()): s += 2.5
            if it.get("areas") and not blind:
                off = min(abs(math.log(max(rv.up[root], 1) / a)) if a > 0 else 9 for a in it["areas"])
                s += 5 if off < 0.35 else 1 if off < 0.8 else -8
            elif SMALL_WORDS.search(fold(label)) and area > 1500: s -= 3
            score[k] = max(score[k], s); shown[k] = clean(label)
        gs = self.gn.near(m, r)
        for d, row in gs:
            k = key(row[0])
            s = 1.6 - 1.2 * d / r + (0.8 if len(gs) == 1 else 0) + min(0.6, row[4].count(",") * 0.15)
            if SMALL_WORDS.search(fold(row[0])) and area > 1500: s -= 2.5
            if k in score and k in shown and score[k] > 0: score[k] += 1.2
            else: score[k] = max(score.get(k, -9), s)
            shown.setdefault(k, clean(row[0]))
        # GeoNames points on the river's own course, away from where other streams join it
        ch = rv.chain(root)
        ch = [i for i in ch if rv.up[i] > area * 0.1][:400]
        for i in ch[2:]:
            for d, row in self.gn.near(rv.mid[i], 0.7):
                if min(km((row[1], row[2]), rv.last[i]), km((row[1], row[2]), rv.first[i])) < 0.8: continue
                k = key(row[0])
                if SMALL_WORDS.search(fold(row[0])) and area > 1500: continue
                score[k] = score.get(k, 0) + 1.5; shown.setdefault(k, clean(row[0]))
        top = sorted(score.items(), key=lambda x: -x[1])
        out = (shown[top[0][0]], top[0][1], top[1][1] if len(top) > 1 else 0.0) if top else ("", 0.0, 0.0)
        if not blind: self.cache[root] = out
        return out

    def line_of(self, reaches):
        """{key: share} of the named Natural Earth lines that follow these reaches."""
        if not reaches: return {}
        some = np.asarray(reaches)[np.unique(np.linspace(0, len(reaches) - 1, min(len(reaches), 60)).astype(int))]
        pts = xyz(np.vstack([self.rv.mid[some], self.rv.last[some]]))
        cnt = Counter()
        for hits in self.line_tree.query_ball_point(pts, 2.5):
            cnt.update(set(self.line_keys[hits]))
        return {k: n / len(pts) for k, n in cnt.items()}

    def name(self, outlet, inside):
        """(name, how) for the river leaving a basin at `outlet`, with `inside` its reaches within the basin."""
        rv = self.rv
        lines = self.line_of(inside)
        i, anchor = outlet, None
        while True:  # the nearest anchor at or below the outlet, on the same river
            if i in self.anchors: anchor = self.anchors[i][0]; break
            n = int(rv.next[i])
            if n < 0 or rv.main_up[n] != i: break
            i = n
        if anchor and lines.get(key(anchor), 0) >= 0.5: return anchor, "anchor+line"
        top = sorted(lines.items(), key=lambda x: -x[1])
        rival = next((v for k, v in top[1:] if not k.startswith(top[0][0][:4])), 0.0)  # "Vecht" and "Vechte" are one river
        line = self.line_name[top[0][0]] if top and top[0][1] >= 0.6 and rival < 0.6 * top[0][1] else ""
        if line and (not anchor or top[0][1] >= 0.8): return line, "line"
        if anchor:
            return anchor, "anchor" if rv.up[outlet] >= 0.3 * rv.up[i] else "upper"
        nm, s, second = self.mouth_name(int(rv.root[outlet]))
        if nm and lines.get(key(nm), 0) >= 0.4: return nm, "line+mouth"
        if nm and s >= MIN_SCORE and s - second >= MIN_LEAD:
            return nm, "mouth" if rv.up[outlet] >= 0.3 * rv.up[rv.root[outlet]] else "upper"
        return "", ""


# --- naming a basin ----------------------------------------------------------------------------------------

NO_THE = re.compile(r"^(Lake|Lago|Lac|Loch|Lough|Laguna|Lagoa|Coast)\b|\b(Bay|Sound|Fjord|[a-z]+fjord(en)?|Lake)$")
COLOURS = {"negro", "grande", "branco", "blanco", "preto", "verde", "colorado", "salado", "claro", "dulce", "seco", "bravo", "pardo", "turvo", "vermelho", "azul", "amarillo", "hondo", "tinto", "chico", "manso", "frio"}
SPANISH = set("AR BO CL CO CR CU DO EC ES GT HN MX NI PA PE PR PY SV UY VE".split())
SKIP_PLACES = {"PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"}


def the(name):
    return name if NO_THE.search(name) else f"the {name}"


def latin(s):
    return bool(s) and all(ord(c) < 0x250 or 0x1E00 <= ord(c) < 0x1F00 for c in s)


class Areas:
    """Named polygons (countries, seas, lakes): the one a point is in, else the nearest within `far` km."""

    def __init__(self, path, name_of):
        self.names, self.geo = [], []
        for ft in json.loads(Path(path).read_text(encoding="utf-8"))["features"]:
            n = name_of({k.lower(): v for k, v in ft["properties"].items()})
            if n and ft["geometry"]:
                self.names.append(n)
                self.geo.append(shapely.geometry.shape(ft["geometry"]))
        self.tree = shapely.STRtree(self.geo)

    def at(self, lonlat, far=0.0):
        p = shapely.Point(lonlat)
        hits = self.tree.query(p, predicate="intersects")
        if len(hits): return self.names[min(hits, key=lambda i: self.geo[i].area)]
        if not far: return ""
        deg = far / 111 / max(0.2, math.cos(math.radians(lonlat[1])))
        hits = self.tree.query(p, predicate="dwithin", distance=deg)
        return self.names[min(hits, key=lambda i: self.geo[i].distance(p))] if len(hits) else ""


class Basin:
    __slots__ = ("rec", "geom", "outlet", "inside", "name", "how", "title", "context", "aliases", "cc", "towns", "coast", "part")


def build(folder, rv, namer, level, reach_basin, places, islands, countries, seas, lakes, recs=None, geoms=None):
    if recs is None: recs, geoms = load_basins(folder, level)
    shapely.prepare(geoms)
    tree = shapely.STRtree(geoms)
    idx = np.flatnonzero(reach_basin >= 0)
    idx = idx[np.lexsort((rv.up[idx], rv.dis[idx], reach_basin[idx]))]
    last = np.flatnonzero(np.diff(reach_basin[idx], append=-2) != 0)
    outlets = {int(reach_basin[idx[i]]): int(idx[i]) for i in last}

    good = [p for p in places if p[3] not in SKIP_PLACES and latin(p[0])]
    pi, bi = tree.query(shapely.points([(p[1], p[2]) for p in good]), predicate="within")
    towns = defaultdict(list)
    for a, b in zip(pi, bi): towns[int(b)].append(good[a])
    for v in towns.values(): v.sort(key=lambda p: -p[5])
    town_tree = Points([p for p in good if p[5] >= 1000])
    isl = [p for p in islands if latin(p[0])]
    pi, bi = tree.query(shapely.points([(p[1], p[2]) for p in isl]), predicate="within")
    isles = defaultdict(list)
    for a, b in zip(pi, bi): isles[int(b)].append(isl[a])
    known = [(q, d) for q, d in namer.wd.items() if d.get("label") and d.get("mouth") and (max(d.get("areas") or [0]) >= 150 or d.get("links", 0) >= 5)]
    pi, bi = tree.query(shapely.points([d["mouth"] for _, d in known]), predicate="within")
    mouths = defaultdict(list)
    for a, b in zip(pi, bi): mouths[int(b)].append(known[a][1])

    basins = []
    for k, rec in enumerate(recs):
        b = Basin()
        b.rec, b.geom, b.outlet, b.coast, b.towns = rec, geoms[k], outlets.get(k, -1), bool(rec["COAST"]), towns.get(k, [])
        b.inside, b.name, b.how, b.aliases, b.title, b.context, b.part = [], "", "", [], "", "", False
        i = b.outlet
        while i >= 0 and reach_basin[i] == k:
            b.inside.append(i); i = int(rv.main_up[i])
        c = shapely.point_on_surface(b.geom)
        b.cc = countries.at((c.x, c.y), 60)
        if b.outlet >= 0: b.name, b.how = namer.name(b.outlet, b.inside)
        if fold(b.name) in COLOURS and b.cc in SPANISH | {"BR", "PT"} and not str(rec["PFAF_ID"]).startswith("77"): b.name = ("Río " if b.cc in SPANISH else "Rio ") + b.name
        for code, river in RIVER_AT:
            if level == 6 and b.outlet >= 0 and re.fullmatch(code, str(rec["PFAF_ID"])): b.name, b.how = river, "line" if river else ""
        # a strip of coast, or land between rivers, whose largest river drains a small part of it
        if b.name and rec["NEXT_DOWN"] == 0 and rv.up[b.outlet] < 0.45 * rec["SUB_AREA"]: b.part = True
        basins.append(b)

    def sea_of(root):
        if rv.next[root] >= 0: return ""
        return lakes.at(tuple(rv.last[root]), 6) or seas.at(tuple(rv.last[root]), 40) or seas.at(tuple(rv.last[root]), 400)

    by_id = {b.rec["HYBAS_ID"]: b for b in basins}

    def below(b):
        """The basins downstream, nearest first."""
        n = by_id.get(b.rec["NEXT_DOWN"])
        while n is not None:
            yield n
            n = by_id.get(n.rec["NEXT_DOWN"])

    def named(b): return b.name and not b.part and b.how != "upper"

    def parent_of(b):
        return next((d for d in below(b) if named(d) and not (named(b) and key(d.name) == key(b.name))), None)

    def context(b):
        if b.outlet < 0: return seas.at((shapely.point_on_surface(b.geom).x, shapely.point_on_surface(b.geom).y), 400)
        parent, end = parent_of(b), b
        for d in below(b): end = d
        main = end if named(end) and end is not b and key(end.name) != key(b.name) else None
        root = int(rv.root[b.outlet])
        direct = parent is not None and (rv.root[parent.outlet] == root or rv.next[root] >= 0 and rv.root[rv.next[root]] == rv.root[parent.outlet])
        bits = []
        if parent: bits.append(f"{'Flows' if direct and named(b) else 'Drains'} to {the(parent.name)}")
        if main and (not parent or key(main.name) != key(parent.name)): bits.append(f"{main.name} basin")
        if not bits:
            sea = sea_of(int(rv.root[end.outlet])) if end.outlet >= 0 else ""
            if sea: bits.append(f"Flows to {the(sea)}")
            elif end.rec["ENDO"] or b.rec["ENDO"]: bits.append("Inland basin, no outlet to the sea")
        return " · ".join(bits)

    def aliases(b):
        out, seen = [], {fold(b.name)}
        root = int(rv.root[b.outlet])
        for _d, row in namer.gn.near(rv.last[root], 12):
            if key(row[0]) != key(b.name): continue
            for a in [row[0], *row[4].split(",")]:
                a = a.strip()
                if latin(a) and 2 < len(a) < 40 and re.fullmatch(r"[\w' .-]+", a) and fold(a) not in seen and key(a) != key(b.name):
                    seen.add(fold(a)); out.append(a)
        return out[:4]

    at_ = {id(b): k for k, b in enumerate(basins)}
    # one river, several basins: Lower, Middle, Upper; more than three: by town
    groups = defaultdict(list)
    for b in basins:
        if b.name and b.how != "upper" and not b.part: groups[(int(rv.root[b.outlet]), key(b.name))].append(b)
        if b.name: b.aliases = aliases(b)
    for g in groups.values():
        g.sort(key=lambda b: -rv.up[b.outlet])
        name = g[0].name
        if len(g) <= 3:
            for b, w in zip(g, {1: [""], 2: ["Lower ", "Upper "], 3: ["Lower ", "Middle ", "Upper "]}[len(g)]): b.title = w + name
            continue
        used = set()
        for n, b in enumerate(g, 1):
            line = xyz(rv.mid[b.inside])
            free = [p for p in b.towns if fold(p[0]) not in used][:200]
            near = [p for p in free if np.min(np.linalg.norm(line - xyz([(p[1], p[2])]), axis=1)) < 10]
            if near: used.add(fold(near[0][0])); b.title = f"{name} at {near[0][0]}"
            elif free: used.add(fold(free[0][0])); b.title = f"{name} near {free[0][0]}"
            else: # nobody lives there: a known side river that joins it here, else how far it is from the nearest town
                side = next((clean(d["label"]) for d in sorted(mouths.get(at_[id(b)], []), key=lambda d: (-max(d.get("areas") or [0]), -d.get("links", 0)))
                             if latin(clean(d["label"])) and key(d["label"]) != key(name) and fold(clean(d["label"])) not in used), "")
                here = rv.mid[b.outlet]
                town = next(((d, p) for d, p in town_tree.near((float(here[0]), float(here[1])), 400)), None)
                if side: used.add(fold(side)); b.title = f"{name} at the mouth of {the(side)}"
                elif town and (far := f"{name}, {max(1, round(town[0]))} km {way(here, town[1][1:3])} of {town[1][0]}") not in used: used.add(far); b.title = far
                else: b.title = f"{name}, part {n} of {len(g)} from the mouth"

    def place(b, k):
        """(words, town) to tell a basin without a river name from its neighbours."""
        if b.towns: return b.towns[0][0], True
        c = shapely.point_on_surface(b.geom)
        hits = town_tree.near((c.x, c.y), 150)
        return (hits[0][1][0], False) if hits else ("", False)

    for k, b in enumerate(basins):
        b.context = context(b)
        if level == 3 and b.rec["PFAF_ID"] in GREAT: b.title, b.how = GREAT[b.rec["PFAF_ID"]], "anchor"
        if b.title: continue
        town, within = place(b, k)
        where = f"near {town}" if town else f"at {abs(shapely.centroid(b.geom).y):.1f}° {'N' if shapely.centroid(b.geom).y >= 0 else 'S'}, {abs(shapely.centroid(b.geom).x):.1f}° {'E' if shapely.centroid(b.geom).x >= 0 else 'W'}"
        own = sorted(mouths.get(k, []), key=lambda d: (-max(d.get("areas") or [0]), -d.get("links", 0)))
        names = list(dict.fromkeys(clean(d["label"]) for d in own))[:2]
        if b.how == "upper":
            b.title = f"Upper {b.name} basin {where}"; continue
        if b.name and b.part: names = [b.name] + [n for n in names if key(n) != key(b.name)][:1]
        if (b.coast or b.part) and names:
            b.how = "coast"; b.title = f"{' and '.join(names)}, with nearby coast" if b.coast else f"{' and '.join(names)}, with nearby streams"
            b.name = names[0]; continue
        b.name, b.how = "", "place"
        big = max(isles.get(k, []), key=lambda p: (p[4].count(","), p[5]), default=None)
        if b.coast and not b.towns and big: b.title = big[0] if b.rec["SUB_AREA"] < 3000 else f"Coast near {big[0]}"
        elif b.coast or b.outlet < 0 and not b.rec["ENDO"]: b.title = f"Coast {where}"
        else:
            up = parent_of(b)
            parent = up.name if up else ""
            b.title = f"Tributary of {the(parent)} {where}" if parent else f"{'River' if b.outlet >= 0 and rv.dis[b.outlet] >= 1 else 'Basin'} {where}"
            if parent: b.context = " · ".join(b.context.split(" · ")[1:]) or f"{parent} basin"
    # the same words for two basins: add the town, else a number
    for _round in range(2):
        same = defaultdict(list)
        for k, b in enumerate(basins): same[(b.title, b.context if _round == 0 else "", b.cc if _round == 0 else "")].append((k, b))
        for g in same.values():
            if len(g) < 2: continue
            if _round == 0:
                for k, b in g:
                    town, _ = place(b, k)
                    if town and town not in b.title: b.title += f" near {town}"
            elif g[0][1].how in ("place", "coast", "upper"):
                taken = set()
                for n, (_k, b) in enumerate(sorted(g, key=lambda x: -x[1].rec["SUB_AREA"]), 1):
                    if n == 1: continue
                    # "60 km west of Gurupá" instead of "near Gurupá (2)"
                    town, _ = place(b, _k)
                    c = shapely.point_on_surface(b.geom)
                    spot = next(((d, p) for d, p in town_tree.near((c.x, c.y), 400) if p[0] == town), None) if town else None
                    new = b.title.replace(f"near {town}", f"{max(1, round(spot[0]))} km {way((c.x, c.y), spot[1][1:3])} of {town}") if spot and f"near {town}" in b.title else ""
                    if new and new not in taken: taken.add(new); b.title = new
                    else: b.title += f" ({n})"
    return basins


def way(a, b):
    """"north-west": the direction from b to a, (lon, lat) each."""
    dx, dy = ((a[0] - b[0] + 180) % 360 - 180) * np.cos(np.radians((a[1] + b[1]) / 2)), a[1] - b[1]
    return ("east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east")[int(round(np.degrees(np.arctan2(dy, dx)) / 45)) % 8]


def assign_reaches(rv, geoms, least=100.0):
    """The basin (index) each reach with `least` km² upstream lies in, by its middle point; -1 outside."""
    shapely.prepare(geoms)
    big = np.flatnonzero(rv.up >= least)
    pi, bi = shapely.STRtree(geoms).query(shapely.points(rv.mid[big]), predicate="within")
    out = np.full(len(rv.up), -1, dtype=np.int32)
    out[big[pi]] = bi
    return out


HOW = {"anchor+line": "a", "anchor": "a", "line+mouth": "a", "line": "a", "mouth": "b", "upper": "b", "coast": "c", "place": "d"}


def river_of(title):
    return re.sub(r"^(Lower|Middle|Upper) |(, part |, \d+ km | \d+ km | (at|near|between|below|above|basin) ).*$", "", title)


def one_river_one_end(named, next_down):
    """Every reach of a river gets the second line of its lowest reach, so that no reach "flows to" its own river or to
    a tributary joining halfway. `named` maps a basin's id to [title, context]; described basins are left alone."""
    out = {}
    for hid, (title, context) in named.items():
        name = river_of(title)
        k, last, at, steps = key(name), hid, next_down.get(hid, 0), 0
        while at and steps < 400:
            if at in named and key(river_of(named[at][0])) == k: last = at
            at, steps = next_down.get(at, 0), steps + 1
        said = named[last][1]
        m = re.match(r"(?:Flows|Drains) to the ([^·]+?)(?: · .*)?$", said)
        out[hid] = f"{name} basin" if m and key(m.group(1)) == k else said
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    w = a.work
    rv = Rivers(w / "riv.npz")
    streams, places, islands, _lakes = load_geonames(w / "gn.tsv")
    namer = Namer(rv, load_wikidata(w), streams, ne_lines(w / "dl"))
    def en(p): return p.get("name_en") or p.get("name")
    countries = Areas(w / "dl/ne_10m_admin_0_countries.geojson", lambda p: p.get("iso_a2_eh") if len(str(p.get("iso_a2_eh"))) == 2 else "")
    seas = Areas(w / "dl/ne_10m_geography_marine_polys.geojson", en)
    lakes = Areas(w / "dl/ne_10m_lakes.geojson", lambda p: en(p) if (p.get("scalerank") or 9) <= 4 else "")
    rows, six = [], None
    for level in (6, 3):
        recs, geoms = load_basins(w / "x", level)
        if level == 6:
            cache = w / "reach6.npy"
            rb = np.load(cache) if cache.exists() else assign_reaches(rv, geoms)
            np.save(cache, rb)
            six = (recs, rb)
        else:  # a level 3 basin is the level 6 basins whose Pfafstetter code starts with its own
            at = {str(r["PFAF_ID"]): i for i, r in enumerate(recs)}
            up = np.array([at.get(str(r["PFAF_ID"])[:3], -1) for r in six[0]] + [-1], dtype=np.int32)
            rb = up[six[1]]
        done = build(w / "x", rv, namer, level, rb, places, islands, countries, seas, lakes, recs, geoms)
        print(level, Counter(b.how for b in done).most_common())
        ends = one_river_one_end({int(b.rec["HYBAS_ID"]): (b.title, b.context) for b in done if HOW[b.how] in "ab"},
                                 {int(r["HYBAS_ID"]): int(r["NEXT_DOWN"]) for r in recs}) if level == 6 else {}
        for b in done:
            told = ENDS.get((river_of(b.title), str(b.rec["PFAF_ID"])[0])) if HOW[b.how] in "ab" else None
            if told: ends[int(b.rec["HYBAS_ID"])] = told
        rows += [(int(b.rec["HYBAS_ID"]), int(b.rec["PFAF_ID"]), b.title, ends.get(int(b.rec["HYBAS_ID"]), b.context), b.cc, HOW[b.how], b.aliases) for b in sorted(done, key=lambda b: -b.rec["UP_AREA"])]
    contexts = [c for c, _ in Counter(r[3] for r in rows).most_common()]
    at = {c: i for i, c in enumerate(contexts)}
    doc = {"schema": "basinmap-basin-names-world/1",
           "about": "Generated by data-pipeline/basin_names.py; correct a name in basin-names.json, which wins over this file.",
           "how": {"a": "river name, two agreeing sources or a mapped river line", "b": "river name matched at the river's mouth",
                   "c": "coast or lowland named from the known rivers that end there", "d": "no river name found: described by place"},
           "columns": ["hybas_id", "pfaf_id", "name", "context (index)", "country", "how", "other names"],
           "contexts": contexts,
           "basins": [[r[0], r[1], r[2], at[r[3]], r[4], r[5], *([r[6]] if r[6] else [])] for r in rows]}
    text = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n[")
    a.out.write_text(text + "\n", encoding="utf-8")
    print(len(rows), "names,", len(text.encode()) // 1024, "KB")


if __name__ == "__main__":
    main()
