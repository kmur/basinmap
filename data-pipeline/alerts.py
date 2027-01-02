"""Stage 14 part 3: new-record alerts, published as static build outputs.

Each release writes `basin_species.json`: for the primary HydroBASINS level, the species keys
recorded in each basin. The next build fetches the live release's copy and lists every
(basin, species) pair that is new, i.e. a species recorded in a basin where the previous release
had no record of it. Outputs, all inside the release folder:

  alerts.json   every new pair with counts, years, statements and GRIIS countries
  alerts.csv    the same as a spreadsheet
  alerts.atom   an Atom feed of the most notable new pairs (possible introductions first)

A "new" pair means new to GBIF as published, not necessarily a new arrival: an old museum
record that was digitised this month shows up too, with its first year so readers can tell.
No subscriber list and no e-mail: people follow the feed or download the files.
"""
from __future__ import annotations

import csv
import io
import json
import urllib.parse
from typing import Any, Dict, Iterable, List, Optional
from xml.sax.saxutils import escape

from establishment import introduced_records, status

SCHEMA_INDEX = "basinmap-basin-species/1"
SCHEMA_ALERTS = "basinmap-alerts/1"
MAX_ALERTS = 5000
FEED_ENTRIES = 100
ABOUT = ("A new alert means GBIF now has a record of this species in this basin and the previous release had none. "
         "It can be a new arrival, a newly published old record (check the first year), or a correction of coordinates "
         "or names. Stated status comes from the record publishers; GRIIS listings are country-level.")


