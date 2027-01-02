"""Records far from the rest of their species' records (2026-12-12).

An occasional GBIF record lies far outside everything else known for its species: an aquarium-bred
specimen georeferenced to the aquarium (a Lake Tanganyika killifish "bred at Dallas Aq."), a mislabelled
museum jar, swapped coordinates. Such a record puts the species on another continent's basin list.

A record of a species with at least ``MIN_RECORDS`` records is flagged when it is **isolated** (fewer than
``NEAR_MIN`` other records of the species between ``SAME_SPOT_KM`` and ``NEAR_KM`` away: duplicates at the
same spot, such as several lots of one aquarium batch, do not count as neighbours) and either
  * **far**: more than ``FACTOR`` times the species' typical distance (median distance of its records from
    their median position, at least ``FLOOR_KM``) from that median position, or
  * its locality text says it was bred or kept in captivity (aquarium, pet shop, "bred at"...).
A far record **comes back** when it lies within the species' usual reach of its other, unflagged records
(2026-12-25, ``_reach_km``): a fish that travels far, or one whose records mostly come from one well surveyed
river, was hidden along the rest of its own range (the dorado catfish Brachyplatystoma rousseauxii on the Beni
and the Ichilo). The reach is the typical distance over *places*, each counted once however many records it has.
Points a computer placed from a country's name (``guessed``) and captive animals do not come back.

It also comes back when the national checklist (GRIIS) has the species as introduced to the very country the record names
(2027-01-02, ``listed``): weather loaches in the United States and northern snakeheads in Virginia and Arkansas were hidden for
being far from eastern Asia. This opens one country for one species, and not for a point at the country's middle, which stands for
"somewhere there", nor for a captive animal or a point that lies in quite another country. A snakehead with the position of a museum
in a country without that listing stays flagged.

Records stated as introduced (establishmentMeans) are never flagged: someone vouched for them, and real
introduced populations come with many records, so isolation protects them too.

Flagged records are kept: the map hides them by default and can show them, basin lists mark species known
there only from such records, and the build summary counts them. A map definition can turn this off
(``flag_far_records: false``: the invasive watch list, where a lone record in a new river is the point).
"""
from __future__ import annotations

import json
import math
import re
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

MIN_RECORDS = 10
FACTOR = 10.0
FLOOR_KM = 50.0
NEAR_KM = 100.0
NEAR_MIN = 3
SAME_SPOT_KM = 1.0
CELL_DEG = 1.0
PLACE_DEG = 0.5         # records in one such cell count as one place
REACH_MIN_KM = 300.0    # a far record this close to the species' other records always comes back
REACH_MAX_KM = 1500.0   # and one further off than this never does
# "Mined from GenBank, NCBI" (Museum of Vertebrate Zoology): positions worked out from the text of the sequence's
# entry, which is often only a country, so many lie in the middle of one.
GUESSED_PLACES = {"040c5662-da76-4782-a48e-cdea1892d14c"}
EXEMPT = {"introduced", "naturalised", "invasive", "managed"}

FAR = 1      # tile value: far from the species' other records
CAPTIVE = 2  # tile value: isolated, and the locality says aquarium / captive bred
COUNTRY = 3  # tile value: the source knows only the country and gives its middle (guessed_places.json, 2026-12-31)
_MIDDLES = json.loads(Path(__file__).with_name("guessed_places.json").read_text(encoding="utf-8"))
_MIDDLE_AT = {(round(p[1], 2), round(p[2], 2)): (p[1], p[2]) for p in _MIDDLES["points"]}


def only_country(dataset: str, lon: float, lat: float) -> bool:
    """Is this record's place the middle of a country, for want of a better one? It then belongs to no basin."""
    if dataset != _MIDDLES["dataset"]:
        return False
    return any(abs(m[0] - lat) < 0.003 and abs(m[1] - lon) < 0.003 for dy in (-0.01, 0, 0.01) for dx in (-0.01, 0, 0.01)
               if (m := _MIDDLE_AT.get((round(lat + dy, 2), round(lon + dx, 2)))))

_CAPTIVE = re.compile(r"\b(aquari(um|a|en)|aq\.|captiv(e|ity)|pet ?(shop|store)|bred (at|in)|zoo(logical garden)?\b|"
                      r"laboratory stock|lab stock)", re.I)


