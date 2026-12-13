"""Which live maps have records of each species: ``releases/species-maps.json`` (2026-12-12).

One small file for two readers: basinmap.org resolves a species link that names no map
(``/?report=species&species=<COL key>``), and the Fish Taxonomy Highlighter extension shows a basinmap
link only for species some map covers. Without it, either would have to fetch every map's
species_index.json (several MB) to answer one question.

Shape (compact: maps listed once, species point at them by position)::

    {"schema": "basinmap-species-maps/1", "generated_at": "...",
     "maps": [{"id": "siluriformes", "title": "Catfishes (Siluriformes)", "version": "v0.1.0-siluriformes",
               "key_type": "col", "taxonomy": "Catalogue of Life eXtended Release 2026-10-16 XR", "species": 3923}],
     "species": {"<key>": ["<accepted name>", [[<map position>, <records>], ...]]}}

Only species with records are listed (a checklist species without records would be a dead link). Keys
are the map's own species keys (Catalogue of Life IDs for every current map); "taxonomy" says which
release they come from, so a reader on another release can fall back to the name.

The switch workflow calls ``update`` after a map goes live (its old entries are replaced, other maps
untouched); the retire workflow calls ``remove``. Staging and production each keep their own copy.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

SCHEMA = "basinmap-species-maps/1"
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")


def empty() -> Dict[str, Any]:
    return {"schema": SCHEMA, "generated_at": "", "maps": [], "species": {}}


def _valid(doc: Any) -> bool:
    return isinstance(doc, dict) and doc.get("schema") == SCHEMA and isinstance(doc.get("maps"), list) \
        and isinstance(doc.get("species"), dict)


def _expand(doc: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    """{map id: {"meta": {...}, "species": {key: (name, records)}}} from the compact form."""
    maps: Dict[str, Dict[str, Any]] = {}
    ids: List[str] = []
    for m in doc.get("maps", []):
        if isinstance(m, dict) and ID_RE.match(str(m.get("id", ""))):
            maps[m["id"]] = {"meta": dict(m), "species": {}}
            ids.append(m["id"])
        else:
            ids.append("")
    for key, entry in doc.get("species", {}).items():
        if not (isinstance(entry, list) and len(entry) == 2 and isinstance(entry[1], list)):
            continue
        for pair in entry[1]:
            if isinstance(pair, list) and len(pair) == 2 and isinstance(pair[0], int) and 0 <= pair[0] < len(ids) and ids[pair[0]]:
                maps[ids[pair[0]]]["species"][str(key)] = (str(entry[0]), int(pair[1]))
    return maps


def _compact(maps: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    order = sorted(maps)  # stable positions: alphabetical by map id
    species: Dict[str, List[Any]] = {}
    for i, mid in enumerate(order):
        for key, (name, records) in maps[mid]["species"].items():
            entry = species.setdefault(key, [name, []])
            entry[1].append([i, records])
    for entry in species.values():
        entry[1].sort(key=lambda p: (-p[1], p[0]))  # most records first
    out_maps = []
    for mid in order:
        meta = dict(maps[mid]["meta"])
        meta["id"] = mid
        meta["species"] = len(maps[mid]["species"])
        out_maps.append(meta)
    return {"schema": SCHEMA, "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "maps": out_maps, "species": dict(sorted(species.items()))}


def update(doc: Optional[Dict[str, Any]], map_id: str, title: str, version: str, species_index: Dict[str, Any]) -> Dict[str, Any]:
    """Replace one map's entries with those of its new live release."""
    if not ID_RE.match(map_id):
        raise ValueError(f"bad map id {map_id!r}")
    maps = _expand(doc if _valid(doc) else empty())
    rows = species_index.get("species") if isinstance(species_index, dict) else None
    if not isinstance(rows, list):
        raise ValueError("species_index has no species list")
    sp: Dict[str, Any] = {}
    for r in rows:
        if not isinstance(r, dict) or r.get("key") in (None, "") or not r.get("name"):
            continue
        n = int(r.get("occurrence_count") or 0)
        if n > 0:
            sp[str(r["key"])] = (str(r["name"]), n)
    prev = maps.get(map_id, {}).get("meta", {})
    maps[map_id] = {"meta": {"id": map_id, "title": title or prev.get("title") or map_id, "version": version,
                             "key_type": species_index.get("key_type", ""),
                             "taxonomy": str(species_index.get("source", ""))[:120]},
                    "species": sp}
    return _compact(maps)


