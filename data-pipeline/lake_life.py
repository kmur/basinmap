"""The lakes of basinmap.org: outline, catchment, shore and species of each lake in lake_registry.json.

    python3 data-pipeline/lake_life.py shapes  WORK [bl-0004]  # outlines (HydroLAKES) and catchments (HydroBASINS level 8)
    python3 data-pipeline/lake_life.py records WORK [bl-0004]  # every record in and around each lake, from GBIF
    python3 data-pipeline/lake_life.py build   WORK [bl-0004]  # src/frontend/data/lake-<id>.json and lake-pages.json
    python3 data-pipeline/lake_life.py add     WORK MAP [bl-0004]  # puts the species of a new map into the lakes' files there are (needs lake-shapes.json alone)
    python3 data-pipeline/lake_life.py index                   # after a change of words, sources or classes in the registry only
    node --experimental-strip-types data-pipeline/lake_counts.mts   # the numbers on /lakes, by the page's own rules

WORK holds LakeATLAS_v10.gdb (figshare 19312001), hybas_<region>_lev08_v1c.zip (data.hydrosheds.org), the FishBase tables
ecosystem, ecosystemref, species and synonyms (.parquet, cboettig/fishbase on huggingface.co) and, for shoals, the soundings named
in lake_shoals.py. Needs shapely, geopandas, pyogrio, pandas and pyarrow.

2027-01-01. The records are read from GBIF's search, not from the maps' downloads: the maps' tiles keep one record a dot, so other
species at the same point are lost. The taxa are those of every map (datasets/*.json). RULES is printed on each page.
"""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from math import exp, lgamma
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from animal_groups import NOT_FISH  # noqa: E402
from exclusions import country_astray, is_paleontology, is_fossil_taxon  # noqa: E402
OUT = HERE.parent / "src" / "frontend" / "data"
COL = "7ddf754f-d193-4cc9-b351-99906754a03b"
PHILADELPHIA = "de22e531-395a-468b-8830-bd1a8ad04673"
REGION = {"bl-0064": "au", "bl-0065": "na", "bl-0066": "na", "bl-0068": "sa", "bl-0069": "au", "bl-0070": "as", "bl-0071": "sa",
          "bl-0057": "sa", "bl-0058": "na", "bl-0060": "na", "bl-0061": "na", "bl-0062": "na", "bl-0063": "ar",
          "bl-0048": "eu", "bl-0049": "eu", "bl-0050": "au", "bl-0052": "na", "bl-0053": "na", "bl-0054": "na", "bl-0055": "na", "bl-0006": "na", "bl-0007": "si", "bl-0008": "as", "bl-0010": "as", "bl-0016": "na", "bl-0017": "na", "bl-0018": "na", "bl-0019": "na", "bl-0020": "as", "bl-0021": "as",
          "bl-0022": "sa", "bl-0023": "au", "bl-0024": "au", "bl-0025": "au", "bl-0026": "eu", "bl-0027": "eu", "bl-0028": "na", "bl-0029": "na", "bl-0030": "na", "bl-0031": "na", "bl-0032": "na",
          "bl-0038": "na", "bl-0039": "na", "bl-0040": "au", "bl-0041": "sa", "bl-0042": "eu", "bl-0043": "au", "bl-0044": "au", "bl-0045": "na", "bl-0046": "na", "bl-0047": "sa"}  # HydroBASINS file; the others: Africa
NOT_A_LIFE_MAP = {"invasive-watch"}  # repeats other maps' records
NO_POINTS = {"Crocodylidae", "Alligatoridae", "Gavialidae"}  # all in CITES: counted, but their places are not marked; `blurred` species (sensitive.py) too
ON_LAND = {"Dendrobatidae"}  # poison frogs of the forest floor: on an island in a lake, not in it

RULES = {"shoreKm": 0.5, "statedKm": 2.0, "labelKm": 5.0, "tooVagueKm": 5.0, "stretchKm": 10, "besideShoreKm": 2.0, "mostlyShare": 0.8, "mostlyMin": 5, "compareRecords": 50, "compareTrips": 10}

# a label that speaks of running water, and not of the lake
RIVER = re.compile(r"\b(river|stream|creek|brook|rivi[eè]re|ruisseau|fleuve|rio|fiume|ditch|canal|pond|swamp|spring|marsh|reservoir|waterfalls?|rapids)\b|\b(r\.|riv\.|cr\.|trib\.?)(?=\s|$|,)", re.I)
MOUTH = re.compile(r"\b(mouth|estuary|delta|embouchure|foz)\b", re.I)


def zone_of(km: float, inside_catchment: bool, label: str, names_lake: bool, unsure_km: float, middle: bool) -> str:
    """Where a record stands. km: from the outline, 0 inside it. unsure_km: the record's own stated uncertainty, 0 if none."""
    if middle:
        return "vague"
    if unsure_km > RULES["tooVagueKm"] and not names_lake:
        return "vague"
    if km == 0:
        return "lake"
    if km <= RULES["labelKm"]:
        if names_lake and not (RIVER.search(label) and not MOUTH.search(label) and km > RULES["shoreKm"]):
            return "shore" if km <= RULES["shoreKm"] else "label"
        if RIVER.search(label):
            return "inflow"
        if km <= max(RULES["shoreKm"], min(unsure_km, RULES["statedKm"])):
            return "shore"
    return "catchment" if inside_catchment else "out"


def period_of(year: int | None, periods: dict) -> str:
    """Of a reservoir's life: the river before, the years it filled, the lake. What has no year stays undated."""
    return "undated" if not year else "before" if year <= periods["before"] else "after" if year >= periods["after"] else "filling"


