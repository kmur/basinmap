"""Shore instead of basin for the fishes of one lake: how many records each stretch of shore has, for the main map.

Ken, 2027-01-01: "if a fish is exculusively a tanganyika lake fish, highlighting basins doesn't make as much sense as highlighting shorlines".
Run after lake_life.py build (any new lake, any new list) from the repository's folder:

    python3 data-pipeline/lake_shores.py [WORK [bl-0033 bl-0034 ...]]   (with numbers: only those lakes)

    python3 data-pipeline/lake_shores.py basins   (only the basins at each lake, without GBIF)

Which fishes (LAKE_ONLY below): those that a published list or the lake's page binds to the lake, and those of no list with at least half of
their records at it, unless their places show that they live in rivers or other waters nearby too. Places are counted, not records, since a
museum's rounded or central coordinate can hold many; farther than NEARBY_KM are released fishes and mistakes, which say nothing of it.

Needs no package. Reads src/frontend/data/lake-bl-*.json: a species counts as bound to the lake when a published list calls it endemic, or
when the lake's own page judges so from the records (`only`: 1). Which of its places lie in the lake or at its shore is taken from there too;
GBIF is asked only how many records each place has. Writes lake-fishes.json (species -> lake) and lake-shore-bl-NNNN.json.
WORK keeps GBIF's answers, so that a second run asks only for what is missing.
"""
from __future__ import annotations

import json
import math
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "src" / "frontend" / "data"
COL = "7ddf754f-d193-4cc9-b351-99906754a03b"
STRETCH_KM, BESIDE_KM, TOO_VAGUE_KM = 10, 2.0, 5.0  # as in lake_life.py RULES

# Places (cells of about 5 km) more than 15 km from the shore and within 300 km: [least number, least share of the places at the lake]
# from which a fish counts as one that lives elsewhere too. Listed fishes need more, since a list stands against them.
NEARBY_KM = (15, 300)
LAKE_ONLY = {"listed": (6, 0.8), "unlisted": (3, 0.2)}
MOST_ASKED = 10000  # records: GBIF takes very long for more (the bloater of the Great Lakes, which lives in several of them anyway)
WIDESPREAD = 8  # squares of half a degree anywhere else: a fish of no list that is in so many is no lake fish (the spoonhead sculpin, Superior and Canada's rivers)
RIVER_FISH = {"Chiloglanis kalambo"}  # listed for Lake Tanganyika by FishBase; 8 of its 9 records are from the Kalambo River above the falls

# Fishes of the open or the deep water: a shore would mislead, so the whole lake is shaded. By hand, each with a source that says so.
OPEN = {
    "bl-0001": [(["Stolothrissa", "Limnothrissa", "Lates"], "Ehrenfels and others 2023, PLoS ONE, doi 10.1371/journal.pone.0281828"),
                (["Bathybates", "Hemibates"], "Koblmüller and others 2019, Hydrobiologia 832: 93-103, doi 10.1007/s10750-018-3752-3")],
    "bl-0002": [(["Diplotaxodon", "Rhamphochromis", "Lethrinops gossei"], "Malinsky and others 2018, Nature Ecology & Evolution 2: 1940-1955, doi 10.1038/s41559-018-0717-x"),
                (["Engraulicypris"], "FAO S7047E, section 3.2, the pelagic fishery")],
    "bl-0007": [(["Comephorus", "Cottocomephorus"], "Sideleva and Kozlova 2010, Trudy Zoologicheskogo Instituta RAN 314: 433-447"),
                (["Abyssocottus korotneffi", "Cottinella"], "Jakubowski 1997, Journal of Morphology, among the deepest-living freshwater fishes")],
}


def decode(text: str) -> list:
    """minimap.ts decodeShape."""
    units, *rings = text.split(" ")
    out = []
    for s in rings:
        i, lat, lon, ring = 0, 0, 0, []
        while i < len(s):
            pair = []
            for _ in range(2):
                v = shift = 0
                while True:
                    b = ord(s[i]) - 63
                    i += 1
                    v |= (b & 0x1F) << shift
                    shift += 5
                    if b < 0x20:
                        break
                pair.append(~(v >> 1) if v & 1 else v >> 1)
            lat, lon = lat + pair[0], lon + pair[1]
            ring.append((lon / int(units), lat / int(units)))
        out.append(ring)
    return out


