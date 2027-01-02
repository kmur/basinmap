#!/usr/bin/env python3
"""Real GBIF Occurrence Download + HydroBASINS ingestion for basinmap.org releases.

Implements hosting plan Sections 4.1-4.3 for the Stage 4 pilot release:

  count       Pre-flight record count for a query file (GBIF occurrence search, no auth)
  request     Submit an asynchronous GBIF Occurrence Download (needs GBIF_USER / GBIF_PWD)
  fetch       Poll a download key until SUCCEEDED, then save the zip, the verbatim download
              metadata (live DOI, key, created date, license, totalRecords), the query JSON,
              provenance.json, and SHA256SUMS
  fetch-hydrobasins
              Download a HydroBASINS v1c region/level zip from data.hydrosheds.org (+ SHA-256)
  build       Join the download against HydroBASINS polygons and write an immutable release:
              scalar-only basins PMTiles, aggregated/record-level occurrence PMTiles, per-basin
              JSON shards (or regional SQLite for Levels 7-12), every archive < 500 MB
  run         count -> request -> fetch -> build in one go

Credentials are read only from the environment (GBIF_USER, GBIF_PWD, GBIF_EMAIL) and are
never written to disk, logged, or embedded in the published manifest. Python 3.9+ standard
library only.
"""

from __future__ import annotations

import argparse
import base64
import csv
import gzip
import hashlib
import io
import json
import math
import os
import re
import shutil
import sqlite3
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, Iterator, List, Optional, Sequence, Tuple, Union

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from build_release import IMMUTABLE_CACHE_CONTROL, MUTABLE_CACHE_CONTROL, sha256_file  # noqa: E402
from hydrobasins import (  # noqa: E402
    HYDROBASINS_CITATION,
    HYDROBASINS_DOWNLOAD_TEMPLATE,
    HYDROBASINS_REGIONS,
    BasinIndex,
    filter_basins,
    geometry_bbox,
    load_hydrobasins,
    round_geometry,
    simplify_geometry,
)
from pmtiles_writer import TILE_TYPE_WEBP  # noqa: E402
from taxonomy import build_species_outputs  # noqa: E402
from countries import add_record as add_country_record, build_country_summary  # noqa: E402
from hydroatlas import (MONTHLY_TILE_LEVELS, basin_environment, field_spec, load_attributes as load_basinatlas,
                        tile_monthly_spec, tile_scalars)  # noqa: E402
import coastal  # noqa: E402
import landmask as landmask_mod  # noqa: E402
import admin1 as admin1_mod  # noqa: E402
from exclusions import country_astray, is_fossil_taxon, is_paleontology  # noqa: E402
import datasets as dataset_defs  # noqa: E402
from sensitive import blur, blurred, build as build_sensitive, withheld  # noqa: E402
import locality_index  # noqa: E402
import record_drops  # noqa: E402

# 2026-12-11: stand-in basins for islands HydroBASINS leaves out. IDs no HydroBASINS basin can have: region 1,
# "level 99", then the level and the island number (1990600001); Pfafstetter codes start with 0 (real ones never
# do) and share their first digits across levels, so level-8 shards group under the level-6 island.
ISLAND_ID_PREFIX = "199"


# 2026-12-14 (shared base, docs/shared-base-design.md): a map built on a base numbers an island the base has as the
# base does (its islands.json); an island only the map's records reach is numbered by its place in the GSHHG file,
# "19", the level, then the ring number (1906012345: "level 90", which no HydroBASINS basin has, and never a base
# id, which starts 199), so every map and build gives it the same id. Its Pfafstetter code starts 09 (base islands
# use 00-08) with the map's own count, which only groups its level-8 stand-in under its level-6 one.
MAP_ISLAND_ID_PREFIX = "19"


def load_base(base_dir: Path, level: int) -> Dict[str, Any]:
    """2026-12-14: the shared base a map is built on (base_build.py output, or its base_manifest.json and islands.json
    downloaded): its manifest, its island numbers by GSHHG ring, and the manifest entry that points the site at it."""
    base_dir = Path(base_dir)
    man = json.loads((base_dir / "base_manifest.json").read_text("utf-8"))
    if man.get("schema") != "basinmap-base/1":
        raise ValueError(f"{base_dir} is not a shared base (schema {man.get('schema')!r})")
    if int(man.get("primary_level", 0)) != int(level):
        raise ValueError(f"the base's main level is {man.get('primary_level')}, this map's is {level}")
    nums: Dict[int, int] = {}
    isl = base_dir / "islands.json"
    if isl.exists():
        for row in json.loads(isl.read_text("utf-8")).get("islands", []):
            nums[int(row["gshhg_ring"])] = int(row["num"])
    elif (man.get("islands") or {}).get("count"):
        raise FileNotFoundError(f"{isl} is missing (the base has {man['islands']['count']} islands)")
    base_id = man["base_id"]
    layer = {"id": base_id, "schema": man["schema"], "manifest": f"/base/{base_id}/base_manifest.json",
             "primary_level": man["primary_level"], "levels": man["levels"],
             "islands": (man.get("islands") or {}).get("count", 0), "records_only": True,
             "note": "This map holds only basins with records; the shared base draws and describes all the others."}
    return {"manifest": man, "island_nums": nums, "layer": layer}


def island_ids(num: int, lvl: int, ring_index: Optional[int] = None) -> Tuple[str, str]:
    if ring_index is not None:
        return f"{MAP_ISLAND_ID_PREFIX}{lvl:02d}{ring_index:06d}", ("09" + str(num).zfill(4) + "0" * 12)[:lvl]
    return f"{ISLAND_ID_PREFIX}{lvl:02d}{num:05d}", ("0" + str(num).zfill(5) + "0" * 12)[:lvl]


def island_feature(num: int, lvl: int, info: Dict[str, Any], country: str = "",
                   ring_index: Optional[int] = None) -> Dict[str, Any]:
    """The island's stand-in basin. With ring_index: an island the shared base does not have (num: the map's count)."""
    from basin_levels import simplify_tolerance_for_level
    from hydrobasins import simplify_geometry
    hybas_id, pfaf = island_ids(num, lvl, ring_index)
    geom: Dict[str, Any] = {"type": "Polygon", "coordinates": [[[x, y] for x, y in info["ring"]]]}
    tol = simplify_tolerance_for_level(lvl) or 0.0005
    geom = simplify_geometry(geom, tol)
    area = round(float(info["area_km2"]), 1)
    name = (f"Island {num}" if ring_index is None else f"Island g{ring_index}") + (f" ({country})" if country else "") + ", not in HydroBASINS"
    return {"type": "Feature", "geometry": geom, "properties": {
        "hybas_id": hybas_id, "pfaf_id": pfaf, "next_down": "0", "main_bas": hybas_id,
        "sub_area_km2": area, "up_area_km2": area, "basin_name": name,
        "endo": 0, "coast": 1, "dist_main_km": 0.0, "stand_in": "island"}}


LANDMASK_CITATION = ("Wessel, P., Smith, W. H. F. (1996): A global, self-consistent, hierarchical, high-resolution "
                     "shoreline database. J. Geophys. Res. 101(B4): 8741-8743 (GSHHG, NOAA NCEI, LGPL); used only to "
                     "tell whether a record outside every basin polygon is on land, and how far from the shore one at sea is")
from basin_levels import (  # noqa: E402
    DEFAULT_LEVEL_ZOOMS, aggregate_level, build_level_outputs, load_level, mark_far, write_shards as write_level_shards,
)
from griis import SOURCE as GRIIS_SOURCE, build_griis  # noqa: E402
from network import write_network  # noqa: E402
from spread import cooccurrence, profiles, species_basins  # noqa: E402
import far_records  # noqa: E402
from alerts import write_all as write_alerts  # noqa: E402
from establishment import FIELD_DEFINITIONS as ESTABLISHMENT_FIELDS, add_statement, add_year, basin_totals  # noqa: E402
from release_tiling import (  # noqa: E402
    BASIN_SCALAR_FIELDS,
    CDN_CACHE_CEILING_BYTES,
    MAX_ARCHIVE_BYTES,
    OCCURRENCE_POINT_FIELDS,
    PLACE_BIN_ZOOMS,
    build_basin_tiles,
    build_occurrence_tiles,
    write_partitioned_pmtiles,
)

GBIF_API = "https://api.gbif.org/v1"
COL_XR_CHECKLIST_KEY = "7ddf754f-d193-4cc9-b351-99906754a03b"  # GBIF's primary taxonomy since 2026 (Stage 11)
USER_AGENT = "basinmap.org-data-pipeline/0.2 (+https://basinmap.org)"
TERMINAL_FAILURES = {"FAILED", "KILLED", "CANCELLED", "FILE_ERASED", "SUSPENDED"}
THREATENED_IUCN = ("CR", "EN", "VU")
DEFAULT_MAX_RECORDS = 2_000_000
MAX_JSON_SHARDS = 20_000
LICENSE_URLS = {
    "CC0_1_0": "http://creativecommons.org/publicdomain/zero/1.0/legalcode",
    "CC_BY_4_0": "http://creativecommons.org/licenses/by/4.0/legalcode",
    "CC_BY_NC_4_0": "http://creativecommons.org/licenses/by-nc/4.0/legalcode",
}
SPECIES_RANKS = {"SPECIES", "SUBSPECIES", "VARIETY", "FORM", "INFRASPECIFIC_NAME"}
PRIVATE_REQUEST_FIELDS = ("creator", "notificationAddresses", "notification_address", "sendNotification")


def log(msg: str) -> None:
    print(f"[ingest] {msg}", file=sys.stderr, flush=True)


# ---------------------------------------------------------------------------
# GBIF API client
# ---------------------------------------------------------------------------

class GbifClient:
    """Thin GBIF REST client. ``urlopen`` is injectable for offline tests."""

    def __init__(
        self,
        api_base: str = GBIF_API,
        urlopen: Optional[Callable[..., Any]] = None,
        user: Optional[str] = None,
        password: Optional[str] = None,
        timeout: float = 120.0,
    ) -> None:
        self.api_base = api_base.rstrip("/")
        self._urlopen = urlopen or urllib.request.urlopen
        self._user = user
        self._password = password
        self.timeout = timeout

    def _open(self, url: str, method: str = "GET", body: Optional[bytes] = None, auth: bool = False,
              content_type: Optional[str] = None, fresh: bool = False) -> Any:
        req = urllib.request.Request(url, data=body, method=method)
        req.add_header("User-Agent", USER_AGENT)
        if fresh:
            req.add_header("Cache-Control", "no-cache")
            req.add_header("Pragma", "no-cache")
        if content_type:
            req.add_header("Content-Type", content_type)
        if auth:
            if not self._user or not self._password:
                raise PermissionError("GBIF_USER and GBIF_PWD must be set in the environment for this step")
            token = base64.b64encode(f"{self._user}:{self._password}".encode("utf-8")).decode("ascii")
            req.add_header("Authorization", f"Basic {token}")
        return self._urlopen(req, timeout=self.timeout)

    def get_json(self, path: str, retries: int = 3, fresh: bool = False) -> Any:
        """GET JSON; empty bodies (e.g. HTTP 204 No Content) return None; transient errors are retried."""
        for attempt in range(retries + 1):
            try:
                with self._open(f"{self.api_base}{path}", fresh=fresh) as resp:
                    raw = resp.read().decode("utf-8").strip()
                return json.loads(raw) if raw else None
            except urllib.error.HTTPError as err:
                if err.code not in (429, 500, 502, 503, 504) or attempt == retries:
                    raise
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                if attempt == retries:
                    raise
            time.sleep(min(30.0, 2.0 ** attempt))
        return None

    def count_predicate(self, predicate: Dict[str, Any]) -> int:
        """Exact record count for a download predicate (POST /occurrence/search/predicate, no auth)."""
        body = json.dumps({"limit": 0, "predicate": predicate}).encode("utf-8")
        with self._open(f"{self.api_base}/occurrence/search/predicate", "POST", body,
                        content_type="application/json") as resp:
            return int(json.loads(resp.read().decode("utf-8"))["count"])

    def count(self, search_params: Dict[str, Any]) -> int:
        params: List[Tuple[str, str]] = [("limit", "0")]
        for key, val in search_params.items():
            for item in val if isinstance(val, list) else [val]:
                params.append((key, str(item).lower() if isinstance(item, bool) else str(item)))
        return int(self.get_json(f"/occurrence/search?{urllib.parse.urlencode(params)}")["count"])

    def submit_download(self, request_body: Dict[str, Any]) -> str:
        body = json.dumps(request_body).encode("utf-8")
        with self._open(f"{self.api_base}/occurrence/download/request", "POST", body, auth=True,
                        content_type="application/json") as resp:
            key = resp.read().decode("utf-8").strip()
        if not re.fullmatch(r"\d{7}-\d{15}", key):
            raise RuntimeError(f"Unexpected GBIF download key response: {key[:120]!r}")
        return key

    def download_metadata(self, key: str) -> Dict[str, Any]:
        # GBIF's edge cache can keep serving a stale "RUNNING" status for hours; a unique query
        # string plus no-cache headers makes every poll reach the origin.
        return self.get_json(f"/occurrence/download/{urllib.parse.quote(key)}?_={time.time_ns()}", fresh=True)

    def stream_to_file(self, url: str, dest: Path, chunk: int = 1 << 20) -> Tuple[str, int]:
        h = hashlib.sha256()
        total = 0
        tmp = dest.with_suffix(dest.suffix + ".part")
        with self._open(url) as resp, tmp.open("wb") as out:
            while True:
                buf = resp.read(chunk)
                if not buf:
                    break
                h.update(buf)
                out.write(buf)
                total += len(buf)
        tmp.replace(dest)
        return h.hexdigest(), total

    def species_iucn(self, species_key: int) -> str:
        try:
            data = self.get_json(f"/species/{int(species_key)}/iucnRedListCategory")
        except urllib.error.HTTPError as err:
            if err.code in (204, 404):
                return ""
            raise
        return str((data or {}).get("code") or "")

    def col_iucn(self, usage_key: str) -> str:
        """IUCN Red List category for a COL XR usage key (Stage 11).

        The v1 ``/species/{key}/iucnRedListCategory`` endpoint only knows Backbone integers, and COL
        downloads have no iucnRedListCategory column; the v2 name-match service returns the IUCN
        status GBIF attaches to the COL usage (``additionalStatus`` with ``datasetAlias: IUCN``)."""
        v2 = self.api_base[: -len("/v1")] + "/v2" if self.api_base.endswith("/v1") else self.api_base
        query = urllib.parse.urlencode({"checklistKey": COL_XR_CHECKLIST_KEY, "usageKey": str(usage_key)})
        for attempt in range(4):
            try:
                with self._open(f"{v2}/species/match?{query}") as resp:
                    raw = resp.read().decode("utf-8").strip()
                data = json.loads(raw) if raw else {}
                break
            except urllib.error.HTTPError as err:
                if err.code in (204, 404):
                    return ""
                if err.code not in (429, 500, 502, 503, 504) or attempt == 3:
                    raise
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                if attempt == 3:
                    raise
            time.sleep(min(30.0, 2.0 ** attempt))
        else:
            return ""
        usage = (data or {}).get("usage") or {}
        if str(usage.get("key") or "") != str(usage_key):
            return ""
        for st in (data or {}).get("additionalStatus") or []:
            if str(st.get("datasetAlias") or "").upper() == "IUCN" and st.get("statusCode"):
                return str(st["statusCode"])
        return ""

    def dataset_title(self, dataset_key: str) -> str:
        try:
            return str(self.get_json(f"/dataset/{urllib.parse.quote(dataset_key)}").get("title") or "")
        except urllib.error.HTTPError:
            return ""