def expected(counts: list, n: int) -> float:
    """How many species n records would show, drawn from these (Hurlbert's rarefaction): the fair way to set 90 records beside 400."""
    total = sum(counts)
    if n >= total:
        return float(len(counts))
    none = lambda k: lgamma(total - k + 1) - lgamma(total - k - n + 1) - lgamma(total + 1) + lgamma(total - n + 1) if total - k >= n else None
    return sum(1 - (exp(none(k)) if none(k) is not None else 0) for k in counts)


def evidence_of(listed: str, zones: dict, listed_group: bool = False) -> str:
    """listed: endemic, native, introduced, or "". Possible: only beside the lake, and no list names it. Uncertain: one or two records of
    a fish that a full list of this lake (listed_group) leaves out."""
    if listed:
        return "published"
    if listed_group and sum(zones.values()) < 3:
        return "uncertain"
    return "recorded" if zones.get("lake") else "possible"


def stem(name: str) -> str:
    """"Tilapia flava", "Coptodon flavus": genders of one epithet fall together."""
    genus, _, rest = name.strip().partition(" ")
    return f"{genus} {re.sub(r'(us|um|a|is|e|er|ra|rum|i|ii)$', '', rest.split(' ')[0])}"


def polyline(points) -> str:
    """Encoded polyline, latitude first, as minimap.ts reads it; integers in."""
    out, last = [], (0, 0)
    for x, y in points:
        for v in (y - last[1], x - last[0]):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 0x20:
                out.append(chr((0x20 | (v & 0x1F)) + 63))
                v >>= 5
            out.append(chr(v + 63))
        last = (x, y)
    return "".join(out)