def introduced_lists(lite: Optional[Path] = None) -> Dict[str, set]:
    """{species key: countries whose checklist has it as introduced, whole country}. From species-lite.json, which has GRIIS's codes:
    "US" and "US!" count; "?" (origin uncertain), "~" (also native there) and "@" (one part of the country only) do not."""
    path = lite or Path(__file__).resolve().parents[1] / "src" / "frontend" / "data" / "species-lite.json"
    rows = json.loads(path.read_text(encoding="utf-8"))["species"]
    return {k: lands for k, r in rows.items() if len(r) > 1 and r[1] and (lands := {c.rstrip("!") for c in r[1].split() if re.fullmatch(r"[A-Z]{2}!?", c)})}


_CENTERS: Dict[str, List[Tuple[float, float]]] = {}


def at_middle(cc: str, lon: float, lat: float) -> bool:
    """Is this the middle of a country, by its box or by its area? Then the source knew the country only."""
    if not _CENTERS:
        from place_audit import countries
        for code, rings in countries().items():
            xs, ys = [x for r in rings for x, _ in r], [y for r in rings for _, y in r]
            big = max(rings, key=lambda r: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))))
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(big, big[1:] + big[:1])) or 1.0
            mid = tuple(sum((a[i] + b[i]) * (a[0] * b[1] - b[0] * a[1]) for a, b in zip(big, big[1:] + big[:1])) / (3 * area) for i in (0, 1))
            _CENTERS[code] = [((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2), mid]
        for p in _MIDDLES["points"]:
            _CENTERS.setdefault("", []).append((p[2], p[1]))
    return any(_km(lon, lat, *c) < 20 for c in (*_CENTERS.get(cc, ()), *_CENTERS[""]))


def captive_text(locality: str) -> bool:
    """Does a locality say the animal was bred or kept in captivity?"""
    return bool(_CAPTIVE.search(locality or ""))


def _km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(a)))