def encode(line: list, units: int) -> str:
    def one(v):
        v = ~(v << 1) if v < 0 else v << 1
        s = ""
        while v >= 0x20:
            s += chr((0x20 | (v & 0x1F)) + 63)
            v >>= 5
        return s + chr(v + 63)
    if len(line) == 2:  # minimap.ts reads no ring of two points
        line = [line[0], ((line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2), line[1]]
    text, a, b = "", 0, 0
    for lon, lat in line:
        y, x = round(lat * units), round(lon * units)
        text += one(y - a) + one(x - b)
        a, b = y, x
    return f"{units} {text}"


def km(p, q) -> float:
    return math.hypot((p[0] - q[0]) * 111.32 * math.cos(math.radians((p[1] + q[1]) / 2)), (p[1] - q[1]) * 110.57)


def cut(ring: list) -> list:
    """A shore in pieces of about 10 km, a small island or lake whole."""
    ring = ring if ring[0] == ring[-1] else [*ring, ring[0]]
    steps = [km(a, b) for a, b in zip(ring, ring[1:])]
    total = sum(steps)
    each = total / max(1, round(total / STRETCH_KM))
    out, here, run = [], [ring[0]], 0.0
    for a, b, d in zip(ring, ring[1:], steps):
        done = 0.0
        while d and run + d - done >= each - 1e-9 and len(out) < round(total / each) - 1:
            done += each - run
            p = (a[0] + (b[0] - a[0]) * done / d, a[1] + (b[1] - a[1]) * done / d)
            out.append([*here, p])
            here, run = [p], 0.0
        here.append(b)
        run += d - done
    return [*out, here]


def away(p, line: list) -> float:
    """km from a point to a line."""
    c = math.cos(math.radians(p[1]))
    best = 1e9
    for a, b in zip(line, line[1:]):
        ax, ay, bx, by = (a[0] - p[0]) * 111.32 * c, (a[1] - p[1]) * 110.57, (b[0] - p[0]) * 111.32 * c, (b[1] - p[1]) * 110.57
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) if dx or dy else 0.0
        best = min(best, math.hypot(ax + t * dx, ay + t * dy))
    return best


def places(key: str) -> list:
    """Every record of a species with coordinates: [lon, lat, stated error in km, records]."""
    out, at = {}, 0
    while True:
        url = f"https://api.gbif.org/v1/occurrence/search?taxonKey={key}&checklistKey={COL}&hasCoordinate=true&occurrenceStatus=PRESENT&limit=300&offset={at}"
        for i in range(9):
            try:
                doc = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "curl/8"}), timeout=60))
                break
            except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError):
                time.sleep(3 * (i + 1))
        else:
            raise SystemExit("GBIF did not answer")
        for r in doc["results"]:
            k = (round(r["decimalLongitude"], 3), round(r["decimalLatitude"], 3), round((r.get("coordinateUncertaintyInMeters") or 0) / 1000, 1))
            out[k] = out.get(k, 0) + 1
        at += 300
        if doc["endOfRecords"] or not doc["results"]:
            return [[*k, n] for k, n in out.items()]


def count(lines: list, spots: set, rows: list) -> tuple:
    """Records by stretch, out on the lake, and too vague for either. `spots`: the places the lake's page counts as in the lake."""
    shore, out, vague, seen, near = {}, 0, 0, set(), {}
    boxes = [(min(p[0] for p in l) - 0.03, min(p[1] for p in l) - 0.03, max(p[0] for p in l) + 0.03, max(p[1] for p in l) + 0.03) for l in lines]

    def stretch(p):
        if p not in near:
            d = min(((away(p, l), i) for i, (l, b) in enumerate(zip(lines, boxes)) if b[0] <= p[0] <= b[2] and b[1] <= p[1] <= b[3]), default=(99, -1))
            near[p] = d[1] if d[0] <= BESIDE_KM else -1
        return near[p]
    for lon, lat, error, n in rows:
        p = (lon, lat)
        if p not in spots:
            continue
        seen.add(p)
        if error > TOO_VAGUE_KM:
            vague += n
        elif stretch(p) >= 0:
            shore[stretch(p)] = shore.get(stretch(p), 0) + n
        else:
            out += n
    for p in spots - seen:  # records the lake's page knows by an older name
        i = stretch(p)
        if i >= 0:
            shore[i] = shore.get(i, 0) + 1
        else:
            out += 1
    return shore, out, vague


