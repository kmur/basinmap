#!/usr/bin/env python3
"""Catalogue of Life eXtended Release (COL XR) taxonomy pack and per-dataset checklists (Stage 11).

GBIF's primary taxonomy is now COL XR (checklistKey ``7ddf754f-d193-4cc9-b351-99906754a03b``); the
legacy GBIF Backbone used by Stages 7-10 is frozen. This module replaces the Backbone species search
in ``taxonomy.py`` with the public COL XR release in ColDP format:

``pack``
    Streams ``NameUsage.tsv`` (and ``VernacularName.tsv`` when present) from a monthly COL XR ColDP
    archive (about 1.4 GB, never unpacked) and keeps the freshwater-relevant chordate branches:
    fishes (ray-finned, cartilaginous, lungfishes, coelacanths, hagfishes, lampreys) and amphibians.
    Output ``col-pack.json``: accepted taxa with parent links, rank, authorship, provisional/extinct
    flags and COL environment classes, same-rank synonyms and English common names. The approach
    follows the owner's Fish Taxonomy Highlighter build tools (MIT), which index the same release.
    Optional ``--references`` joins that extension's ``data/fish.json`` by COL ID to add IUCN
    category, FishBase name and iNaturalist taxon ID for fishes.

``checklist``
    Writes ``checklist.json`` for one dataset root (a COL ID such as ``335`` = Cyprinodontiformes,
    ``93G`` = Dendrobatidae) in the same shape ``taxonomy.build_species_outputs`` reads, with COL IDs
    (alphanumeric strings) as species keys.

    python3 data-pipeline/col_taxonomy.py pack --coldp 2026-10-16_xr_coldp.zip --out work/col-pack.json
    python3 data-pipeline/col_taxonomy.py checklist --pack work/col-pack.json --root 335 --out work/checklist.json

COL data are CC BY 4.0: cite the release (title, version, DOI) recorded in the pack.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, Iterator, List, Optional, Sequence, Set, Tuple

from common_names import ORDER as NAMES_ORDER, PER_TAXON, rank_names
from zipfile import ZipFile

COL_XR_CHECKLIST_KEY = "7ddf754f-d193-4cc9-b351-99906754a03b"
PACK_SCHEMA = "basinmap-taxonomy-pack/1"
CHECKLIST_SCHEMA = "basinmap-checklist/2"
COLDP_URL = "https://download.checklistbank.org/col/monthly/{release}_xr_coldp.zip"

# Freshwater-relevant chordate branches kept in the pack (accepted name, rank as in COL).
DEFAULT_ROOTS: Tuple[Tuple[str, str], ...] = (
    ("Actinopterygii", "gigaclass"),
    ("Chondrichthyes", "class"),
    ("Dipnoi", "subclass"),
    ("Actinistia", "subclass"),
    ("Myxini", "class"),
    ("Petromyzonti", "class"),
    ("Amphibia", "class"),
)
ACCEPTED = {"accepted", "provisionally accepted"}
SYNONYM = {"synonym", "ambiguous synonym"}
ENV_BITS = {"freshwater": 1, "brackish": 2, "marine": 4, "terrestrial": 8}
SPECIES_RANKS = {"species"}
FIELDS = ("id", "parentid", "status", "rank", "scientificname", "authorship", "extinct", "environment",
          "kingdom", "phylum", "genericname", "specificepithet",
          # 2026-12-14: where the name was published (ColDP NameUsage); the citation is in Reference.tsv
          "namereferenceid", "publishedinyear", "publishedinpage", "publishedinpagelink")


def namespace_key(value: str) -> str:
    """``col:scientificName`` -> ``scientificname`` (ColDP files may carry namespace prefixes)."""
    return value.rsplit(":", 1)[-1].strip().lower()


def env_bits(text: str) -> int:
    bits = 0
    for token in re.split(r"[,;|]", text or ""):
        bits |= ENV_BITS.get(token.strip().lower(), 0)
    return bits


def env_names(bits: int) -> List[str]:
    return [name for name, bit in ENV_BITS.items() if bits & bit]


def _member(z: ZipFile, stem: str) -> Optional[str]:
    return next((n for n in z.namelist() if Path(n).stem.lower() == stem.lower() and n.lower().endswith((".tsv", ".txt"))), None)


def read_metadata(z: ZipFile) -> Dict[str, str]:
    """A few top-level keys from metadata.yaml (no YAML dependency: flat ``key: value`` lines)."""
    name = next((n for n in z.namelist() if Path(n).name == "metadata.yaml"), None)
    meta: Dict[str, str] = {}
    if not name:
        return meta
    for line in z.read(name).decode("utf-8-sig").splitlines():
        m = re.match(r"^(key|title|version|issued|doi|license|alias):\s*['\"]?(.*?)['\"]?\s*$", line)
        if m and m.group(1) not in meta:
            meta[m.group(1)] = m.group(2)
    return meta


def subtree_ids(z: ZipFile, root_ids: Iterable[str]) -> Set[str]:
    """Every NameUsage ID at or below the given COL IDs (accepted taxa and their synonyms), by parent links.

    2026-12-12: maps outside fishes and amphibians (crayfish, freshwater mussels) need their own branches in
    the pack. One extra pass over the file keeps only ID -> parent ID, so any branch can be added by its ID."""
    wanted = {str(r).strip() for r in root_ids if str(r).strip()}
    member = _member(z, "NameUsage")
    if member is None or not wanted:
        return set()
    parent: Dict[str, str] = {}
    with z.open(member) as raw:
        header = [namespace_key(v) for v in raw.readline().decode("utf-8-sig").rstrip("\r\n").split("\t")]
        i_id, i_parent = header.index("id"), header.index("parentid")
        for line in raw:
            parts = line.rstrip(b"\r\n").split(b"\t")
            if len(parts) > max(i_id, i_parent):
                parent[parts[i_id].decode("utf-8").strip()] = parts[i_parent].decode("utf-8").strip()
    memo: Dict[str, bool] = {r: True for r in wanted if r in parent}
    for start in parent:
        path = []
        cur: Optional[str] = start
        found = False
        while cur:
            if cur in memo:
                found = memo[cur]
                break
            path.append(cur)
            nxt = parent.get(cur) or None
            cur = nxt if nxt != cur and len(path) < 200 else None
        for q in path:
            memo[q] = found
    return {k for k, v in memo.items() if v}


def iter_chordate_usages(z: ZipFile, extra_ids: Optional[Set[str]] = None) -> Iterator[Dict[str, str]]:
    """NameUsage rows for Animalia/Chordata, plus any rows in ``extra_ids`` (other branches, by ID).
    Cheap byte checks skip the other ~95% of the file."""
    extra = extra_ids or set()
    member = _member(z, "NameUsage")
    if member is None:
        raise ValueError("ColDP archive has no NameUsage table")
    with z.open(member) as raw:
        header = [namespace_key(v) for v in raw.readline().decode("utf-8-sig").rstrip("\r\n").split("\t")]
        cols = {k: i for i, k in enumerate(header)}
        for need in ("id", "parentid", "status", "rank", "scientificname"):
            if need not in cols:
                raise ValueError(f"NameUsage is missing column {need!r}")
        has_class = "phylum" in cols and "kingdom" in cols
        i_id = cols["id"]
        for line in raw:
            parts = None
            if extra:
                parts = line.rstrip(b"\r\n").split(b"\t")
                if len(parts) > i_id and parts[i_id].decode("utf-8").strip() in extra:
                    yield {k: parts[cols[k]].decode("utf-8").strip() for k in FIELDS if k in cols and cols[k] < len(parts)}
                    continue
            if has_class and b"\tChordata" not in line:
                continue
            parts = parts or line.rstrip(b"\r\n").split(b"\t")
            row = {k: parts[cols[k]].decode("utf-8").strip() for k in FIELDS if k in cols and cols[k] < len(parts)}
            if has_class and (row.get("phylum") != "Chordata" or row.get("kingdom") != "Animalia"):
                continue
            yield row


def iter_vernacular(z: ZipFile, wanted: set, languages: Sequence[str] = ("eng", "en")) -> Iterator[Tuple[str, str, bool]]:
    """(taxon ID, name, preferred) for the English names of the wanted taxa; preferred from ColDP's ``preferred``
    column when the file has it (2026-12-15)."""
    member = _member(z, "VernacularName")
    if member is None:
        return
    with z.open(member) as raw:
        header = [namespace_key(v) for v in raw.readline().decode("utf-8-sig").rstrip("\r\n").split("\t")]
        cols = {k: i for i, k in enumerate(header)}
        tid = cols.get("taxonid")
        name = cols.get("name")
        lang = cols.get("language")
        pref = cols.get("preferred")
        if tid is None or name is None:
            return
        for line in raw:
            parts = line.rstrip(b"\r\n").split(b"\t")
            if tid >= len(parts):
                continue
            key = parts[tid].decode("utf-8").strip()
            if key not in wanted:
                continue
            language = parts[lang].decode("utf-8").strip().lower() if lang is not None and lang < len(parts) else ""
            if language and language not in languages:
                continue
            text = parts[name].decode("utf-8").strip() if name < len(parts) else ""
            preferred = (pref is not None and pref < len(parts)
                         and parts[pref].decode("utf-8").strip().lower() in ("true", "t", "1", "yes"))
            if text:
                yield key, text, preferred


def iter_reference_citations(z: ZipFile, wanted: Set[str]) -> Iterator[Tuple[str, List[str]]]:
    """2026-12-14: (reference ID, [citation, DOI, link]) from Reference.tsv for the wanted IDs only."""
    member = _member(z, "Reference")
    if member is None or not wanted:
        return
    with z.open(member) as raw:
        header = [namespace_key(v) for v in raw.readline().decode("utf-8-sig").rstrip("\r\n").split("\t")]
        cols = {k: i for i, k in enumerate(header)}
        i_id = cols.get("id")
        if i_id is None:
            return
        for line in raw:
            parts = line.rstrip(b"\r\n").split(b"\t")
            if i_id >= len(parts):
                continue
            ref = parts[i_id].decode("utf-8").strip()
            if ref not in wanted:
                continue
            get = lambda k: parts[cols[k]].decode("utf-8").strip() if k in cols and cols[k] < len(parts) else ""  # noqa: E731
            citation = get("citation")
            if not citation:  # older ColDP: build a short citation from the parts
                citation = ". ".join(x.rstrip(".") for x in (get("author"), f"({get('issued') or get('year')})" if (get("issued") or get("year")) else "",
                                                 get("title"), get("containertitle") or get("source")) if x) + "."
            yield ref, [citation if citation != "." else "", get("doi"), get("link")]


def add_published_references(pack: Dict[str, Any], pairs: Iterable[Tuple[str, List[str]]]) -> int:
    """2026-12-14: keep the citations of the references that kept species names were published in."""
    wanted = {v[0] for v in pack.get("published", {}).values() if v and v[0]}
    out = {ref: item for ref, item in pairs if ref in wanted and any(item)}
    pack["reference_citations"] = dict(sorted(out.items()))
    return len(out)


def canonical_name(row: Dict[str, str]) -> str:
    """Scientific name without authorship (ColDP scientificName normally excludes it already)."""
    name = row.get("scientificname", "")
    auth = row.get("authorship", "")
    if auth and name.endswith(auth):
        name = name[: -len(auth)].strip()
    return re.sub(r"\s+", " ", name)


def build_pack(usages: Iterable[Dict[str, str]], roots: Sequence[Tuple[str, str]] = DEFAULT_ROOTS,
               metadata: Optional[Dict[str, str]] = None, extra_root_ids: Sequence[str] = ()) -> Dict[str, Any]:
    """Keep accepted taxa below the root names (and below ``extra_root_ids``), plus synonyms of kept taxa."""
    accepted: Dict[str, Dict[str, str]] = {}
    synonyms: List[Dict[str, str]] = []
    for row in usages:
        status = row.get("status", "").lower()
        if status in ACCEPTED:
            accepted[row["id"]] = row
        elif status in SYNONYM:
            synonyms.append(row)
    root_ids: Dict[str, str] = {}
    for name, rank in roots:
        hits = [i for i, r in accepted.items() if canonical_name(r) == name and r.get("rank", "").lower() == rank]
        if not hits:  # rank spellings differ between releases; fall back to the name alone
            hits = [i for i, r in accepted.items() if canonical_name(r) == name]
        if len(hits) == 1:
            root_ids[hits[0]] = name
    for identifier in extra_root_ids:  # 2026-12-12: other branches, by COL ID (crayfish, mussels)
        if identifier in accepted and identifier not in root_ids:
            root_ids[identifier] = canonical_name(accepted[identifier])
    memo: Dict[str, Optional[str]] = {}

    def root_of(identifier: str) -> Optional[str]:
        path = []
        cur: Optional[str] = identifier
        found: Optional[str] = None
        while cur:
            if cur in memo:
                found = memo[cur]
                break
            if cur in root_ids:
                found = cur
                break
            row = accepted.get(cur)
            if row is None:
                break
            path.append(cur)
            parent = row.get("parentid") or None
            cur = parent if parent != cur else None
        for p in path:
            memo[p] = found
        return found

    taxa: Dict[str, List[Any]] = {}
    for identifier, row in accepted.items():
        if not root_of(identifier):
            continue
        flags = (1 if row.get("status", "").lower() == "provisionally accepted" else 0) | (2 if row.get("extinct", "").lower() == "true" else 0)
        parent = row.get("parentid", "")
        taxa[identifier] = [parent if parent in taxa or root_of(parent or "") else "", row.get("rank", "").lower(),
                            canonical_name(row), row.get("authorship", ""), flags, env_bits(row.get("environment", ""))]
    for identifier, entry in taxa.items():  # parents resolved after all kept ids are known
        if entry[0] and entry[0] not in taxa:
            entry[0] = ""
    syn_rows = []
    for row in synonyms:
        target = row.get("parentid", "")
        if target in taxa:
            syn_rows.append([canonical_name(row), row.get("authorship", ""), target, row.get("rank", "").lower()])
    syn_rows.sort()
    # 2026-12-14: where each kept species name was published: [reference ID, page, page link, year]
    published: Dict[str, List[str]] = {}
    for identifier, entry in taxa.items():
        if entry[1] not in SPECIES_RANKS:
            continue
        row = accepted[identifier]
        item = [row.get("namereferenceid", ""), row.get("publishedinpage", ""), row.get("publishedinpagelink", ""),
                row.get("publishedinyear", "")]
        if any(item):
            published[identifier] = item
    meta = metadata or {}
    return {
        "schema": PACK_SCHEMA,
        "source": {
            "title": meta.get("title") or "Catalogue of Life eXtended Release",
            "version": meta.get("version", ""), "issued": meta.get("issued", ""),
            "doi": meta.get("doi", ""), "checklistbank_key": meta.get("key", ""),
            "license": "CC BY 4.0", "gbif_checklist_key": COL_XR_CHECKLIST_KEY,
        },
        "built_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "roots": {name: identifier for identifier, name in root_ids.items()},
        "taxa_fields": ["parent", "rank", "name", "authorship", "flags", "environment"],
        "flags": {"1": "provisionally accepted", "2": "extinct"},
        "environment_bits": ENV_BITS,
        "taxa": taxa,
        "synonym_fields": ["name", "authorship", "accepted", "rank"],
        "synonyms": syn_rows,
        "vernacular": {},
        "references": {},
        "published_fields": ["reference", "page", "page_link", "year"],
        "published": published,
        "reference_fields": ["citation", "doi", "link"],
        "reference_citations": {},
    }


def add_vernacular(pack: Dict[str, Any], pairs: Iterable[Tuple], per_taxon: int = PER_TAXON) -> None:
    """2026-12-15: every English name is read, then each taxon keeps up to ``per_taxon``, main name first
    (common_names.rank_names); was the first five in file order, sorted alphabetically."""
    seen: Dict[str, List[Tuple[str, bool]]] = defaultdict(list)
    for p in pairs:
        seen[p[0]].append((p[1], bool(p[2]) if len(p) > 2 else False))
    pack["vernacular"] = {k: rank_names(v, per_taxon) for k, v in sorted(seen.items()) if k in pack["taxa"]}
    pack["vernacular_order"] = NAMES_ORDER


def add_references(pack: Dict[str, Any], fish_index: Dict[str, Any]) -> int:
    """Join Fish Taxonomy Highlighter ``data/fish.json`` (schema 3) references by COL ID."""
    taxa = fish_index.get("taxa", [])
    refs = fish_index.get("references", {})
    fields = refs.get("fields", [])
    by_row = {row[0]: row[1:] for row in refs.get("rows", [])}
    joined = 0
    out: Dict[str, Dict[str, Any]] = {}
    for i, t in enumerate(taxa):
        col = t.get("col_id") if isinstance(t, dict) else None
        if not col or col not in pack["taxa"] or i not in by_row:
            continue
        values = dict(zip(fields, by_row[i]))
        item = {k: values[k] for k in ("iucn_category", "fishbase_name", "inat_taxon_id") if values.get(k) not in (None, "")}
        if item:
            out[col] = item
            joined += 1
    pack["references"] = out
    pack["source"]["references"] = {
        "from": "Fish Taxonomy Highlighter data/fish.json",
        "release": fish_index.get("release", ""),
        "sources": {k: {kk: v.get(kk) for kk in ("title", "version", "doi", "license") if isinstance(v, dict)}
                    for k, v in (fish_index.get("sources") or {}).items() if isinstance(v, dict)},
    }
    return joined


def _ancestors(pack: Dict[str, Any], identifier: str) -> Iterator[Tuple[str, List[Any]]]:
    taxa = pack["taxa"]
    cur = identifier
    guard = 0
    while cur and cur in taxa and guard < 64:
        yield cur, taxa[cur]
        cur = taxa[cur][0]
        guard += 1


def published_in(pack: Dict[str, Any], identifier: str) -> Dict[str, str]:
    """2026-12-14: where a species name was published: citation, page, page link (often a BHL page), year, DOI, link."""
    item = (pack.get("published") or {}).get(identifier)
    if not item:
        return {}
    ref, page, page_link, year = (list(item) + ["", "", "", ""])[:4]
    citation, doi, link = ((pack.get("reference_citations") or {}).get(ref) or ["", "", ""])[:3]
    out = {"citation": citation, "page": page, "pageLink": page_link, "year": year, "doi": doi, "link": link}
    return {k: v for k, v in out.items() if v}


def checklist_from_pack(pack: Dict[str, Any], root: str) -> Dict[str, Any]:
    """Accepted species under ``root`` plus their same-rank synonyms, in ``taxonomy.py`` checklist shape.

    Stage 16: ``root`` may list several COL IDs separated by commas (a dataset of several taxa at any
    rank, e.g. a species and three genera); a species root includes itself."""
    taxa = pack["taxa"]
    roots = [r.strip() for r in str(root).split(",") if r.strip()]
    missing = [r for r in roots if r not in taxa]
    if not roots or missing:
        raise KeyError(f"COL ID(s) {missing or root!r} not in the taxonomy pack (roots: {pack.get('roots')})")
    root_set = set(roots)
    species = []
    keys = set()
    for identifier, entry in taxa.items():
        if entry[1] not in SPECIES_RANKS:
            continue
        family = genus = ""
        under = False
        for anc, a in _ancestors(pack, identifier):
            if a[1] == "family" and not family:
                family = a[2]
            if a[1] == "genus" and not genus:
                genus = a[2]
            if anc in root_set:
                under = True
                break
        if not under:
            continue
        ref = pack.get("references", {}).get(identifier, {})
        species.append({
            "key": identifier, "name": entry[2], "scientificName": f"{entry[2]} {entry[3]}".strip(),
            "authorship": entry[3], "family": family, "genus": genus or entry[2].split(" ", 1)[0],
            "vernacularNames": pack.get("vernacular", {}).get(identifier, []),
            "provisional": bool(entry[4] & 1), "extinct": bool(entry[4] & 2),
            "environment": env_names(entry[5]),
            **({"iucn": ref["iucn_category"]} if ref.get("iucn_category") else {}),
            **({"fishbase_name": ref["fishbase_name"]} if ref.get("fishbase_name") else {}),
            **({"inat_taxon_id": ref["inat_taxon_id"]} if ref.get("inat_taxon_id") else {}),
            **({"publishedIn": pub} if (pub := published_in(pack, identifier)) else {}),
        })
        keys.add(identifier)
    synonyms = [{"key": None, "name": s[0], "scientificName": f"{s[0]} {s[1]}".strip(), "status": "SYNONYM",
                 "acceptedKey": s[2]} for s in pack.get("synonyms", []) if s[2] in keys and s[3] in SPECIES_RANKS]
    species.sort(key=lambda s: (s["family"], s["genus"], s["name"]))
    synonyms.sort(key=lambda s: (s["name"], s["acceptedKey"]))
    entry = taxa[roots[0]]
    src = pack.get("source", {})
    root_names = {v: k for k, v in (pack.get("roots") or {}).items()}
    groups = []
    for r in roots:
        g = next((root_names[a] for a, _ in _ancestors(pack, r) if a in root_names), "")
        if g and g not in groups:
            groups.append(g)
    group = ",".join(groups)
    return {
        "schema": CHECKLIST_SCHEMA,
        "source": f"{src.get('title', 'Catalogue of Life eXtended Release')} {src.get('version', '')}".strip(),
        "source_dataset_key": COL_XR_CHECKLIST_KEY,
        "source_doi": src.get("doi", ""),
        "key_type": "col",
        **({"vernacular_order": pack["vernacular_order"]} if pack.get("vernacular_order") else {}),
        "fetched_at": pack.get("built_at"),
        "taxon": ({"key": roots[0], "name": entry[2], "rank": entry[1].upper()} if len(roots) == 1 else
                  {"key": ",".join(roots), "name": " + ".join(taxa[r][2] for r in roots), "rank": "MIXED"}),
        **({"taxa": [{"key": r, "name": taxa[r][2], "rank": taxa[r][1].upper()} for r in roots]} if len(roots) > 1 else {}),
        "group": group,  # pack branch the dataset belongs to, e.g. Actinopterygii or Amphibia
        "species": species,
        "synonyms": synonyms,
    }


PACK_ID = "col-xr-freshwater"
PACK_MANIFEST_SCHEMA = "basinmap-pack-manifest/1"


def publish_files(pack_path: Path, out_root: Path, release: str) -> Dict[str, Any]:
    """Lay out a published pack: an immutable, checksum-named payload and a small stable manifest.

    ``packs/col-xr/<release>/col-pack-<sha12>.json`` never changes once written (long cache);
    ``packs/col-xr/manifest.json`` points at the current one (short cache). The checksum is over the
    exact JSON bytes, as in the Fish Taxonomy Highlighter's remote-pack contract; the payload itself
    is this module's taxonomy pack, not the extension's declarative reference-pack schema."""
    raw = pack_path.read_bytes()
    pack = json.loads(raw.decode("utf-8"))
    if pack.get("schema") != PACK_SCHEMA:
        raise ValueError(f"{pack_path} is not a {PACK_SCHEMA} file")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", release or ""):
        raise ValueError("release must be the COL monthly release date, e.g. 2026-10-16")
    digest = hashlib.sha256(raw).hexdigest()
    rel_payload = f"packs/col-xr/{release}/col-pack-{digest[:12]}.json"
    payload = out_root / rel_payload
    payload.parent.mkdir(parents=True, exist_ok=True)
    payload.write_bytes(raw)
    species = sum(1 for t in pack["taxa"].values() if t[1] == "species")
    src = pack.get("source", {})
    manifest = {
        "schema": PACK_MANIFEST_SCHEMA,
        "pack_id": PACK_ID,
        "pack_schema": PACK_SCHEMA,
        "version": release,
        "title": "Catalogue of Life XR names for freshwater-relevant fishes and amphibians",
        "publisher": {"name": "basinmap.org", "url": "https://basinmap.org"},
        "source": {k: src.get(k) for k in ("title", "version", "issued", "doi", "license", "gbif_checklist_key")},
        "license": "CC BY 4.0",
        "attribution": f"{src.get('title') or 'Catalogue of Life'} {src.get('version', '')}".strip()
                       + (f", https://doi.org/{src['doi']}" if src.get("doi") else ""),
        "roots": pack.get("roots", {}),
        "counts": {"taxa": len(pack["taxa"]), "species": species, "synonyms": len(pack.get("synonyms", [])),
                   "vernacular": len(pack.get("vernacular", {})), "references": len(pack.get("references", {}))},
        "byte_count": len(raw),
        "sha256": digest,
        "download_path": "/" + rel_payload,
        "built_at": pack.get("built_at"),
    }
    man_path = out_root / "packs" / "col-xr" / "manifest.json"
    man_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf-8")
    return {"payload": str(payload), "payload_key": rel_payload, "manifest": str(man_path),
            "manifest_key": "packs/col-xr/manifest.json", "sha256": digest, "bytes": len(raw)}


def main(argv: Optional[Sequence[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="command", required=True)
    p = sub.add_parser("pack", help="Build col-pack.json from a COL XR ColDP archive")
    p.add_argument("--coldp", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--extra-root-ids", default="",
                   help="Comma-separated COL IDs of other branches to include (e.g. crayfish families), for maps "
                        "outside fishes and amphibians")
    p.add_argument("--references", type=Path, default=None,
                   help="Optional Fish Taxonomy Highlighter data/fish.json to join IUCN/FishBase/iNaturalist by COL ID")
    c = sub.add_parser("checklist", help="Write checklist.json for one COL root ID")
    c.add_argument("--pack", type=Path, required=True)
    c.add_argument("--root", required=True, help="COL ID of the dataset root, e.g. 335 (Cyprinodontiformes)")
    c.add_argument("--out", type=Path, required=True)
    f = sub.add_parser("publish-files", help="Write the immutable pack payload and its stable manifest for upload")
    f.add_argument("--pack", type=Path, required=True)
    f.add_argument("--out-root", type=Path, required=True)
    f.add_argument("--release", required=True, help="COL monthly release date, e.g. 2026-10-16")
    args = ap.parse_args(argv)

    if args.command == "publish-files":
        print(json.dumps(publish_files(args.pack, args.out_root, args.release), indent=2))
        return 0

    if args.command == "pack":
        with ZipFile(args.coldp) as z:
            meta = read_metadata(z)
            extra_roots = [r.strip() for r in args.extra_root_ids.split(",") if r.strip()]
            extra_ids = subtree_ids(z, extra_roots) if extra_roots else set()
            pack = build_pack(iter_chordate_usages(z, extra_ids), metadata=meta, extra_root_ids=extra_roots)
            add_vernacular(pack, iter_vernacular(z, set(pack["taxa"])))
            refs = {v[0] for v in pack.get("published", {}).values() if v and v[0]}
            add_published_references(pack, iter_reference_citations(z, refs))  # 2026-12-14
        joined = 0
        if args.references:
            joined = add_references(pack, json.loads(args.references.read_text(encoding="utf-8")))
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(pack, separators=(",", ":"), ensure_ascii=False) + "\n", "utf-8")
        species = sum(1 for t in pack["taxa"].values() if t[1] == "species")
        print(json.dumps({"pack": str(args.out), "source": pack["source"], "roots": pack["roots"],
                          "taxa": len(pack["taxa"]), "species": species, "synonyms": len(pack["synonyms"]),
                          "vernacular": len(pack["vernacular"]), "references_joined": joined}, indent=2))
        missing = sorted({n for n, _ in DEFAULT_ROOTS} - set(pack["roots"]))
        missing += [r for r in extra_roots if r not in pack["roots"].values()]
        if missing:
            print(f"warning: roots not found: {missing}", file=sys.stderr)
        return 0
    pack = json.loads(args.pack.read_text(encoding="utf-8"))
    checklist = checklist_from_pack(pack, args.root)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(checklist, indent=1, ensure_ascii=False) + "\n", "utf-8")
    print(json.dumps({"checklist": str(args.out), "taxon": checklist["taxon"], "species": len(checklist["species"]),
                      "synonyms": len(checklist["synonyms"])}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