def _median(v: List[float]) -> float:
    s = sorted(v)
    n = len(s)
    return s[n // 2] if n % 2 else (s[n // 2 - 1] + s[n // 2]) / 2


def _near_count(i: int, pts: List[Tuple[float, float]], grid: Dict[Tuple[int, int], List[int]], limit: int) -> int:
    """Other records more than SAME_SPOT_KM and at most NEAR_KM from record i (stops counting at ``limit``)."""
    lon, lat = pts[i]
    dlat = NEAR_KM / 111.0
    dlon = NEAR_KM / max(1.0, 111.0 * math.cos(math.radians(min(85.0, abs(lat)))))
    n = 0
    for cx in range(int(math.floor((lon - dlon) / CELL_DEG)), int(math.floor((lon + dlon) / CELL_DEG)) + 1):
        for cy in range(int(math.floor((lat - dlat) / CELL_DEG)), int(math.floor((lat + dlat) / CELL_DEG)) + 1):
            for j in grid.get((cx, cy), ()):
                if j != i and SAME_SPOT_KM < _km(lon, lat, pts[j][0], pts[j][1]) <= NEAR_KM:
                    n += 1
                    if n >= limit:
                        return n
    return n


def _reach_km(pts: List[Tuple[float, float]]) -> float:
    """How far a species' records usually lie from its middle, every place counted once (300 to 1,500 km)."""
    places: Dict[Tuple[int, int], Tuple[float, float]] = {}
    for lon, lat in pts:
        places.setdefault((int(math.floor(lon / PLACE_DEG)), int(math.floor(lat / PLACE_DEG))), (lon, lat))
    one = list(places.values())
    clon, clat = _median([p[0] for p in one]), _median([p[1] for p in one])
    return max(REACH_MIN_KM, min(REACH_MAX_KM, _median([_km(clon, clat, lon, lat) for lon, lat in one])))


def _within(lon: float, lat: float, others: Sequence[Tuple[float, float]], reach: float) -> bool:
    """Does any of ``others`` lie within ``reach`` km?"""
    dlat = reach / 111.0
    return any(abs(b - lat) <= dlat and _km(lon, lat, a, b) <= reach for a, b in others)


def flag_far(points: Sequence[Tuple[float, float, Dict[str, Any]]], captive: Sequence[bool],
             guessed: Optional[Sequence[bool]] = None, listed: Optional[Dict[str, set]] = None) -> Dict[int, int]:
    """{index into points: FAR or CAPTIVE} for flagged records. ``captive[i]``: locality says captive;
    ``guessed[i]``: the record's dataset works positions out from a text (GUESSED_PLACES), or its point lies far from the country
    it names; ``listed``: introduced_lists()."""
    by_species: Dict[Any, List[int]] = defaultdict(list)
    for i, (_, _, p) in enumerate(points):
        sk = p.get("speciesKey")
        if sk and str(p.get("establishmentMeans") or "").lower() not in EXEMPT:
            by_species[sk].append(i)
    out: Dict[int, int] = {}
    for idx in by_species.values():
        if len(idx) < MIN_RECORDS:
            continue
        pts = [(points[i][0], points[i][1]) for i in idx]
        clon, clat = _median([p[0] for p in pts]), _median([p[1] for p in pts])
        dist = [_km(clon, clat, lon, lat) for lon, lat in pts]
        limit_km = FACTOR * max(FLOOR_KM, _median(dist))
        candidates = [k for k in range(len(idx)) if dist[k] > limit_km or captive[idx[k]]]
        if not candidates:
            continue
        grid: Dict[Tuple[int, int], List[int]] = defaultdict(list)
        for k, (lon, lat) in enumerate(pts):
            grid[(int(math.floor(lon / CELL_DEG)), int(math.floor(lat / CELL_DEG)))].append(k)
        flagged = [k for k in candidates if _near_count(k, pts, grid, NEAR_MIN) < NEAR_MIN]
        if not flagged:
            continue
        reach = _reach_km(pts)
        left_out = set(flagged)
        others = list({pts[k] for k in range(len(pts)) if k not in left_out})
        in_reach: Dict[Tuple[float, float], bool] = {}  # many flagged records share a spot
        for k in flagged:
            if dist[k] <= limit_km:
                out[idx[k]] = CAPTIVE
                continue
            if not captive[idx[k]] and not (guessed and guessed[idx[k]]):
                if pts[k] not in in_reach:
                    in_reach[pts[k]] = _within(pts[k][0], pts[k][1], others, reach)
                if in_reach[pts[k]]:
                    continue
                p = points[idx[k]][2]
                if listed and p.get("cc") in listed.get(str(p.get("speciesKey")), ()) and not at_middle(p["cc"], *pts[k]):
                    continue
            out[idx[k]] = FAR
    return out


def bboxes_without(points: Sequence[Tuple[float, float, Dict[str, Any]]], flagged: Dict[int, int]) -> Dict[Any, List[float]]:
    """Each species' box [west, south, east, north] from its records that are not flagged, for the species whose
    records include flagged ones (2026-12-12: "Zoom to its records" and the species view centred between Gabon
    and four barcode samples placed at the centre of Germany)."""
    touched = {points[i][2].get("speciesKey") for i in flagged}
    out: Dict[Any, List[float]] = {}
    for i, (lon, lat, p) in enumerate(points):
        sk = p.get("speciesKey")
        if sk not in touched or i in flagged:
            continue
        b = out.get(sk)
        if b is None:
            out[sk] = [lon, lat, lon, lat]
        else:
            b[0], b[1], b[2], b[3] = min(b[0], lon), min(b[1], lat), max(b[2], lon), max(b[3], lat)
    return out



def drop_from_country_stats(stats: Dict[str, Dict[str, Any]], points: Sequence[Tuple[float, float, Dict[str, Any]]],
                            flagged: Dict[int, int]) -> int:
    """2026-12-13: take flagged records out of the country summary (countries.add_record's ``stats``), so a species'
    countries leave out a stray record far from its range, as its box does. The records stay in the release (shown
    with "Show far-off records"). Returns the number of records taken out."""
    n = 0
    for i in flagged:
        pr = points[i][2]
        cc = str(pr.get("cc") or "").upper()
        s = stats.get(cc)
        if not s:
            continue
        s["count"] = max(0, int(s.get("count", 0)) - 1)
        sk = pr.get("speciesKey")
        sp = (s.get("species") or {}).get(sk) if sk not in (None, "", 0) else None
        if sp is not None:
            sp["count"] = int(sp.get("count", 0)) - 1
            if sp["count"] <= 0:
                del s["species"][sk]
        elif s.get("no_species"):
            s["no_species"] -= 1
        if s["count"] <= 0:
            del stats[cc]
        n += 1
    return n