def out_there(shore: dict, off: int) -> bool:
    return off > sum(shore.values())


def elsewhere(lines: list, spots: set, others: set, rows: list) -> tuple:
    """Places at the lake, and places nearby that are in none of our lakes."""
    here, far = set(), set()
    for lon, lat, error, _ in rows:
        cell = (round(lon * 20), round(lat * 20))
        if (lon, lat) in spots:
            here.add(cell)
        elif error <= TOO_VAGUE_KM and (lon, lat) not in others and abs(lon - lines[0][0][0]) < 15 and abs(lat - lines[0][0][1]) < 15:
            if NEARBY_KM[0] < min(away((lon, lat), l) for l in lines) < NEARBY_KM[1]:
                far.add(cell)
    return len(here), len(far)


def too_far(here: int, far: int, kind: str) -> bool:
    least, share = LAKE_ONLY[kind]
    return far >= least and far >= share * here


def write_basins() -> None:
    """`basins` in each lake's file: the level 6 basins that hold some of its water or of the land within BESIDE_KM of it. The genus maps
    (treemap.ts) draw a lake fish at the shore in place of these, and in any other basin where it has records."""
    shapes = []
    for line in (DATA / "basin-shapes.txt").read_text(encoding="utf-8").splitlines():
        key, text = line.split("\t")
        pfaf, id_ = key.split(" ")
        if len(pfaf) == 6:
            rings = [r for r in decode(text) if len(r) > 2]
            xs, ys = [p[0] for r in rings for p in r], [p[1] for r in rings for p in r]
            if xs:
                shapes.append((id_, rings, min(xs), min(ys), max(xs), max(ys)))

    def inside(p, rings) -> bool:
        odd = False
        for r in rings:
            for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
                if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1:
                    odd = not odd
        return odd

    for f in sorted(DATA.glob("lake-shore-bl-*.json")):
        doc, spots = json.loads(f.read_text(encoding="utf-8")), []
        for lon, lat in [p for r in decode(doc["outline"]) for p in r]:
            dy = BESIDE_KM / 110.57
            dx = dy / math.cos(math.radians(lat))
            spots += [(lon + a * dx, lat + b * dy) for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]
        x1, y1, x2, y2 = min(p[0] for p in spots), min(p[1] for p in spots), max(p[0] for p in spots), max(p[1] for p in spots)
        near = [s for s in shapes if s[2] <= x2 and s[4] >= x1 and s[3] <= y2 and s[5] >= y1]
        doc["basins"] = [int(id_) for id_, rings, a, b, c, d in near if any(a <= p[0] <= c and b <= p[1] <= d and inside(p, rings) for p in spots)]
        f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(doc["id"], doc["name"], len(doc["basins"]), "basins")