def remove(doc: Optional[Dict[str, Any]], map_id: str) -> Dict[str, Any]:
    maps = _expand(doc if _valid(doc) else empty())
    maps.pop(map_id, None)
    return _compact(maps)


def build(catalog: Dict[str, Any], folder: Path) -> Dict[str, Any]:
    """The whole index from the live catalog, with each map's files fetched into ``folder`` as
    ``<id>.manifest.json`` and ``<id>.species_index.json``. Maps whose files are missing are skipped."""
    doc: Dict[str, Any] = empty()
    for d in catalog.get("datasets", []) if isinstance(catalog, dict) else []:
        mid = str(d.get("id", ""))
        if not ID_RE.match(mid):
            continue
        man = _read(folder / f"{mid}.manifest.json")
        si = _read(folder / f"{mid}.species_index.json")
        if not man or not si or not isinstance(si.get("species"), list):
            print(f"skipped {mid}: no manifest or species index", file=sys.stderr)
            continue
        doc = update(doc, mid, str(d.get("title", "")), str(man.get("current_version", d.get("version", ""))), si)
    return doc if doc.get("generated_at") else _compact({})


def list_manifests(catalog: Dict[str, Any]) -> List[str]:
    """"<id>\t<manifest key>" for every map of the catalog (bucket keys, no leading slash)."""
    out = []
    for d in catalog.get("datasets", []) if isinstance(catalog, dict) else []:
        mid, path = str(d.get("id", "")), str(d.get("manifest_path", ""))
        if ID_RE.match(mid) and re.match(r"^/?releases/[A-Za-z0-9._/-]+\.json$", path) and ".." not in path:
            out.append(f"{mid}\t{path.lstrip('/')}")
    return out


def species_index_key(manifest: Dict[str, Any]) -> str:
    path = str(((manifest or {}).get("layers") or {}).get("species_index") or "")
    if not re.match(r"^/?releases/[A-Za-z0-9._/-]+\.json$", path) or ".." in path:
        return ""
    return path.lstrip("/")


def _read(path: Optional[Path]) -> Optional[Dict[str, Any]]:
    """A JSON file, or None when it is missing, empty or not JSON (wrangler leaves such files for missing objects)."""
    if path is None or not path.is_file():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (ValueError, UnicodeDecodeError):
        return None


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    u = sub.add_parser("update", help="Replace one map's species with those of its live release")
    u.add_argument("--index", type=Path, help="Current species-maps.json (missing = start fresh)")
    u.add_argument("--map-id", required=True)
    u.add_argument("--title", default="")
    u.add_argument("--version", required=True)
    u.add_argument("--species-index", type=Path, required=True)
    u.add_argument("--out", type=Path, required=True)
    r = sub.add_parser("remove", help="Take a retired map out")
    r.add_argument("--index", type=Path)
    r.add_argument("--map-id", required=True)
    r.add_argument("--out", type=Path, required=True)
    b = sub.add_parser("build", help="The whole index from the catalog and fetched files")
    b.add_argument("--catalog", type=Path, required=True)
    b.add_argument("--dir", type=Path, required=True)
    b.add_argument("--out", type=Path, required=True)
    lm = sub.add_parser("list-manifests", help="Print <id> TAB <manifest key> for each map of the catalog")
    lm.add_argument("--catalog", type=Path, required=True)
    sk = sub.add_parser("species-index-key", help="Print the species index key of a manifest (exit 1 if none)")
    sk.add_argument("--manifest", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "list-manifests":
        print("\n".join(list_manifests(_read(args.catalog) or {})))
        return 0
    if args.cmd == "species-index-key":
        key = species_index_key(_read(args.manifest) or {})
        if key:
            print(key)
        return 0 if key else 1
    if args.cmd == "build":
        out = build(_read(args.catalog) or {}, args.dir)
        args.out.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
        print(json.dumps({"maps": len(out["maps"]), "species": len(out["species"]), "bytes": args.out.stat().st_size}))
        return 0
    doc = _read(args.index)
    if args.cmd == "update":
        si = _read(args.species_index)
        if si is None:
            print(f"error: {args.species_index} is not a species index", file=sys.stderr)
            return 1
        out = update(doc, args.map_id, args.title, args.version, si)
    else:
        out = remove(doc, args.map_id)
    args.out.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
    print(json.dumps({"maps": len(out["maps"]), "species": len(out["species"]),
                      "bytes": args.out.stat().st_size}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
