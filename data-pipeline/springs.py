#!/usr/bin/env python3
"""Thermal springs as a shared reference layer (2026-12-15).

Two sources, kept apart and credited apart:

* NOAA: "Thermal Springs List for the United States" (Berry, Grim and Ikelman 1980, NOAA Key to Geophysical
  Records Documentation 12), 1,661 springs with a listed water temperature of 20 degrees C or more. NOAA's
  NCEI decommissioned its copy on 2025-05-05; the table is kept at PANGAEA (doi:10.1594/PANGAEA.981233,
  CC BY 4.0). Temperatures are as listed in 1980.
* OSM: features tagged natural=hot_spring in OpenStreetMap, worldwide, via the Overpass API
  (c) OpenStreetMap contributors, ODbL 1.0. Temperatures only where a mapper added temperature=*.

Steps, run by the "Build thermal springs" workflow, not by map builds (one file for every map):

    python3 springs.py fetch-noaa --out noaa.tab
    python3 springs.py fetch-osm --out osm.json
    python3 springs.py build --noaa noaa.tab --osm osm.json --out springs.json \
        --hydrobasins 6:hybas_af_lev06_v1c.zip 6:hybas_na_lev06_v1c.zip ... 8:hybas_na_lev08_v1c.zip ...

springs.json (schema basinmap-springs/1):
    sources: {noaa: {...}, osm: {...}}   title, url, licence, note, retrieved
    springs: [[lon, lat, "noaa"|"osm", name, temp_c|null, id], ...]
    basins:  {"06": {HYBAS_ID: [spring index, ...]}, "08": {...}}

Labels stay factual: these are springs someone listed or mapped, with the temperature given. Nothing here says
a spring is a refuge for any fish.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))

SCHEMA = "basinmap-springs/1"
NOAA_URL = "https://doi.pangaea.de/10.1594/PANGAEA.981233?format=textfile"
OVERPASS_URL = "https://overpass-api.de/api/interpreter"
# 2026-12-15: the first staging run could not reach overpass-api.de from GitHub ("Network is unreachable"): the
# public mirrors are tried in turn, each first as usual, then over IPv4 only
OVERPASS_URLS = [OVERPASS_URL, "https://overpass.kumi.systems/api/interpreter",
                 "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]


def _ipv4_only():
    """A context in which new connections use IPv4 addresses only (some runners have no IPv6 route)."""
    import contextlib
    import socket

    @contextlib.contextmanager
    def ctx():
        orig = socket.getaddrinfo
        socket.getaddrinfo = lambda host, port, family=0, *a, **k: orig(host, port, socket.AF_INET, *a, **k)
        try:
            yield
        finally:
            socket.getaddrinfo = orig
    return ctx()


def fetch_overpass(get=None, urls: Sequence[str] = OVERPASS_URLS, log=print) -> bytes:
    """The Overpass answer from the first server that gives one."""
    get = get or (lambda u, d: _get(u, data=d, attempts=2, log=log))
    data = urllib.parse.urlencode({"data": OVERPASS_QUERY}).encode()
    last: Optional[Exception] = None
    for url in urls:
        for v4 in (False, True):
            try:
                if v4:
                    with _ipv4_only():
                        return get(url, data)
                return get(url, data)
            except Exception as e:  # noqa: BLE001 - try the next way
                last = e
                log(f"  {url}{' (IPv4)' if v4 else ''}: {e}")
    raise RuntimeError(f"no Overpass server answered: {last}")
OVERPASS_QUERY = '[out:json][timeout:600];nwr["natural"="hot_spring"];out center tags;'
USER_AGENT = "basinmap.org springs layer (https://basinmap.org)"

SOURCES = {
    "noaa": {
        "title": "Thermal Springs List for the United States (NOAA, Berry, Grim and Ikelman 1980)",
        "url": "https://doi.org/10.1594/PANGAEA.981233",
        "licence": "CC BY 4.0 (PANGAEA)",
        "note": "Springs listed at 20 °C or warmer; temperatures as listed in 1980.",
    },
    "usgs": {
        "title": "USGS spring sites with measured water temperature",
        "url": "https://waterdata.usgs.gov/",
        "licence": "Public domain (U.S. Geological Survey)",
        "note": "Every USGS spring site with a measured water temperature, cold and warm: the median of daily means where "
                "the spring has a temperature sensor, else of field samples.",
    },
    # 2026-12-16 (owner): state spring lists, any temperature: locations only, shown grey (no temperature given)
    "fl": {
        "title": "Florida Springs (Florida Geological Survey, Florida Department of Environmental Protection)",
        "url": "https://geodata.dep.state.fl.us/",
        "licence": "Public record of the State of Florida; credit the Florida Geological Survey (Florida DEP)",
        "note": "Spring vents and related features with their flow magnitude class; no water temperature.",
    },
    "tx": {
        "title": "Springs of Texas (U.S. Geological Survey and Texas Water Development Board, Open-File Report 03-315)",
        "url": "https://pubs.usgs.gov/of/2003/ofr03-315/",
        "licence": "Public domain (U.S. Geological Survey)",
        "note": "Springs with USGS site numbers, from Brune's surveys and USGS and TWDB records; locations only, no water "
                "temperature. Read from the copy Data Basin serves on ArcGIS.",
    },
    # 2026-12-17: state, tribal and other agencies' measurements, so listed springs get a temperature
    "wqp": {
        "title": "Spring water temperatures from the Water Quality Portal (state, tribal and other agencies)",
        "url": "https://www.waterqualitydata.us/",
        "licence": "Public data (Water Quality Portal: National Water Quality Monitoring Council, USGS, EPA); "
                   "credit the agency named with each spring",
        "note": "Field measurements at spring stations reported to EPA's WQX by agencies other than USGS: the median, "
                "given to a listed spring within 300 m or shown as its own spring.",
    },
    "osm": {
        "title": "Hot springs in OpenStreetMap (natural=hot_spring)",
        "url": "https://www.openstreetmap.org/copyright",
        "licence": "© OpenStreetMap contributors, ODbL 1.0",
        "note": "Mapped by volunteers; a temperature only where a mapper added one.",
    },
}


def _get(url: str, data: Optional[bytes] = None, opener=urllib.request.urlopen, attempts: int = 4,
         timeout: int = 900, log=print, headers: Optional[Dict[str, str]] = None) -> bytes:
    # a header given as None is left out (2026-12-16: USGS requests send Python's default User-Agent, as USGS advised)
    hdrs = {k: v for k, v in {"User-Agent": USER_AGENT, **(headers or {})}.items() if v is not None}
    req = urllib.request.Request(url, data=data, headers=hdrs)
    for i in range(attempts):
        try:
            with opener(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # network errors and HTTP 429/504 from Overpass
            # 2026-12-16: say why a server refused (USGS answers 403 with a reason: no key, invalid key, rate limit)
            why = ""
            if isinstance(e, urllib.error.HTTPError):
                try:
                    why = " " + e.read(400).decode("utf-8", "replace").replace("\n", " ").strip()
                except Exception:
                    why = ""
            if i == attempts - 1:
                log(f"  {url[:60]}: {e}{why}")
                raise
            log(f"  {url[:60]}: {e}{why}; retrying")
            time.sleep(30 * (i + 1))
    raise RuntimeError("unreachable")


# --- NOAA (PANGAEA tab-delimited text) -----------------------------------------------------------------

def _num(v: Any) -> Optional[float]:
    try:
        x = float(str(v).strip())
    except (TypeError, ValueError):
        return None
    return x if x == x else None


def parse_noaa(text: str) -> List[List[Any]]:
    """Rows [lon, lat, "noaa", name, temp_c, id] from a PANGAEA textfile (header comment, then a tab table)."""
    lines = text.splitlines()
    start = 0
    if lines and lines[0].startswith("/*"):
        for i, ln in enumerate(lines):
            if ln.strip().endswith("*/"):
                start = i + 1
                break
    if start >= len(lines):
        return []
    head = lines[start].split("\t")

    def col(pred) -> int:
        for i, h in enumerate(head):
            if pred(h.strip()):
                return i
        return -1

    c_lat = col(lambda h: h.startswith("Latitude"))
    c_lon = col(lambda h: h.startswith("Longitude"))
    c_name = col(lambda h: h == "Name" or h.startswith("Name "))
    c_state = col(lambda h: h == "State" or h.startswith("State "))
    c_temp = col(lambda h: h.startswith("Temp [") or h == "Temp")
    c_id = -1
    for i, h in enumerate(head):  # the NOAA number is the last of the three ID columns
        if h.strip().startswith("ID"):
            c_id = i
    if c_lat < 0 or c_lon < 0:
        raise ValueError("NOAA table: no Latitude/Longitude columns")
    out: List[List[Any]] = []
    for ln in lines[start + 1:]:
        if not ln.strip():
            continue
        f = ln.split("\t")
        get = lambda c: f[c].strip() if 0 <= c < len(f) else ""
        lat, lon = _num(get(c_lat)), _num(get(c_lon))
        if lat is None or lon is None or not (-90 <= lat <= 90 and -180 <= lon <= 180):
            continue
        name = get(c_name)
        if not name or name.upper() == "NA":
            name = ""
        state = get(c_state)
        t = _num(get(c_temp))
        sid = get(c_id) or f"{state}-{len(out) + 1}"
        label = name.title() if name.isupper() else name
        if state:
            label = f"{label}, {state}" if label else f"Unnamed spring, {state}"
        out.append([round(lon, 4), round(lat, 4), "noaa", label or "Unnamed spring",
                    round(t, 1) if t is not None else None, f"noaa:{sid}"])
    return out


# --- OSM (Overpass JSON) -------------------------------------------------------------------------------

def osm_temperature(v: Any) -> Optional[float]:
    """temperature=* as degrees C: '40', '40 °C', '104 °F' (converted); None when unreadable or implausible."""
    s = str(v or "").strip()
    m = re.match(r"^\s*(-?\d+(?:[.,]\d+)?)", s)
    if not m:
        return None
    x = float(m.group(1).replace(",", "."))
    if re.search(r"°?\s*F\b", s, re.I) and not re.search(r"°?\s*C\b", s):
        x = (x - 32) * 5 / 9
    return round(x, 1) if 0 <= x <= 110 else None


def parse_osm(doc: Dict[str, Any]) -> List[List[Any]]:
    out: List[List[Any]] = []
    for el in doc.get("elements", []) or []:
        if "lat" in el and "lon" in el:
            lat, lon = el["lat"], el["lon"]
        elif isinstance(el.get("center"), dict):
            lat, lon = el["center"].get("lat"), el["center"].get("lon")
        else:
            continue
        lat, lon = _num(lat), _num(lon)
        if lat is None or lon is None:
            continue
        tags = el.get("tags") or {}
        name = str(tags.get("name:en") or tags.get("name") or "").strip()[:120]
        out.append([round(lon, 4), round(lat, 4), "osm", name or "Unnamed hot spring",
                    osm_temperature(tags.get("temperature")), f"osm:{el.get('type', 'node')}/{el.get('id')}"])
    return out



# --- USGS spring sites with measured water temperature (2026-12-15) ----------------------------------------------
# Water Data APIs (api.waterdata.usgs.gov; the legacy NWIS services are being retired): spring monitoring locations
# (site_type_code SP), daily mean water temperature (parameter 00010, statistic 00003) where a spring has a sensor,
# else discrete field samples ("Temperature, water") from the samples-data API. An API key in USGS_API_KEY raises the
# rate limit; without one the fetch is slower but works.

USGS_OGC = "https://api.waterdata.usgs.gov/ogcapi/v0"
USGS_SAMPLES = "https://api.waterdata.usgs.gov/samples-data/results/narrow"
USGS_MIN_C: Optional[float] = None  # 2026-12-16 (owner): every spring with a measured temperature, cold ones too (was 18 °C)
USGS_DAILY_YEARS = 10
STATE_FIPS = ["01", "02", "04", "05", "06", "08", "09", "10", "11", "12", "13", "15", "16", "17", "18", "19", "20", "21",
              "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39",
              "40", "41", "42", "44", "45", "46", "47", "48", "49", "50", "51", "53", "54", "55", "56", "72", "78"]


# 2026-12-16: USGS's web filter answers 403 to custom User-Agents: from the owner's Mac curl's own got 200, while
# "basinmap.org springs layer (https://basinmap.org)" and "basinmap-springs/1.0" got 403. The USGS Water Data team
# (WDFN, reply to the owner 2026-12-16) advised sending the client's default User-Agent, or none, with the API key.
# So USGS requests send no User-Agent of our own: Python's urllib then sends its default.
USGS_USER_AGENT: Optional[str] = None


def _usgs_headers() -> Dict[str, str]:
    import os
    key = os.environ.get("USGS_API_KEY", "").strip()
    return {"User-Agent": USGS_USER_AGENT, **({"X-Api-Key": key} if key else {})}


def _ogc_pages(url: str, getter=None, log=print, max_pages: int = 200) -> Iterable[Dict[str, Any]]:
    """Every feature of an OGC API items query, following rel=next."""
    getter = getter or (lambda u: json.loads(_get(u, headers=_usgs_headers(), timeout=180, attempts=3)))  # 2026-12-16: was 300 s x 4
    n = 0
    while url and n < max_pages:
        doc = getter(url)
        for f in doc.get("features") or []:
            yield f
        url = next((l.get("href") for l in doc.get("links") or [] if l.get("rel") == "next"), "")
        n += 1


# Springs that USGS files as stream sites (a gauge at the spring's outflow): named springs, added by id.
EXTRA_SPRING_IDS = ["USGS-08170000"]  # San Marcos Springs at San Marcos, Texas


def spring_locations(getter=None, log=print) -> Dict[str, Dict[str, Any]]:
    """{monitoring_location_id: {name, lon, lat}} for every USGS spring site (and EXTRA_SPRING_IDS)."""
    out: Dict[str, Dict[str, Any]] = {}
    url = f"{USGS_OGC}/collections/monitoring-locations/items?site_type_code=SP&limit=10000&f=json" \
          "&properties=monitoring_location_name"
    extra = f"{USGS_OGC}/collections/monitoring-locations/items?id={','.join(EXTRA_SPRING_IDS)}&f=json" \
            "&properties=monitoring_location_name"
    for f in [*_ogc_pages(url, getter, log), *_ogc_pages(extra, getter, log)]:
        g = f.get("geometry") or {}
        c = g.get("coordinates") or []
        if len(c) < 2 or _num(c[0]) is None or _num(c[1]) is None:
            continue
        out[str(f.get("id"))] = {"name": str((f.get("properties") or {}).get("monitoring_location_name") or ""),
                                 "lon": float(c[0]), "lat": float(c[1])}
    return out


def temperature_series(springs: Dict[str, Any], getter=None, log=print) -> Dict[str, str]:
    """{monitoring_location_id: time_series_id} for springs with a daily mean water temperature series."""
    url = f"{USGS_OGC}/collections/time-series-metadata/items?parameter_code=00010&statistic_id=00003&limit=10000&f=json" \
          "&properties=monitoring_location_id"
    out: Dict[str, str] = {}
    for f in _ogc_pages(url, getter, log):
        mid = str((f.get("properties") or {}).get("monitoring_location_id") or "")
        if mid in springs and mid not in out:
            out[mid] = str(f.get("id"))
    return out


def summarise(values: Sequence[Tuple[str, float]]) -> Optional[Dict[str, Any]]:
    """Median, the coldest calendar month's mean, count and years of (YYYY-MM-DD, °C) values; None when empty."""
    vals = [(d, v) for d, v in values if d and v is not None and -5 <= v <= 110]
    if not vals:
        return None
    xs = sorted(v for _, v in vals)
    mid = len(xs) // 2
    median = xs[mid] if len(xs) % 2 else (xs[mid - 1] + xs[mid]) / 2
    by_month: Dict[int, List[float]] = {}
    for d, v in vals:
        try:
            by_month.setdefault(int(d[5:7]), []).append(v)
        except ValueError:
            continue
    cold = min(((sum(v) / len(v), m) for m, v in by_month.items()), default=(None, None))
    years = sorted(int(d[:4]) for d, _ in vals if d[:4].isdigit())
    return {"median": round(median, 1), "cold": round(cold[0], 1) if cold[0] is not None else None,
            "cold_month": cold[1], "n": len(vals), "from": years[0] if years else None, "to": years[-1] if years else None}