def main(work: Path | None, only: list = ()) -> None:
    """`only`: lakes built anew. The files of the others stay, without the fishes that turn out to live in a new lake too."""
    cache = work / "lake-shore-places.json" if work else None
    known = json.loads(cache.read_text()) if cache and cache.exists() else {}
    docs = {f.stem[5:]: json.loads(f.read_text(encoding="utf-8")) for f in sorted(DATA.glob("lake-bl-*.json"))}
    bound = {id_: [s for s in d["species"] if s.get("st") == "endemic" or s.get("only")] for id_, d in docs.items()}
    home: dict = {}
    for id_, rows in bound.items():
        for s in rows:
            home.setdefault(s["k"], []).append(id_)
    listed = set(home)
    total = {s[0]: s[3] for g in json.loads((DATA / "genera.json").read_text(encoding="utf-8"))["genera"].values() for s in g.get("s", [])}
    for id_, d in docs.items():  # no list, but at least half of its records are here
        more = [s for s in d["species"] if s["k"] not in listed and s.get("st") != "introduced" and 0 < total.get(s["k"], 0) <= MOST_ASKED and sum(s["z"]) >= 0.5 * total[s["k"]]]
        bound[id_] += more
        for s in more:
            home.setdefault(s["k"], []).append(id_)
    everywhere = {p for d in docs.values() for p in zip(d["points"][::2], d["points"][1::2])}
    todo = [k for k, ids in home.items() if len(ids) == 1 and k not in known and (not only or ids[0] in only)]
    with ThreadPoolExecutor(2) as ex:
        for n, (k, got) in enumerate(zip(todo, ex.map(places, todo))):
            known[k] = got
            if cache and n % 50 == 49:
                cache.write_text(json.dumps(known))
                print(n + 1, "of", len(todo), flush=True)
    if cache:
        cache.write_text(json.dumps(known))
    fishes = {}
    words = {l["id"]: l["label"] for l in json.loads((Path(__file__).resolve().parent / "lake_registry.json").read_text(encoding="utf-8"))["lakes"]}
    pages = {l["id"]: l for l in json.loads((DATA / "lake-pages.json").read_text(encoding="utf-8"))["lakes"]}
    for id_, d in docs.items():
        rows = [s for s in bound[id_] if len(home[s["k"]]) == 1 and s["n"] not in RIVER_FISH]
        old = DATA / f"lake-shore-{id_}.json"
        if only and id_ not in only and rows and old.exists():
            doc, mine = json.loads(old.read_text(encoding="utf-8")), {s["k"] for s in rows}
            fishes.update({k: id_ for k in doc["species"] if k in mine})
            if set(doc["species"]) - mine:
                doc["species"] = {k: v for k, v in doc["species"].items() if k in mine}
                old.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
            continue
        if not rows:
            (DATA / f"lake-shore-{id_}.json").unlink(missing_ok=True)
            continue
        small = max(d["box"][2] - d["box"][0], d["box"][3] - d["box"][1]) <= 0.5
        lines = [l for t in d["shore"]["lines"] for l in decode(t)] if d.get("shore") else [l for r in decode(d["outline"]) for l in cut(r)]
        spots = list(zip(d["points"][::2], d["points"][1::2]))
        out, rivers = {}, []
        for s in rows:
            at = {tuple(spots[i]) for i in s.get("p", [])}
            here, far = elsewhere(lines, at, everywhere, known[s["k"]])
            wide = len({(round(lon * 2), round(lat * 2)) for lon, lat, error, _ in known[s["k"]] if (lon, lat) not in everywhere and error <= TOO_VAGUE_KM and (lon or lat) and min(away((lon, lat), l) for l in lines) > NEARBY_KM[0]}) >= WIDESPREAD
            if too_far(here, far, "listed") if s["k"] in listed else wide or too_far(here, far, "unlisted"):
                rivers.append(s["n"])
                continue
            shore, off, vague = count(lines, at, known[s["k"]])
            deep = next((why for names, why in OPEN.get(id_, []) for n in names if s["n"] == n or s["n"].split(" ")[0] == n), "")
            if not deep and s["k"] not in listed and out_there(shore, off):
                deep = "most of its records lie out on the water"
            out[s["k"]] = {k: v for k, v in {"shore": [[i, shore[i]] for i in sorted(shore)], "off": off, "vague": vague, "open": deep, "mostly": 0 if s.get("st") == "endemic" else 1, "seen": 1 if sum(s["z"]) >= 5 and not wide and not too_far(here, far, "unlisted") else 0}.items() if v or k == "shore"}
            fishes[s["k"]] = id_
        doc = {"schema": "basinmap-lake-shore/1", "id": id_, "name": pages[id_]["name"], "countries": pages[id_]["countries"], "label": words[id_], "made": date.today().isoformat(), "outline": d["outline"], "lines": [encode(l, 10000 if small else 1000) for l in lines], "species": out}
        (DATA / f"lake-shore-{id_}.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(id_, len(lines), "stretches,", len(out), "species,", sum(n for s in out.values() for _, n in s["shore"]), "records on shore,", sum(s.get("off", 0) for s in out.values()), "off it,", sum(s.get("vague", 0) for s in out.values()), "vague;", "in rivers too:", ", ".join(rivers) or "none")
    (DATA / "lake-fishes.json").write_text(json.dumps({"schema": "basinmap-lake-fishes/1", "species": dict(sorted(fishes.items()))}, separators=(",", ":")) + "\n", encoding="utf-8")
    write_basins()


if __name__ == "__main__":
    write_basins() if sys.argv[1:] == ["basins"] else main(Path(sys.argv[1]) if len(sys.argv) > 1 else None, sys.argv[2:])