def client_from_env(api_base: str = GBIF_API) -> GbifClient:
    return GbifClient(api_base=api_base, user=os.environ.get("GBIF_USER"), password=os.environ.get("GBIF_PWD"))


# ---------------------------------------------------------------------------
# Query handling, request, fetch
# ---------------------------------------------------------------------------

def load_query(path: Path) -> Dict[str, Any]:
    query = json.loads(path.read_text(encoding="utf-8"))
    if "request" not in query or "predicate" not in query["request"]:
        raise ValueError(f"{path} must contain request.predicate (GBIF download predicate JSON)")
    return query


def public_request(request: Dict[str, Any]) -> Dict[str, Any]:
    """Strip creator/notification fields before publishing a query in a public manifest."""
    return {k: v for k, v in request.items() if k not in PRIVATE_REQUEST_FIELDS}


def predicate_bbox(predicate: Dict[str, Any]) -> Optional[List[float]]:
    """Bounding box of the first WITHIN polygon in a predicate tree (WKT POLYGON/MULTIPOLYGON)."""
    stack = [predicate]
    while stack:
        node = stack.pop()
        if not isinstance(node, dict):
            continue
        if str(node.get("type", "")).lower() == "within" and node.get("geometry"):
            nums = [float(n) for n in re.findall(r"-?\d+(?:\.\d+)?", node["geometry"])]
            xs, ys = nums[0::2], nums[1::2]
            return [min(xs), min(ys), max(xs), max(ys)]
        stack.extend(node.get("predicates", []))
        if isinstance(node.get("predicate"), dict):
            stack.append(node["predicate"])
    return None


def request_download(client: GbifClient, query: Dict[str, Any], max_records: int, force: bool = False,
                     dry_run: bool = False) -> Dict[str, Any]:
    body = dict(query["request"])
    body.setdefault("format", "SIMPLE_CSV")
    body["creator"] = client._user or "<GBIF_USER>"
    email = os.environ.get("GBIF_EMAIL")
    if email:
        body["notificationAddresses"] = [email]
        body["sendNotification"] = True
    expected = None
    if not dry_run:
        expected = client.count_predicate(body["predicate"])
    if expected is not None:
        if expected > max_records and not force:
            raise RuntimeError(
                f"Query matches {expected:,} records (> --max-records {max_records:,}). Narrow the scope "
                "or pass --force and use the tippecanoe/DuckDB path described in data-pipeline/README.md"
            )
    if dry_run:
        redacted = dict(body, creator="<GBIF_USER>")
        redacted.pop("notificationAddresses", None)
        return {"dry_run": True, "request": redacted}
    key = client.submit_download(body)
    return {"key": key, "expected_records": expected}


def gbif_citation(meta: Dict[str, Any]) -> str:
    created = str(meta.get("created", ""))[:10]
    try:
        date_txt = datetime.strptime(created, "%Y-%m-%d").strftime("%d %B %Y").lstrip("0")
    except ValueError:
        date_txt = created
    return f"GBIF.org ({date_txt}) GBIF Occurrence Download https://doi.org/{meta['doi']}"