def encode(lines, units: int) -> str:
    rings = []
    for line in lines:
        pts = [(round(x * units), round(y * units)) for x, y in line]
        pts = [p for i, p in enumerate(pts) if not i or p != pts[i - 1]]
        if len(pts) == 2:  # minimap.ts drops what has fewer than three points
            pts.insert(1, ((pts[0][0] + pts[1][0]) // 2, (pts[0][1] + pts[1][1]) // 2))
        if len(pts) > 2:
            rings.append(polyline(pts))
    return " ".join([str(units), *rings])


def flow_shape(wkb: str | None, size: float) -> str | None:
    """The land whose rivers run in, or the basins the water leaves by: edges good to about 1 km, finer beside a small lake."""
    if not wkb:
        return None
    import shapely
    fine = min(0.01, max(0.001, size / 100))
    g = shapely.simplify(shapely.from_wkb(wkb), fine)
    return encode([p.exterior.coords for p in getattr(g, "geoms", [g]) if p.area > g.area * 1e-3], 100 if fine == 0.01 else 1000)


def registry() -> dict:
    return json.loads((HERE / "lake_registry.json").read_text("utf-8"))


def taxa() -> dict:
    """Catalogue of Life key -> map, over every map but the watch list."""
    out = {}
    for f in sorted((HERE / "datasets").glob("*.json")):
        d = json.loads(f.read_text("utf-8"))
        if d["id"] not in NOT_A_LIFE_MAP:
            out.update({t["key"]: d["id"] for t in d["taxa"]})
    return out


# --- shapes ----------------------------------------------------------------------------------------------------------

def shapes(work: Path, only: list = ()) -> None:
    import pyogrio
    import shapely
    lakes = [l for l in registry()["lakes"] if not only or l["id"] in only]
    gdb, layer = work / "LakeATLAS_v10.gdb", "LakeATLAS_v10_pol"
    ids = ",".join(str(h) for l in lakes for h in l["hylak"]) or "0"
    drawn = pyogrio.read_dataframe(gdb, layer=layer, columns=["Hylak_id"], where=f"Hylak_id IN ({ids})").set_index("Hylak_id").geometry
    held = work / "lake-shapes.json"
    out = json.loads(held.read_text()) if only and held.exists() else {}
    for region in sorted({REGION.get(l["id"], "af") for l in lakes}):
        b = pyogrio.read_dataframe(f"/vsizip/{work}/hb_{region}.zip/hybas_{region}_lev08_v1c.shp", columns=["HYBAS_ID", "NEXT_DOWN", "PFAF_ID", "UP_AREA"])
        by = b.set_index("HYBAS_ID")
        into = defaultdict(list)
        for h, n in zip(b.HYBAS_ID, b.NEXT_DOWN):
            into[n].append(h)

        def upstream(start):
            seen, todo = set(start), list(start)
            while todo:
                new = [k for k in into[todo.pop()] if k not in seen]
                seen.update(new)
                todo += new
            return seen

        def touched(g):
            t = b.iloc[b.sindex.query(g, predicate="intersects")]
            share = shapely.area(shapely.intersection(t.geometry.values, g)) / g.area
            return t if share.sum() < 0.1 else t[(share > 0.0005) | (len(t) == 1)]  # the Caspian is no part of any basin: those at its shore
        for l in [x for x in lakes if REGION.get(x["id"], "af") == region]:
            g = shapely.make_valid(shapely.union_all([drawn[h] for h in l["hylak"]] or [shapely.from_wkt((HERE / "lake-outlines" / f"{l['id']}.wkt").read_text())]))
            held = work / f"seasons-{l['id']}.json"  # lake_seasons.py: what floods belongs to the lake
            if held.exists():
                g = shapely.make_valid(shapely.union(g, shapely.from_wkb(json.loads(held.read_text())["reach"])))
                g = shapely.MultiPolygon([p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon"])
            t = touched(g)
            seen = upstream(t.HYBAS_ID)
            for h in l.get("above", ()):  # a great lake upstream: its water passes through, its land is not this lake's own
                higher = pyogrio.read_dataframe(gdb, layer=layer, columns=["Hylak_id"], where=f"Hylak_id = {h}").geometry.iloc[0]
                seen -= upstream(touched(higher).HYBAS_ID) - set(t.HYBAS_ID)
            if l.get("within"):  # on a great river, such as the Nile: only the land up to so many km from the lake
                seen = {h for h, d in zip(list(seen), shapely.distance(by.loc[list(seen)].geometry.values, g)) if d * 111 <= l["within"]}
            # the way out: the basin the river leaves from, and those it runs through down to the sea
            way = [max(t.HYBAS_ID, key=lambda h: by.UP_AREA[h])]
            while by.NEXT_DOWN[way[-1]]:
                way.append(by.NEXT_DOWN[way[-1]])
            if l.get("outflowNote"):  # no river leaves it
                way = []
            into_it = [] if l["catchment"] == "crater" else [h for h in seen if h not in way]  # a crater's own rim is far smaller than a basin
            join = lambda ids: shapely.to_wkb(shapely.union_all(by.loc[ids].geometry.values, grid_size=1e-6), hex=True) if ids else None
            out[l["id"]] = {"in": join(into_it), "out": join(way), "out6": list(dict.fromkeys(str(by.PFAF_ID[h])[:6] for h in way)), "lake": shapely.to_wkb(g, hex=True), "catchment": shapely.to_wkb(shapely.union_all(by.loc[list(seen)].geometry.values, grid_size=1e-6), hex=True),
                            "touch6": sorted({str(p)[:6] for p in t.PFAF_ID}), "basins6": sorted({str(by.PFAF_ID[h])[:6] for h in seen})}
            print(l["name"], len(t), "basins touched,", len(seen), "in the catchment", flush=True)
    (work / "lake-shapes.json").write_text(json.dumps(out))


# --- records ---------------------------------------------------------------------------------------------------------

KEEP = ("gbifID", "datasetKey", "eventDate", "decimalLatitude", "decimalLongitude", "coordinateUncertaintyInMeters", "year", "locality", "waterBody", "verbatimLocality",
        "establishmentMeans", "basisOfRecord", "countryCode", "family", "scientificName", "genus", "issues")


def slim(r: dict) -> dict:
    out = {k: r[k] for k in KEEP if r.get(k) not in (None, "", [])}
    named = (r.get("classifications") or {}).get(COL) or {}
    line = named.get("classification", [])
    out["cls"] = [t["key"] for t in line]
    for t in line:
        if t.get("rank") == "SPECIES":
            out["sk"], out["sp"] = t["key"], t["name"]
        if t.get("rank") == "FAMILY":
            out["fam"] = t["name"]
    out["iucn"] = named.get("iucnRedListCategoryCode")
    return out


def ask(wkt: str, keys: list, extra: list, limit: int = 0, offset: int = 0) -> dict:
    body = {"predicate": {"type": "and", "predicates": [{"type": "within", "geometry": wkt}, {"type": "in", "key": "TAXON_KEY", "values": keys, "checklistKey": COL},
            {"type": "equals", "key": "OCCURRENCE_STATUS", "value": "PRESENT"}, *extra]}, "limit": limit, "offset": offset, "checklistKey": COL}
    req = urllib.request.Request("https://api.gbif.org/v1/occurrence/search/predicate", json.dumps(body).encode(), {"Content-Type": "application/json", "User-Agent": "curl/8"})
    for i in range(6):
        try:
            return json.load(urllib.request.urlopen(req, timeout=100))
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
            if getattr(e, "code", 0) == 400:
                raise
            time.sleep(4 * (i + 1))
    raise SystemExit("GBIF did not answer")


def around(shape: dict) -> str:
    """Lake, 5 km round it and the catchment, coarse enough for one question."""
    import shapely
    from shapely.geometry.polygon import orient
    lake, land = shapely.from_wkb(shape["lake"]), shapely.from_wkb(shape["catchment"])
    g = shapely.simplify(shapely.union_all([land.buffer(0.01), shapely.simplify(lake, 0.002).buffer(0.06)]), 0.01)
    parts = [orient(shapely.Polygon(p.exterior), 1.0) for p in getattr(g, "geoms", [g])]
    big = max(p.area for p in parts)
    parts = [p for p in parts if p.area > big * 1e-4]
    return shapely.to_wkt(parts[0] if len(parts) == 1 else shapely.MultiPolygon(parts), rounding_precision=4)


def records(work: Path, only: list, keys: list = (), prefix: str = "records") -> None:
    import pickle
    keys = list(keys) or sorted(taxa())
    for id_, shape in json.loads((work / "lake-shapes.json").read_text()).items():
        if only and id_ not in only:
            continue
        wkt = around(shape)

        def years(a, b):
            return [{"type": "greaterThanOrEquals", "key": "YEAR", "value": str(a)}, {"type": "lessThanOrEquals", "key": "YEAR", "value": str(b)}]

        def split(a, b):  # GBIF pages no further than 100,000, and slowly long before
            n = ask(wkt, keys, years(a, b))["count"]
            if n <= 9000 or a == b:
                return [(years(a, b), n)] if n else []
            return split(a, (a + b) // 2) + split((a + b) // 2 + 1, b)
        undated = [{"type": "isNull", "parameter": "YEAR"}]
        parts = [*split(1700, date.today().year), (undated, ask(wkt, keys, undated)["count"])]
        with ThreadPoolExecutor(4) as ex:
            pages = ex.map(lambda j: [slim(r) for r in ask(wkt, keys, j[0], 300, j[1])["results"]], [(p, o) for p, n in parts for o in range(0, n, 300)])
            rows = {r["gbifID"]: r for page in pages for r in page}
        print(id_, len(rows), "of", sum(n for _, n in parts), flush=True)
        (work / f"{prefix}-{id_}.pkl").write_bytes(pickle.dumps(list(rows.values())))


def named_again(rows: list) -> int:
    """Philadelphia's fishes, without their species at GBIF since 2026-12-26 (killi_collectors.py, given_back). Returns how many got one."""
    from killi_collectors import given_back
    lost = [r for r in rows if r["datasetKey"] == PHILADELPHIA and "sk" not in r]
    with ThreadPoolExecutor(6) as ex:
        back = given_back([{"key": r["gbifID"], "datasetKey": PHILADELPHIA, "family": r.get("family", "")} for r in lost], ex)
    n = 0
    for r, b in zip(lost, back):
        line = (b.get("classifications") or {}).get(COL, {}).get("classification", [])
        for t in line:
            if t["rank"] == "SPECIES":
                r["sk"], r["sp"], r["cls"] = t["key"], t["name"], [x["key"] for x in line]
                n += 1
    return n


# --- pages -----------------------------------------------------------------------------------------------------------

def fishbase(work: Path):
    """(name -> species code, code -> name, ecosystem code -> {species code: status}); CC BY-NC: shown on pages, never in a download."""
    import pandas as pd
    sp = pd.read_parquet(work / "species.parquet", columns=["SpecCode", "Genus", "Species"])
    sy = pd.read_parquet(work / "synonyms.parquet")
    genus, species = next(c for c in sy.columns if "genus" in c.lower()), next(c for c in sy.columns if c.lower() == "synspecies")
    code = {stem(f"{g} {s}"): c for g, s, c in zip(sy[genus], sy[species], sy.SpecCode)}
    code.update({stem(f"{g} {s}"): c for g, s, c in zip(sp.Genus, sp.Species, sp.SpecCode)})
    eco = pd.read_parquet(work / "ecosystem.parquet", columns=["E_CODE", "Speccode", "Status"])
    ref = pd.read_parquet(work / "ecosystemref.parquet", columns=["E_CODE", "EcosystemName", "EcosystemType"])
    lakes = set(ref[ref.EcosystemType.astype(str).str.contains("ake")].E_CODE) | {e for l in registry()["lakes"] for e in l.get("fishbase", [])}  # Bangweulu stands there as a wetland
    of = defaultdict(dict)
    for e, s, st in zip(eco.E_CODE, eco.Speccode, eco.Status):
        if e in lakes:
            of[e][s] = str(st).lower()
    return code, {c: f"{g} {s}" for c, g, s in zip(sp.SpecCode, sp.Genus, sp.Species)}, of, dict(zip(ref.E_CODE, ref.EcosystemName))


def world_counts(keys: list) -> dict:
    """Records with coordinates in the whole world."""
    def one(k):
        u = f"https://api.gbif.org/v1/occurrence/search?limit=0&hasCoordinate=true&checklistKey={COL}&taxonKey={k}"
        for i in range(6):
            try:
                return k, json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "curl/8"}), timeout=60))["count"]
            except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError):
                time.sleep(3 * (i + 1))
        raise SystemExit("GBIF did not answer")
    with ThreadPoolExecutor(4) as ex:
        return dict(ex.map(one, keys))


