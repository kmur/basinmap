#!/usr/bin/env python3
"""Shared basin base (large-maps plan, stage 1; docs/shared-base-design.md).

Builds, once per HydroBASINS / BasinATLAS / GSHHG version, the world data every map repeats today:

* basin polygons for each level (3, 6, 8) as PMTiles, with the same tile properties a map's basin tiles carry
  for a basin with no records (zero counts, climate and environment values, monthly temperature and rainfall at
  levels 3 and 6), so the site can draw "no records" and every climate colouring from the base alone;
* a per-basin file for every basin (identity, river data, bounding box, environment), grouped like a map's
  files (level 8 by its level 6 parent);
* the river network tables;
* stand-in basins for islands HydroBASINS leaves out (owner decision 2026-12-14: islands live in the base), every
  GSHHG level-1 land ring of at least ``--island-min-km2`` that no level 6 basin covers, numbered 1..N in the
  order of the GSHHG file (stable for a given base).

Output: ``<output-root>/base/<base id>/`` with ``base_manifest.json`` (written last). A base is immutable: a new
source version gets a new base id. Maps built against a base carry only basins with records (stage 1, step 2).

    python3 data-pipeline/base_build.py build --hydrobasins work/hydrobasins/hybas_*_lev0[368]_v1c.zip \\
        --basinatlas-dir work/hydroatlas --landmask work/gshhg/gshhg-shp-2.3.7.zip \\
        --landmask-member GSHHS_shp/h/GSHHS_h_L1.shp --base-id hb-v1c-ha-v10-1 --output-root build-base

    # islands only (how many, how big, how many outline points) before choosing --island-min-km2:
    python3 data-pipeline/base_build.py build ... --islands-only

    python3 data-pipeline/base_build.py publish --root build-base --base-id hb-v1c-ha-v10-1 \\
        --bucket basinmap-public-data-staging --mode s3 --jobs 32
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import climate_table as climate_mod  # noqa: E402
import landmask as landmask_mod  # noqa: E402
from basin_levels import DEFAULT_LEVEL_ZOOMS, build_level_outputs, load_level, write_shards  # noqa: E402
from hydroatlas import load_attributes as load_basinatlas, tile_monthly_spec  # noqa: E402
from hydrobasins import BasinIndex  # noqa: E402
from network import write_network  # noqa: E402
from release_tiling import BASIN_SCALAR_FIELDS, build_basin_tiles, write_partitioned_pmtiles  # noqa: E402

SCHEMA = "basinmap-base/1"
PRIMARY_LEVEL = 6
PRIMARY_ZOOMS = (0, 10)  # the map builds' basins.pmtiles (ingest_gbif_download basin_zooms)
BASE_ID_RE = r"^[a-z0-9][a-z0-9.-]{2,60}$"
MAX_ARCHIVE_BYTES = 290 * 1024 * 1024
ISLAND_REPORT_THRESHOLDS = (0.01, 0.1, 1.0, 10.0, 100.0, 1000.0)
# The same threatened categories the map builds use; the base has no records, so this only fills zero counts.
THREATENED_IUCN = ("CR", "EN", "VU")


def log(msg: str) -> None:
    print(f"[base] {msg}", file=sys.stderr, flush=True)


# --- islands ------------------------------------------------------------------------------------------------------

def uncovered_islands(rings: Iterable[Sequence[Tuple[float, float]]], covered: Callable[[float, float], bool],
                      min_area_km2: float, max_area_km2: float = 100_000.0) -> List[Tuple[int, Dict[str, Any]]]:
    """GSHHG land rings HydroBASINS does not cover: [(ring index, {"ring", "area_km2"})] in file order.

    Same rules as the map builds' island stand-ins (``landmask.containing_islands``): continents and very large
    islands (above ``max_area_km2``) are left out, and a ring counts as covered when any of up to 60 of its
    vertices lies in a basin. Unlike the map builds, every qualifying ring is kept, not only rings with records.
    """
    out: List[Tuple[int, Dict[str, Any]]] = []
    for idx, ring in enumerate(rings):
        if len(ring) < 4:
            continue
        area = landmask_mod.ring_area_km2(ring)
        if area < min_area_km2 or area <= 0 or area > max_area_km2:
            continue
        step = max(1, len(ring) // 60)
        if any(covered(ring[k][0], ring[k][1]) for k in range(0, len(ring), step)):
            continue
        out.append((idx, {"ring": [(float(x), float(y)) for x, y in ring], "area_km2": area}))
    return out


def island_report(islands: Sequence[Tuple[int, Dict[str, Any]]]) -> Dict[str, Any]:
    """How many islands and outline points at each minimum area, to choose ``--island-min-km2``."""
    rows = []
    for t in ISLAND_REPORT_THRESHOLDS:
        kept = [info for _, info in islands if info["area_km2"] >= t]
        rows.append({"min_area_km2": t, "islands": len(kept), "outline_points": sum(len(i["ring"]) for i in kept),
                     "total_area_km2": round(sum(i["area_km2"] for i in kept), 1)})
    return {"candidates": len(islands), "by_min_area": rows}


def island_feature(num: int, lvl: int, info: Dict[str, Any]) -> Dict[str, Any]:
    """The map builds' island stand-in (``ingest_gbif_download.island_feature``), without a country (the base has
    no records to tell it)."""
    import ingest_gbif_download as ingest
    return ingest.island_feature(num, lvl, info, "")


# --- build --------------------------------------------------------------------------------------------------------

def _rel_refs(refs: List[Dict[str, Any]], base_id: str) -> List[Dict[str, Any]]:
    """write_shards names release paths; the base lives under /base/<id>/."""
    for r in refs:
        r["path"] = r["path"].replace(f"/releases/{base_id}/", f"/base/{base_id}/", 1)
    return refs


def build_base(
    hydrobasins: Dict[int, List[Path]],
    base_id: str,
    output_root: Path,
    basinatlas_dir: Optional[Path] = None,
    landmask: Optional[Path] = None,
    landmask_member: str = "",
    island_min_km2: float = 1.0,
    islands_only: bool = False,
    max_archive_bytes: int = MAX_ARCHIVE_BYTES,
    force: bool = False,
) -> Dict[str, Any]:
    import re
    from build_release import sha256_file
    from ingest_gbif_download import _tile_layer_metadata

    if not re.match(BASE_ID_RE, base_id):
        raise ValueError(f"bad base id {base_id!r}")
    if PRIMARY_LEVEL not in hydrobasins:
        raise ValueError(f"HydroBASINS level {PRIMARY_LEVEL} is required")
    base_dir = Path(output_root) / "base" / base_id
    if base_dir.exists() and not force:
        raise FileExistsError(f"{base_dir} already exists (a base is immutable; use a new base id)")
    staging = Path(output_root) / "base" / f".staging-{base_id}"
    if staging.exists():
        shutil.rmtree(staging)
    staging.mkdir(parents=True)
    url_prefix = f"/base/{base_id}"
    t0 = time.time()

    primary = load_level(hydrobasins[PRIMARY_LEVEL], PRIMARY_LEVEL)
    log(f"level {PRIMARY_LEVEL}: {len(primary):,} basins")

    islands: List[Tuple[int, Dict[str, Any]]] = []
    island_doc: Dict[str, Any] = {"count": 0}
    if landmask is not None:
        index = BasinIndex(primary)
        cands = uncovered_islands(landmask_mod.rings_from_path(Path(landmask), landmask_member),
                                  lambda x, y: index.lookup(x, y) is not None, min_area_km2=min(island_min_km2, 0.01))
        report = island_report(cands)
        log(f"islands not in HydroBASINS: {json.dumps(report)}")
        if islands_only:
            (staging / "islands_report.json").write_text(json.dumps(report, indent=1) + "\n", "utf-8")
            return {"islands_only": True, "report": report, "report_path": str(staging / "islands_report.json")}
        islands = [(idx, info) for idx, info in cands if info["area_km2"] >= island_min_km2]
        del cands, index
        island_doc = {
            "count": len(islands), "min_area_km2": island_min_km2, "id_prefix": "199",
            "numbering": "1..N in the order of the GSHHG file among the islands kept",
            "source": {"file": Path(landmask).name, "member": landmask_member, "sha256": sha256_file(Path(landmask))},
            "report": report,
        }
        (staging / "islands.json").write_text(json.dumps({
            "schema": "basinmap-base-islands/1", "base_id": base_id,
            "islands": [{"num": n, "gshhg_ring": idx, "area_km2": round(info["area_km2"], 3)}
                        for n, (idx, info) in enumerate(islands, start=1)]}, separators=(",", ":")) + "\n", "utf-8")
    elif islands_only:
        raise ValueError("--islands-only needs --landmask")

    atlas_by_level: Dict[int, Dict[str, Any]] = {}
    if basinatlas_dir is not None:
        for lvl in sorted(hydrobasins):
            f = Path(basinatlas_dir) / f"basinatlas_lev{lvl:02d}.json"
            if f.exists():
                atlas_by_level[lvl] = load_basinatlas(f)
                log(f"BasinATLAS level {lvl}: {atlas_by_level[lvl]['count']:,} basins")

    # The level 6 island stand-ins first: level 8 groups under them by Pfafstetter code.
    primary.extend(island_feature(n, PRIMARY_LEVEL, info) for n, (_, info) in enumerate(islands, start=1))
    parent_by_pfaf = {str(f["properties"]["pfaf_id"]): str(f["properties"]["hybas_id"]) for f in primary}

    levels: Dict[str, Any] = {}
    network: Dict[str, Any] = {}
    shard_files = shard_bytes = 0
    for lvl in sorted(hydrobasins):
        feats = primary if lvl == PRIMARY_LEVEL else load_level(hydrobasins[lvl], lvl)
        if lvl != PRIMARY_LEVEL:
            # Map builds write extra levels' networks before adding islands, the primary level's after.
            network[f"{lvl:02d}"] = write_network(staging, url_prefix, lvl, feats)
            feats.extend(island_feature(n, lvl, info) for n, (_, info) in enumerate(islands, start=1))
        else:
            network[f"{lvl:02d}"] = write_network(staging, url_prefix, lvl, feats)
        grouped = lvl > PRIMARY_LEVEL
        out = build_level_outputs(feats, {}, lvl, base_id, THREATENED_IUCN, atlas=atlas_by_level.get(lvl),
                                  parent_by_pfaf=parent_by_pfaf if grouped else None,
                                  parent_level=PRIMARY_LEVEL if grouped else None)
        refs = _rel_refs(write_shards(staging, out["shards"], base_id, sha256_file), base_id)
        shard_files += len(refs)
        shard_bytes += sum(r["bytes"] for r in refs)
        zooms = PRIMARY_ZOOMS if lvl == PRIMARY_LEVEL else DEFAULT_LEVEL_ZOOMS.get(lvl, (0, 8))
        log(f"level {lvl}: {len(feats):,} basins, {len(refs):,} files; tiling z{zooms[0]}-{zooms[1]}")
        tiles = build_basin_tiles(out["features"], zooms[0], zooms[1])
        name = f"basins_l{lvl:02d}"
        parts = write_partitioned_pmtiles(
            tiles, staging, name, url_prefix,
            _tile_layer_metadata(f"HydroBASINS Level {lvl} base", f"HydroBASINS level {lvl} polygons, environment and zero counts",
                                 f"HydroSHEDS / HydroBASINS v1c Level {lvl}" + ("; BasinATLAS v1.0" if lvl in atlas_by_level else ""),
                                 "basins", BASIN_SCALAR_FIELDS),
            max_bytes=max_archive_bytes, center_zoom=zooms[0])
        del tiles
        folder = f"basins_l{lvl:02d}"
        levels[f"{lvl:02d}"] = {
            "level": lvl, "primary": lvl == PRIMARY_LEVEL, "pmtiles": parts, "source_layer": "basins",
            "min_zoom": zooms[0], "max_zoom": zooms[1],
            "shards_template": f"{url_prefix}/{folder}/{{parent_hybas_id}}.json" if grouped else f"{url_prefix}/{folder}/{{hybas_id}}.json",
            "shard_grouping": f"parent_level_{PRIMARY_LEVEL:02d}" if grouped else "basin",
            "shard_files": len(refs), "shard_bytes": sum(r["bytes"] for r in refs),
            "basins": len(feats), "environment": lvl in atlas_by_level,
        }
        if lvl != PRIMARY_LEVEL:
            del feats
        del out

    addons: Dict[str, Any] = {}
    if PRIMARY_LEVEL in atlas_by_level:
        climate = write_climate_addon(staging, atlas_by_level[PRIMARY_LEVEL], base_id)
        addons["climate"] = {**climate, "path": f"{url_prefix}/{climate_mod.ADDON_PATH}"}

    sources = {p.name: {"sha256": sha256_file(p), "bytes": p.stat().st_size}
               for paths in hydrobasins.values() for p in paths}
    manifest = {
        "schema": SCHEMA,
        "base_id": base_id,
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "primary_level": PRIMARY_LEVEL,
        "levels": levels,
        "network": network,
        "islands": island_doc,
        "tile_monthly": tile_monthly_spec() if atlas_by_level else None,
        "basin_fields": BASIN_SCALAR_FIELDS,
        "addons": addons,
        "sources": {"hydrobasins": sources,
                    "basinatlas": sorted(f"basinatlas_lev{l:02d}.json" for l in atlas_by_level),
                    "hydrobasins_citation": ("Lehner, B., Grill G. (2013): Global river hydrography and network routing: "
                                             "baseline data and new approaches to study the world's large river systems. "
                                             "Hydrological Processes, 27(15): 2171-2186.")},
        "totals": {"shard_files": shard_files, "shard_bytes": shard_bytes},
        "note": "Shared basin data for maps built against this base (docs/shared-base-design.md). Immutable.",
    }
    (staging / "base_manifest.json").write_text(json.dumps(manifest, indent=1) + "\n", "utf-8")
    if base_dir.exists():
        shutil.rmtree(base_dir)
    staging.rename(base_dir)
    files = [p for p in base_dir.rglob("*") if p.is_file()]
    summary = {"base_id": base_id, "dir": str(base_dir), "files": len(files),
               "bytes": sum(p.stat().st_size for p in files), "islands": island_doc.get("count", 0),
               "levels": {k: {"basins": v["basins"], "shard_files": v["shard_files"],
                              "pmtiles_bytes": sum(p["bytes"] for p in v["pmtiles"])} for k, v in levels.items()},
               "seconds": round(time.time() - t0, 1)}
    log(json.dumps(summary))
    return summary


# --- addons (2026-12-15) ------------------------------------------------------------------------------------------
# Files added to a base after it was published, under base/<id>/addons/. A base stays immutable: an addon is a new
# key, never a changed one, and publishing one refuses a key that is already there with other content.

def write_climate_addon(base_dir: Path, atlas: Dict[str, Any], base_id: str) -> Dict[str, Any]:
    """addons/climate_l06.json from the level 6 BasinATLAS extract; returns {basins, bytes, sha256}."""
    from build_release import sha256_file
    doc = climate_mod.climate_table(atlas, base_id)
    out = Path(base_dir) / climate_mod.ADDON_PATH
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, separators=(",", ":")) + "\n", "utf-8")
    return {"level": climate_mod.LEVEL, "basins": doc["basins"], "bytes": out.stat().st_size, "sha256": sha256_file(out)}


def build_climate_addon(basinatlas_dir: Path, base_id: str, output_root: Path) -> Dict[str, Any]:
    """The climate table for an existing base: written to <output-root>/base/<id>/addons/ (nothing else)."""
    import re
    if not re.match(BASE_ID_RE, base_id):
        raise ValueError(f"bad base id {base_id!r}")
    f = Path(basinatlas_dir) / f"basinatlas_lev{PRIMARY_LEVEL:02d}.json"
    if not f.exists():
        raise FileNotFoundError(f"missing {f}")
    info = write_climate_addon(Path(output_root) / "base" / base_id, load_basinatlas(f), base_id)
    log(f"climate table: {info['basins']:,} basins, {info['bytes'] / 1e6:.1f} MB")
    return {"base_id": base_id, "addon": climate_mod.ADDON_PATH, **info}


def addon_plan(root: Path, base_id: str, existing: Dict[str, int]) -> List[Dict[str, Any]]:
    """The base's addon files to upload. ``existing``: key -> size already in the bucket under base/<id>/.
    Refuses when the bucket has no finished base of that id, or holds an addon key with a different size."""
    manifest = f"base/{base_id}/base_manifest.json"
    if manifest not in existing:
        raise ValueError(f"{manifest} is not in the bucket: publish or copy the base there first")
    folder = Path(root) / "base" / base_id / "addons"
    files = sorted(p for p in folder.rglob("*") if p.is_file() and not p.name.startswith(".")) if folder.exists() else []
    if not files:
        raise FileNotFoundError(f"no addon files in {folder}")
    plan: List[Dict[str, Any]] = []
    for p in files:
        key = p.relative_to(root).as_posix()
        size = p.stat().st_size
        if key in existing:
            if existing[key] != size:
                raise ValueError(f"{key} is already in the bucket with other content (a base is immutable)")
            continue
        plan.append({"key": key, "local_path": str(p), "bytes": size})
    return plan


def publish_addons(root: Path, base_id: str, bucket: str, client: Any, dry_run: bool = False) -> Dict[str, Any]:
    from publish_release import IMMUTABLE_CACHE_CONTROL
    plan = addon_plan(root, base_id, list_keys(client, bucket, f"base/{base_id}/"))
    out = {"base_id": base_id, "bucket": bucket, "to_upload": [i["key"] for i in plan]}
    if dry_run:
        return {**out, "dry_run": True}
    for i in plan:
        with open(i["local_path"], "rb") as fh:
            client.put_object(Bucket=bucket, Key=i["key"], Body=fh.read(), CacheControl=IMMUTABLE_CACHE_CONTROL,
                              ContentType="application/json")
        log(f"[addons] {i['key']} ({i['bytes']:,} bytes) -> {bucket}")
    return out


# --- publish ------------------------------------------------------------------------------------------------------

def build_base_upload_plan(root: Path, base_id: str) -> List[Dict[str, str]]:
    """Every file of the base, ``base_manifest.json`` last (immutable keys under ``base/<id>/``)."""
    from publish_release import IMMUTABLE_CACHE_CONTROL, MAX_ARCHIVE_BYTES as CDN_MAX, _guess_content_type
    base_dir = Path(root) / "base" / base_id
    manifest = base_dir / "base_manifest.json"
    if not manifest.exists():
        raise FileNotFoundError(f"missing {manifest}")
    doc = json.loads(manifest.read_text(encoding="utf-8"))
    if doc.get("base_id") != base_id or doc.get("schema") != SCHEMA:
        raise ValueError(f"{manifest} is not base {base_id}")
    plan: List[Dict[str, str]] = []
    for p in sorted(base_dir.rglob("*")):
        if not p.is_file() or p.name.startswith(".") or p == manifest:
            continue
        if p.stat().st_size >= CDN_MAX:
            raise ValueError(f"{p} is too large for the CDN; rebuild with smaller partitions")
        plan.append({"key": p.relative_to(root).as_posix(), "local_path": str(p),
                     "cache_control": IMMUTABLE_CACHE_CONTROL, "content_type": _guess_content_type(p)})
    plan.append({"key": manifest.relative_to(root).as_posix(), "local_path": str(manifest),
                 "cache_control": IMMUTABLE_CACHE_CONTROL, "content_type": "application/json"})
    return plan


def publish_base(root: Path, base_id: str, bucket: str, mode: str = "s3", jobs: int = 32, retries: int = 5,
                 dry_run: bool = False) -> Dict[str, Any]:
    import publish_release as pub
    plan = build_base_upload_plan(root, base_id)
    if dry_run:
        return {"base_id": base_id, "bucket": bucket, "objects": len(plan), "dry_run": True}
    if mode == "s3":
        pub.upload_plan_s3(plan, bucket, pub.r2_s3_client(jobs=jobs), jobs=jobs, retries=retries)
    elif mode == "wrangler":
        too_big = [i["key"] for i in plan if Path(i["local_path"]).stat().st_size > pub.WRANGLER_MAX_UPLOAD_BYTES]
        if too_big:
            raise ValueError("wrangler cannot upload: " + ", ".join(too_big))
        cmds = [["npx", "wrangler", "r2", "object", "put", f"{bucket}/{i['key']}", "--remote", "--file", i["local_path"],
                 "--cache-control", i["cache_control"], "--content-type", i["content_type"]] for i in plan]
        pub.run_upload_commands(cmds, jobs=jobs, retries=retries)
    else:
        raise ValueError(f"unsupported mode {mode!r}")
    return {"base_id": base_id, "bucket": bucket, "objects": len(plan)}


# --- copy (staging -> production) --------------------------------------------------------------------------------

def list_keys(client: Any, bucket: str, prefix: str) -> Dict[str, int]:
    """Every object under ``prefix`` in ``bucket``: key -> size in bytes."""
    out: Dict[str, int] = {}
    token = None
    while True:
        kw: Dict[str, Any] = {"Bucket": bucket, "Prefix": prefix, "MaxKeys": 1000}
        if token:
            kw["ContinuationToken"] = token
        page = client.list_objects_v2(**kw)
        for o in page.get("Contents", []) or []:
            out[o["Key"]] = int(o.get("Size", 0))
        if not page.get("IsTruncated"):
            return out
        token = page.get("NextContinuationToken")


def copy_plan(source: Dict[str, int], target: Dict[str, int], base_id: str) -> List[str]:
    """The keys still to copy, ``base_manifest.json`` last. Keys already in the target with the same size (an earlier
    run that stopped part way) are skipped. Refuses when the target already has the base's manifest (a base is
    immutable) or the source has none (not a finished base)."""
    manifest = f"base/{base_id}/base_manifest.json"
    if manifest not in source:
        raise ValueError(f"{manifest} is not in the source bucket: publish the base there first")
    if manifest in target:
        raise ValueError(f"{manifest} is already in the target bucket (a base is immutable)")
    keys = sorted(k for k, n in source.items() if k != manifest and target.get(k) != n)
    return keys + [manifest]


def copy_base(base_id: str, source_bucket: str, target_bucket: str, client: Any, jobs: int = 32, retries: int = 4,
              dry_run: bool = False, sleep: Callable[[float], None] = None) -> Dict[str, Any]:
    """Copy a published base from one bucket to another unchanged (2026-12-14: the base tested on staging goes to
    production byte for byte, with its cache and content headers). Only adds objects; deletes nothing. The manifest
    goes last, after every other object is in place, and the copy is checked by listing the target afterwards."""
    import concurrent.futures
    import time
    sleep = sleep or time.sleep
    prefix = f"base/{base_id}/"
    source = list_keys(client, source_bucket, prefix)
    target = list_keys(client, target_bucket, prefix)
    plan = copy_plan(source, target, base_id)
    summary: Dict[str, Any] = {"base_id": base_id, "source": source_bucket, "target": target_bucket,
                               "objects": len(source), "bytes": sum(source.values()), "to_copy": len(plan),
                               "already_there": len(source) - len(plan)}
    if dry_run:
        return {**summary, "dry_run": True}

    def one(key: str) -> None:
        for attempt in range(retries + 1):
            try:
                try:
                    client.copy_object(Bucket=target_bucket, Key=key, CopySource={"Bucket": source_bucket, "Key": key},
                                       MetadataDirective="COPY")
                except Exception:  # no copy between these buckets: read it and write it
                    got = client.get_object(Bucket=source_bucket, Key=key)
                    extra = {k: got[h] for k, h in (("CacheControl", "CacheControl"), ("ContentType", "ContentType"))
                             if got.get(h)}
                    client.put_object(Bucket=target_bucket, Key=key, Body=got["Body"].read(), **extra)
                return
            except Exception:
                if attempt == retries:
                    raise
                sleep(min(60.0, 2.0 * 2 ** attempt))

    body, last = plan[:-1], plan[-1]
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, jobs)) as pool:
        for fut in concurrent.futures.as_completed([pool.submit(one, k) for k in body]):
            fut.result()
            done += 1
            if done % 2000 == 0 or done == len(body):
                log(f"[copy] {done}/{len(body)} objects")
    after = list_keys(client, target_bucket, prefix)
    missing = [k for k, n in source.items() if k != last and after.get(k) != n]
    if missing:
        raise RuntimeError(f"{len(missing)} objects missing or different in {target_bucket}, e.g. {missing[:3]}; "
                           "the manifest was not copied, so no map can use the base there yet: run again")
    one(last)
    log(f"[copy] base_manifest.json copied: base/{base_id}/ is complete in {target_bucket}")
    return {**summary, "copied": len(plan)}


def main(argv: Optional[List[str]] = None) -> int:
    from ingest_gbif_download import group_hydrobasins_by_level
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build", help="Build a base")
    b.add_argument("--hydrobasins", nargs="+", type=Path, required=True, help="HydroBASINS zips for levels 3, 6 and 8")
    b.add_argument("--base-id", required=True)
    b.add_argument("--output-root", type=Path, default=Path("build-base"))
    b.add_argument("--basinatlas-dir", type=Path)
    b.add_argument("--landmask", type=Path)
    b.add_argument("--landmask-member", default="")
    b.add_argument("--island-min-km2", type=float, default=1.0)
    b.add_argument("--islands-only", action="store_true", help="Only report the islands (no base written)")
    b.add_argument("--max-archive-mb", type=int, default=290)
    p = sub.add_parser("publish", help="Upload a built base (base_manifest.json last)")
    p.add_argument("--root", type=Path, default=Path("build-base"))
    p.add_argument("--base-id", required=True)
    p.add_argument("--bucket", required=True)
    p.add_argument("--mode", choices=["s3", "wrangler"], default="s3")
    p.add_argument("--jobs", type=int, default=32)
    p.add_argument("--retries", type=int, default=5)
    p.add_argument("--dry-run", action="store_true")
    c = sub.add_parser("copy", help="Copy a published base to another bucket unchanged (staging -> production)")
    c.add_argument("--base-id", required=True)
    c.add_argument("--from-bucket", required=True)
    c.add_argument("--to-bucket", required=True)
    c.add_argument("--jobs", type=int, default=32)
    c.add_argument("--dry-run", action="store_true")
    k = sub.add_parser("climate", help="Write the climate table addon for an existing base (addons/climate_l06.json)")
    k.add_argument("--basinatlas-dir", type=Path, required=True)
    k.add_argument("--base-id", required=True)
    k.add_argument("--output-root", type=Path, default=Path("build-base"))
    a = sub.add_parser("publish-addons", help="Upload a base's addons/ files to a bucket that already has the base")
    a.add_argument("--root", type=Path, default=Path("build-base"))
    a.add_argument("--base-id", required=True)
    a.add_argument("--bucket", required=True)
    a.add_argument("--dry-run", action="store_true")
    args = ap.parse_args(argv)
    if args.cmd == "climate":
        print(json.dumps(build_climate_addon(args.basinatlas_dir, args.base_id, args.output_root), indent=1))
        return 0
    if args.cmd == "publish-addons":
        import publish_release as pub
        print(json.dumps(publish_addons(args.root, args.base_id, args.bucket, pub.r2_s3_client(jobs=4),
                                        dry_run=args.dry_run), indent=1))
        return 0
    if args.cmd == "copy":
        import publish_release as pub
        out = copy_base(args.base_id, args.from_bucket, args.to_bucket, pub.r2_s3_client(jobs=args.jobs),
                        jobs=args.jobs, dry_run=args.dry_run)
        print(json.dumps(out, indent=1))
        return 0
    if args.cmd == "build":
        out = build_base(group_hydrobasins_by_level(args.hydrobasins), args.base_id, args.output_root,
                         basinatlas_dir=args.basinatlas_dir, landmask=args.landmask, landmask_member=args.landmask_member,
                         island_min_km2=args.island_min_km2, islands_only=args.islands_only,
                         max_archive_bytes=args.max_archive_mb * 1024 * 1024)
    else:
        out = publish_base(args.root, args.base_id, args.bucket, mode=args.mode, jobs=args.jobs, retries=args.retries,
                           dry_run=args.dry_run)
    print(json.dumps(out, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