def daily_values(mid: str, getter=None, since_year: Optional[int] = None) -> List[Tuple[str, float]]:
    since = since_year or (dt.date.today().year - USGS_DAILY_YEARS)
    url = (f"{USGS_OGC}/collections/daily/items?monitoring_location_id={urllib.parse.quote(mid)}&parameter_code=00010"
           f"&statistic_id=00003&time={since}-01-01T00:00:00Z/..&limit=10000&f=json&properties=time,value")
    out = []
    for f in _ogc_pages(url, getter):
        p = f.get("properties") or {}
        v = _num(p.get("value"))
        if v is not None:
            out.append((str(p.get("time") or "")[:10], v))
    return out


def parse_samples_csv(text: str) -> Dict[str, List[Tuple[str, float]]]:
    """{monitoring_location_id: [(date, °C)]} from a samples-data narrow CSV (°F converted; other units skipped)."""
    import csv
    import io
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        return {}
    cols = list(rows[0].keys())
    pick = lambda *names: next((c for n in names for c in cols if c == n), next((c for n in names for c in cols if c.startswith(n)), None))
    c_id = pick("Location_Identifier", "MonitoringLocationIdentifier")
    c_date = pick("Activity_StartDate", "ActivityStartDate")
    c_val = next((c for c in cols if c == "Result_Measure"), None) or pick("ResultMeasureValue", "Result_Measure")
    c_unit = pick("Result_MeasureUnit", "ResultMeasure/MeasureUnitCode")
    if not (c_id and c_date and c_val):
        raise ValueError(f"samples CSV: unexpected columns {cols[:12]}")
    out: Dict[str, List[Tuple[str, float]]] = {}
    for r in rows:
        v = _num(r.get(c_val))
        if v is None:
            continue
        unit = (r.get(c_unit) or "deg C").lower() if c_unit else "deg c"
        if "f" in unit.replace("deg", "").strip() and "c" not in unit.replace("deg", "").strip():
            v = (v - 32) * 5 / 9
        elif "c" not in unit:
            continue
        out.setdefault(str(r.get(c_id) or ""), []).append((str(r.get(c_date) or "")[:10], round(v, 2)))
    return out


