#!/usr/bin/env python3
"""Check the live releases on a basinmap site before promoting (2026-12-11).

Reads the site the way the map does: the worker's health and config, the dataset catalogue, then for each
dataset its manifest, both tile archives (a range request: PMTiles header and size), one basin shard
(checked against its SHA-256), the species index, one locality shard, the alerts file and the oEmbed
endpoint. It also reports what the build itself found worth a look: records left out at sea, species
whose record count fell sharply, and features a dataset lacks until it is rebuilt.

    python3 scripts/check_release.py                       # staging, every dataset
    python3 scripts/check_release.py --site https://basinmap.org --dataset cichlidae

Prints one line per check (OK, WARN or FAIL) and exits 1 when anything failed. Standard library only;
it only reads.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

UA = "basinmap-release-check/1"
OFFSHORE_WARN_SHARE = 0.01  # records left out at sea, as a share of the download, worth a look above this


class Fetcher:
    """GET with an optional byte range: (status, headers, body). Errors come back as status 0 or the HTTP code."""

    def __init__(self, timeout: float = 30.0):
        self.timeout = timeout

    def __call__(self, url: str, byte_range: Optional[Tuple[int, int]] = None) -> Tuple[int, Dict[str, str], bytes]:
        headers = {"User-Agent": UA}
        if byte_range:
            headers["Range"] = f"bytes={byte_range[0]}-{byte_range[1]}"
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read()
        except urllib.error.HTTPError as e:
            return e.code, {}, b""
        except (urllib.error.URLError, OSError) as e:
            return 0, {"error": str(e)}, b""


class Report:
    def __init__(self, out: Callable[[str], None] = print):
        self.rows: List[Tuple[str, str, str, str]] = []
        self.out = out

    def add(self, level: str, scope: str, check: str, detail: str = "") -> None:
        self.rows.append((level, scope, check, detail))
        self.out(f"{level:4}  {scope:16} {check}" + (f": {detail}" if detail else ""))

    def ok(self, *a: str) -> None:
        self.add("OK", *a)

    def warn(self, *a: str) -> None:
        self.add("WARN", *a)

    def fail(self, *a: str) -> None:
        self.add("FAIL", *a)

    @property
    def failed(self) -> int:
        return sum(1 for r in self.rows if r[0] == "FAIL")

    @property
    def warned(self) -> int:
        return sum(1 for r in self.rows if r[0] == "WARN")


class Checker:
    def __init__(self, site: str, fetch: Callable[..., Tuple[int, Dict[str, str], bytes]], report: Report):
        self.site = site.rstrip("/")
        self.fetch = fetch
        self.r = report
        self.data = self.site + "/api/r2"

    def url(self, path: str) -> str:
        return path if path.startswith("http") else self.data + path

    def json(self, url: str) -> Tuple[int, Any]:
        status, _, body = self.fetch(url)
        if status != 200:
            return status, None
        try:
            return status, json.loads(body.decode("utf-8"))
        except ValueError:
            return -1, None

    # --- site ------------------------------------------------------------------------------
    def site_checks(self) -> bool:
        s, h = self.json(self.site + "/api/health")
        if h and h.get("status") == "ok":
            missing = [k for k, v in (h.get("bindings") or {}).items() if not v]
            (self.r.warn if missing else self.r.ok)("site", "worker health",
                                                    f"{h.get('environment', '?')}" + (f"; missing {', '.join(missing)}" if missing else ""))
        else:
            self.r.fail("site", "worker health", f"HTTP {s}")
            return False
        s, cfg = self.json(self.site + "/api/config")
        if cfg is None:
            self.r.fail("site", "config", f"HTTP {s}")
        else:
            pub = str(cfg.get("public_data_url") or "/api/r2")
            self.data = pub.rstrip("/") if pub.startswith("http") else self.site + pub.rstrip("/")
            self.r.ok("site", "config", f"data from {self.data}; submissions {'on' if cfg.get('submissions_enabled') else 'off'}")
        s, _, body = self.fetch(self.site + "/")
        if s == 200 and b"basinmap" in body.lower():
            self.r.ok("site", "home page")
        else:
            self.r.fail("site", "home page", f"HTTP {s}")
        return True

    def catalogue(self) -> List[Dict[str, Any]]:
        s, cat = self.json(self.data + "/releases/datasets.json")
        if not cat or not isinstance(cat.get("datasets"), list):
            self.r.warn("site", "dataset catalogue", f"HTTP {s}: checking the main map only")
            return [{"id": "default", "manifest_path": "/releases/manifest.json"}]
        ids = [d.get("id") for d in cat["datasets"]]
        self.r.ok("site", "dataset catalogue", f"{len(ids)} maps: {', '.join(map(str, ids))}")
        return cat["datasets"]

    # --- one dataset -----------------------------------------------------------------------
    def dataset(self, entry: Dict[str, Any]) -> None:
        did = str(entry.get("id"))
        s, m = self.json(self.url(str(entry.get("manifest_path") or "")))
        if not m:
            self.r.fail(did, "manifest", f"HTTP {s} for {entry.get('manifest_path')}")
            return
        ver = m.get("current_version")
        c = m.get("counts") or {}
        listed = entry.get("version") in (None, "", ver)
        (self.r.ok if listed else self.r.fail)(
            did, "catalogue matches manifest", f"{ver}" + ("" if listed else f" (catalogue says {entry.get('version')})"))
        occ = c.get("occurrences") or 0
        (self.r.ok if occ > 0 else self.r.fail)(did, "records", f"{occ:,} records, {c.get('species', 0):,} species, "
                                                                f"{c.get('basins', 0):,} basins; DOI {(m.get('provenance') or {}).get('gbif_doi', '?')}")
        layers = m.get("layers") or {}
        for name in ("basins", "occurrences"):
            self.pmtiles(did, name, layers.get(name))
        self.shard(did, layers)
        self.species_index(did, layers.get("species_index"))
        self.localities(did, layers.get("localities"))
        alerts = (layers.get("alerts") or {}).get("json")
        if alerts:
            s, a = self.json(self.url(alerts))
            (self.r.ok if a is not None else self.r.fail)(did, "alerts", f"HTTP {s}" if a is None else
                                                          f"{(layers['alerts'].get('alerts') or 0):,} new-record alerts")
        self.oembed(did)
        self.build_findings(did, m, c, layers)

    def pmtiles(self, did: str, name: str, spec: Any) -> None:
        if not isinstance(spec, dict):
            self.r.fail(did, f"{name} tiles", "missing from the manifest")
            return
        for part in spec.get("partitions") or [spec]:
            path = part.get("path", "")
            s, h, body = self.fetch(self.url(path), (0, 15))
            total = (h.get("content-range") or "").rpartition("/")[2]
            if s != 206 or not body.startswith(b"PMTiles"):
                self.r.fail(did, f"{name} tiles", f"{path}: HTTP {s}" + ("" if s != 206 else ", not a PMTiles file"))
            elif total.isdigit() and part.get("bytes") and int(total) != int(part["bytes"]):
                self.r.fail(did, f"{name} tiles", f"{path}: {int(total):,} bytes, manifest says {int(part['bytes']):,}")
            else:
                self.r.ok(did, f"{name} tiles", f"{path.rsplit('/', 1)[-1]} {int(total or 0) / 1e6:,.1f} MB")

    def shard(self, did: str, layers: Dict[str, Any]) -> None:
        shards = layers.get("basin_shards")
        first = shards[0] if isinstance(shards, list) and shards else None
        if not first:
            idx = layers.get("basin_shards_index")
            if idx:
                _, rows = self.json(self.url(idx))
                first = rows[0] if isinstance(rows, list) and rows else None
        if not first or not first.get("path"):
            self.r.warn(did, "basin shard", "no shard listed (SQLite shards are not checked)")
            return
        s, _, body = self.fetch(self.url(first["path"]))
        if s != 200:
            self.r.fail(did, "basin shard", f"{first['path']}: HTTP {s}")
        elif first.get("sha256") and hashlib.sha256(body).hexdigest() != first["sha256"]:
            self.r.fail(did, "basin shard", f"{first['path']}: SHA-256 does not match the manifest")
        else:
            self.r.ok(did, "basin shard", f"{first.get('hybas_id', '')} ({len(body):,} bytes, checksum matches)")

    def species_index(self, did: str, path: Any) -> None:
        path = path if isinstance(path, str) else (path or {}).get("path") if isinstance(path, dict) else None
        if not path:
            self.r.warn(did, "species index", "none (search and species pages need one)")
            return
        s, doc = self.json(self.url(path))
        rows = (doc or {}).get("species") if isinstance(doc, dict) else None
        if not rows:
            self.r.fail(did, "species index", f"HTTP {s}")
            return
        with_records = sum(1 for r in rows if r.get("occurrence_count"))
        self.r.ok(did, "species index", f"{len(rows):,} species, {with_records:,} with records")

    def localities(self, did: str, loc: Any) -> None:
        if not isinstance(loc, dict) or not loc.get("template"):
            self.r.warn(did, "locality search", "no locality index (added at the next build)")
            return
        sizes = loc.get("sizes") or {}
        prefix = min((p for p in sizes if sizes[p]), key=lambda p: sizes[p], default=(loc.get("prefixes") or [None])[0])
        if prefix is None:
            self.r.warn(did, "locality search", "the index lists no shards")
            return
        url = self.url(str(loc["template"]).replace("{prefix}", urllib.parse.quote(str(prefix))))
        s, doc = self.json(url)
        (self.r.ok if doc is not None else self.r.fail)(
            did, "locality search", f"{(loc.get('places') or 0):,} places; shard '{prefix}' loads" if doc is not None
            else f"shard '{prefix}': HTTP {s}")

    def oembed(self, did: str) -> None:
        page = self.site + "/?" + urllib.parse.urlencode({"dataset": did})
        s, doc = self.json(self.site + "/api/oembed?" + urllib.parse.urlencode({"url": page, "format": "json"}))
        good = isinstance(doc, dict) and doc.get("type") == "rich" and "<iframe" in str(doc.get("html", ""))
        local = not self.site.startswith("https://")  # the development server has no oEmbed endpoint
        (self.r.ok if good else self.r.warn if local else self.r.fail)(did, "oEmbed", "rich iframe" if good else f"HTTP {s}")

    def build_findings(self, did: str, m: Dict[str, Any], c: Dict[str, Any], layers: Dict[str, Any]) -> None:
        rows = c.get("download_rows") or 0
        off = c.get("dropped_offshore")
        if off is not None and rows:
            share = off / rows
            top = ", ".join(f"{n} {k:,}" for n, k in (c.get("dropped_offshore_species") or [])[:3])
            where = ", ".join(f"{n} {k:,}" for n, k in (c.get("dropped_offshore_squares") or [])[:3])
            top += f"; where (0.5 degree squares): {where}" if where else ""
            (self.r.warn if share > OFFSHORE_WARN_SHARE else self.r.ok)(
                did, "left out at sea", f"{off:,} ({share:.1%}) beyond {c.get('offshore_max_km', 1)} km" + (f"; {top}" if top else ""))
        rd = m.get("record_drops")
        if isinstance(rd, dict):
            listed = ", ".join(f"{d[0]} {d[2]:,}->{d[3]:,}" for d in (rd.get("listed") or [])[:3])
            (self.r.warn if rd.get("flagged") else self.r.ok)(
                did, "record drops", f"{rd.get('flagged', 0)} species fell sharply since {rd.get('previous_version') or 'the last release'}"
                + (f": {listed}" if listed else ""))
        missing = []
        if "group_bins" not in layers:
            missing.append("family/genus dot colours")
        if "photo" not in (layers.get("occurrence_point_fields") or []):
            missing.append("photo flags")
        if "cc" not in (layers.get("occurrence_point_fields") or []):  # 2026-12-12
            missing.append("showing one place's records alone")
        if "localities" not in layers:
            missing.append("locality search")
        st = layers.get("states")  # 2026-12-12: states and provinces
        if not isinstance(st, dict) or not st.get("path"):
            missing.append("states and provinces")
        else:
            _, sdoc = self.json(self.url(st["path"]))
            if not isinstance(sdoc, dict) or sdoc.get("schema") != "basinmap-states/1":
                self.r.fail(did, "states", f"{st['path']} did not load as basinmap-states/1")
            else:
                how = sdoc.get("assignment") or {}
                total = sum(int(v or 0) for v in how.values())
                none = sum(int(how.get(k, 0) or 0) for k in ("none", "no_divisions", "no_country"))
                share = none / total if total else 0.0
                (self.r.warn if share > 0.10 else self.r.ok)(
                    did, "states", f"{len(sdoc.get('states') or []):,} states and provinces; {none:,} records in none ({share:.0%})")
        sb = layers.get("species_basins")
        if isinstance(sb, dict) and sb.get("path"):
            _, doc = self.json(self.url(sb["path"]))
            if isinstance(doc, dict) and "basin_info" not in doc:
                missing.append("basin names on species pages")
        if missing:
            self.r.warn(did, "newer features", "needs a rebuild for " + ", ".join(missing))
        else:
            self.r.ok(did, "newer features", "all present")


def run(site: str, datasets: Optional[List[str]] = None, fetch: Optional[Callable[..., Any]] = None,
        out: Callable[[str], None] = print) -> Report:
    report = Report(out)
    ck = Checker(site, fetch or Fetcher(), report)
    if not ck.site_checks():
        return report
    entries = ck.catalogue()
    if datasets:
        unknown = sorted(set(datasets) - {str(e.get("id")) for e in entries})
        for d in unknown:
            report.fail(d, "dataset", "not in the catalogue")
        entries = [e for e in entries if str(e.get("id")) in datasets]
    for e in entries:
        ck.dataset(e)
    return report


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--site", default="https://staging.basinmap.org")
    ap.add_argument("--dataset", action="append", default=None, help="Only this dataset id (repeatable)")
    args = ap.parse_args(argv)
    if not args.site.startswith("https://") and "localhost" not in args.site and "127.0.0.1" not in args.site:
        ap.error("--site must be an https:// address")
    report = run(args.site, args.dataset)
    print(f"\n{report.failed} failed, {report.warned} to look at, "
          f"{len(report.rows) - report.failed - report.warned} OK")
    return 1 if report.failed else 0


if __name__ == "__main__":
    sys.exit(main())