def stretches(lake, crs) -> tuple:
    """The shore in pieces of about 10 km, each island on its own. Returns (pieces in metres, pieces in degrees)."""
    import geopandas as gp
    import shapely
    flat = gp.GeoSeries([lake], crs=4326).to_crs(crs).iloc[0]
    parts = list(getattr(flat, "geoms", [flat]))
    big = max(parts, key=lambda p: p.area)
    out = []
    for i, ring in enumerate([big.exterior, *big.interiors]):
        ring = shapely.simplify(ring, 150 if flat.area > 1e9 else 10)
        if i and ring.length < 300:
            continue
        n = max(1, round(ring.length / 1000 / RULES["stretchKm"])) if not i else 1
        out += [shapely.ops.substring(ring, j / n, (j + 1) / n, normalized=True) for j in range(n)]
    return out, list(gp.GeoSeries(out, crs=crs).to_crs(4326))


def build(work: Path, only: list) -> None:
    import pickle
    import geopandas as gp
    import numpy as np
    import shapely
    import shapely.ops  # noqa: F401
    from far_records import captive_text, only_country
    from sensitive import blurred, withheld
    reg, maps = registry(), taxa()
    shape_of = json.loads((work / "lake-shapes.json").read_text())
    code, fb_name, eco, eco_name = fishbase(work)
    world6 = {str(r[1]): r for r in json.loads((OUT / "basin-names-world.json").read_text("utf-8"))["basins"]}
    endemic_in = {code.get(stem(n), stem(n)): l["name"] for l in reg["lakes"] for n in reg["lists"].get(l.get("list", ""), {}).get("endemic", [])}
    endemic_of = {s: e for l in reg["lakes"] for e in l.get("fishbase", []) for s, st in eco[e].items() if st == "endemic"}
    today = date.today().isoformat()
    for l in reg["lakes"]:
        if only and l["id"] not in only:
            continue
        shape = shape_of[l["id"]]
        lake, land = shapely.from_wkb(shape["lake"]), shapely.from_wkb(shape["catchment"])
        rows = pickle.loads((work / f"records-{l['id']}.pkl").read_bytes())
        read = date.fromtimestamp((work / f"records-{l['id']}.pkl").stat().st_mtime).isoformat()
        cache = work / f"named-{l['id']}.pkl"
        if cache.exists():
            rows, back = pickle.loads(cache.read_bytes())
        else:
            back = named_again(rows)
            cache.write_bytes(pickle.dumps((rows, back)))
        c = lake.centroid
        crs = f"+proj=aeqd +lat_0={c.y} +lon_0={c.x} +units=m"
        xy = gp.GeoSeries(gp.points_from_xy([r["decimalLongitude"] for r in rows], [r["decimalLatitude"] for r in rows]), crs=4326)
        flat = xy.to_crs(crs).values
        outline = gp.GeoSeries([lake], crs=4326).to_crs(crs).iloc[0]
        shapely.prepare(land)
        inside = shapely.covers(land, xy.values)
        near = shapely.dwithin(outline, flat, 6000)
        km = np.full(len(rows), 99.0)
        km[near] = shapely.distance(outline, flat[near]) / 1000
        names_lake = re.compile(l["label"], re.I)
        published = reg["lists"].get(l.get("list", ""), {})
        listed = {}
        on_list = {s: (st, fb_name.get(s, "")) for e in l.get("fishbase", []) for s, st in eco[e].items()}
        listed.update(on_list)
        for st in ("native", "introduced", "endemic"):  # a list written for this lake says more than FishBase's table
            listed.update({code.get(stem(n), stem(n)): (st, n) for n in published.get(st, [])})
        for n in l.get("recheck", {}).get("native", []):  # where FishBase's table contradicts its own text on the range
            listed[code.get(stem(n), stem(n))] = ("native", n)
        for n in l.get("recheck", {}).get("left", []):
            listed.pop(code.get(stem(n), stem(n)), None)
        not_river = re.compile(l.get("notRiver", "(?!)"), re.I)  # the Canal Zone is no canal
        periods, past, trips = (l.get("dam") or {}).get("periods"), {}, defaultdict(set)
        doubt = {code.get(stem(n), stem(n)) for n in l.get("recheck", {}).get("doubt", [])}
        species, zones, elsewhere, years, basis, sets, countries, unnamed = {}, Counter(), {}, Counter(), Counter(), Counter(), Counter(), Counter()
        for i, r in enumerate(rows):
            if r["datasetKey"] in l.get("leaveDatasets", ()) or is_paleontology(r) or is_fossil_taxon(r.get("sp", "")):  # a species list given as records (the lake's notes say why), or a fossil
                continue
            label = " · ".join(str(r.get(k, "")) for k in ("locality", "verbatimLocality", "waterBody"))
            if captive_text(label) or (country_astray(r) and not names_lake.search(label)):
                z = "vague"
            else:
                z = zone_of(float(km[i]), bool(inside[i]), not_river.sub("", label), bool(names_lake.search(label)) or r["datasetKey"] in l.get("datasets", ()), float(r.get("coordinateUncertaintyInMeters") or 0) / 1000, only_country(r["datasetKey"], r["decimalLongitude"], r["decimalLatitude"]))
            if r.get("fam", r.get("family")) in ON_LAND:
                continue
            if periods and z != "vague" and (km[i] <= RULES["shoreKm"] or z in ("shore", "label")):  # the land under the lake, whatever ran there
                when = period_of(r.get("year"), periods)
                trips[when].add((r.get("eventDate") or r.get("year"), round(r["decimalLongitude"], 2), round(r["decimalLatitude"], 2)))
                if "sk" in r and not withheld([r["sp"]]):
                    past.setdefault(r["sk"], {"n": r["sp"], "fam": r.get("fam", r.get("family", "")), "map": next((maps[k] for k in reversed(r["cls"]) if k in maps), "default"), "c": Counter()})["c"][when] += 1
                if when != "after":  # a fish of the river, or nobody knows: not counted for the lake
                    zones["river" if when in ("before", "filling") else "undated"] += 1
                    continue
            zones[z] += 1
            if z in ("vague", "out"):
                continue
            at = z in ("lake", "shore", "label")
            if at:
                basis[r.get("basisOfRecord", "")] += 1
                sets[r["datasetKey"]] += 1
                countries[r.get("countryCode", "")] += 1
                if r.get("year"):
                    years[r["year"]] += 1
            if "sk" not in r:
                unnamed["at" if at else "land"] += 1
                continue
            if withheld([r["sp"]]):
                continue
            s = (species if at else elsewhere).setdefault(r["sk"], {"k": r["sk"], "n": r["sp"], "fam": r.get("fam", r.get("family", "")), "iucn": r.get("iucn") or "NE",
                "map": next((maps[k] for k in reversed(r["cls"]) if k in maps), "default"), "z": Counter(), "ys": [], "est": Counter(), "at": []})
            s["z"][z] += 1
            if r.get("year"):
                s["ys"].append(r["year"])
            if r.get("establishmentMeans"):
                e = r["establishmentMeans"]
                s["est"][str(e.get("concept", e) if isinstance(e, dict) else e).lower()] += 1
            if at:
                if s["fam"] not in NO_POINTS and not blurred([s["n"]]):
                    s["at"].append(i)
        # the lake's list, by today's name or an older one
        found, genera = set(), reg["alsoNamed"]["genera"]

        def listed_as(name):
            genus, _, rest = name.partition(" ")
            keys = [code.get(stem(name), stem(name))] + ([code.get(stem(f"{genera[genus]} {rest}"), stem(f"{genera[genus]} {rest}"))] if genus in genera else [])
            return next((k for k in keys if k in listed), keys[0])
        for s in species.values():
            key = listed_as(s["n"])
            st = listed.get(key, ("", ""))[0]
            found.add(key)
            s["st"] = st if st in ("endemic", "native", "introduced") else ""
            s["said"] = st if st and not s["st"] else ""  # questionable, misidentification, error, extirpated
            other = endemic_of.get(key)
            if not s["st"] and endemic_in.get(key, l["name"]) != l["name"]:
                s["home"] = endemic_in[key]
            elif other and other not in l.get("fishbase", []) and not s["st"]:
                s["home"] = f"{'' if 'ake' in eco_name[other] else 'Lake '}{eco_name[other]}"
            s["ev"] = evidence_of(s["st"], s["z"], bool(l.get("fullList")) and s["map"] not in NOT_FISH)
            if key in doubt:
                s["ev"] = "uncertain"
        ask_world = [k for k, s in species.items() if l.get("shore") and not s["st"] == "endemic" and sum(s["z"].values()) >= RULES["mostlyMin"]]
        wcache = work / f"world-{l['id']}.json"
        known = json.loads(wcache.read_text()) if wcache.exists() else {}
        known.update(world_counts([k for k in ask_world if k not in known]))
        wcache.write_text(json.dumps(known))
        points, index = [], {}

        def spot(i):
            p = (round(rows[i]["decimalLongitude"], 3), round(rows[i]["decimalLatitude"], 3))
            if p not in index:
                index[p] = len(points)
                points.append(p)
            return index[p]
        shore = None
        ordered = sorted(species.values(), key=lambda s: (-sum(s["z"].values()), s["n"]))
        if l.get("shore"):
            metres, degrees = stretches(lake, crs)
            tree = shapely.STRtree(metres)
            here = [set() for _ in metres]
            total = [0] * len(metres)
            for n, s in enumerate(ordered):
                share = len(s["at"]) / max(1, known.get(s["k"], 10 ** 9))
                s["only"] = 2 if s["st"] == "endemic" else 1 if len(s["at"]) >= RULES["mostlyMin"] and share >= RULES["mostlyShare"] and not s.get("home") and not s["st"] == "introduced" else 0
                if s["at"]:
                    (pi, gi), d = tree.query_nearest(flat[s["at"]], max_distance=RULES["besideShoreKm"] * 1000, return_distance=True, all_matches=False)
                    for p, g in zip(pi, gi):
                        if (rows[s["at"][p]].get("coordinateUncertaintyInMeters") or 0) <= RULES["tooVagueKm"] * 1000:
                            here[g].add(n)
                            total[g] += 1
            shore = {"lines": [encode([list(shapely.simplify(d, 0.002).coords)], 1000) for d in degrees], "sp": [sorted(h) for h in here], "n": total}
        size = max(lake.bounds[2] - lake.bounds[0], lake.bounds[3] - lake.bounds[1])
        units = 1000 if size > 0.5 else 10000
        small = shapely.simplify(lake, size / 900)
        parts = list(getattr(small, "geoms", [small]))
        rings = [r.coords for p in parts for r in (p.exterior, *p.interiors) if shapely.Polygon(r).area > lake.area * 1e-6]
        row = lambda s, far=False: {k: v for k, v in {"k": s["k"], "n": s["n"], "fam": s["fam"], "iucn": s["iucn"], "map": s["map"], "z": [s["z"][x] for x in (("inflow", "catchment") if far else ("lake", "shore", "label"))],
            "f": min(s["ys"], default=0), "l": max(s["ys"], default=0), "est": dict(s["est"]) or None, "st": s.get("st"), "sure": 1 if s["n"] in l.get("recheck", {}).get("sure", []) else None, "said": s.get("said"), "home": s.get("home"), "ev": s.get("ev") if not far else None, "only": s.get("only"),
            "p": None if far else [v for v in dict.fromkeys(spot(i) for i in s["at"])]}.items() if v not in (None, "", 0) or k in ("f", "l")}
        rest = sorted((s for k, s in elsewhere.items() if k not in species), key=lambda s: (-sum(s["z"].values()), s["n"]))
        near_by = {listed_as(s["n"]) for s in rest}
        titles = {}
        for k, _ in sets.most_common(12):
            titles[k] = json.load(urllib.request.urlopen(f"https://api.gbif.org/v1/dataset/{k}", timeout=60))["title"]
        basins = lambda codes: [[int(world6[p][0]), p] for p in codes if p in world6]
        doc = {"schema": "basinmap-lake/1", "id": l["id"], "read": read, "made": today, "rules": RULES, "box": [round(v, 4) for v in lake.bounds],
               "outline": encode(rings, units), "flow": {"in": flow_shape(shape["in"], size), "out": flow_shape(shape["out"], size), "way": basins(shape["out6"])},
               "shore": shore, "basins": basins(shape["touch6"]), "catchment": basins(shape["basins6"]), "zones": dict(zones), "unnamed": dict(unnamed), "givenBack": back,
               "years": {str(y): n for y, n in sorted(years.items())}, "basis": dict(basis.most_common()), "countries": dict(countries.most_common()),
               "datasets": [[k, titles[k], n] for k, n in sets.most_common(12)], "sets": len(sets),
               "species": [row(s) for s in ordered], "elsewhere": [row(s, True) for s in rest],
               "unseen": sorted([n, st, *([1] if key in near_by else [])] for key, (st, n) in listed.items() if key not in found and st in ("endemic", "native", "introduced") and n)}
        if periods:
            order = ("before", "filling", "after", "undated")
            group = {w: [x["c"][w] for x in past.values() if x["c"][w]] for w in order}
            doc["history"] = {"periods": {w: [sum(group[w]), len(group[w]), len(trips[w])] for w in order},
                              "species": [[k, x["n"], x["fam"], x["map"], *(x["c"][w] for w in order)] for k, x in sorted(past.items(), key=lambda kv: kv[1]["n"])]}
            few = min(sum(group["before"]), sum(group["after"]))
            if not l["dam"]["periods"].get("unlike") and few >= RULES["compareRecords"] and min(len(trips["before"]), len(trips["after"])) >= RULES["compareTrips"]:
                doc["history"]["even"] = [few, round(expected(group["before"], few), 1), round(expected(group["after"], few), 1)]
        if l.get("beyond"):  # an animal no map of ours holds, such as Baikal's seal: only its number of records
            g = shapely.simplify(lake, 0.01).buffer(0.01)
            wkt = shapely.to_wkt(shapely.geometry.polygon.orient(shapely.Polygon(max(getattr(g, "geoms", [g]), key=lambda p: p.area).exterior), 1.0), rounding_precision=3)
            doc["beyond"] = [[b["name"], ask(wkt, [b["col"]], [])["count"]] for b in l["beyond"]]
        doc["points"] = [v for p in points for v in p]
        extra = work / f"shoals-{l['id']}.json"
        if extra.exists():
            doc["shoals"] = json.loads(extra.read_text())
        extra = work / f"topo-{l['id']}.json"  # lake_topo.py
        if extra.exists():
            doc["topo"] = json.loads(extra.read_text())
        extra = work / f"seasons-{l['id']}.json"  # lake_seasons.py
        if extra.exists():
            doc["seasons"] = {k: v for k, v in json.loads(extra.read_text()).items() if k != "reach"}
        text = json.dumps({k: v for k, v in doc.items() if v is not None}, ensure_ascii=False, separators=(",", ":"))
        (OUT / f"lake-{l['id']}.json").write_text(text + "\n", encoding="utf-8")
        print(l["id"], l["name"], dict(zones), len(ordered), "species,", Counter(s["ev"] for s in ordered), len(rest), "only on land,", len(doc["unseen"]), "listed without a record,", back, "named again,", len(text) // 1024, "KB", flush=True)
    write_index(reg)


def add(work: Path, map_id: str, only: list) -> None:
    """A new map's species into the published files of the lakes, without reading everybody else's records again. They go behind the
    species there, because the shore's stretches name species by their place in the list, and they are in no stretch: an otter on
    the bank is no fish of that shore. A full `build` counts them like all others."""
    import pickle
    import geopandas as gp
    import numpy as np
    import shapely
    from far_records import captive_text, only_country
    from sensitive import blurred, withheld
    keys = {k for k, m in taxa().items() if m == map_id}
    left = {d["key"] for d in json.loads((HERE / "datasets" / f"{map_id}.json").read_text("utf-8")).get("leave_out_datasets", [])}
    records(work, only, sorted(keys), f"add-{map_id}")
    shape_of = json.loads((work / "lake-shapes.json").read_text())
    for l in registry()["lakes"]:
        file = OUT / f"lake-{l['id']}.json"
        if (only and l["id"] not in only) or not file.exists():
            continue
        doc, shape = json.loads(file.read_text("utf-8")), shape_of[l["id"]]
        rows = pickle.loads((work / f"add-{map_id}-{l['id']}.pkl").read_bytes())
        for part in ("species", "elsewhere"):
            doc[part] = [s for s in doc[part] if s["map"] != map_id]
        doc.pop("added", None)
        if rows:
            lake, land = shapely.from_wkb(shape["lake"]), shapely.from_wkb(shape["catchment"])
            c = lake.centroid
            crs = f"+proj=aeqd +lat_0={c.y} +lon_0={c.x} +units=m"
            xy = gp.GeoSeries(gp.points_from_xy([r["decimalLongitude"] for r in rows], [r["decimalLatitude"] for r in rows]), crs=4326)
            km = shapely.distance(gp.GeoSeries([lake], crs=4326).to_crs(crs).iloc[0], xy.to_crs(crs).values) / 1000
            inside = shapely.covers(land, xy.values)
            names_lake, not_river, periods = re.compile(l["label"], re.I), re.compile(l.get("notRiver", "(?!)"), re.I), (l.get("dam") or {}).get("periods")
            held: dict = {"species": {}, "elsewhere": {}}
            zones: Counter = Counter()
            points = [doc["points"][i:i + 2] for i in range(0, len(doc["points"]), 2)]
            index = {tuple(p): i for i, p in enumerate(points)}
            for i, r in enumerate(rows):
                if r["datasetKey"] in {*l.get("leaveDatasets", ()), *left} or is_paleontology(r) or "sk" not in r or withheld([r["sp"]]) or is_fossil_taxon(r["sp"]):
                    continue
                label = " · ".join(str(r.get(k, "")) for k in ("locality", "verbatimLocality", "waterBody"))
                z = "vague" if captive_text(label) or (country_astray(r) and not names_lake.search(label)) else zone_of(float(km[i]), bool(inside[i]), not_river.sub("", label), bool(names_lake.search(label)), float(r.get("coordinateUncertaintyInMeters") or 0) / 1000, only_country(r["datasetKey"], r["decimalLongitude"], r["decimalLatitude"]))
                at = z in ("lake", "shore", "label")
                if at and periods and period_of(r.get("year"), periods) != "after":
                    z, at = "before", False  # of the river that ran there, or undated
                zones[z] += 1
                if z in ("vague", "out", "before"):
                    continue
                s = held["species" if at else "elsewhere"].setdefault(r["sk"], {"k": r["sk"], "n": r["sp"], "fam": r.get("fam", r.get("family", "")), "iucn": r.get("iucn") or "NE", "map": map_id, "z": Counter(), "ys": [], "est": Counter(), "p": {}})
                s["z"][z] += 1
                if r.get("year"):
                    s["ys"].append(r["year"])
                if r.get("establishmentMeans"):
                    e = r["establishmentMeans"]
                    s["est"][str(e.get("concept", e) if isinstance(e, dict) else e).lower()] += 1
                if at and not blurred([s["n"]]):
                    p = (round(r["decimalLongitude"], 3), round(r["decimalLatitude"], 3))
                    if p not in index:
                        index[p] = len(points)
                        points.append(list(p))
                    s["p"][index[p]] = 1
            for part, kinds in (("species", ("lake", "shore", "label")), ("elsewhere", ("inflow", "catchment"))):
                for s in sorted(held[part].values(), key=lambda s: (-sum(s["z"].values()), s["n"])):
                    if part == "elsewhere" and s["k"] in held["species"]:
                        continue
                    row = {"k": s["k"], "n": s["n"], "fam": s["fam"], "iucn": s["iucn"], "map": map_id, "z": [s["z"][x] for x in kinds], "f": min(s["ys"], default=0), "l": max(s["ys"], default=0), "est": dict(s["est"]) or None,
                           "ev": evidence_of(None, s["z"]) if part == "species" else None, "p": list(s["p"]) or None}
                    doc[part].append({k: v for k, v in row.items() if v is not None})
            doc["points"] = [v for p in points for v in p]
            doc["added"] = {map_id: dict(zones)}
            print(l["id"], l["name"], dict(zones), [s["n"] for s in held["species"].values()], flush=True)
        file.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


HERE_ONLY = ("leaveDatasets", "label", "fishbase", "shore", "datasets", "fullList", "seasons", "above", "within", "recheck", "notRiver")  # for this script alone


def mark_others(doc: dict, others: list) -> None:
    """2027-01-01: lists of a lake's shrimps or crayfishes, by others than those who listed its fishes. They say what lives only in the lake,
    what is native to it and what lives in its rivers only, whatever the records look like. Every name must be in the lake's file."""
    by = {s["n"]: s for s in doc["species"]}
    for o in others:
        for st in ("endemic", "native", "introduced", "rivers"):
            for n in o.get(st, []):
                s = by[n]
                s["by"] = o["source"]
                if st == "rivers":
                    s.pop("st", None)
                    s["said"], s["ev"] = "a species of the rivers only", "uncertain"
                else:
                    s["st"], s["ev"] = st, "published"


def write_index(reg: dict) -> None:
    """lake-pages.json, the light list that /lakes, the main map and every lake's page read; and `about` in the file of each lake: its
    row of the registry with the sources it names."""
    lakes = []
    red = {s[0]: s[4] for g in json.loads((OUT / "genera.json").read_text("utf-8"))["genera"].values() for s in g.get("s", [])}  # as on the maps
    had = OUT / "lake-pages.json"  # the counts are the page's own: data-pipeline/lake_counts.mts, to be run after this
    counted = {x["id"]: x.get("counts") for x in json.loads(had.read_text("utf-8"))["lakes"]} if had.exists() else {}
    for l in reg["lakes"]:
        f = OUT / f"lake-{l['id']}.json"
        if not f.exists():
            continue
        d = json.loads(f.read_text("utf-8"))
        before = json.dumps(d)
        for s in d["species"] + d["elsewhere"]:  # 2027-01-01: a lake's first record of a species may come without its Red List code
            if s["iucn"] == "NE":
                s["iucn"] = red.get(s["k"]) or "NE"
        row = {k: v for k, v in l.items() if k not in HERE_ONLY and k != "area"}
        if l.get("list"):
            row["listSource"], row["listAbout"] = reg["lists"][l["list"]]["source"], reg["lists"][l["list"]]["about"]
        elif l.get("fishbase"):
            row["listSource"], row["listAbout"] = "fishbase", ""
        row["listFull"] = bool(l.get("fishbase") or l.get("list") and not reg["lists"][l["list"]].get("partial"))
        others = reg["lists"].get(l.get("list", ""), {}).get("others", [])
        if others:
            row["others"] = [{k: o[k] for k in ("what", "source", "about") if o.get(k)} for o in others]
            mark_others(d, others)
        text = json.dumps(row, ensure_ascii=False)
        about = {"lake": row, "sources": {k: v for k, v in reg["sources"].items() if f'"{k}"' in text or k == "gsw" and "seasons" in d}}
        if json.dumps({**d, "about": about}) != before:
            d["about"] = about
            f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        size = max(d["box"][2] - d["box"][0], d["box"][3] - d["box"][1])
        fact = {x["what"]: x for x in l["facts"]}
        lakes.append({**{k: l[k] for k in ("id", "name", "names", "type", "countries", "region", "catchment") if l.get(k)}, "class": {k: v["v"] for k, v in l["class"].items()},
                      "facts": [fact[k] for k in ("area", "maximum depth") if k in fact], "box": d["box"], "basins": d["basins"], "drawn": l["area"],  # km² in HydroLAKES, by which a click on the map knows the lake
                      "thumb": smaller(d["outline"], size / 60), "counts": counted.get(l["id"]) or {"species": 0, "endemic": 0, "more": 0, "threatened": 0, "data": "few"}})
    had.write_text(json.dumps({"schema": "basinmap-lake-pages/2", "groups": reg["groups"], "lakes": lakes}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def smaller(text: str, tol: float) -> str:
    """An outline for a small picture."""
    import shapely
    units, *rings = text.split(" ")
    u, out = int(units), []
    for s in rings:
        i = lat = lon = 0
        pts = []
        while i < len(s):
            got = []
            for _ in range(2):
                v = shift = 0
                while True:
                    b = ord(s[i]) - 63
                    i += 1
                    v |= (b & 0x1F) << shift
                    shift += 5
                    if b < 0x20:
                        break
                got.append(~(v >> 1) if v & 1 else v >> 1)
            lat, lon = lat + got[0], lon + got[1]
            pts.append((lon / u, lat / u))
        if len(pts) > 3:
            p = shapely.simplify(shapely.LinearRing(pts), tol)
            if shapely.Polygon(p).area > tol * tol * 4 or not out:
                out.append(list(p.coords))
    return encode(out, u)


if __name__ == "__main__":
    todo, *rest = sys.argv[1:]
    where, ids = (rest or [""])[0], rest[1:]
    if todo == "index":  # after a change of words or classes in the registry
        write_index(registry())
    elif todo == "add":
        add(Path(where), ids[0], ids[1:])
    elif todo == "shapes":
        shapes(Path(where), ids)
    else:
        {"records": records, "build": build}[todo](Path(where), ids)