def _write_sha256sums(directory: Path, names: Sequence[str]) -> Dict[str, Dict[str, Any]]:
    out: Dict[str, Dict[str, Any]] = {}
    lines = []
    for name in names:
        p = directory / name
        if p.exists():
            digest = sha256_file(p)
            out[name] = {"sha256": digest, "bytes": p.stat().st_size}
            lines.append(f"{digest}  {name}")
    (directory / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return out


def fetch_download(client: GbifClient, key: str, workdir: Path, poll_seconds: float = 60.0,
                   timeout_seconds: float = 6 * 3600, sleep: Callable[[float], None] = time.sleep) -> Path:
    """Wait for a GBIF download, then save zip + metadata + query + provenance + SHA256SUMS."""
    out_dir = workdir / f"gbif-{key}"
    out_dir.mkdir(parents=True, exist_ok=True)
    deadline = time.monotonic() + timeout_seconds
    while True:
        meta = client.download_metadata(key)
        status = meta.get("status")
        log(f"download {key}: status={status} records={meta.get('totalRecords')}")
        if status == "SUCCEEDED":
            break
        if status in TERMINAL_FAILURES:
            raise RuntimeError(f"GBIF download {key} ended with status {status}")
        if time.monotonic() > deadline:
            raise TimeoutError(f"GBIF download {key} not ready after {timeout_seconds}s")
        sleep(poll_seconds)

    if not meta.get("doi"):
        raise RuntimeError(f"GBIF download {key} has no DOI in its metadata")
    (out_dir / "download_metadata.json").write_text(json.dumps(meta, indent=2, sort_keys=True) + "\n", "utf-8")
    (out_dir / "query.json").write_text(
        json.dumps(public_request(meta.get("request", {})), indent=2, sort_keys=True) + "\n", "utf-8"
    )

    zip_path = out_dir / f"{key}.zip"
    link = meta.get("downloadLink") or f"{client.api_base}/occurrence/download/request/{key}.zip"
    if zip_path.exists() and meta.get("size") and zip_path.stat().st_size == int(meta["size"]):
        log(f"reusing existing {zip_path.name}")
        digest = sha256_file(zip_path)
        size = zip_path.stat().st_size
    else:
        log(f"downloading {link}")
        digest, size = client.stream_to_file(link, zip_path)
    if meta.get("size") and int(meta["size"]) != size:
        raise RuntimeError(f"Zip size {size} does not match GBIF metadata size {meta['size']}")
    with zipfile.ZipFile(zip_path) as zf:
        bad = zf.testzip()
        if bad:
            raise RuntimeError(f"Corrupt member {bad} in {zip_path}")

    checksums = _write_sha256sums(out_dir, [zip_path.name, "download_metadata.json", "query.json"])
    provenance = {
        "gbif_doi": meta["doi"],
        "gbif_download_key": key,
        "gbif_download_created": meta.get("created"),
        "gbif_download_modified": meta.get("modified"),
        "gbif_download_url": link,
        "gbif_download_format": meta.get("request", {}).get("format"),
        "gbif_total_records": meta.get("totalRecords"),
        "gbif_number_datasets": meta.get("numberDatasets"),
        "gbif_license": meta.get("license"),
        "gbif_query": public_request(meta.get("request", {})),
        "citation": gbif_citation(meta),
        "zip_sha256": digest,
        "zip_bytes": size,
        "files": checksums,
        "fetched_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    (out_dir / "provenance.json").write_text(json.dumps(provenance, indent=2) + "\n", "utf-8")
    return out_dir


def _cached_download(dest: Path) -> Optional[Dict[str, Any]]:
    """The download's recorded source when ``dest`` is present and still matches its recorded size and SHA-256."""
    meta_path = dest.parent / f"{dest.name}.source.json"
    if not dest.is_file() or not meta_path.is_file():
        return None
    try:
        meta = json.loads(meta_path.read_text("utf-8"))
    except (OSError, ValueError):
        return None
    if not isinstance(meta, dict) or int(meta.get("bytes") or -1) != dest.stat().st_size:
        return None
    h = hashlib.sha256()
    with dest.open("rb") as fh:
        for buf in iter(lambda: fh.read(1 << 20), b""):
            h.update(buf)
    return meta if h.hexdigest() == meta.get("sha256") else None


def fetch_hydrobasins(client: GbifClient, region: str, level: int, workdir: Path,
                      url_template: str = HYDROBASINS_DOWNLOAD_TEMPLATE) -> Path:
    if region not in HYDROBASINS_REGIONS:
        raise ValueError(f"Unknown HydroBASINS region {region!r}; expected one of {HYDROBASINS_REGIONS}")
    if not 1 <= level <= 12:
        raise ValueError("HydroBASINS level must be 1-12")
    out_dir = workdir / "hydrobasins"
    out_dir.mkdir(parents=True, exist_ok=True)
    url = url_template.format(region=region, level=level)
    dest = out_dir / url.rsplit("/", 1)[-1]
    cached = _cached_download(dest)
    if cached:  # 2026-12-12: restored from the Actions cache and unchanged since it was downloaded
        log(f"HydroBASINS {dest.name}: using the cached copy ({cached['bytes']:,} bytes, sha256 {cached['sha256'][:12]}…)")
        return dest
    digest, size = client.stream_to_file(url, dest)
    (out_dir / f"{dest.name}.sha256").write_text(f"{digest}  {dest.name}\n", "utf-8")
    (out_dir / f"{dest.name}.source.json").write_text(
        json.dumps({"url": url, "sha256": digest, "bytes": size, "region": region, "level": level,
                    "fetched_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}, indent=2) + "\n",
        "utf-8",
    )
    return dest


# ---------------------------------------------------------------------------
# Reading the download zip
# ---------------------------------------------------------------------------

def iter_download_rows(zip_path: Path) -> Iterator[Dict[str, str]]:
    """Stream rows from a SIMPLE_CSV (``<key>.csv``) or DWCA (``occurrence.txt``) download zip."""
    csv.field_size_limit(min(sys.maxsize, 2**31 - 1))
    with zipfile.ZipFile(zip_path) as zf:
        names = zf.namelist()
        member = next((n for n in names if n.lower() == "occurrence.txt"), None)
        if member is None:
            member = next((n for n in names if n.lower().endswith(".csv")), None)
        if member is None:
            raise FileNotFoundError(f"No occurrence.txt or *.csv found in {zip_path}")
        with zf.open(member) as raw:
            text = io.TextIOWrapper(raw, encoding="utf-8", newline="")
            reader = csv.reader(text, delimiter="\t", quoting=csv.QUOTE_NONE)
            header = next(reader)
            for row in reader:
                if len(row) < len(header):
                    row = row + [""] * (len(header) - len(row))
                yield dict(zip(header, row))


def _to_int(val: Optional[str]) -> Optional[int]:
    if val is None or val == "":
        return None
    try:
        return int(float(val))
    except ValueError:
        return None


def _taxon_key(val: Optional[str], string_keys: bool) -> Any:
    """GBIF Backbone keys are integers; COL XR keys (Stage 11) are alphanumeric strings such as ``D559C``.

    With ``string_keys`` every key stays a string, including all-digit COL IDs like ``335``, so one
    release never mixes the two types."""
    if not string_keys:
        return _to_int(val)
    text = (val or "").strip()
    return text or None


def normalize_license(raw: str) -> str:
    raw = (raw or "").strip()
    return LICENSE_URLS.get(raw, raw)


# Stage 13 part 3: record-level fields for filters. GBIF issue flags are kept as short codes, only for
# the problems the map lets people hide (geospatial issues are already excluded by the download query).
ISSUE_CODES = {
    "RECORDED_DATE_INVALID": "di",
    "RECORDED_DATE_UNLIKELY": "du",
    "RECORDED_DATE_MISMATCH": "dm",
    "TAXON_MATCH_FUZZY": "tf",
    "TAXON_MATCH_HIGHERRANK": "th",
    "TAXON_MATCH_NONE": "tn",
    "COORDINATE_UNCERTAINTY_METERS_INVALID": "ui",
    "COUNTRY_COORDINATE_MISMATCH": "cm",
    "COORDINATE_PRECISION_INVALID": "pi",
}
# Placeholder years: some publishers write 1800 (or earlier) when the date is unknown.
PLACEHOLDER_YEAR_MAX = 1800
ESTABLISHMENT_VALUES = {"native", "introduced", "naturalised", "invasive", "managed", "uncertain", "vagrant"}


def _establishment(raw: str) -> str:
    v = (raw or "").strip().lower().replace("naturalized", "naturalised")
    return v if v in ESTABLISHMENT_VALUES else ""


# 2027-01-02: dates a database writes where the date is missing: one day for thousands of unrelated records. The record keeps its
# eventDate and counts as undated. Only dates checked one by one stand here; an early date alone is no reason (Spain's 1575 is real).
PLACEHOLDER_DATES = {
    ("2985efd1-45b1-46de-b6db-0465d2834a5a", "1599-12-31"),  # Tasmanian Natural Values Atlas, 46,616 records
    ("2985efd1-45b1-46de-b6db-0465d2834a5a", "1599-11-23"),
    ("8129ab94-f762-11e1-a439-00145eb45e9a", "1598-12-31"),  # Japanese museum specimens, 26 records
}


def _issue_codes(raw: str, year: Optional[int]) -> str:
    codes = {ISSUE_CODES[t.strip()] for t in (raw or "").replace(",", ";").split(";") if t.strip() in ISSUE_CODES}
    if year and 0 < year <= PLACEHOLDER_YEAR_MAX:
        codes.add("dp")
    return ",".join(sorted(codes))


def _uncertainty(raw: str) -> Optional[int]:
    try:
        v = float(raw)
    except (TypeError, ValueError):
        return None
    return int(round(v)) if 0 < v < 1e7 else None


def offshore_square(lon: float, lat: float, size: float = 0.5) -> str:
    """The 0.5 degree square a record left out at sea falls in, named by its south-west corner ("52.5N 4.5E"),
    so a build summary shows where those records are (2026-12-12: to find the carp left out in the Netherlands)."""
    y = math.floor(lat / size) * size
    x = math.floor(lon / size) * size
    return f"{abs(y):g}{'S' if y < 0 else 'N'} {abs(x):g}{'W' if x < 0 else 'E'}"


def top_counts(counts: Dict[str, int], n: int) -> List[List[Any]]:
    """The ``n`` largest [name, count] pairs, largest first (ties by name), for build summaries."""
    return [[k, v] for k, v in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:n]]


def normalize_row(row: Dict[str, str], string_keys: bool = False) -> Optional[Dict[str, Any]]:
    try:
        lat = float(row.get("decimalLatitude") or "nan")
        lon = float(row.get("decimalLongitude") or "nan")
    except ValueError:
        return None
    if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
        return None
    if withheld((row.get("species", ""), row.get("scientificName", ""), row.get("verbatimScientificName", ""))):
        return None  # its authors keep the site back: treated as a record without coordinates
    rank = (row.get("taxonRank") or "").upper()
    species_name = row.get("species") or (row.get("scientificName") if rank in SPECIES_RANKS else "")
    species_key = _taxon_key(row.get("speciesKey"), string_keys) or (
        _taxon_key(row.get("taxonKey"), string_keys) if species_name else None)
    rec = {
        "gbifID": _to_int(row.get("gbifID")) or 0,
        "occurrenceID": row.get("occurrenceID", ""),
        "scientificName": row.get("scientificName", ""),
        "taxonKey": _taxon_key(row.get("taxonKey"), string_keys) or ("" if string_keys else 0),
        "speciesKey": species_key,
        "species": species_name or "",
        "family": row.get("family", ""),
        "lat": lat,
        "lon": lon,
        "eventDate": row.get("eventDate", ""),
        "year": None if (row.get("datasetKey", ""), str(row.get("eventDate") or "")[:10]) in PLACEHOLDER_DATES else _to_int(row.get("year")),
        "basisOfRecord": row.get("basisOfRecord", ""),
        "institutionCode": row.get("institutionCode", ""),
        "datasetKey": row.get("datasetKey", ""),
        "datasetName": row.get("datasetName", ""),
        "license": normalize_license(row.get("license", "")),
        "iucnRedListCategory": row.get("iucnRedListCategory", ""),
        "countryCode": (row.get("countryCode") or "").strip().upper(),
        "establishmentMeans": _establishment(row.get("establishmentMeans", "")),
        "typeStatus": (row.get("typeStatus") or "").strip().split(";")[0].strip().upper()[:40],
        "recordedBy": " ".join((row.get("recordedBy") or "").split())[:80],
        "coordinateUncertaintyInMeters": _uncertainty(row.get("coordinateUncertaintyInMeters", "")),
        "issues": _issue_codes(row.get("issue", ""), _to_int(row.get("year"))),
        # 2026-12-11: the record has a photo on GBIF (the map fetches it, with its own licence, when opened)
        "photo": 1 if "stillimage" in (row.get("mediaType") or "").lower() else "",
        # 2026-12-11: the publisher's locality text, for the locality-name index (not put in tiles)
        "locality": locality_index.clean_text(row.get("locality", "")),
    }
    if blurred((row.get("species", ""), row.get("scientificName", ""), row.get("verbatimScientificName", ""))):
        return {**blur(rec), "captive": far_records.captive_text(rec["locality"])}
    return rec


# ---------------------------------------------------------------------------
# Enrichment caches (IUCN categories, dataset titles)
# ---------------------------------------------------------------------------

def _load_cache(path: Path) -> Dict[str, str]:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def enrich(client: Optional[GbifClient], species_keys: Sequence[Any], dataset_keys: Sequence[str],
           cache_dir: Path, workers: int = 8, col_keys: bool = False) -> Tuple[Dict[str, str], Dict[str, str]]:
    cache_dir.mkdir(parents=True, exist_ok=True)
    iucn_path = cache_dir / ("iucn_by_col_key.json" if col_keys else "iucn_by_species_key.json")
    ds_path = cache_dir / "dataset_titles.json"
    iucn = _load_cache(iucn_path)
    titles = _load_cache(ds_path)
    if client is not None:
        todo = [k for k in species_keys if str(k) not in iucn]
        if todo:
            log(f"IUCN lookups: {len(todo)} species to fetch ({len(iucn)} cached), {workers} in parallel")
        done = 0
        # Bounded concurrency keeps this polite to api.gbif.org while cutting wall time ~8x.
        with ThreadPoolExecutor(max_workers=workers) as pool:
            lookup = client.col_iucn if col_keys else client.species_iucn
            futures = {pool.submit(lookup, key): key for key in todo}
            for fut in as_completed(futures):
                iucn[str(futures[fut])] = fut.result()
                done += 1
                if done % 250 == 0 or done == len(todo):
                    log(f"IUCN lookups {done}/{len(todo)}")
                    iucn_path.write_text(json.dumps(iucn, sort_keys=True), "utf-8")
        for key in dataset_keys:
            if key and key not in titles:
                titles[key] = client.dataset_title(key)
        iucn_path.write_text(json.dumps(iucn, sort_keys=True, indent=0) + "\n", "utf-8")
        ds_path.write_text(json.dumps(titles, sort_keys=True, indent=0) + "\n", "utf-8")
    return iucn, titles


# ---------------------------------------------------------------------------
# Shards
# ---------------------------------------------------------------------------

def _write_sqlite_shards(staging_dir: Path, shards: Dict[str, Dict[str, Any]], prefix_len: int) -> Dict[str, str]:
    """Write per-Pfafstetter-prefix SQLite files for fine HydroBASINS levels (7-12)."""
    by_prefix: Dict[str, List[Tuple[str, Dict[str, Any]]]] = defaultdict(list)
    for hybas_id, payload in shards.items():
        by_prefix[payload["basin"]["pfaf_id"][:prefix_len]].append((hybas_id, payload))
    paths: Dict[str, str] = {}
    for prefix, items in sorted(by_prefix.items()):
        rel = f"basins/pfaf-{prefix}.sqlite"
        db_path = staging_dir / rel
        con = sqlite3.connect(db_path)
        con.execute("PRAGMA page_size=4096")
        con.execute("CREATE TABLE basin_shards (hybas_id TEXT PRIMARY KEY, pfaf_id TEXT, payload_json TEXT NOT NULL)")
        con.executemany(
            "INSERT INTO basin_shards VALUES (?,?,?)",
            [(h, p["basin"]["pfaf_id"], json.dumps(p, separators=(",", ":"))) for h, p in sorted(items)],
        )
        con.commit()
        con.execute("VACUUM")
        con.close()
        for hybas_id, _ in items:
            paths[hybas_id] = rel
    return paths


# ---------------------------------------------------------------------------
# Release build
# ---------------------------------------------------------------------------

def _infer_level(path: Path, explicit: Optional[int]) -> int:
    if explicit:
        return explicit
    m = re.search(r"lev(\d{2})", path.name)
    return int(m.group(1)) if m else 6


def _tile_layer_metadata(name: str, description: str, attribution: str, layer_id: str,
                         fields: Dict[str, str]) -> Dict[str, Any]:
    return {
        "name": name,
        "description": description,
        "version": "2",
        "attribution": attribution,
        "format": "pbf",
        "vector_layers": [{"id": layer_id, "description": description, "fields": fields}],
    }


def record_rules(dataset_id: str) -> Dict[str, Any]:
    """The written-down rules of a map's definition: datasets left out, species without points, the limit for vague records."""
    try:
        d = dataset_defs.load(dataset_id)
    except ValueError:  # a build without a definition (tests, a copy under another name)
        return {}
    return {k: d[k] for k in ("leave_out_datasets", "no_points", "max_uncertainty_km") if d.get(k)}


def build_release_from_download(
    gbif_dir: Path,
    hydrobasins_path: Union[Path, Sequence[Path]],
    version: str,
    output_root: Path,
    *,
    previous_version: Optional[str] = None,
    basin_level: Optional[int] = None,
    bbox: Optional[Sequence[float]] = None,
    pfaf_prefixes: Optional[Sequence[str]] = None,
    client: Optional[GbifClient] = None,
    enrichment_dir: Optional[Path] = None,
    own_dataset_key: Optional[str] = None,
    max_archive_bytes: int = MAX_ARCHIVE_BYTES,
    basin_zooms: Tuple[int, int] = (0, 10),
    occurrence_zooms: Tuple[int, int, int] = (0, 9, 14),
    max_points_per_tile: int = 4000,
    shard_format: str = "auto",
    raster_tiles_dir: Optional[Path] = None,
    raster_name: str = "hillshade",
    raster_attribution: str = "",
    force: bool = False,
    keep_unassigned: bool = False,
    checklist_path: Optional[Path] = None,
    extra_levels: Optional[Dict[int, Sequence[Path]]] = None,
    basinatlas_dir: Optional[Path] = None,
    level_zooms: Optional[Dict[int, Tuple[int, int]]] = None,
    griis: bool = False,
    previous_species_index: Optional[Path] = None,
    previous_species_counts: Optional[Path] = None,
    previous_counts_version: Optional[str] = None,
    site_url: str = "https://basinmap.org",
    data_url: str = "https://data.basinmap.org",
    dataset_id: str = "default",
    coastal_snap_km: float = 0.0,
    land_snap_km: float = 0.0,
    landmask: Optional[Path] = None,
    landmask_member: str = "",
    offshore_max_km: float = 1.0,
    island_basins: bool = True,
    admin1: Optional[Path] = None,
    admin1_near_km: float = 10.0,
    flag_far_records: bool = True,
    base_dir: Optional[Path] = None,
) -> Dict[str, Any]:
    """Build an immutable release directory from a fetched GBIF download.

    ``hydrobasins_path`` may list several regional files of one level (e.g. all nine regions for a
    global taxon). With ``keep_unassigned`` records outside every basin polygon (coasts, estuaries,
    small islands) stay in the occurrence tiles with an empty ``hybas_id`` instead of being dropped.
    ``checklist_path`` (from ``taxonomy.py fetch``) adds ``species_index.json`` and
    ``taxonomy_aliases.json`` to the release.
    ``extra_levels`` ({level: [HydroBASINS files]}) adds ``basins_lNN.pmtiles`` + shards per level
    (Stage 8; see ``basin_levels.py``). ``basinatlas_dir`` holds ``basinatlas_levNN.json`` from
    ``hydroatlas.py extract``; matching levels get BasinATLAS environment values.
    """
    hydrobasins_paths = [Path(hydrobasins_path)] if isinstance(hydrobasins_path, (str, Path)) else [Path(x) for x in hydrobasins_path]
    if not hydrobasins_paths:
        raise ValueError("At least one HydroBASINS file is required")
    if not re.fullmatch(r"v[0-9A-Za-z.\-]+", version):
        raise ValueError(f"Invalid release version name: {version!r}")
    meta_path = gbif_dir / "download_metadata.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    if meta.get("status") != "SUCCEEDED" or not meta.get("doi"):
        raise ValueError(f"{meta_path} is not a SUCCEEDED GBIF download with a DOI")
    key = meta["key"]
    checklist_key_type = ""
    if checklist_path is not None:
        checklist_key_type = json.loads(Path(checklist_path).read_text(encoding="utf-8")).get("key_type", "")
    download_checklist = str((meta.get("request") or {}).get("checklistKey") or "")
    string_keys = checklist_key_type == "col" or download_checklist == COL_XR_CHECKLIST_KEY
    if checklist_path is not None and string_keys and checklist_key_type != "col":
        raise ValueError("The GBIF download uses COL XR taxon keys but the checklist is from the GBIF Backbone; "
                         "build the checklist with col_taxonomy.py")
    if checklist_key_type == "col" and download_checklist != COL_XR_CHECKLIST_KEY:
        raise ValueError("The checklist uses COL XR keys but the GBIF download was not requested with "
                         f"checklistKey {COL_XR_CHECKLIST_KEY}; request a new download with a COL query")
    zip_path = gbif_dir / f"{key}.zip"
    query_path = gbif_dir / "query.json"
    sums_path = gbif_dir / "SHA256SUMS"
    if sums_path.exists():
        for line in sums_path.read_text(encoding="utf-8").splitlines():
            digest, name = line.split(None, 1)
            if (gbif_dir / name).exists() and sha256_file(gbif_dir / name) != digest:
                raise ValueError(f"SHA-256 mismatch for {gbif_dir / name} (source changed since fetch)")

    level = _infer_level(hydrobasins_paths[0], basin_level)
    for extra in hydrobasins_paths[1:]:
        if _infer_level(extra, basin_level) != level:
            raise ValueError(f"{extra.name} is not HydroBASINS level {level}; all regions must share one level")
    query_request = public_request(meta.get("request", {}))
    scope_bbox = list(bbox) if bbox else predicate_bbox(query_request.get("predicate", {}))
    all_basins = [f for hb_path in hydrobasins_paths for f in load_hydrobasins(hb_path)]
    basins = filter_basins(all_basins, bbox=scope_bbox, pfaf_prefixes=pfaf_prefixes)
    if not basins:
        raise ValueError("No HydroBASINS polygons intersect the requested scope")
    log(f"{len(basins)} of {len(all_basins)} level-{level} basins in scope {scope_bbox}")
    index = BasinIndex(basins)
    # 2026-12-14: a map built on a shared base (base_build.py) keeps only basins with records; the base has the rest
    base_doc = load_base(base_dir, level) if base_dir is not None else None
    base_islands: Dict[int, int] = base_doc["island_nums"] if base_doc else {}

    releases_dir = output_root / "releases"
    releases_dir.mkdir(parents=True, exist_ok=True)
    target_dir = releases_dir / version
    if target_dir.exists() and not force:
        raise FileExistsError(f"Release directory {target_dir} already exists (releases are immutable)")
    staging_dir = releases_dir / f".staging-{version}"
    if staging_dir.exists():
        shutil.rmtree(staging_dir)
    (staging_dir / "basins").mkdir(parents=True)

    # --- Spatial join & aggregation --------------------------------------------------------
    agg: Dict[int, Dict[str, Any]] = {}
    points: List[Tuple[float, float, Dict[str, Any]]] = []
    captive_flags: List[bool] = []  # 2026-12-12: per point, does its locality say aquarium / captive bred (far_records.py)
    guessed_flags: List[bool] = []  # 2026-12-25: per point, did its dataset work the position out from a text
    locality_rows: List[Tuple[float, float, str, Any, str, Any, str]] = []  # 2026-12-11: locality-name index
    unassigned = 0
    skipped = 0
    total_rows = 0
    species_keys: set = set()
    dataset_keys: set = set()
    licenses: Dict[str, int] = defaultdict(int)
    own_ids: List[str] = []
    has_iucn_column = False
    species_totals: Dict[int, Dict[str, Any]] = {}
    # 2027-01-01: rules of this map's definition (datasets.py), published with the counts
    rules = record_rules(dataset_id)
    fine_km = {int(k): float(v) for k, v in rules.get("max_uncertainty_km", {}).items()}
    row_km: List[float] = []  # per level row, the stated error in km
    vague = blurred_here = 0
    vague_species: Dict[str, int] = defaultdict(int)
    level_rows: List[Any] = []  # compact rows re-joined against extra HydroBASINS levels
    country_stats: Dict[str, Dict[str, Any]] = {}  # Stage 10 fauna browser (GBIF countryCode)
    state_rows: List[Tuple[float, float, str, Any, str, str, int]] = []  # 2026-12-12: states/provinces (admin1.py)

    deferred: List[Dict[str, Any]] = []  # Stage 16 part 3: records outside every polygon, measured after the loop
    snapped = 0
    only_country = 0  # 2026-12-31: placed in the middle of their country (far_records.py): in no basin
    country_points: List[int] = []
    excluded_fossil = 0  # 2026-12-11: paleontology left out (exclusions.py)
    dropped_offshore = 0  # 2026-12-11: at sea, more than offshore_max_km from the GSHHG shoreline
    offshore_species: Dict[str, int] = defaultdict(int)  # the same, by species and by country (build summary)
    offshore_countries: Dict[str, int] = defaultdict(int)
    offshore_squares: Dict[str, int] = defaultdict(int)  # the same, by 0.5 degree square (where they are)
    islands_made: List[Tuple[int, Dict[str, Any], str, Optional[int]]] = []  # 2026-12-11: (number, GSHHG island, country) stand-in basins
    island_records = 0

    def process(rec: Dict[str, Any], bidx: Optional[int], snap_km: Optional[float] = None) -> None:
        nonlocal vague, blurred_here
        sk = rec["speciesKey"]
        km = float(rec.get("coordinateUncertaintyInMeters") or 0) / 1000
        is_vague = bool(fine_km) and km > min(fine_km.values())
        vague += is_vague
        blurred_here += bool(rec.get("blur"))
        if is_vague:
            vague_species[rec["species"] or "(no name)"] += 1
        hybas_id = basins[bidx]["properties"]["hybas_id"] if bidx is not None else ""
        yr = rec["year"]
        add_country_record(country_stats, rec.get("countryCode", ""), rec["lon"], rec["lat"], sk,
                           rec["species"] or "", rec["family"] or "", yr)
        if admin1 is not None:
            cc = (rec.get("countryCode") or "").strip().upper()
            state_rows.append((rec["lon"], rec["lat"], "" if cc == "ZZ" else cc, sk, rec["species"] or "",
                               rec["family"] or "", yr or 0))
        if extra_levels and not (bidx is None and far_records.only_country(rec["datasetKey"], rec["lon"], rec["lat"])):
            level_rows.append((rec["lon"], rec["lat"], sk or ("" if string_keys else 0), rec["species"] or "", rec["family"] or "",
                               rec["iucnRedListCategory"] or "", yr or 0, rec.get("establishmentMeans", ""),
                               rec.get("countryCode", "")))
            row_km.append(km)
        if sk and rec["species"]:
            tot = species_totals.get(sk)
            if tot is None:
                tot = species_totals[sk] = {"count": 0, "name": rec["species"], "family": rec["family"],
                                            "firstYear": None, "lastYear": None, "basins": set(),
                                            "iucn": rec["iucnRedListCategory"],
                                            "bbox": [rec["lon"], rec["lat"], rec["lon"], rec["lat"]]}
            tot["count"] += 1
            bb = tot["bbox"]
            bb[0], bb[1] = min(bb[0], rec["lon"]), min(bb[1], rec["lat"])
            bb[2], bb[3] = max(bb[2], rec["lon"]), max(bb[3], rec["lat"])
            if hybas_id:
                tot["basins"].add(hybas_id)
            if yr:
                tot["firstYear"] = yr if not tot["firstYear"] else min(tot["firstYear"], yr)
                tot["lastYear"] = yr if not tot["lastYear"] else max(tot["lastYear"], yr)
        licenses[rec["license"]] += 1
        dataset_keys.add(rec["datasetKey"])
        if sk and rec["species"]:
            species_keys.add(sk)
        if own_dataset_key and rec["datasetKey"] == own_dataset_key and rec["occurrenceID"]:
            own_ids.append(rec["occurrenceID"])
        points.append((rec["lon"], rec["lat"], {
            "occurrenceID": rec["occurrenceID"], "gbifID": rec["gbifID"], "scientificName": rec["scientificName"],
            "taxonKey": rec["taxonKey"], "speciesKey": sk or ("" if string_keys else 0), "eventDate": rec["eventDate"], "year": yr or 0,
            "basisOfRecord": rec["basisOfRecord"], "hybas_id": hybas_id, "license": rec["license"],
            "institutionCode": rec["institutionCode"],
            # Stage 13 part 3: record filters and details (blank values are dropped when tiling)
            "establishmentMeans": rec.get("establishmentMeans", ""), "typeStatus": rec.get("typeStatus", ""),
            "recordedBy": rec.get("recordedBy", ""),
            "coordinateUncertaintyInMeters": rec.get("coordinateUncertaintyInMeters") or "",
            "issues": rec.get("issues", ""),
            "photo": rec.get("photo", ""), "blur": rec.get("blur", ""),
            # Stage 16 part 3: metres this record was snapped to its basin (blank when inside a polygon)
            "snap_m": round(snap_km * 1000) if snap_km is not None else "",
            # 2026-12-12: the record's place, so the map can show one country or state alone ("adm1" added below)
            "cc": "" if (rec.get("countryCode") or "").upper() in ("", "ZZ") else rec["countryCode"].upper(),
        }))
        captive_flags.append(bool(rec.get("captive")) or far_records.captive_text(rec.get("locality", "")))
        guessed_flags.append(rec["datasetKey"] in far_records.GUESSED_PLACES or country_astray({**rec, "decimalLongitude": rec["lon"], "decimalLatitude": rec["lat"]}))
        if rec.get("locality"):
            locality_rows.append((rec["lon"], rec["lat"], rec["locality"], sk or "", rec.get("countryCode", ""), rec["gbifID"], hybas_id or ""))
        if bidx is None:
            return
        a = agg.setdefault(bidx, {"n": 0, "species": {}, "years": defaultdict(int), "basis": defaultdict(int),
                                  "datasets": defaultdict(int), "iucn_records": defaultdict(int),
                                  "no_species": 0, "min_year": None, "max_year": None, "countries": defaultdict(int)})
        a["n"] += 1
        if rec.get("countryCode"):
            a["countries"][rec["countryCode"]] += 1
        if yr:
            a["years"][str(yr)] += 1
            a["min_year"] = yr if a["min_year"] is None else min(a["min_year"], yr)
            a["max_year"] = yr if a["max_year"] is None else max(a["max_year"], yr)
        a["basis"][rec["basisOfRecord"]] += 1
        a["datasets"][(rec["datasetKey"], rec["datasetName"], rec["license"])] += 1
        if sk and rec["species"]:
            sp = a["species"].get(sk)
            if sp is None:
                sp = a["species"][sk] = {"scientificName": rec["species"], "taxonKey": sk, "family": rec["family"],
                                         "iucnRedListCategory": rec["iucnRedListCategory"], "count": 0,
                                         "firstYear": yr, "lastYear": yr}
            sp["count"] += 1
            add_year(sp, yr)
            add_statement(sp, rec.get("establishmentMeans", ""))
            if is_vague:  # counted here, but not in the small basins
                sp["vague"] = int(sp.get("vague", 0)) + 1
        else:
            a["no_species"] += 1

    for raw in iter_download_rows(zip_path):
        total_rows += 1
        rec = normalize_row(raw, string_keys)
        if rec is None:
            skipped += 1
            continue
        if is_paleontology(rec) or is_fossil_taxon(rec.get("species") or rec.get("scientificName")):
            excluded_fossil += 1
            continue
        if rec["iucnRedListCategory"]:
            has_iucn_column = True
        if far_records.only_country(rec["datasetKey"], rec["lon"], rec["lat"]):  # 2026-12-31: "China" is no river basin
            only_country += 1
            unassigned += 1
            if keep_unassigned:
                country_points.append(len(points))
                process(rec, None)
            continue
        bidx = index.lookup(rec["lon"], rec["lat"])
        if bidx is None:
            deferred.append(rec)
            continue
        process(rec, bidx)

    # Stage 16 part 3: measure how far the records outside every polygon lie from the nearest basin, and
    # assign those within the tolerance to it (off by default; the histograms guide the tolerance).
    # Part 3b: with a finer land polygon set (``landmask``), records on land and records at sea are measured
    # and snapped separately: HydroBASINS coastlines are coarse, so a record on a beach or headland can lie
    # km outside every basin, while records at sea should only reach estuary mouths.
    coastal_hist: Dict[str, int] = {}
    land_hist: Dict[str, int] = {}
    sea_hist: Dict[str, int] = {}
    land_of: Dict[Tuple[float, float], bool] = {}
    landmask_info: Dict[str, Any] = {}
    if deferred:
        radius = max(coastal.MEASURE_KM, coastal_snap_km, land_snap_km)
        pts_out = [(r["lon"], r["lat"]) for r in deferred]
        near = coastal.nearest_basins(basins, pts_out, radius_km=radius)
        coastal_hist = coastal.histogram(n[1] if n else None for n in near)
        flags: List[Optional[bool]] = [None] * len(deferred)
        shore: List[Optional[float]] = [None] * len(deferred)
        if landmask is not None:
            t0 = time.time()
            fl, shore = landmask_mod.land_and_shore(landmask_mod.rings_from_path(Path(landmask), landmask_member), pts_out,
                                                    shore_km=offshore_max_km)
            flags = list(fl)
            landmask_info = {"file": Path(landmask).name, "member": landmask_member, "sha256": sha256_file(Path(landmask)),
                             "on_land": sum(1 for f in flags if f), "at_sea": sum(1 for f in flags if not f),
                             "offshore_max_km": offshore_max_km,
                             "at_sea_near_shore": sum(1 for f, d in zip(flags, shore) if not f and d is not None)}
            land_hist = coastal.histogram(n[1] if n else None for n, f in zip(near, flags) if f)
            sea_hist = coastal.histogram(n[1] if n else None for n, f in zip(near, flags) if not f)
            land_of = {p: bool(f) for p, f in zip(pts_out, flags)}
            log(f"land check ({Path(landmask).name}): {landmask_info['on_land']:,} of {len(deferred):,} records outside "
                f"basins are on land ({time.time() - t0:.0f} s)")
        island_cands: List[Dict[str, Any]] = []
        for rec, n, on_land, shore_d in zip(deferred, near, flags, shore):
            # 2026-12-11: records at sea far from any shore are left out; near the shore they stay (estuaries,
            # lagoons: salt-tolerant species). Only decided with the land mask; without it every record stays.
            if landmask is not None and offshore_max_km > 0 and on_land is False and shore_d is None:
                dropped_offshore += 1
                offshore_species[rec.get("species") or rec.get("scientificName") or "(no name)"] += 1
                offshore_countries[rec.get("countryCode") or "(none)"] += 1
                offshore_squares[offshore_square(rec["lon"], rec["lat"])] += 1
                continue
            limit = land_snap_km if on_land else coastal_snap_km
            if limit > 0 and n is not None and n[1] <= limit:
                snapped += 1
                process(rec, n[0], n[1])
            elif landmask is not None and island_basins and on_land:
                island_cands.append(rec)  # decided below: in an island HydroBASINS leaves out, or unassigned
            else:
                unassigned += 1
                if keep_unassigned:
                    process(rec, None)
        if island_cands:
            # 2026-12-11: records on land beyond the land limit, on islands HydroBASINS does not map (Hawaii,
            # Reunion, ...), are counted in a stand-in basin drawn from the GSHHG island outline.
            t0 = time.time()
            which, found = landmask_mod.containing_islands(
                landmask_mod.rings_from_path(Path(landmask), landmask_member), [(r["lon"], r["lat"]) for r in island_cands],
                covered=lambda x, y: index.lookup(x, y) is not None)
            countries: Dict[int, Dict[str, int]] = defaultdict(lambda: defaultdict(int))
            for rec, w in zip(island_cands, which):
                if w is not None and rec.get("countryCode"):
                    countries[w][rec["countryCode"]] += 1
            island_bidx: Dict[int, int] = {}
            map_only = 0
            for w in sorted(found):
                cc = max(countries[w].items(), key=lambda kv: kv[1])[0] if countries.get(w) else ""
                num, ring_index = w + 1, None
                if base_doc is not None:  # 2026-12-14: the base's number, else a number of the map's own
                    ring = found[w].get("ring_index")
                    if ring in base_islands:
                        num = base_islands[ring]
                    else:
                        map_only += 1
                        num, ring_index = map_only, ring
                islands_made.append((num, found[w], cc, ring_index))
                basins.append(island_feature(num, level, found[w], cc, ring_index))
                island_bidx[w] = len(basins) - 1
            for rec, w in zip(island_cands, which):
                if w is None:
                    unassigned += 1
                    if keep_unassigned:
                        process(rec, None)
                else:
                    island_records += 1
                    process(rec, island_bidx[w])
            log(f"islands outside HydroBASINS: {len(found):,} stand-in basins hold {island_records:,} of "
                f"{len(island_cands):,} records on land beyond {land_snap_km:g} km ({time.time() - t0:.0f} s)")
        if landmask_info:
            landmask_info["dropped_offshore"] = dropped_offshore
            landmask_info["island_basins"] = len(islands_made)
            landmask_info["island_records"] = island_records
        deferred = []

    if not points:
        raise ValueError("No GBIF records fell inside the selected HydroBASINS polygons")
    kept = "kept in occurrence tiles" if keep_unassigned else "dropped"
    log(f"{len(points):,} records ({unassigned:,} outside basins, {kept}; {snapped:,} snapped (at sea within "
        f"{coastal_snap_km:g} km, on land within {land_snap_km:g} km); {skipped:,} without valid coordinates)")
    log(f"left out: {excluded_fossil:,} paleontology records; {dropped_offshore:,} records at sea more than "
        f"{offshore_max_km:g} km from the shore" + ("" if landmask_info else " (no land mask: offshore check skipped)"))
    # 2026-12-12: records far from the rest of their species' records (far_records.py) are kept and flagged:
    # "far" in the tiles (hidden on the map by default), a count per species in each basin list, and the
    # build summary. A failure here only skips the flags.
    far_count = 0
    far_idx: Dict[int, int] = {}  # 2026-12-13: flagged record positions (left out of country and state counts)
    far_species: Dict[str, int] = defaultdict(int)
    far_countries: Dict[str, int] = defaultdict(int)
    if flag_far_records:
        try:
            t0 = time.time()
            far = far_records.flag_far(points, captive_flags, guessed_flags, far_records.introduced_lists())
            for i in country_points:
                far[i] = far_records.COUNTRY
            bidx_of = {b["properties"]["hybas_id"]: i for i, b in enumerate(basins)}
            for i, kind in far.items():
                pr = points[i][2]
                pr["far"] = kind
                sk = pr.get("speciesKey")
                tot = species_totals.get(sk) or {}
                far_species[tot.get("name") or pr.get("scientificName") or "(no name)"] += 1
                far_countries[pr.get("cc") or "(none)"] += 1
                b = bidx_of.get(pr.get("hybas_id")) if pr.get("hybas_id") else None
                if b is not None and b in agg:
                    sp = agg[b]["species"].get(sk)
                    if sp is not None:
                        sp["far"] = int(sp.get("far", 0)) + 1
            if far and level_rows:  # 2026-12-31: the other basin levels count them too (basin_levels.py)
                level_rows = mark_far(level_rows, [(points[i][0], points[i][1], points[i][2].get("speciesKey")) for i in far])
            # species boxes (species pages, "Zoom to its records") leave flagged records out
            for sk, bb in far_records.bboxes_without(points, far).items():
                if sk in species_totals:
                    species_totals[sk]["bbox"] = bb
            far_count = len(far)
            far_idx = {i: k for i, k in far.items() if k != far_records.COUNTRY}  # these do count for their country
            log(f"far from their species' other records: {far_count:,} records flagged (hidden on the map by default; "
                f"{sum(1 for k in far.values() if k == far_records.CAPTIVE):,} by aquarium/captive locality) "
                f"({time.time() - t0:.0f} s)")
        except Exception as err:  # never fail a build over the flags
            log(f"warning: far-record check skipped: {err}")
    if coastal_hist:
        log(f"distance of records outside basins to the nearest basin: {coastal_hist}")
    if landmask_info:
        log(f"  on land: {land_hist}")
        log(f"  at sea:  {sea_hist}")

    # --- Enrichment -------------------------------------------------------------------------
    if has_iucn_column:
        iucn_source = "download column iucnRedListCategory"
        iucn_map, titles = enrich(client, [], sorted(dataset_keys), enrichment_dir or gbif_dir / "enrichment")
    elif string_keys:
        # COL downloads carry no iucnRedListCategory column; ask GBIF's v2 match service per COL usage key.
        iucn_source = ("GBIF species match v2 (COL XR usage key -> IUCN additionalStatus)" if client is not None
                       else "COL taxonomy pack references (no iucnRedListCategory column in the download)")
        iucn_map, titles = enrich(client, sorted(species_keys), sorted(dataset_keys),
                                  enrichment_dir or gbif_dir / "enrichment", col_keys=True)
    elif client is not None or (enrichment_dir and (enrichment_dir / "iucn_by_species_key.json").exists()):
        iucn_source = "GBIF API /species/{speciesKey}/iucnRedListCategory"
        iucn_map, titles = enrich(client, sorted(species_keys), sorted(dataset_keys),
                                  enrichment_dir or gbif_dir / "enrichment")
    else:
        iucn_source = "unavailable (run build without --no-enrich to populate threatened_count)"
        iucn_map, titles = {}, {}

    dated_years = [pt[2]["year"] for pt in points if pt[2]["year"]]
    temporal_coverage = {"min_year": min(dated_years) if dated_years else 0,
                         "max_year": max(dated_years) if dated_years else 0,
                         "undated_records": len(points) - len(dated_years)}

    # --- Species index & taxonomy aliases (Stage 7) -----------------------------------------
    species_index_path = taxonomy_aliases_path = None
    species_refs_path = None
    species_index_counts: Dict[str, Any] = {}
    checklist: Optional[Dict[str, Any]] = None
    if checklist_path is not None:
        checklist = json.loads(Path(checklist_path).read_text(encoding="utf-8"))
        merged_iucn = {str(k): v for k, v in iucn_map.items()}
        for sk, tot in species_totals.items():
            if tot["iucn"] and not merged_iucn.get(str(sk)):
                merged_iucn[str(sk)] = tot["iucn"]
        outputs = build_species_outputs(checklist, species_totals, merged_iucn, THREATENED_IUCN)
        (staging_dir / "species_index.json").write_text(
            json.dumps(outputs["species_index"], separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
        (staging_dir / "taxonomy_aliases.json").write_text(
            json.dumps(outputs["taxonomy_aliases"], separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
        if outputs.get("species_refs", {}).get("species"):  # 2026-12-14
            (staging_dir / "species_refs.json").write_text(
                json.dumps(outputs["species_refs"], separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
            species_refs_path = f"/releases/{version}/species_refs.json"
        species_index_path = f"/releases/{version}/species_index.json"
        taxonomy_aliases_path = f"/releases/{version}/taxonomy_aliases.json"
        species_index_counts = outputs["species_index"]["counts"]
        log(f"species index: {species_index_counts}")

    # --- Sensitive species (Stage 18 part 1): IUCN CR/EN/VU, CITES-listed or trade-targeted ----------
    sens_rows = []
    sens_synonyms: Dict[str, List[str]] = defaultdict(list)
    if checklist is not None:
        sens_rows = [(r["key"], r["name"], r.get("iucn", "")) for r in outputs["species_index"].get("species", [])]
        for alias, alias_key in (outputs["taxonomy_aliases"].get("aliases") or {}).items():
            sens_synonyms[str(alias_key)].append(alias)
    else:
        sens_rows = [(sk, tot["name"], iucn_map.get(str(sk)) or tot.get("iucn") or "") for sk, tot in species_totals.items() if tot.get("name")]
    sensitive_doc = build_sensitive(sens_rows, sens_synonyms)
    (staging_dir / "sensitive.json").write_text(
        json.dumps({**sensitive_doc, "release_version": version}, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
    log(f"sensitive species: {sensitive_doc['counts']}")

    # --- GRIIS country checklists (Stage 14 part 2): a country-level flag, never a basin verdict --
    griis_path = None
    griis_doc: Optional[Dict[str, Any]] = None
    griis_counts: Dict[str, Any] = {}
    if griis and client is not None:
        accepted = {tot["name"]: sk for sk, tot in species_totals.items() if tot.get("name")}
        synonyms: Dict[str, Any] = {}
        if checklist is not None:
            have = {str(k) for k in species_totals}
            # (Not "key": that name holds the GBIF download key, written to the manifest below.)
            for alias, alias_key in (outputs["taxonomy_aliases"].get("aliases") or {}).items():
                if str(alias_key) in have:
                    synonyms[alias] = alias_key
        try:
            griis_doc = build_griis(client.get_json, accepted, synonyms, enrichment_dir or gbif_dir / "enrichment", log=log)
            (staging_dir / "griis.json").write_text(
                json.dumps({**griis_doc, "release_version": version}, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
            griis_path = f"/releases/{version}/griis.json"
            griis_counts = {"species": len(griis_doc["species"]), "checklists": griis_doc["checklists"]}
        except Exception as exc:  # GRIIS is a secondary flag; the release still builds without it
            log(f"GRIIS skipped: {exc}")

    # --- Country / continent summary (Stage 10) -----------------------------------------------
    country_iucn = {str(k): v for k, v in iucn_map.items()}
    for sk, tot in species_totals.items():
        if tot["iucn"] and not country_iucn.get(str(sk)):
            country_iucn[str(sk)] = tot["iucn"]
    if far_idx:  # 2026-12-13: a species' countries leave out its far-off records, as its box does
        dropped = far_records.drop_from_country_stats(country_stats, points, far_idx)
        log(f"countries: {dropped:,} far-off records left out of the country counts")
    country_doc = build_country_summary(country_stats, country_iucn, THREATENED_IUCN, version)
    (staging_dir / "countries.json").write_text(
        json.dumps(country_doc, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
    countries_path = f"/releases/{version}/countries.json"
    log(f"countries: {len(country_doc['countries'])} ({len(country_doc['continents'])} continents)")

    # --- States and provinces (2026-12-12): Natural Earth admin-1 within each record's own country -----
    states_layer: Dict[str, Any] = {}
    if admin1 is not None:
        regions, region_rings = admin1_mod.load_regions(Path(admin1))
        which, how = admin1_mod.assign(regions, region_rings, [(r[0], r[1], r[2]) for r in state_rows], admin1_near_km)
        if len(which) != len(points):
            raise RuntimeError(f"states: {len(which)} lookups for {len(points)} record points")
        for (_lon, _lat, props), rid in zip(points, which):  # the state on each record, for place filtering on the map
            if rid >= 0:
                props["adm1"] = regions[rid]["key"]
        # 2026-12-13: far-off records keep their state on the map (place filters) but are left out of the counts
        keep = [i for i in range(len(state_rows)) if i not in far_idx] if far_idx else None
        states_doc = admin1_mod.build_states_summary(regions, [state_rows[i] for i in keep] if keep is not None else state_rows,
                                                     [which[i] for i in keep] if keep is not None else which,
                                                     country_iucn, THREATENED_IUCN, version, admin1_near_km, how)
        (staging_dir / "states.json").write_text(
            json.dumps(states_doc, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
        states_layer = {"path": f"/releases/{version}/states.json", "count": len(states_doc["states"]),
                        "schema": states_doc["schema"], "near_km": admin1_near_km, "assignment": how,
                        "source": {"file": Path(admin1).name, "citation": admin1_mod.NE_CITATION}}
        log(f"states: {len(states_doc['states'])} divisions; records inside {how['inside']:,}, within "
            f"{admin1_near_km:g} km {how['near']:,}, no state {how['none'] + how['no_divisions'] + how['no_country']:,}")
        del state_rows[:], region_rings

    # --- BasinATLAS environment (Stage 8) ----------------------------------------------------
    atlas_by_level: Dict[int, Dict[str, Any]] = {}
    if basinatlas_dir is not None:
        for lvl in sorted({level, *(extra_levels or {})}):
            f = Path(basinatlas_dir) / f"basinatlas_lev{lvl:02d}.json"
            if f.exists():
                atlas_by_level[lvl] = load_basinatlas(f)
                log(f"BasinATLAS level {lvl}: {atlas_by_level[lvl]['count']:,} basins")
    atlas_primary = atlas_by_level.get(level)

    # --- Basin features & shards ------------------------------------------------------------
    n_shards = sum(1 for a in agg.values() if a.get("n")) if base_doc else len(basins)
    use_sqlite = shard_format == "sqlite" or (shard_format == "auto" and (level >= 7 or n_shards > MAX_JSON_SHARDS))
    basin_features: List[Dict[str, Any]] = []
    shard_payloads: Dict[str, Dict[str, Any]] = {}
    threatened_species_total: set = set()
    for bidx, feat in enumerate(basins):
        props = feat["properties"]
        a = agg.get(bidx)
        if base_doc is not None and not (a and a.get("n")):
            continue  # 2026-12-14: on a shared base, the base draws and describes basins without records
        species_list: List[Dict[str, Any]] = []
        threatened_records = 0
        if a:
            for sk, sp in a["species"].items():
                cat = sp["iucnRedListCategory"] or iucn_map.get(str(sk), "")
                sp["iucnRedListCategory"] = cat
                if cat in THREATENED_IUCN:
                    threatened_records += sp["count"]
                    threatened_species_total.add(sk)
                species_list.append(sp)
        species_list.sort(key=lambda s: (-s["count"], s["scientificName"]))
        intro_records, intro_species = basin_totals(species_list)
        hybas_id = props["hybas_id"]
        scalar = {
            "hybas_id": hybas_id,
            "pfaf_id": props["pfaf_id"],
            "basin_name": props["basin_name"],
            "sub_area_km2": round(float(props["sub_area_km2"]), 1),
            "up_area_km2": round(float(props["up_area_km2"]), 1),
            "occurrence_count": a["n"] if a else 0,
            "species_count": len(species_list),
            "threatened_count": threatened_records,
            "introduced_count": intro_records,
            "introduced_species": intro_species,
            "min_year": (a["min_year"] or 0) if a else 0,
            "max_year": (a["max_year"] or 0) if a else 0,
            "shard_path": f"basins/{hybas_id}.json",
            **tile_scalars(atlas_primary, hybas_id, monthly=level in MONTHLY_TILE_LEVELS),
            **({"stand_in": props["stand_in"]} if props.get("stand_in") else {}),
        }
        basin_features.append({"type": "Feature", "id": hybas_id, "properties": scalar, "geometry": feat["geometry"]})
        datasets = []
        if a:
            for (dkey, dname, lic), cnt in a["datasets"].items():
                datasets.append({"datasetKey": dkey, "datasetName": dname or titles.get(dkey, "") or dkey,
                                 "license": lic, "count": cnt})
        datasets.sort(key=lambda d: (-d["count"], d["datasetKey"]))
        shard_payloads[hybas_id] = {
            "release_version": version,
            "basin": scalar,
            "hydrobasins": {"level": level, "next_down": props.get("next_down"), "main_bas": props.get("main_bas")},
            "bbox": [round(v, 5) for v in geometry_bbox(feat["geometry"])],
            "species": species_list,
            "records_without_species_rank": a["no_species"] if a else 0,
            "temporal_histogram": dict(sorted(a["years"].items())) if a else {},
            "basis_of_record": dict(sorted(a["basis"].items())) if a else {},
            "countries": dict(sorted(a["countries"].items(), key=lambda kv: -kv[1])) if a else {},
            "datasets": datasets,
            "provenance": {"gbif_doi": meta["doi"], "download_key": key},
            **({"environment": basin_environment(atlas_primary, hybas_id)} if atlas_primary else {}),
        }

    # --- New-record alerts (Stage 14 part 3): diff against the previous release's species index --
    alert_counts = write_alerts(
        staging_dir, version, level, shard_payloads, previous_species_index, griis_doc,
        updated=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), site=site_url,
        feed_url=f"{data_url.rstrip('/')}/releases/alerts.atom", dataset=dataset_id)
    log(f"alerts: {alert_counts}")
    (staging_dir / "species_basins.json").write_text(
        json.dumps(species_basins(version, level, shard_payloads), separators=(",", ":")) + "\n", "utf-8")
    profile_doc = profiles(version, level, shard_payloads)
    if profile_doc["species"]:
        (staging_dir / "profiles.json").write_text(json.dumps(profile_doc, separators=(",", ":")) + "\n", "utf-8")
    (staging_dir / "cooccurrence.json").write_text(
        json.dumps(cooccurrence(version, level, shard_payloads), separators=(",", ":")) + "\n", "utf-8")

    shard_refs: List[Dict[str, Any]] = []
    if use_sqlite:
        sqlite_paths = _write_sqlite_shards(staging_dir, shard_payloads, prefix_len=max(2, level - 4))
        for feat in basin_features:
            feat["properties"]["shard_path"] = sqlite_paths[feat["properties"]["hybas_id"]]
            shard_payloads[feat["properties"]["hybas_id"]]["basin"]["shard_path"] = feat["properties"]["shard_path"]
        for rel in sorted(set(sqlite_paths.values())):
            f = staging_dir / rel
            shard_refs.append({"path": f"/releases/{version}/{rel}", "sha256": sha256_file(f), "bytes": f.stat().st_size,
                               "format": "sqlite"})
    else:
        for hybas_id, payload in sorted(shard_payloads.items()):
            rel = f"basins/{hybas_id}.json"
            f = staging_dir / rel
            f.write_text(json.dumps(payload, separators=(",", ":")) + "\n", "utf-8")
            shard_refs.append({"hybas_id": hybas_id, "path": f"/releases/{version}/{rel}",
                               "sha256": sha256_file(f), "bytes": f.stat().st_size})
    (staging_dir / "basins" / "index.json").write_text(json.dumps(shard_refs, separators=(",", ":")) + "\n", "utf-8")

    # --- Tiles ------------------------------------------------------------------------------
    citation = gbif_citation(meta)
    attribution = f"GBIF.org (doi:{meta['doi']}); HydroSHEDS / HydroBASINS v1c Level {level}"
    url_prefix = f"/releases/{version}"
    log("tiling basins")
    basin_tiles = build_basin_tiles(basin_features, basin_zooms[0], basin_zooms[1])
    basin_parts = write_partitioned_pmtiles(
        basin_tiles, staging_dir, "basins", url_prefix,
        _tile_layer_metadata(f"HydroBASINS Level {level} Summary",
                             "HydroBASINS polygons with scalar GBIF occurrence and species counts",
                             attribution, "basins", BASIN_SCALAR_FIELDS),
        max_bytes=max_archive_bytes, center_zoom=6,
    )
    del basin_tiles
    log("tiling occurrences")
    # 2026-12-11: family and genus per species (the species index when there is one, so the map's
    # colours match its own taxonomy), for the overview layer that colours dots by family or genus.
    taxon_groups: Dict[str, Tuple[str, str]] = {}
    index_rows = outputs["species_index"].get("species", []) if checklist is not None else []
    for r in index_rows:
        taxon_groups[str(r.get("key"))] = (str(r.get("family") or ""), str(r.get("genus") or "") or str(r.get("name") or "").split(" ")[0])
    for sk, tot in species_totals.items():
        if str(sk) not in taxon_groups:
            taxon_groups[str(sk)] = (str(tot.get("family") or ""), str(tot.get("name") or "").split(" ")[0])
    occ_tiles = build_occurrence_tiles(points, occurrence_zooms[0], occurrence_zooms[1], occurrence_zooms[2],
                                       max_points_per_tile=max_points_per_tile, species_bins=True, taxon_groups=taxon_groups)
    occ_md = _tile_layer_metadata("GBIF Occurrences", "Aggregated bins (overview) and GBIF records (detail)",
                                  attribution, "occurrences",
                                  {**OCCURRENCE_POINT_FIELDS, **({"speciesKey": "String", "taxonKey": "String"} if string_keys else {})})
    occ_md["vector_layers"].append({"id": "occurrence_bins", "description": "Record counts per grid cell",
                                    "fields": {"count": "Number", "max_year": "Number"}})
    occ_md["vector_layers"].append({"id": "species_bins", "description": "Record counts per species per grid cell",
                                    "fields": {"speciesKey": "String" if string_keys else "Number", "scientificName": "String",
                                               "count": "Number", "max_year": "Number"}})
    occ_md["vector_layers"].append({"id": "group_bins", "description": "Record counts per family and genus per grid cell",
                                    "fields": {"family": "String", "genus": "String", "count": "Number", "max_year": "Number"}})
    occ_parts = write_partitioned_pmtiles(occ_tiles, staging_dir, "occurrences", url_prefix, occ_md,
                                          max_bytes=max_archive_bytes, center_zoom=occurrence_zooms[1])
    del occ_tiles

    # --- Locality-name index (2026-12-11) -----------------------------------------------------
    log("indexing locality names")
    localities_spec = locality_index.write_index(staging_dir, url_prefix, locality_index.group_places(locality_rows))
    del locality_rows
    if localities_spec:
        log(f"locality index: {localities_spec['places']:,} places, {localities_spec['records']:,} records, "
            f"{len(localities_spec['prefixes'])} shards, {localities_spec['bytes']:,} bytes")

    # --- River network (Stage 15): NEXT_DOWN tables for upstream/downstream tracing -----------
    network_layers: Dict[str, Any] = (dict(base_doc["manifest"].get("network") or {}) if base_doc
                                      else {f"{level:02d}": write_network(staging_dir, url_prefix, level, basins)})

    # --- Extra HydroBASINS levels (Stage 8) --------------------------------------------------
    level_layers: Dict[str, Any] = {}
    record_basin_ids: Dict[str, List[str]] = {}
    level_counts: Dict[str, Any] = {}
    if extra_levels:
        parent_by_pfaf = {str(f["properties"]["pfaf_id"]): str(f["properties"]["hybas_id"]) for f in basins}
        for lvl in sorted(extra_levels):
            if lvl == level:
                continue
            lvl_basins = load_level(extra_levels[lvl], lvl)
            if scope_bbox is not None or pfaf_prefixes:
                lvl_basins = filter_basins(lvl_basins, bbox=scope_bbox,
                                           pfaf_prefixes=[str(x)[:lvl] for x in pfaf_prefixes] if pfaf_prefixes else None)
            if base_doc is None:
                network_layers[f"{lvl:02d}"] = write_network(staging_dir, url_prefix, lvl, lvl_basins)
            lvl_basins.extend(island_feature(num, lvl, info, cc, ring) for num, info, cc, ring in islands_made)
            log(f"level {lvl}: {len(lvl_basins):,} basins" + (f" ({len(islands_made)} islands)" if islands_made else ""))
            # Same rule as the primary level: the land limit for records on land, the sea limit otherwise.
            snap_rule = (lambda lon, lat: land_snap_km if land_of.get((lon, lat)) else coastal_snap_km) \
                if land_of and land_snap_km > 0 else coastal_snap_km
            lvl_rows = level_rows if lvl not in fine_km else [r for r, km in zip(level_rows, row_km) if km <= fine_km[lvl]]
            if len(lvl_rows) < len(level_rows):
                level_counts[f"vague_l{lvl:02d}"] = len(level_rows) - len(lvl_rows)
                log(f"level {lvl}: {len(level_rows) - len(lvl_rows):,} records with a stated error above {fine_km[lvl]:g} km not counted")
            res = aggregate_level(lvl_basins, lvl_rows, lvl, iucn_map, THREATENED_IUCN, progress=log,
                                  snap_km=snap_rule)
            out = build_level_outputs(lvl_basins, res["agg"], lvl, version, THREATENED_IUCN,
                                      atlas=atlas_by_level.get(lvl), parent_by_pfaf=parent_by_pfaf, parent_level=level,
                                      records_only=base_doc is not None)
            refs = write_level_shards(staging_dir, out["shards"], version, sha256_file)
            zooms = (level_zooms or {}).get(lvl) or DEFAULT_LEVEL_ZOOMS.get(lvl, (0, 8))
            log(f"tiling level {lvl} basins z{zooms[0]}-{zooms[1]}")
            lvl_tiles = build_basin_tiles(out["features"], zooms[0], zooms[1])
            name = f"basins_l{lvl:02d}"
            parts = write_partitioned_pmtiles(
                lvl_tiles, staging_dir, name, url_prefix,
                _tile_layer_metadata(f"HydroBASINS Level {lvl} Summary",
                                     f"HydroBASINS level {lvl} polygons with scalar GBIF counts",
                                     f"GBIF.org (doi:{meta['doi']}); HydroSHEDS / HydroBASINS v1c Level {lvl}",
                                     "basins", BASIN_SCALAR_FIELDS),
                max_bytes=max_archive_bytes, center_zoom=zooms[0])
            del lvl_tiles
            record_basin_ids[f"{lvl:02d}"] = sorted(str(f["properties"]["hybas_id"]) for f in out["features"])
            level_layers[f"{lvl:02d}"] = {
                "level": lvl, "primary": False, "pmtiles": parts, "source_layer": "basins",
                "min_zoom": zooms[0], "max_zoom": zooms[1],
                "shards_template": (f"{url_prefix}/{name}/{{parent_hybas_id}}.json" if out["grouped_by_parent"]
                                    else f"{url_prefix}/{name}/{{hybas_id}}.json"),
                "shard_grouping": f"parent_level_{level:02d}" if out["grouped_by_parent"] else "basin",
                "shard_files": len(refs), "shard_bytes": sum(r["bytes"] for r in refs),
                "basins": len(out["features"]) if base_doc is not None else len(lvl_basins), "assigned_occurrences": res["assigned"],
                "environment": lvl in atlas_by_level,
            }
            level_counts[f"basins_l{lvl:02d}"] = len(out["features"]) if base_doc is not None else len(lvl_basins)
            log(f"level {lvl}: {res['assigned']:,} records in basins ({res.get('snapped', 0):,} snapped), {len(refs):,} shard files")

    # 2026-12-14: on a shared base, the basins this map has, by level: the site leaves them out of the base's
    # drawing so the map's own polygons are not drawn twice (record_basins.json, layers.base.record_basins)
    if base_doc is not None:
        record_basin_ids[f"{level:02d}"] = sorted(str(f["properties"]["hybas_id"]) for f in basin_features)
        (staging_dir / "record_basins.json").write_text(json.dumps(
            {"schema": "basinmap-record-basins/1", "release_version": version, "levels": dict(sorted(record_basin_ids.items()))},
            separators=(",", ":")) + "\n", "utf-8")
        base_doc["layer"]["record_basins"] = {"path": f"{url_prefix}/record_basins.json", "schema": "basinmap-record-basins/1",
                                              "counts": {k: len(v) for k, v in sorted(record_basin_ids.items())}}
    rasters = []
    if raster_tiles_dir is not None:
        rasters.append(pack_raster_layer(raster_tiles_dir, staging_dir, raster_name, url_prefix,
                                         raster_attribution, max_archive_bytes))

    # --- GeoJSON mirrors (only when small enough for the SVG fallback) -----------------------
    # Busiest basin first: the frontend opens the first basin, and verify-http samples it.
    ranked = sorted(basin_features, key=lambda f: (-f["properties"]["occurrence_count"], f["properties"]["hybas_id"]))
    basins_geo = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "id": f["id"], "properties": f["properties"],
         "geometry": round_geometry(simplify_geometry(f["geometry"], 0.003), 4)} for f in ranked]}
    basins_geo_bytes = json.dumps(basins_geo, separators=(",", ":")).encode("utf-8")
    basins_geojson_path = None
    if len(basins_geo_bytes) <= 10_000_000:
        (staging_dir / "basins.geojson").write_bytes(basins_geo_bytes)
        basins_geojson_path = f"{url_prefix}/basins.geojson"
    occ_geojson_path = None
    if len(points) <= 5000:
        occ_fc = {"type": "FeatureCollection", "features": [
            {"type": "Feature", "id": p["gbifID"], "properties": p,
             "geometry": {"type": "Point", "coordinates": [round(lon, 5), round(lat, 5)]}} for lon, lat, p in points]}
        (staging_dir / "occurrences.geojson").write_text(json.dumps(occ_fc, separators=(",", ":")), "utf-8")
        occ_geojson_path = f"{url_prefix}/occurrences.geojson"
    own_ids_path = None
    if own_dataset_key:
        (staging_dir / "snapshot_own_occurrence_ids.json").write_text(json.dumps(sorted(set(own_ids))) + "\n", "utf-8")
        own_ids_path = f"{url_prefix}/snapshot_own_occurrence_ids.json"

    # --- Manifests --------------------------------------------------------------------------
    root_manifest_path = releases_dir / "manifest.json"
    if previous_version is None and root_manifest_path.exists():
        existing = json.loads(root_manifest_path.read_text(encoding="utf-8"))
        cur = existing.get("current_version")
        previous_version = cur if cur and cur != version else existing.get("previous_version")
    if previous_version == version:
        previous_version = None

    all_lon = [b for f in basin_features for b in geometry_bbox(f["geometry"])[0::2]]
    all_lat = [b for f in basin_features for b in geometry_bbox(f["geometry"])[1::2]]
    cov_bbox = [round(min(all_lon), 5), round(min(all_lat), 5), round(max(all_lon), 5), round(max(all_lat), 5)]
    hb_sources = {hb.name: {"sha256": sha256_file(hb), "bytes": hb.stat().st_size} for hb in hydrobasins_paths}
    if checklist_path is not None:
        hb_sources["checklist.json"] = {"sha256": sha256_file(Path(checklist_path)), "bytes": Path(checklist_path).stat().st_size}
    sources = {
        zip_path.name: {"sha256": sha256_file(zip_path), "bytes": zip_path.stat().st_size},
        "download_metadata.json": {"sha256": sha256_file(meta_path), "bytes": meta_path.stat().st_size},
        **({"query.json": {"sha256": sha256_file(query_path), "bytes": query_path.stat().st_size}} if query_path.exists() else {}),
        **hb_sources,
    }
    edir = enrichment_dir or gbif_dir / "enrichment"
    for cache_name in ("iucn_by_species_key.json", "dataset_titles.json"):
        if (edir / cache_name).exists():
            sources[cache_name] = {"sha256": sha256_file(edir / cache_name), "bytes": (edir / cache_name).stat().st_size}

    def layer_spec(parts: List[Dict[str, Any]], source_layer: str, geojson_path: Optional[str],
                   z: Tuple[int, int]) -> Dict[str, Any]:
        first = parts[0]
        spec = {"format": "pmtiles", "source_layer": source_layer, "path": first["path"], "sha256": first["sha256"],
                "bytes": first["bytes"], "min_zoom": z[0], "max_zoom": z[1], "tiles": sum(p["tiles"] for p in parts),
                "cache_control": IMMUTABLE_CACHE_CONTROL, "partitions": parts}
        if geojson_path:
            spec["geojson_path"] = geojson_path
        return spec

    shard_template = f"{url_prefix}/basins/{{hybas_id}}.json" if not use_sqlite else f"{url_prefix}/{{shard_path}}"
    release_manifest: Dict[str, Any] = {
        "schema_version": "1.1.0",
        "current_version": version,
        "previous_version": previous_version,
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "provenance": {
            "gbif_doi": meta["doi"],
            "gbif_download_key": key,
            "gbif_download_created": meta.get("created"),
            "gbif_download_url": meta.get("downloadLink"),
            "gbif_download_format": query_request.get("format"),
            "gbif_total_records": meta.get("totalRecords"),
            "gbif_license": meta.get("license"),
            "gbif_query": query_request,
            "citations": [{"citation": citation, "doi": meta["doi"]}],
            "hydrobasins": {"version": "v1c", "level": level, "file": hydrobasins_paths[0].name,
                            "files": [hb.name for hb in hydrobasins_paths],
                            "scope_bbox": scope_bbox, "pfaf_prefixes": list(pfaf_prefixes or []),
                            "citation": HYDROBASINS_CITATION},
            "iucn_source": iucn_source,
            **({"landmask": {**landmask_info, "citation": LANDMASK_CITATION}} if landmask_info else {}),
            **({"taxonomy": {"source": checklist.get("source"), "taxon": checklist.get("taxon"),
                             "fetched_at": checklist.get("fetched_at"),
                             "source_dataset_key": checklist.get("source_dataset_key"),
                             "key_type": "col" if string_keys else "gbif_backbone",
                             **({"source_doi": checklist["source_doi"]} if checklist.get("source_doi") else {})}}
               if checklist else {}),
            "taxon_keys": "col" if string_keys else "gbif_backbone",
            "sources": sources,
        },
        "temporal_coverage": temporal_coverage,
        "spatial_coverage": {"crs": "EPSG:4326", "bbox": cov_bbox,
                             "center": [round((cov_bbox[0] + cov_bbox[2]) / 2, 5), round((cov_bbox[1] + cov_bbox[3]) / 2, 5)]},
        "counts": {
            "occurrences": len(points),
            "species": len(species_keys),
            "basins": len(basin_features),
            # 2027-01-02: "basins" are those drawn; a map without a shared base draws every basin of the world
            "basins_with_records": sum(1 for f in basin_features if f["properties"]["occurrence_count"]),
            "basins_with_species": sum(1 for f in basin_features if f["properties"]["species_count"]),
            "download_rows": total_rows,
            "unassigned_occurrences": unassigned,
            "invalid_coordinates": skipped,
            "threatened_species": len({*threatened_species_total,
                                       *(k for k, v in species_totals.items()
                                         if (iucn_map.get(str(k)) or v["iucn"]) in THREATENED_IUCN)}),
            "unassigned_kept": unassigned if keep_unassigned else 0,
            "excluded_fossil": excluded_fossil,
            "only_country": only_country,
            "flag_far_records": bool(flag_far_records),
            **({"far_records": far_count, "far_records_species": top_counts(far_species, 25),
                "far_records_countries": top_counts(far_countries, 25)} if flag_far_records else {}),
            **({"offshore_max_km": offshore_max_km, "dropped_offshore": dropped_offshore,
                "dropped_offshore_species": top_counts(offshore_species, 25),
                "dropped_offshore_countries": top_counts(offshore_countries, 25),
                "dropped_offshore_squares": top_counts(offshore_squares, 25),
                "island_basins": len(islands_made), "island_records": island_records} if landmask_info else {}),
            # Stage 16 part 3: coastal snapping (distance bands of records outside every polygon, before snapping)
            "coastal_snap_km": coastal_snap_km,
            "snapped_occurrences": snapped,
            "outside_basin_distance_km": coastal_hist,
            "outside_basin_within_km": coastal.cumulative(coastal_hist) if coastal_hist else {},
            # Stage 16 part 3b: the same split by a finer coastline (only with --landmask)
            "land_snap_km": land_snap_km,
            **({"outside_basin_on_land": landmask_info["on_land"], "outside_basin_at_sea": landmask_info["at_sea"],
                "outside_basin_on_land_within_km": coastal.cumulative(land_hist),
                "outside_basin_at_sea_within_km": coastal.cumulative(sea_hist)} if landmask_info else {}),
            **({"checklist_species": species_index_counts.get("species", 0)} if species_index_counts else {}),
            **level_counts,
            **({"vague_records": vague, "vague_species": top_counts(vague_species, 25)} if fine_km else {}),
            **({"blurred_records": blurred_here} if blurred_here else {}),
            **({"record_rules": rules} if rules else {}),
        },
        "field_definitions": {
            "occurrence_count": "GBIF records whose coordinates fall inside the basin polygon",
            "species_count": "Distinct GBIF speciesKey values (records identified to species rank or below)",
            "threatened_count": f"Records of species with IUCN Red List category in {list(THREATENED_IUCN)}",
            **ESTABLISHMENT_FIELDS,
            "min_year": "Earliest record year (0 when no dated records)",
            "max_year": "Latest record year (0 when no dated records)",
        },
        "attribution": attribution,
        "licenses": sorted(l for l in licenses if l),
        "limits": {"max_archive_bytes": max_archive_bytes, "cdn_cache_ceiling_bytes": CDN_CACHE_CEILING_BYTES},
        "layers": {
            "basins": layer_spec(basin_parts, "basins", basins_geojson_path, basin_zooms),
            "occurrences": layer_spec(occ_parts, "occurrences", occ_geojson_path, (occurrence_zooms[0], occurrence_zooms[2])),
            "occurrence_bins_max_zoom": occurrence_zooms[1] - 1,
            "occurrence_point_fields": sorted(OCCURRENCE_POINT_FIELDS),
            "place_bin_zooms": dict(PLACE_BIN_ZOOMS),  # 2026-12-12: overview bins split by country / state from these zooms
            "species_bins": {"source_layer": "species_bins", "max_zoom": occurrence_zooms[1] - 1,
                             "fields": ["speciesKey", "scientificName", "count", "max_year"]},
            "group_bins": {"source_layer": "group_bins", "max_zoom": occurrence_zooms[1] - 1,
                           "fields": ["family", "genus", "count", "max_year"]},
            **({"localities": localities_spec} if localities_spec else {}),
            "basin_shards_format": "sqlite" if use_sqlite else "json",
            "basin_shards_template": shard_template,
            "basin_shards_index": f"{url_prefix}/basins/index.json",
            "basin_shards_count": len(shard_refs),
            "basin_shards": shard_refs,
            **({"rasters": rasters} if rasters else {}),
            **({"snapshot_own_occurrence_ids": own_ids_path} if own_ids_path else {}),
            **({"species_index": species_index_path, "taxonomy_aliases": taxonomy_aliases_path}
               if species_index_path else {}),
            **({"species_refs": species_refs_path} if species_refs_path else {}),  # 2026-12-14
            "countries": {"path": countries_path, "count": len(country_doc["countries"]),
                          "schema": country_doc["schema"]},
            **({"states": states_layer} if states_layer else {}),
            "network": network_layers,
            **({"base": base_doc["layer"]} if base_doc else {}),
            "cooccurrence": {"path": f"/releases/{version}/cooccurrence.json", "level": level,
                             "schema": "basinmap-cooccurrence/1"},
            **({"profiles": {"path": f"/releases/{version}/profiles.json", "level": level,
                             "schema": "basinmap-profiles/1"}} if profile_doc["species"] else {}),
            "species_basins": {"path": f"/releases/{version}/species_basins.json", "level": level,
                               "schema": "basinmap-species-basins/1"},
            "basin_species": {"path": f"/releases/{version}/basin_species.json", "level": level,
                              "schema": "basinmap-basin-species/1"},
            "alerts": {"json": f"/releases/{version}/alerts.json", "csv": f"/releases/{version}/alerts.csv",
                       "atom": f"/releases/{version}/alerts.atom", **alert_counts},
            "sensitive": {"path": f"/releases/{version}/sensitive.json", "schema": "basinmap-sensitive/1",
                          **sensitive_doc["counts"]},
            **({"griis": {"path": griis_path, "schema": "basinmap-griis/1", **griis_counts,
                          "source": GRIIS_SOURCE}} if griis_path else {}),
            **({"basin_levels": {
                f"{level:02d}": {"level": level, "primary": True, "layer": "basins",
                                 "min_zoom": basin_zooms[0], "max_zoom": basin_zooms[1],
                                 "shards_template": shard_template, "shard_grouping": "basin",
                                 "environment": atlas_primary is not None},
                **level_layers}} if level_layers or atlas_primary else {}),
        },
        **({"environment": {**field_spec(),
                            "levels": sorted(f"{l:02d}" for l in atlas_by_level),
                            "tile_monthly": {**tile_monthly_spec(),
                                             "levels": [f"{l:02d}" for l in sorted(atlas_by_level)
                                                        if l in MONTHLY_TILE_LEVELS]},
                            "observed_ranges": {f"{l:02d}": a.get("observed_ranges", {})
                                                for l, a in sorted(atlas_by_level.items())}}}
           if atlas_by_level else {}),
        "overlays": {"approved_observations": {"format": "geojson", "path": "/overlays/approved.geojson",
                                               "cache_control": MUTABLE_CACHE_CONTROL}},
    }
    # 2026-12-11: species whose record count fell sharply since the live release (a warning in the build summary)
    prev_rows = record_drops.load_previous(previous_species_counts)
    if prev_rows is not None:
        drops = record_drops.compare(prev_rows, {str(k): int(v["count"]) for k, v in species_totals.items()},
                                     previous_counts_version)
        release_manifest["record_drops"] = drops
        log(f"record drops against {previous_counts_version or 'the live release'}: {drops['flagged']:,} species lost more "
            f"than {drops['rule']['min_share']:.0%} and {drops['rule']['min_records']:,} records"
            + "".join(f"; {d[0]} {d[2]:,} -> {d[3]:,}" for d in drops["listed"][:5]))
    (staging_dir / "release_manifest.json").write_text(json.dumps(release_manifest, indent=2) + "\n", "utf-8")

    # The root manifest is fetched on every visit: keep it small (sample shard only).
    root_manifest = json.loads(json.dumps(release_manifest))
    busiest = ranked[0]["properties"]["shard_path"] if ranked else ""
    sample = [r for r in shard_refs if r["path"].endswith("/" + busiest)] or shard_refs[:1]
    root_manifest["layers"]["basin_shards"] = sample[:1]

    if target_dir.exists() and force:
        shutil.rmtree(target_dir)
    staging_dir.rename(target_dir)
    root_manifest_path.write_text(json.dumps(root_manifest, indent=2) + "\n", "utf-8")
    return release_manifest


def pack_raster_layer(tiles_dir: Path, staging_dir: Path, name: str, url_prefix: str, attribution: str,
                      max_bytes: int) -> Dict[str, Any]:
    """Pack a ``{z}/{x}/{y}.webp`` tree (gdal2tiles / rio-rgbify output) into WebP raster PMTiles."""
    tiles: Dict[Tuple[int, int, int], bytes] = {}
    for f in tiles_dir.rglob("*.webp"):
        rel = f.relative_to(tiles_dir).parts
        if len(rel) != 3:
            continue
        data = f.read_bytes()
        if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            raise ValueError(f"{f} is not a WebP image")
        tiles[(int(rel[0]), int(rel[1]), int(Path(rel[2]).stem))] = data
    if not tiles:
        raise ValueError(f"No z/x/y.webp tiles found under {tiles_dir}")
    md = {"name": name, "format": "webp", "type": "baselayer", "attribution": attribution, "version": "2"}
    parts = write_partitioned_pmtiles(tiles, staging_dir, name, url_prefix, md, max_bytes=max_bytes,
                                      tile_type=TILE_TYPE_WEBP)
    return {"id": name, "format": "pmtiles", "tile_type": "webp", "tile_size": 256,
            "path": parts[0]["path"], "sha256": parts[0]["sha256"], "bytes": parts[0]["bytes"],
            "min_zoom": min(p["min_zoom"] for p in parts), "max_zoom": max(p["max_zoom"] for p in parts),
            "attribution": attribution, "cache_control": IMMUTABLE_CACHE_CONTROL, "partitions": parts}


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def parse_args(argv: Optional[Sequence[str]] = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    p.add_argument("--api-base", default=GBIF_API)
    p.add_argument("--workdir", type=Path, default=SCRIPT_DIR / "work")
    sub = p.add_subparsers(dest="command", required=True)

    s = sub.add_parser("count", help="Pre-flight record count via occurrence search")
    s.add_argument("--query", type=Path, default=SCRIPT_DIR / "queries" / "pilot_willamette.json")

    s = sub.add_parser("request", help="Submit an asynchronous GBIF Occurrence Download")
    s.add_argument("--query", type=Path, default=SCRIPT_DIR / "queries" / "pilot_willamette.json")
    s.add_argument("--max-records", type=int, default=DEFAULT_MAX_RECORDS)
    s.add_argument("--force", action="store_true")
    s.add_argument("--dry-run", action="store_true")

    s = sub.add_parser("fetch", help="Wait for a download key and save zip + DOI metadata + checksums")
    s.add_argument("--key", required=True)
    s.add_argument("--poll-seconds", type=float, default=60.0)

    s = sub.add_parser("fetch-hydrobasins", help="Download a HydroBASINS v1c region/level zip")
    s.add_argument("--region", default="na", choices=(*HYDROBASINS_REGIONS, "all"),
                   help="HydroBASINS region, or 'all' for the nine regions (global taxa)")
    s.add_argument("--level", type=int, default=6)

    for name in ("build", "run"):
        s = sub.add_parser(name)
        if name == "build":
            s.add_argument("--gbif-dir", type=Path, required=True, help="Directory written by `fetch`")
        else:
            s.add_argument("--query", type=Path, default=SCRIPT_DIR / "queries" / "pilot_willamette.json")
            s.add_argument("--max-records", type=int, default=DEFAULT_MAX_RECORDS)
            s.add_argument("--region", default="na", choices=(*HYDROBASINS_REGIONS, "all"))
        s.add_argument("--hydrobasins", type=Path, nargs="+", required=(name == "build"),
                       help="HydroSHEDS hybas_*_levNN_v1c.zip, .shp, or GeoJSON (several regions allowed)")
        s.add_argument("--coastal-snap-km", type=float, default=0.0,
                       help="Stage 16: assign records outside every basin to the nearest basin within this many km "
                            "(0 = off; the manifest reports the distance histogram either way)")
        s.add_argument("--land-snap-km", type=float, default=0.0,
                       help="Stage 16: with --landmask, assign records on land outside every basin to the nearest basin "
                            "within this many km (0 = off)")
        s.add_argument("--landmask", type=Path, default=None,
                       help="Finer land polygons (GSHHG shapefile zip, .shp or GeoJSON) for the coastal rule; "
                            "a missing file is skipped")
        s.add_argument("--landmask-member", default="", help="Shapefile inside the zip, e.g. GSHHS_shp/h/GSHHS_h_L1.shp")
        s.add_argument("--base", type=Path, default=None, dest="base_dir",
                       help="2026-12-14: build on a shared base (a folder with its base_manifest.json and islands.json, "
                            "base_build.py): only basins with records are written; the base has the others")
        s.add_argument("--admin1", type=Path, default=None,
                       help="Natural Earth ne_10m_admin_1_states_provinces (.shp with its .dbf beside it, a folder or "
                            "a zip): write states.json (states and provinces); a missing file is skipped")
        s.add_argument("--admin1-near-km", type=float, default=10.0,
                       help="Records outside their country's divisions go to the nearest one within this many km")
        s.add_argument("--offshore-max-km", type=float, default=1.0,
                       help="With --landmask, leave out records at sea more than this many km from the shoreline "
                            "(0 = keep them all)")
        s.add_argument("--no-far-record-flags", dest="flag_far_records", action="store_false",
                       help="Do not flag records far from the rest of their species' records (far_records.py); "
                            "for maps where a lone record in a new place is the point (invasive watch list)")
        s.add_argument("--no-island-basins", dest="island_basins", action="store_false",
                       help="Do not count records on islands HydroBASINS leaves out in stand-in island basins (GSHHG)")
        s.add_argument("--keep-unassigned", action="store_true",
                       help="Keep records outside every basin in the occurrence tiles (global taxa, coasts)")
        s.add_argument("--extra-hydrobasins", type=Path, nargs="+", default=None,
                       help="HydroBASINS files for extra levels (e.g. all hybas_*_lev03 and lev08 zips); "
                            "level read from the file name")
        s.add_argument("--basinatlas-dir", type=Path, default=None,
                       help="Folder with basinatlas_levNN.json from hydroatlas.py extract")
        s.add_argument("--previous-species-index", type=Path, default=None,
                       help="Stage 14: basin_species.json of the live release, for new-record alerts")
        s.add_argument("--previous-species-counts", type=Path, default=None,
                       help="species_index.json of the live release: flags species whose record count fell sharply")
        s.add_argument("--previous-counts-version", default=None, help="Version of that species index (for the summary)")
        s.add_argument("--site-url", default="https://basinmap.org", help="Site used in alert links")
        s.add_argument("--dataset-id", default="default", help="Stage 16: dataset id, for links into this dataset")
        s.add_argument("--data-url", default="https://data.basinmap.org", help="Public data host (alert feed address)")
        s.add_argument("--griis", action="store_true",
                       help="Stage 14: look up each species in the GRIIS country checklists on GBIF (country-level flag)")
        s.add_argument("--level-zoom", type=int, nargs=3, action="append", default=None,
                       metavar=("LEVEL", "MIN", "MAX"), help="Tile zoom range for an extra level")
        s.add_argument("--checklist", type=Path, default=None,
                       help="checklist.json from taxonomy.py fetch: adds species_index.json + taxonomy_aliases.json")
        s.add_argument("--level", type=int, default=None)
        s.add_argument("--version", default="v0.2.0")
        s.add_argument("--previous-version", default=None,
                       help="Live current_version to retain for rollback (e.g. v0.1.0-demo)")
        s.add_argument("--output-root", type=Path, default=SCRIPT_DIR.parent / "build-r2")
        s.add_argument("--bbox", type=float, nargs=4, default=None, metavar=("W", "S", "E", "N"))
        s.add_argument("--pfaf-prefix", action="append", default=None)
        s.add_argument("--no-enrich", action="store_true", help="Skip GBIF IUCN/dataset-title lookups")
        s.add_argument("--own-dataset-key", default=None, help="basinmap.org GBIF dataset key for overlay dedup")
        s.add_argument("--max-archive-mb", type=float, default=MAX_ARCHIVE_BYTES / 1e6)
        s.add_argument("--basin-zooms", type=int, nargs=2, default=(0, 10))
        s.add_argument("--occurrence-zooms", type=int, nargs=3, default=(0, 9, 14),
                       metavar=("MIN", "POINT_MIN", "MAX"))
        s.add_argument("--max-points-per-tile", type=int, default=4000)
        s.add_argument("--shard-format", choices=("auto", "json", "sqlite"), default="auto")
        s.add_argument("--raster-tiles-dir", type=Path, default=None, help="{z}/{x}/{y}.webp tree to pack")
        s.add_argument("--raster-name", default="hillshade")
        s.add_argument("--raster-attribution", default="")
        s.add_argument("--force", action="store_true")
    return p.parse_args(argv)


def group_hydrobasins_by_level(paths: Sequence[Path]) -> Dict[int, List[Path]]:
    """{level: [files]} from HydroSHEDS names like hybas_na_lev08_v1c.zip."""
    out: Dict[int, List[Path]] = {}
    for p in paths:
        m = re.search(r"lev(\d{2})", Path(p).name, re.IGNORECASE)
        if not m:
            raise ValueError(f"Cannot read the HydroBASINS level from {Path(p).name}")
        out.setdefault(int(m.group(1)), []).append(Path(p))
    return out


def _build_from_args(args: argparse.Namespace, gbif_dir: Path, hydrobasins: Sequence[Path]) -> Dict[str, Any]:
    client = None if args.no_enrich else client_from_env(args.api_base)
    max_bytes = int(args.max_archive_mb * 1e6)
    if max_bytes > MAX_ARCHIVE_BYTES:
        raise ValueError("--max-archive-mb may not exceed 500 (hosting plan Section 4.3)")
    return build_release_from_download(
        gbif_dir, hydrobasins, args.version, args.output_root,
        previous_version=args.previous_version, basin_level=args.level, bbox=args.bbox,
        pfaf_prefixes=args.pfaf_prefix, client=client, own_dataset_key=args.own_dataset_key,
        max_archive_bytes=max_bytes, basin_zooms=tuple(args.basin_zooms),
        occurrence_zooms=tuple(args.occurrence_zooms), max_points_per_tile=args.max_points_per_tile,
        shard_format=args.shard_format, raster_tiles_dir=args.raster_tiles_dir, raster_name=args.raster_name,
        raster_attribution=args.raster_attribution, force=args.force,
        keep_unassigned=args.keep_unassigned, checklist_path=args.checklist,
        extra_levels=group_hydrobasins_by_level(args.extra_hydrobasins) if args.extra_hydrobasins else None,
        basinatlas_dir=args.basinatlas_dir,
        level_zooms={lvl: (lo, hi) for lvl, lo, hi in args.level_zoom} if args.level_zoom else None,
        griis=args.griis,
        previous_species_index=args.previous_species_index,
        previous_species_counts=args.previous_species_counts, previous_counts_version=args.previous_counts_version,
        site_url=args.site_url, data_url=args.data_url, dataset_id=args.dataset_id,
        coastal_snap_km=args.coastal_snap_km,
        land_snap_km=args.land_snap_km,
        landmask=args.landmask if args.landmask and Path(args.landmask).is_file() else None,
        landmask_member=args.landmask_member,
        offshore_max_km=args.offshore_max_km,
        island_basins=args.island_basins,
        admin1=args.admin1 if args.admin1 and (Path(args.admin1).exists()) else None,
        admin1_near_km=args.admin1_near_km,
        flag_far_records=args.flag_far_records,
        base_dir=getattr(args, "base_dir", None),
    )


def _summary(manifest: Dict[str, Any]) -> Dict[str, Any]:
    layers = manifest["layers"]
    archives = [p for name in ("basins", "occurrences") for p in layers[name]["partitions"]]
    archives += [p for r in layers.get("rasters", []) for p in r["partitions"]]
    return {"version": manifest["current_version"], "doi": manifest["provenance"]["gbif_doi"],
            "counts": manifest["counts"], "archives": [{"path": a["path"], "bytes": a["bytes"],
                                                        "zooms": [a["min_zoom"], a["max_zoom"]]} for a in archives]}


def main(argv: Optional[Sequence[str]] = None) -> int:
    args = parse_args(argv)
    client = client_from_env(args.api_base)
    if args.command == "count":
        query = load_query(args.query)
        print(json.dumps({"query": str(args.query), "count": client.count_predicate(query["request"]["predicate"])}))
    elif args.command == "request":
        print(json.dumps(request_download(client, load_query(args.query), args.max_records, args.force,
                                          args.dry_run), indent=2))
    elif args.command == "fetch":
        out = fetch_download(client, args.key, args.workdir, poll_seconds=args.poll_seconds)
        print(json.loads((out / "provenance.json").read_text())["citation"])
        print(out)
    elif args.command == "fetch-hydrobasins":
        regions = HYDROBASINS_REGIONS if args.region == "all" else (args.region,)
        for region in regions:
            print(fetch_hydrobasins(client, region, args.level, args.workdir))
    elif args.command == "build":
        print(json.dumps(_summary(_build_from_args(args, args.gbif_dir, args.hydrobasins)), indent=2))
    elif args.command == "run":
        res = request_download(client, load_query(args.query), args.max_records, args.force)
        log(f"submitted GBIF download {res['key']} (expected ~{res['expected_records']} records)")
        gbif_dir = fetch_download(client, res["key"], args.workdir)
        regions = HYDROBASINS_REGIONS if args.region == "all" else (args.region,)
        hb = args.hydrobasins or [fetch_hydrobasins(client, r, args.level or 6, args.workdir) for r in regions]
        print(json.dumps(_summary(_build_from_args(args, gbif_dir, hb)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
