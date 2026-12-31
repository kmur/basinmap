"""Which live maps have records of each species: ``releases/species-maps.json`` (2026-12-12).

One small file for two readers: basinmap.org resolves a species link that names no map
(``/?report=species&species=<COL key>``), and the Fish Taxonomy Highlighter extension shows a basinmap
link only for species some map covers. Without it, either would have to fetch every map's
species_index.json (several MB) to answer one question.

Shape (compact: maps listed once, species point at them by position)::

    {"schema": "basinmap-species-maps/1", "generated_at": "...",
     "maps": [{"id": "siluriformes", "title": "Catfishes (Siluriformes)", "version": "v0.1.0-siluriformes",
               "key_type": "col", "taxonomy": "Catalogue of Life eXtended Release 2026-10-16 XR", "species": 3923}],
     "species": {"<key>": ["<accepted name>", [[<map position>, <records>, <basins>], ...],
                           {"iucn": "EN", "sensitive": 1, "family": "Cichlidae", "habitat": ["freshwater", "brackish"],
                            "extent": [-80, -20, -40, 6], "countries": ["BR", "PE", "CO"]}]}}

2026-12-13, published in ``releases/species-details.json`` beside this file (``split_details``; kept in the
working document here so updates can merge them): ``habitat`` (Catalogue of Life environment classes, from the map's checklist; all maps together),
``extent`` (where the species has records: west, south, east, north, rounded outwards to whole degrees; all maps
together) and ``countries`` (up to three ISO country codes with most records, from the map with most records of it;
GBIF countryCode). Each is present when known; files published before this date lack them.

Per map: records, and level-6 basins with records (1 = only recorded in one basin of that map, judged at
level 6; with GBIF data often a sign of little sampling, not a narrow range). The third element is present
only when there is something to say: IUCN category when threatened (CR, EN, VU, as reported by GBIF) and
``sensitive`` when the map's sensitive.json lists it (threatened, CITES-listed or trade-targeted; basinmap.org
keeps their public GBIF records on the map, and generalizes only the places submitted to it).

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
NAMES_SCHEMA = "basinmap-species-names/1"
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")


ABOUT = ("Which basinmap.org maps have GBIF records of each species (Catalogue of Life keys). Per map: "
         "records and level-6 river basins with records. Flags: IUCN category when threatened (as reported by GBIF) "
         "and sensitive (threatened, CITES-listed or trade-targeted; please round their coordinates); family. Habitat, extent and top countries: species-details.json. "
         "Link: https://basinmap.org/?species=<key>.")
HABITATS = ("freshwater", "brackish", "marine", "terrestrial")  # Catalogue of Life environment classes, in this order
TOP_COUNTRIES = 3
THREATENED = ("CR", "EN", "VU")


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
        if not (isinstance(entry, list) and len(entry) >= 2 and isinstance(entry[1], list)):
            continue
        flags = entry[2] if len(entry) > 2 and isinstance(entry[2], dict) else {}
        for pair in entry[1]:
            if isinstance(pair, list) and len(pair) >= 2 and isinstance(pair[0], int) and 0 <= pair[0] < len(ids) and ids[pair[0]]:
                basins = int(pair[2]) if len(pair) > 2 else 0
                extra = {k: flags[k] for k in ("habitat", "extent") if flags.get(k)}
                if flags.get("countries") and pair is entry[1][0]:
                    extra["countries"] = flags["countries"]  # 2026-12-13: they came from the map with most records
                maps[ids[pair[0]]]["species"][str(key)] = (str(entry[0]), int(pair[1]), basins,
                                                           str(flags.get("iucn", "")), bool(flags.get("sensitive")),
                                                           str(flags.get("family", "")), extra)
    return maps


def _compact(maps: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    order = sorted(maps)  # stable positions: alphabetical by map id
    species: Dict[str, List[Any]] = {}
    flags: Dict[str, Dict[str, Any]] = {}
    best_cc: Dict[str, Any] = {}  # key -> (records, countries) of the map with most records that knows them
    for i, mid in enumerate(order):
        for key, (name, records, basins, iucn, sensitive, family, *more) in maps[mid]["species"].items():
            extra = more[0] if more and isinstance(more[0], dict) else {}
            entry = species.setdefault(key, [name, []])
            entry[1].append([i, records, basins])
            f = flags.setdefault(key, {})
            if iucn in THREATENED and not f.get("iucn"):
                f["iucn"] = iucn
            if sensitive:
                f["sensitive"] = 1
            if family and not f.get("family"):
                f["family"] = family  # 2026-12-13: for map-less family links (?taxon=family:...)
            hab = [h for h in HABITATS if h in (extra.get("habitat") or []) or h in (f.get("habitat") or [])]
            if hab:
                f["habitat"] = hab
            ext = _extent(extra.get("extent"))
            if ext:
                old = f.get("extent")
                f["extent"] = ext if not old else [min(old[0], ext[0]), min(old[1], ext[1]), max(old[2], ext[2]), max(old[3], ext[3])]
            cc = extra.get("countries")
            if cc and (key not in best_cc or records > best_cc[key][0]):
                best_cc[key] = (records, list(cc)[:TOP_COUNTRIES])
    for key, (_n, cc) in best_cc.items():
        flags.setdefault(key, {})["countries"] = cc
    for key, entry in species.items():
        entry[1].sort(key=lambda p: (-p[1], p[0]))  # most records first
        if flags.get(key):
            entry.append(flags[key])
    out_maps = []
    for mid in order:
        meta = dict(maps[mid]["meta"])
        meta["id"] = mid
        meta["species"] = len(maps[mid]["species"])
        out_maps.append(meta)
    return {"schema": SCHEMA, "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "about": ABOUT, "maps": out_maps, "species": dict(sorted(species.items()))}


def _extent(bb: Any) -> Optional[List[int]]:
    """[west, south, east, north] rounded outwards to whole degrees, or None when not a sane box."""
    import math
    try:
        w, s_, e, n = (float(v) for v in bb)
    except (TypeError, ValueError):
        return None
    if not (-180 <= w <= e <= 180 and -90 <= s_ <= n <= 90):
        return None
    return [int(math.floor(w)), int(math.floor(s_)), int(math.ceil(e)), int(math.ceil(n))]


def top_countries(countries_doc: Optional[Dict[str, Any]]) -> Dict[str, List[str]]:
    """Species key -> up to three ISO country codes with most records, from a release's countries.json."""
    per: Dict[str, Dict[str, int]] = {}
    for c in (countries_doc or {}).get("countries", []) if isinstance(countries_doc, dict) else []:
        code = str(c.get("code", "")) if isinstance(c, dict) else ""
        if not re.match(r"^[A-Z]{2}$", code) or code == "ZZ":
            continue
        for r in c.get("species") or []:
            if isinstance(r, dict) and r.get("key") not in (None, ""):
                per.setdefault(str(r["key"]), {})[code] = int(r.get("count") or 0)
    return {k: [cc for cc, _ in sorted(v.items(), key=lambda kv: (-kv[1], kv[0]))[:TOP_COUNTRIES]] for k, v in per.items()}