# 2026-12-17: Georgia, Illinois, Iowa, Kansas and Louisiana timed out as whole states (no answer in 3 minutes, twice);
# such a state is asked for again in these date ranges, each a smaller query
USGS_SAMPLE_WINDOWS = ((None, "1979-12-31"), ("1980-01-01", "1999-12-31"), ("2000-01-01", "2012-12-31"), ("2013-01-01", None))


def sample_temperatures(state: str, getter=None, log=print, wqp_getter=None) -> Dict[str, List[Tuple[str, float]]]:
    """USGS field measurements of spring water temperature in one state.
    2026-12-17: first from the Water Quality Portal's copy of USGS's data (provider NWIS: seconds a state, but nothing
    USGS added after 11 March 2024); only if that fails, from the USGS samples service (minutes a state, often timing
    out: after four runs 22 states done and 6 failed)."""
    wqp_getter = wqp_getter or (lambda u: _get(u, timeout=300, attempts=2).decode("utf-8", "replace"))
    try:
        q = urllib.parse.urlencode({"statecode": f"US:{state}", "siteType": "Spring", "characteristicName": "Temperature, water",
                                    "providers": "NWIS", "mimeType": "csv", "zip": "no", "sorted": "no",
                                    "dataProfile": "narrowResult"})
        return parse_samples_csv(wqp_getter(f"{WQP_RESULT}?{q}"))
    except Exception as e:
        log(f"  state {state}: Water Quality Portal copy failed ({e}); asking the USGS samples service")
    # 2026-12-16: 3 minutes per request (was 10 minutes with retries: slow states could use up the run)
    getter = getter or (lambda u: _get(u, headers=_usgs_headers(), timeout=180, attempts=1).decode("utf-8", "replace"))
    base = {"mimeType": "text/csv", "siteTypeCode": "SP", "stateFips": f"US:{state}",
            "characteristicUserSupplied": "Temperature, water"}
    try:
        return parse_samples_csv(getter(f"{USGS_SAMPLES}?{urllib.parse.urlencode(base)}"))
    except Exception as e:
        log(f"  state {state}: the whole state failed ({e}); asking by date range")
    out: Dict[str, List[Tuple[str, float]]] = {}
    for lo, hi in USGS_SAMPLE_WINDOWS:  # any failure here fails the state; the caller records it
        q = dict(base, **({"activityStartDateLower": lo} if lo else {}), **({"activityStartDateUpper": hi} if hi else {}))
        for mid, vals in parse_samples_csv(getter(f"{USGS_SAMPLES}?{urllib.parse.urlencode(q)}")).items():
            out.setdefault(mid, []).extend(vals)
    return out