def basin_species_index(version: str, level: int, payloads: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    """{hybas_id: [species keys]} for one level, from the build's shard payloads."""
    basins = {}
    for hid, p in payloads.items():
        keys = sorted({str(sp["taxonKey"]) for sp in p.get("species") or [] if sp.get("taxonKey") not in (None, "", 0)})
        if keys:
            basins[str(hid)] = keys
    return {"schema": SCHEMA_INDEX, "release_version": version, "level": level, "basins": dict(sorted(basins.items()))}


def _center(bbox: Any) -> Optional[List[float]]:
    try:
        x0, y0, x1, y1 = (float(v) for v in bbox)
        return [round((x0 + x1) / 2, 4), round((y0 + y1) / 2, 4)]
    except (TypeError, ValueError):
        return None


def view_link(site: str, name: str, center: Optional[List[float]], dataset: str = "default") -> str:
    q = {"taxon": f"species:{name}"}
    if dataset and dataset != "default":
        q = {"dataset": dataset, **q}
    if center:
        q["v"] = f"{center[0]},{center[1]},8"
    return f"{site.rstrip('/')}/?{urllib.parse.urlencode(q, safe=':,')}"


def find_new_pairs(previous: Optional[Dict[str, Any]], version: str, level: int,
                   payloads: Dict[str, Dict[str, Any]], griis_doc: Optional[Dict[str, Any]] = None,
                   site: str = "https://basinmap.org", dataset: str = "default") -> Dict[str, Any]:
    """The alerts document. Without a comparable previous index it is a baseline with no alerts."""
    base = {"schema": SCHEMA_ALERTS, "release_version": version, "level": level, "about": ABOUT}
    if not previous or previous.get("schema") != SCHEMA_INDEX:
        return {**base, "previous_version": None, "baseline": True,
                "note": "No previous species index to compare with; the next release will list new records.",
                "counts": {"alerts": 0}, "alerts": []}
    if int(previous.get("level") or 0) != int(level):
        return {**base, "previous_version": previous.get("release_version"), "baseline": True,
                "note": f"The previous release used HydroBASINS level {previous.get('level')}; no comparison.",
                "counts": {"alerts": 0}, "alerts": []}
    prev_basins = {k: set(v) for k, v in (previous.get("basins") or {}).items()}
    prev_species = set().union(*prev_basins.values()) if prev_basins else set()
    griis_species = (griis_doc or {}).get("species") or {}
    alerts: List[Dict[str, Any]] = []
    for hid, p in payloads.items():
        had = prev_basins.get(str(hid), set())
        countries = list((p.get("countries") or {}).keys())
        for sp in p.get("species") or []:
            key = str(sp.get("taxonKey") or "")
            if not key or key in had:
                continue
            est = sp.get("est") or {}
            griis_cc = sorted(cc for cc in countries if (e := (griis_species.get(key) or {}).get(cc)) is not None and not e.get("only") and e.get("em") not in ("native", "native and introduced", "uncertain"))
            alerts.append({
                "hybas_id": str(hid),
                "basin_name": (p.get("basin") or {}).get("basin_name", ""),
                "species_key": key,
                "scientific_name": sp.get("scientificName", ""),
                "family": sp.get("family", ""),
                "records": int(sp.get("count") or 0),
                "first_year": sp.get("firstYear") or None,
                "last_year": sp.get("lastYear") or None,
                "stated_status": status(est),
                "stated_introduced_records": introduced_records(est),
                "griis_countries": griis_cc,
                "countries": countries[:5],
                "new_to_dataset": key not in prev_species,
                "link": view_link(site, sp.get("scientificName", ""), _center(p.get("bbox")), dataset),
            })
    alerts.sort(key=lambda a: (-(a["stated_introduced_records"] > 0 or bool(a["griis_countries"])),
                               -(a["last_year"] or 0), a["scientific_name"], a["hybas_id"]))
    total = len(alerts)
    return {**base, "previous_version": previous.get("release_version"), "baseline": False,
            "counts": {"alerts": total, "listed": min(total, MAX_ALERTS),
                       "possible_introductions": sum(1 for a in alerts if a["stated_introduced_records"] or a["griis_countries"]),
                       "new_to_dataset": len({a["species_key"] for a in alerts if a["new_to_dataset"]}),
                       "basins": len({a["hybas_id"] for a in alerts})},
            "alerts": alerts[:MAX_ALERTS]}


CSV_FIELDS = ["hybas_id", "basin_name", "scientific_name", "family", "species_key", "records", "first_year", "last_year",
              "stated_status", "stated_introduced_records", "griis_countries", "countries", "new_to_dataset", "link"]


def alerts_csv(doc: Dict[str, Any]) -> str:
    out = io.StringIO()
    w = csv.DictWriter(out, fieldnames=CSV_FIELDS, extrasaction="ignore", lineterminator="\n")
    w.writeheader()
    for a in doc.get("alerts") or []:
        row = dict(a)
        row["griis_countries"] = " ".join(a.get("griis_countries") or [])
        row["countries"] = " ".join(a.get("countries") or [])
        row["new_to_dataset"] = "yes" if a.get("new_to_dataset") else ""
        w.writerow({k: ("" if row.get(k) is None else row.get(k)) for k in CSV_FIELDS})
    return out.getvalue()


def _entry_title(a: Dict[str, Any]) -> str:
    where = a.get("basin_name") or f"basin {a['hybas_id']}"
    flag = ""
    if a.get("stated_introduced_records"):
        flag = " (stated introduced)"
    elif a.get("griis_countries"):
        flag = " (GRIIS-listed in " + ", ".join(a["griis_countries"]) + ")"
    return f"{a.get('scientific_name')} newly recorded in {where}{flag}"


def alerts_atom(doc: Dict[str, Any], updated: str, feed_url: str, site: str, dataset_title: str = "") -> str:
    """Atom 1.0 feed of the first FEED_ENTRIES alerts. `updated` is an RFC 3339 time."""
    version = doc.get("release_version", "")
    title = f"basinmap.org new records{(' - ' + dataset_title) if dataset_title else ''}"
    parts = ['<?xml version="1.0" encoding="utf-8"?>',
             '<feed xmlns="http://www.w3.org/2005/Atom">',
             f"<title>{escape(title)}</title>",
             f"<id>{escape(feed_url)}</id>",
             f'<link rel="self" href="{escape(feed_url)}"/>',
             f'<link href="{escape(site)}"/>',
             f"<updated>{escape(updated)}</updated>",
             "<author><name>basinmap.org</name></author>",
             f"<subtitle>{escape(ABOUT)}</subtitle>"]
    for a in (doc.get("alerts") or [])[:FEED_ENTRIES]:
        years = f"{a['first_year']}–{a['last_year']}" if a.get("first_year") else "undated"
        summary = (f"{a['records']} record(s), {years}, release {version} (previous {doc.get('previous_version')}). "
                   f"Basin HYBAS_ID {a['hybas_id']}. "
                   + (f"Publisher statements: {a['stated_status']}. " if a.get("stated_status") else "")
                   + (f"Listed in GRIIS for {', '.join(a['griis_countries'])} (country-level). " if a.get("griis_countries") else "")
                   + ("First record of this species in the dataset. " if a.get("new_to_dataset") else ""))
        parts += ["<entry>",
                  f"<title>{escape(_entry_title(a))}</title>",
                  f"<id>tag:basinmap.org,2026:alert:{escape(version)}:{escape(a['hybas_id'])}:{escape(a['species_key'])}</id>",
                  f'<link href="{escape(a["link"])}"/>',
                  f"<updated>{escape(updated)}</updated>",
                  f"<summary>{escape(summary)}</summary>",
                  "</entry>"]
    parts.append("</feed>")
    return "\n".join(parts) + "\n"


def load_previous(path: Optional[Any]) -> Optional[Dict[str, Any]]:
    if not path:
        return None
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def write_all(out_dir: Any, version: str, level: int, payloads: Dict[str, Dict[str, Any]],
              previous_index_path: Optional[Any], griis_doc: Optional[Dict[str, Any]], updated: str,
              site: str, feed_url: str, dataset_title: str = "", dataset: str = "default") -> Dict[str, Any]:
    """Write basin_species.json and the alert files; return the alerts counts for the manifest."""
    from pathlib import Path

    out = Path(out_dir)
    index = basin_species_index(version, level, payloads)
    (out / "basin_species.json").write_text(json.dumps(index, separators=(",", ":")) + "\n", "utf-8")
    doc = find_new_pairs(load_previous(previous_index_path), version, level, payloads, griis_doc, site, dataset)
    doc["generated_at"] = updated
    (out / "alerts.json").write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
    (out / "alerts.csv").write_text(alerts_csv(doc), "utf-8")
    (out / "alerts.atom").write_text(alerts_atom(doc, updated, feed_url, site, dataset_title), "utf-8")
    return {"previous_version": doc.get("previous_version"), "baseline": doc["baseline"], **doc["counts"]}


def iter_pairs(index: Dict[str, Any]) -> Iterable[tuple]:
    for hid, keys in (index.get("basins") or {}).items():
        for k in keys:
            yield hid, k