def update(doc: Optional[Dict[str, Any]], map_id: str, title: str, version: str, species_index: Dict[str, Any],
           sensitive: Optional[Dict[str, Any]] = None, countries: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Replace one map's entries with those of its new live release."""
    if not ID_RE.match(map_id):
        raise ValueError(f"bad map id {map_id!r}")
    maps = _expand(doc if _valid(doc) else empty())
    rows = species_index.get("species") if isinstance(species_index, dict) else None
    if not isinstance(rows, list):
        raise ValueError("species_index has no species list")
    sens = (sensitive or {}).get("species") if isinstance(sensitive, dict) else None
    sens_keys = {str(k) for k in sens} if isinstance(sens, dict) else set()
    sp: Dict[str, Any] = {}
    cc_by_key = top_countries(countries)
    for r in rows:
        if not isinstance(r, dict) or r.get("key") in (None, "") or not r.get("name"):
            continue
        n = int(r.get("occurrence_count") or 0)
        if n > 0:
            key = str(r["key"])
            env = r.get("environment")
            env = env.split(",") if isinstance(env, str) else env if isinstance(env, list) else []
            extra: Dict[str, Any] = {}
            hab = [h for h in HABITATS if h in {str(x).strip().lower() for x in env}]
            if hab:
                extra["habitat"] = hab
            ext = _extent(r.get("bbox"))
            if ext:
                extra["extent"] = ext
            if cc_by_key.get(key):
                extra["countries"] = cc_by_key[key]
            sp[key] = (str(r["name"]), n, int(r.get("basin_count") or 0), str(r.get("iucn") or ""), key in sens_keys,
                       str(r.get("family") or "")[:80], extra)
    prev = maps.get(map_id, {}).get("meta", {})
    maps[map_id] = {"meta": {"id": map_id, "title": title or prev.get("title") or map_id, "version": version,
                             "key_type": species_index.get("key_type", ""),
                             "taxonomy": str(species_index.get("source", ""))[:120],
                             "taxonomy_doi": str(species_index.get("source_doi", ""))[:80]},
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
        sens = _read(folder / f"{mid}.sensitive.json")
        cty = _read(folder / f"{mid}.countries.json")  # 2026-12-13: top countries per species
        if not man or not si or not isinstance(si.get("species"), list):
            print(f"skipped {mid}: no manifest or species index", file=sys.stderr)
            continue
        doc = update(doc, mid, str(d.get("title", "")), str(man.get("current_version", d.get("version", ""))), si, sens, cty)
    return doc if doc.get("generated_at") else _compact({})


# --- species-details.json (2026-12-13) --------------------------------------------------------------------------
# habitat, extent and countries make species-maps.json about twice the size, and the site fetches that file for every
# species link that names no map. So they are published beside it, in their own file, for readers that want them.

DETAILS_SCHEMA = "basinmap-species-details/1"
DETAIL_KEYS = ("habitat", "extent", "countries")
DETAILS_ABOUT = ("Per species (the keys of species-maps.json): habitat (Catalogue of Life environment classes, all maps), "
                 "extent (west, south, east, north of the records on all maps, rounded outwards to whole degrees) and "
                 "countries (up to three ISO codes with most records, GBIF countryCode, from the map with most records). "
                 "Each is present when known.")


def split_details(doc: Dict[str, Any]) -> tuple:
    """(species-maps.json without habitat/extent/countries, species-details.json with them). The input is not changed."""
    maps_doc = dict(doc)
    species: Dict[str, Any] = {}
    details: Dict[str, Any] = {}
    for key, entry in (doc.get("species") or {}).items():
        if isinstance(entry, list) and len(entry) > 2 and isinstance(entry[2], dict):
            flags = {k: v for k, v in entry[2].items() if k not in DETAIL_KEYS}
            extra = {k: entry[2][k] for k in DETAIL_KEYS if entry[2].get(k)}
            if extra:
                details[key] = extra
            species[key] = entry[:2] + ([flags] if flags else []) + entry[3:]
        else:
            species[key] = entry
    maps_doc["species"] = species
    return maps_doc, {"schema": DETAILS_SCHEMA, "generated_at": doc.get("generated_at", ""), "about": DETAILS_ABOUT,
                      "species": details}


# --- species-names.json (2026-12-13) --------------------------------------------------------------------------
# Scientific names (accepted names and synonyms, from each map's taxonomy) -> the species keys of
# species-maps.json, so a reader can turn a name as written in a paper or on a web page into a basinmap species
# without fetching every map's taxonomy. Common names are left out. Only species with records are listed.

NAMES_ABOUT = ("Scientific names (accepted names and synonyms, as each basinmap.org map's taxonomy gives them) and the "
               "species keys they belong to; look the keys up in species-maps.json for the accepted name and the maps "
               "with records. Names are normalised: accents removed, lower case, single spaces. A name with more than "
               "one key belongs to more than one species (for example a name split since); show the choice.")


def normalize_name(name: str) -> str:
    """The same normalisation as the maps' search (taxonomy.normalize_alias)."""
    import unicodedata
    folded = unicodedata.normalize("NFKD", str(name)).encode("ascii", "ignore").decode("ascii")
    return " ".join(folded.lower().replace("\u00d7", "x").split())


def names_doc(catalog: Dict[str, Any], folder: Path, maps_doc: Dict[str, Any]) -> Dict[str, Any]:
    """species-names.json from the fetched ``<id>.species_index.json`` and ``<id>.taxonomy_aliases.json`` files."""
    with_records = set((maps_doc or {}).get("species", {}).keys()) if _valid(maps_doc) else set()
    names: Dict[str, set] = {}
    def add(norm: str, key: str) -> None:
        if norm and " " in norm and key in with_records:  # species-level names only (genus + epithet at least)
            names.setdefault(norm, set()).add(key)
    for d in catalog.get("datasets", []) if isinstance(catalog, dict) else []:
        mid = str(d.get("id", ""))
        if not ID_RE.match(mid):
            continue
        si = _read(folder / f"{mid}.species_index.json")
        if not si or not isinstance(si.get("species"), list):
            continue
        common = set()
        for r in si["species"]:
            if isinstance(r, dict) and r.get("key") not in (None, "") and r.get("name"):
                add(normalize_name(r["name"]), str(r["key"]))
                for v in r.get("vernacular") or []:
                    common.add(normalize_name(v))
        al = _read(folder / f"{mid}.taxonomy_aliases.json")
        aliases = (al or {}).get("aliases") if isinstance(al, dict) else None
        if isinstance(aliases, dict):
            for norm, key in aliases.items():
                n = normalize_name(norm)
                if n not in common and key not in (None, ""):
                    add(n, str(key))
    return {"schema": NAMES_SCHEMA, "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "about": NAMES_ABOUT, "names": {n: sorted(k) for n, k in sorted(names.items())}}


def list_manifests(catalog: Dict[str, Any]) -> List[str]:
    """"<id>\t<manifest key>" for every map of the catalog (bucket keys, no leading slash)."""
    out = []
    for d in catalog.get("datasets", []) if isinstance(catalog, dict) else []:
        mid, path = str(d.get("id", "")), str(d.get("manifest_path", ""))
        if ID_RE.match(mid) and re.match(r"^/?releases/[A-Za-z0-9._/-]+\.json$", path) and ".." not in path:
            out.append(f"{mid}\t{path.lstrip('/')}")
    return out


def layer_key(manifest: Dict[str, Any], layer: str) -> str:
    """Bucket key of a manifest layer (species_index, or sensitive's path); "" when absent or odd."""
    v = ((manifest or {}).get("layers") or {}).get(layer)
    path = str((v.get("path") if isinstance(v, dict) else v) or "")
    if not re.match(r"^/?releases/[A-Za-z0-9._/-]+\.json$", path) or ".." in path:
        return ""
    return path.lstrip("/")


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
    b.add_argument("--details-out", type=Path, help="Also write species-details.json (habitat, extent, countries) here")
    lm = sub.add_parser("list-manifests", help="Print <id> TAB <manifest key> for each map of the catalog")
    lm.add_argument("--catalog", type=Path, required=True)
    sk = sub.add_parser("species-index-key", help="Print the species index key of a manifest (exit 1 if none)")
    sk.add_argument("--manifest", type=Path, required=True)
    lk = sub.add_parser("layer-key", help="Print the bucket key of a manifest layer (exit 1 if none)")
    lk.add_argument("--manifest", type=Path, required=True)
    lk.add_argument("--layer", required=True)
    bn = sub.add_parser("build-names", help="species-names.json from the catalog, fetched files and species-maps.json")
    bn.add_argument("--catalog", type=Path, required=True)
    bn.add_argument("--dir", type=Path, required=True)
    bn.add_argument("--maps", type=Path, required=True)
    bn.add_argument("--out", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "build-names":
        out = names_doc(_read(args.catalog) or {}, args.dir, _read(args.maps) or {})
        if not out["names"]:
            print("no names", file=sys.stderr)
            return 1
        args.out.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
        print(json.dumps({"names": len(out["names"]), "bytes": args.out.stat().st_size}))
        return 0
    if args.cmd == "list-manifests":
        print("\n".join(list_manifests(_read(args.catalog) or {})))
        return 0
    if args.cmd == "layer-key":
        key = layer_key(_read(args.manifest) or {}, args.layer)
        if key:
            print(key)
        return 0 if key else 1
    if args.cmd == "species-index-key":
        key = species_index_key(_read(args.manifest) or {})
        if key:
            print(key)
        return 0 if key else 1
    if args.cmd == "build":
        out = build(_read(args.catalog) or {}, args.dir)
        out, details = split_details(out)  # 2026-12-13: habitat/extent/countries go to their own file
        if args.details_out:
            args.details_out.write_text(json.dumps(details, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
            print(json.dumps({"details": len(details["species"]), "bytes": args.details_out.stat().st_size}))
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