def usgs_rows(doc: Dict[str, Any], min_c: Optional[float] = USGS_MIN_C) -> List[List[Any]]:
    """Rows [lon, lat, "usgs", name, median °C, id, {cold, cold_month, n, from, to, how}]: every spring with a measured
    temperature, or only those at min_c or warmer when given."""
    out = []
    for s in doc.get("sites") or []:
        if s.get("median") is None or (min_c is not None and s["median"] < min_c):
            continue
        name = re.sub(r"\bSpgs?\b", "Springs", str(s.get("name") or "")).strip() or "USGS spring site"
        extra = {k: s.get(k) for k in ("cold", "cold_month", "n", "from", "to", "how")}
        out.append([round(s["lon"], 4), round(s["lat"], 4), "usgs", name, s["median"], f"usgs:{s['id']}", extra])
    return out


USGS_BUDGET_S = 40 * 60  # 2026-12-16: a run that took over 2 hours was cancelled with nothing kept (2026-12-17: 40 min, room for WQP)


def fetch_usgs(log=print, getter_json=None, getter_text=None, states: Sequence[str] = STATE_FIPS, getter_wqp=None,
               budget_s: float = USGS_BUDGET_S, clock=time.monotonic,
               previous: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Spring sites, then daily temperatures where a spring has a sensor, then field samples state by state.
    Stops starting new requests once budget_s has passed and returns what it has ("complete": false).
    2026-12-17: previous is the last run's output. Its sites are kept, states it never reached go first and then those
    fetched longest ago, so runs that each stop at the time budget between them cover every state."""
    t0 = clock()
    over = lambda: clock() - t0 > budget_s
    budget_hit = False
    prev = previous if isinstance(previous, dict) else {}
    done: Dict[str, str] = {k: str(v) for k, v in (prev.get("states") or {}).items() if k in states}
    sites: Dict[str, Dict[str, Any]] = {str(x["id"]): x for x in prev.get("sites") or [] if isinstance(x, dict) and x.get("id")}
    failed: Dict[str, str] = {k: str(v) for k, v in (prev.get("failed") or {}).items() if k in states and k not in done}
    if prev:
        log(f"USGS: {len(sites)} springs and {len(done)} of {len(states)} states kept from the previous run")
    springs = spring_locations(getter_json, log)
    log(f"USGS: {len(springs)} spring sites ({clock() - t0:.0f} s)")
    series = temperature_series(springs, getter_json, log)
    log(f"USGS: {len(series)} springs with daily water temperature ({clock() - t0:.0f} s)")
    daily: set = set()
    for i, mid in enumerate(sorted(series)):
        if over():
            log(f"USGS: time budget used after {i} of {len(series)} springs with daily values; stopping")
            budget_hit = True
            break
        if i and i % 25 == 0:
            log(f"  daily values: {i} of {len(series)} springs ({clock() - t0:.0f} s)")
        try:
            summ = summarise(daily_values(mid, getter_json))
        except Exception as e:
            log(f"  {mid}: daily values failed ({e}); skipped")
            continue
        if summ:
            sites[mid] = dict(springs[mid], id=mid, how="daily", **summ)
            daily.add(mid)
    today = dt.date.today().isoformat()
    # never tried, then states whose request failed before (2026-12-17: retried first, five failing states used up
    # each run's budget at 6 minutes each), then those fetched longest ago
    order = sorted(states, key=lambda st: (1 if st in done else 0, 1 if st in failed else 0, done.get(st, ""),
                                           failed.get(st, ""), list(states).index(st)))
    for st in order:
        if budget_hit or over():
            if not budget_hit:
                log(f"USGS: time budget used before state {st}; stopping")
            budget_hit = True
            break
        try:
            got = sample_temperatures(st, getter_text, log=log, wqp_getter=getter_wqp)
        except Exception as e:
            log(f"  state {st}: samples failed ({e}); skipped ({clock() - t0:.0f} s)")
            failed[st] = today
            continue
        failed.pop(st, None)
        added = 0
        for mid, vals in got.items():
            if mid in daily or mid not in springs:
                continue
            summ = summarise(vals)
            if summ:
                sites[mid] = dict(springs[mid], id=mid, how="samples", **summ)
                added += 1
        done[st] = today
        log(f"  state {st}: {added} springs with field samples ({clock() - t0:.0f} s)")
    complete = not budget_hit and all(st in done for st in states)
    log(f"USGS: {len(sites)} springs with a measured temperature; {len(done)} of {len(states)} states fetched"
        f"{'' if complete else ' (incomplete: the next run carries on)'}")
    return {"schema": "basinmap-usgs-springs/1", "fetched": today, "spring_sites": len(springs),
            "complete": complete, "states": dict(sorted(done.items())), "failed": dict(sorted(failed.items())),
            "sites": sorted(sites.values(), key=lambda s: s["id"])}

# --- Water Quality Portal (2026-12-17) ------------------------------------------------------------------------
# Spring stations with water temperature that state, tribal and other agencies report to EPA's WQX (provider STORET;
# USGS's own are fetched above). Florida's DEP, water management districts and counties measure most Florida springs.

WQP_STATION = "https://www.waterqualitydata.us/data/Station/search"
WQP_RESULT = "https://www.waterqualitydata.us/data/Result/search"
WQP_NEAR_M = 300  # a listed spring this close to a measured station takes its temperature
WQP_BUDGET_S = 25 * 60
WQP_FIRST = ["12", "48"]  # Florida and Texas first: their spring lists have no temperatures


def _wqp_query(state: str, **extra: str) -> str:
    return urllib.parse.urlencode({"statecode": f"US:{state}", "siteType": "Spring", "characteristicName": "Temperature, water",
                                   "providers": "STORET", "mimeType": "csv", "zip": "no", "sorted": "no", **extra})


def parse_wqp_stations(text: str) -> Dict[str, Dict[str, Any]]:
    """{MonitoringLocationIdentifier: {name, org, lon, lat}} from a WQP Station CSV."""
    import csv
    import io
    out: Dict[str, Dict[str, Any]] = {}
    for r in csv.DictReader(io.StringIO(text)):
        mid = str(r.get("MonitoringLocationIdentifier") or "").strip()
        lat, lon = _num(r.get("LatitudeMeasure")), _num(r.get("LongitudeMeasure"))
        if not mid or lat is None or lon is None or not (-90 <= lat <= 90 and -180 <= lon <= 180) or (lat == 0 and lon == 0):
            continue
        out[mid] = {"name": " ".join(str(r.get("MonitoringLocationName") or "").split()) or "Spring station",
                    "org": " ".join(str(r.get("OrganizationFormalName") or r.get("OrganizationIdentifier") or "").split()),
                    "lon": lon, "lat": lat}
    return out


def wqp_state(state: str, getter=None) -> Tuple[Dict[str, Dict[str, Any]], Dict[str, List[Tuple[str, float]]]]:
    getter = getter or (lambda u: _get(u, timeout=600, attempts=2).decode("utf-8", "replace"))
    stations = parse_wqp_stations(getter(f"{WQP_STATION}?{_wqp_query(state)}"))
    if not stations:
        return {}, {}
    return stations, parse_samples_csv(getter(f"{WQP_RESULT}?{_wqp_query(state, dataProfile='narrowResult')}"))


def fetch_wqp(log=print, getter=None, states: Sequence[str] = tuple(WQP_FIRST + [s for s in STATE_FIPS if s not in WQP_FIRST]),
              budget_s: float = WQP_BUDGET_S, clock=time.monotonic, previous: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Measured spring stations, state by state, carrying on from the previous run like fetch_usgs."""
    t0 = clock()
    prev = previous if isinstance(previous, dict) else {}
    done: Dict[str, str] = {k: str(v) for k, v in (prev.get("states") or {}).items() if k in states}
    sites: Dict[str, Dict[str, Any]] = {str(x["id"]): x for x in prev.get("sites") or [] if isinstance(x, dict) and x.get("id")}
    today = dt.date.today().isoformat()
    budget_hit = False
    for st in sorted(states, key=lambda st: (done.get(st, ""), list(states).index(st))):
        if clock() - t0 > budget_s:
            log(f"WQP: time budget used before state {st}; stopping")
            budget_hit = True
            break
        try:
            stations, vals = wqp_state(st, getter)
        except Exception as e:
            log(f"  state {st}: Water Quality Portal failed ({e}); skipped ({clock() - t0:.0f} s)")
            continue
        added = 0
        for mid, info in stations.items():
            summ = summarise(vals.get(mid) or [])
            if summ:
                sites[mid] = dict(info, id=mid, state=st, **summ)
                added += 1
        done[st] = today
        log(f"  state {st}: {added} measured spring stations ({clock() - t0:.0f} s)")
    complete = not budget_hit and all(st in done for st in states)
    log(f"WQP: {len(sites)} spring stations with a measured temperature; {len(done)} of {len(states)} states fetched"
        f"{'' if complete else ' (incomplete: the next run carries on)'}")
    return {"schema": "basinmap-wqp-springs/1", "fetched": today, "complete": complete, "states": dict(sorted(done.items())),
            "sites": sorted(sites.values(), key=lambda s: s["id"])}


def wqp_rows(doc: Dict[str, Any]) -> List[List[Any]]:
    """Rows [lon, lat, "wqp", name, median °C, id, {cold, cold_month, n, from, to, how, org}]."""
    out = []
    for s in doc.get("sites") or []:
        if s.get("median") is None:
            continue
        extra = {k: s.get(k) for k in ("cold", "cold_month", "n", "from", "to")}
        extra.update(how="samples", org=s.get("org") or None)
        out.append([round(s["lon"], 5), round(s["lat"], 5), "wqp", str(s.get("name") or "Spring station"), s["median"],
                    f"wqp:{s['id']}", extra])
    return out


def _metres(a: Sequence[Any], b: Sequence[Any]) -> float:
    return math.hypot((a[0] - b[0]) * 111320 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 110574)


def one_per_place(rows: List[List[Any]], metres: float = 150.0) -> List[List[Any]]:
    """Of stations within `metres` of each other (a spring boil and points along its run), the most measured one."""
    cell = 0.01
    grid: Dict[Tuple[int, int], List[List[Any]]] = {}
    out = []
    for r in sorted(rows, key=lambda r: -int((r[6] or {}).get("n") or 0)):
        cx, cy = int(r[0] // cell), int(r[1] // cell)
        if any(_metres(r, k) <= metres for dx in (-1, 0, 1) for dy in (-1, 0, 1) for k in grid.get((cx + dx, cy + dy), ())):
            continue
        grid.setdefault((cx, cy), []).append(r)
        out.append(r)
    return out


def give_temperatures(listed: List[List[Any]], measured: List[List[Any]], metres: float = WQP_NEAR_M) -> List[List[Any]]:
    """A listed spring with no temperature takes the nearest measured station's within `metres` (extra["t"] says whose);
    returns the stations no listed spring took, to be shown as springs of their own."""
    cell = 0.01
    grid: Dict[Tuple[int, int], List[int]] = {}
    for i, m in enumerate(measured):
        grid.setdefault((int(m[0] // cell), int(m[1] // cell)), []).append(i)
    used = set()
    for r in listed:
        if r[4] is not None:
            continue
        cx, cy = int(r[0] // cell), int(r[1] // cell)
        near = [(_metres(r, measured[i]), i) for dx in (-1, 0, 1) for dy in (-1, 0, 1) for i in grid.get((cx + dx, cy + dy), ())]
        near = [x for x in near if x[0] <= metres]
        if not near:
            continue
        d, i = min(near)
        m = measured[i]
        used.add(i)
        r[4] = m[4]
        if len(r) < 7 or not isinstance(r[6], dict):
            r[6:] = [{}]
        r[6]["t"] = dict({k: m[6].get(k) for k in ("cold", "cold_month", "n", "from", "to", "org")}, station=m[3], id=m[5][4:], m=round(d))
    return [m for i, m in enumerate(measured) if i not in used]


# --- basins --------------------------------------------------------------------------------------------

# --- State spring lists, any temperature (2026-12-16) ------------------------------------------------------------
# Florida: the Florida Geological Survey's springs layer (about 1,100 vents, karst windows and related features), one
# request. Texas: the USGS and TWDB springs database (OFR 03-315), one row per flow measurement in the copy Data Basin
# serves, so distinct sites are asked for (about 1,900). Neither gives a water temperature.

FL_SPRINGS = "https://ca.dep.state.fl.us/arcgis/rest/services/OpenData/SPRINGS/MapServer/1/query"
TX_SPRINGS = "https://services1.arcgis.com/lDFzr3JyGEn5Eymu/ArcGIS/rest/services/Springs_of_Texas/FeatureServer/0/query"
NEAR_DUPLICATE_M = 150  # a state-list spring this close to a NOAA or USGS spring is the same spring: left out
FL_MAGNITUDE = {"1": "over 2.8 m³/s", "2": "0.28–2.8 m³/s", "3": "28–280 L/s", "4": "6.3–28 L/s", "5": "0.63–6.3 L/s",
                "6": "63–630 mL/s", "7": "8–63 mL/s", "8": "under 8 mL/s"}


def arcgis_rows(url: str, fields: str, getter=None, distinct: bool = False, page: int = 1000,
                log=print) -> List[Dict[str, Any]]:
    """Attribute dicts from an ArcGIS REST layer query, page by page (no geometry; the lists carry lat/lon fields)."""
    getter = getter or (lambda u: json.loads(_get(u, timeout=300)))
    out: List[Dict[str, Any]] = []
    offset = 0
    while True:
        q = urllib.parse.urlencode({"where": "1=1", "outFields": fields, "returnGeometry": "false", "f": "json",
                                    "orderByFields": fields.split(",")[0], "resultOffset": offset,
                                    "resultRecordCount": page, **({"returnDistinctValues": "true"} if distinct else {})})
        doc = getter(f"{url}?{q}")
        if "error" in doc:
            raise RuntimeError(f"{url}: {doc['error']}")
        feats = [f.get("attributes") or {} for f in doc.get("features") or []]
        out.extend(feats)
        if not feats or not doc.get("exceededTransferLimit"):
            return out
        offset += len(feats)
        if offset > 100000:
            log(f"  {url}: stopped after {offset} rows")
            return out


def _title(name: str) -> str:
    t = " ".join(str(name or "").split()).title()
    return re.sub(r"'S\b", "'s", t)


def parse_fl(attrs: Iterable[Dict[str, Any]]) -> List[List[Any]]:
    out = []
    for a in attrs:
        lat, lon = _num(a.get("LAT_DD")), _num(a.get("LON_DD"))
        if lat is None or lon is None or not (24 < lat < 31.5 and -88 < lon < -79.5):
            continue
        mag = str(a.get("MAGNITUDE") or "").strip()
        extra = {"county": str(a.get("COUNTY") or "").strip() or None, "magnitude": mag if mag in FL_MAGNITUDE else None}
        out.append([round(lon, 5), round(lat, 5), "fl", _title(a.get("SPRING_NAME") or a.get("STATION_NAME")) or "Spring",
                    None, f"fl:{a.get('OBJECTID')}", extra])
    return out


def parse_tx(attrs: Iterable[Dict[str, Any]]) -> List[List[Any]]:
    out, seen = [], set()
    for a in attrs:
        lat, lon = _num(a.get("dec_lat_va")), _num(a.get("dec_long_va"))
        site = str(a.get("site_no") or "").strip()
        key = site or f"{lat},{lon}"
        if lat is None or lon is None or key in seen or not (25 < lat < 37 and -107 < lon < -93):
            continue
        seen.add(key)
        name = " ".join(str(a.get("spring_nm") or "").split()) or "Unnamed spring"
        out.append([round(lon, 5), round(lat, 5), "tx", name, None, f"tx:{key}", {"site": site or None}])
    return out


def drop_near(rows: List[List[Any]], keep: Sequence[Sequence[Any]], metres: float = NEAR_DUPLICATE_M) -> List[List[Any]]:
    """rows without those within `metres` of a spring in `keep` (a state list repeating a NOAA or USGS spring)."""
    cell = 0.01
    grid: Dict[Tuple[int, int], List[Tuple[float, float]]] = {}
    for r in keep:
        grid.setdefault((int(r[0] // cell), int(r[1] // cell)), []).append((r[0], r[1]))
    out = []
    for r in rows:
        cx, cy = int(r[0] // cell), int(r[1] // cell)
        near = False
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for x, y in grid.get((cx + dx, cy + dy), ()):
                    dlon = (r[0] - x) * 111320 * math.cos(math.radians(r[1]))
                    if math.hypot(dlon, (r[1] - y) * 110574) <= metres:
                        near = True
                        break
        if not near:
            out.append(r)
    return out


def assign_basins(springs: Sequence[Sequence[Any]], paths_by_level: Dict[int, List[Path]],
                  loader=None, log=print) -> Dict[str, Dict[str, List[int]]]:
    """{"06": {hybas_id: [spring index]}} region by region (one region's polygons in memory at a time)."""
    from hydrobasins import BasinIndex  # noqa: E402
    if loader is None:
        from basin_levels import load_level
        loader = lambda p, lvl: load_level([p], lvl)
    out: Dict[str, Dict[str, List[int]]] = {}
    for level, paths in sorted(paths_by_level.items()):
        key = f"{level:02d}"
        found: Dict[str, List[int]] = {}
        todo = set(range(len(springs)))
        for p in paths:
            if not todo:
                break
            feats = loader(p, level)
            idx = BasinIndex(feats)
            for i in sorted(todo):
                hit = idx.lookup(float(springs[i][0]), float(springs[i][1]))
                if hit is not None:
                    found.setdefault(str(feats[hit]["properties"]["hybas_id"]), []).append(i)
                    todo.discard(i)
            log(f"  level {key} {Path(p).name}: {len(springs) - len(todo)} springs placed so far")
            del feats, idx
        out[key] = found
    return out


def build_doc(noaa: List[List[Any]], osm: List[List[Any]], basins: Dict[str, Dict[str, List[int]]],
              retrieved: str, usgs: Optional[List[List[Any]]] = None,
              states: Optional[Dict[str, List[List[Any]]]] = None,
              retrieved_by: Optional[Dict[str, str]] = None) -> Dict[str, Any]:
    """Springs in the order noaa, usgs, state lists (fl, tx), wqp, osm; a source is listed only when it was fetched.
    retrieved_by: a source's own date when its rows were kept from the previous file (its download failed)."""
    states = states or {}
    lists = {"noaa": noaa, "osm": osm, "usgs": usgs or [], "wqp": [], **states}
    have = {"noaa", "osm"} | ({"usgs"} if usgs else set()) | {k for k, v in states.items() if v}
    # 2026-12-17: WQP is credited when it gave a listed spring its temperature, even with no station of its own left
    gave = sum(1 for k in ("fl", "tx") for r in states.get(k) or [] if len(r) > 6 and isinstance(r[6], dict) and r[6].get("t"))
    gave += sum(1 for r in osm if len(r) > 6 and isinstance(r[6], dict) and r[6].get("t"))
    if gave:
        have.add("wqp")
    when = retrieved_by or {}
    sources = {k: dict(v, retrieved=when.get(k, retrieved), count=len(lists[k])) for k, v in SOURCES.items() if k in have}
    if "wqp" in sources:
        sources["wqp"]["gave"] = gave  # listed springs that took a WQP temperature
    springs = noaa + (usgs or []) + [r for k in ("fl", "tx", "wqp") for r in states.get(k) or []] + osm
    return {"schema": SCHEMA, "generated": retrieved, "sources": sources, "springs": springs, "basins": basins}


def _level_paths(specs: Iterable[str]) -> Dict[int, List[Path]]:
    out: Dict[int, List[Path]] = {}
    for s in specs:
        lvl, _, path = s.partition(":")
        if not lvl.isdigit() or not path:
            raise SystemExit(f"--hydrobasins wants LEVEL:PATH, got {s!r}")
        out.setdefault(int(lvl), []).append(Path(path))
    return out


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("fetch-noaa"); s.add_argument("--out", type=Path, required=True)
    s = sub.add_parser("fetch-osm"); s.add_argument("--out", type=Path, required=True)
    s = sub.add_parser("fetch-usgs"); s.add_argument("--out", type=Path, required=True)
    s.add_argument("--previous", type=Path, default=None, help="the last run's fetch-usgs output: carry on from it")
    s = sub.add_parser("fetch-wqp"); s.add_argument("--out", type=Path, required=True)  # 2026-12-17
    s.add_argument("--previous", type=Path, default=None, help="the last run's fetch-wqp output: carry on from it")
    s = sub.add_parser("fetch-fl"); s.add_argument("--out", type=Path, required=True)  # 2026-12-16
    s = sub.add_parser("fetch-tx"); s.add_argument("--out", type=Path, required=True)
    s = sub.add_parser("build")
    s.add_argument("--noaa", type=Path, required=True)
    s.add_argument("--osm", type=Path, required=True)
    s.add_argument("--usgs", type=Path, default=None, help="fetch-usgs output (optional)")
    s.add_argument("--fl", type=Path, default=None, help="fetch-fl output (optional)")
    s.add_argument("--tx", type=Path, default=None, help="fetch-tx output (optional)")
    s.add_argument("--wqp", type=Path, default=None, help="fetch-wqp output (optional)")
    s.add_argument("--previous", type=Path, default=None,
                   help="the springs.json now published: a source whose download failed keeps its rows from it")
    s.add_argument("--hydrobasins", nargs="*", default=[], help="LEVEL:path to a hybas_*_levNN_v1c.zip")
    s.add_argument("--out", type=Path, required=True)
    a = ap.parse_args(argv)

    if a.cmd == "fetch-noaa":
        body = _get(NOAA_URL)
        rows = parse_noaa(body.decode("utf-8", "replace"))
        if len(rows) < 1000:
            raise SystemExit(f"NOAA table: only {len(rows)} springs read; expected about 1,661")
        a.out.write_bytes(body)
        print(f"NOAA: {len(rows)} springs")
        return 0
    if a.cmd == "fetch-osm":
        body = fetch_overpass()
        rows = parse_osm(json.loads(body))
        if len(rows) < 500:
            raise SystemExit(f"OSM: only {len(rows)} hot springs; the Overpass answer looks incomplete")
        a.out.write_bytes(body)
        print(f"OSM: {len(rows)} hot springs")
        return 0
    previous = None
    if a.cmd in ("fetch-usgs", "fetch-wqp") and a.previous and a.previous.exists():  # 2026-12-17: carry on from the last run
        try:
            previous = json.loads(a.previous.read_text(encoding="utf-8"))
        except ValueError:
            print(f"::warning::{a.cmd}: the previous fetch file is not JSON; starting afresh")
    if a.cmd == "fetch-wqp":
        doc = fetch_wqp(previous=previous)
        if not doc["sites"]:
            raise SystemExit("WQP: no spring station with a water temperature came back; the service may have changed")
        a.out.write_text(json.dumps(doc), encoding="utf-8")
        return 0
    if a.cmd == "fetch-usgs":
        doc = fetch_usgs(previous=previous)
        if not doc["sites"]:
            raise SystemExit("USGS: no spring with a water temperature came back; the service may have changed")
        a.out.write_text(json.dumps(doc), encoding="utf-8")
        warm = usgs_rows(doc, 18.0)
        print(f"USGS: {len(doc['sites'])} springs with a measured temperature, {len(warm)} of them at 18 °C or warmer")
        return 0
    if a.cmd in ("fetch-fl", "fetch-tx"):
        if a.cmd == "fetch-fl":
            attrs = arcgis_rows(FL_SPRINGS, "OBJECTID,SPRING_NAME,STATION_NAME,COUNTY,MAGNITUDE,LAT_DD,LON_DD")
            rows, least = parse_fl(attrs), 800
        else:
            attrs = arcgis_rows(TX_SPRINGS, "site_no,spring_nm,dec_lat_va,dec_long_va", distinct=True)
            rows, least = parse_tx(attrs), 1200
        if len(rows) < least:
            raise SystemExit(f"{a.cmd}: only {len(rows)} springs read; expected more than {least}")
        a.out.write_text(json.dumps(attrs), encoding="utf-8")
        print(f"{a.cmd[6:].upper()}: {len(rows)} springs")
        return 0
    noaa = parse_noaa(a.noaa.read_text(encoding="utf-8", errors="replace"))
    # 2026-12-16: a source whose download failed this time keeps its rows (and their date) from the file now published;
    # before, the layer was rebuilt without it (a run with Overpass down lost all 7,467 OpenStreetMap hot springs)
    prev: Dict[str, Any] = {}
    if a.previous and a.previous.exists() and a.previous.stat().st_size:
        try:
            prev = json.loads(a.previous.read_text(encoding="utf-8"))
        except ValueError:
            print("::warning::the published springs file could not be read; nothing is kept from it")
    kept: Dict[str, str] = {}

    def previous_rows(src: str) -> List[List[Any]]:
        rows = [r for r in prev.get("springs") or [] if isinstance(r, list) and len(r) > 2 and r[2] == src]
        if rows:
            kept[src] = str((prev.get("sources") or {}).get(src, {}).get("retrieved") or prev.get("generated") or "")
            print(f"::warning::{src}: download failed; kept {len(rows)} springs from the published file ({kept[src]})")
        else:
            print(f"::warning::{src}: download failed and the published file has none; the layer is built without them")
        return rows

    osm = parse_osm(json.loads(a.osm.read_text(encoding="utf-8"))) if a.osm.exists() else previous_rows("osm")
    usgs = usgs_rows(json.loads(a.usgs.read_text(encoding="utf-8"))) if a.usgs and a.usgs.exists() else (previous_rows("usgs") or None)
    states: Dict[str, List[List[Any]]] = {}
    for key, path, parse in (("fl", a.fl, parse_fl), ("tx", a.tx, parse_tx)):
        if path and path.exists():  # 2026-12-16: a state list repeating a NOAA or USGS spring is left out
            states[key] = drop_near(parse(json.loads(path.read_text(encoding="utf-8"))), noaa + (usgs or []))
        elif path:
            states[key] = previous_rows(key)
    # 2026-12-17: agencies' measured spring stations: a station at a NOAA or USGS spring is left out (measured already);
    # a listed spring with no temperature within 300 m takes the station's; the rest are shown as springs of their own
    if a.wqp and a.wqp.exists():
        wqp = one_per_place(drop_near(wqp_rows(json.loads(a.wqp.read_text(encoding="utf-8"))), noaa + (usgs or [])))
        before = len(wqp)
        wqp = give_temperatures([r for k in ("fl", "tx") for r in states.get(k) or []] + osm, wqp)
        print(f"WQP: {before} measured spring stations; {before - len(wqp)} gave a listed spring its temperature")
        states["wqp"] = wqp
    elif a.wqp:
        states["wqp"] = previous_rows("wqp")
    doc = build_doc(noaa, osm, {}, dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"), usgs, states, kept)
    basins = assign_basins(doc["springs"], _level_paths(a.hydrobasins))
    doc["basins"] = basins
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(noaa)} NOAA + {len(usgs or [])} USGS + {len(states.get('fl', []))} Florida + "
          f"{len(states.get('tx', []))} Texas + {len(states.get('wqp', []))} WQP + {len(osm)} OSM springs; " +
          ", ".join(f"level {k}: {len(v)} basins" for k, v in basins.items()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
