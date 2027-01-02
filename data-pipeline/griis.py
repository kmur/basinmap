"""Stage 14 part 2: GRIIS country checklists as a secondary, country-level flag.

The Global Register of Introduced and Invasive Species (GRIIS) publishes one checklist per
country on GBIF (publisher: IUCN SSC Invasive Species Specialist Group, mostly CC BY 4.0).
For each species in a release this looks up the GRIIS checklists that list it, and records the
country, the checklist's establishment means / occurrence status and whether it is flagged
invasive there.

A GRIIS listing says a species is introduced *somewhere in that country*. It never marks a
basin: a species can be native in one basin and introduced in another within one country.

Lookups use public GBIF APIs only (no sign-in):
  /dataset/search?publishingOrg=<ISSG>&type=CHECKLIST    the GRIIS checklists
  /species?name=<canonical name>                          name usages in every checklist
  /species/<key>/distributions, /species/<key>/speciesProfiles   for usages in GRIIS checklists
Results are cached in the enrichment folder, so a rebuild only asks for new names.
"""
from __future__ import annotations

import json
import re
import urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Tuple

GRIIS_PUBLISHER = "cdef28b1-db4e-4c58-aa71-3c5238c2d0b5"  # Invasive Species Specialist Group ISSG
# Most checklists are titled "Global Register of Introduced and Invasive Species - <country>"
# (a few say "Invasive and Introduced"); older ones start "GRIIS".
GRIIS_TITLE = re.compile(r"^(GRIIS\b|Global Register of (Introduced and Invasive|Invasive and Introduced) Species)", re.I)
COUNTRY = re.compile(r"^[A-Z]{2}$")
MAX_PAGES = 20
SOURCE = ("Global Register of Introduced and Invasive Species (GRIIS), IUCN SSC Invasive Species Specialist Group, "
          "country checklists via GBIF")
ABOUT = ("A GRIIS listing means the species is recorded as introduced somewhere in that country. It does not say "
         "which basins: a species can be native in one basin and introduced in another within the same country.")

GetJson = Callable[[str], Any]


def _pages(get_json: GetJson, path: str, limit: int = 1000) -> Iterable[Dict[str, Any]]:
    sep = "&" if "?" in path else "?"
    offset = 0
    for _ in range(MAX_PAGES):
        page = get_json(f"{path}{sep}limit={limit}&offset={offset}") or {}
        results = page.get("results") or []
        yield from results
        if page.get("endOfRecords", True) or not results:
            return
        offset += len(results)


def list_checklists(get_json: GetJson) -> Dict[str, str]:
    """GRIIS checklist dataset key -> title."""
    out = {}
    for d in _pages(get_json, f"/dataset/search?publishingOrg={GRIIS_PUBLISHER}&type=CHECKLIST", limit=500):
        if d.get("key") and GRIIS_TITLE.match(d.get("title") or ""):
            out[d["key"]] = d.get("title") or ""
    return out


def name_usages(get_json: GetJson, name: str) -> List[Dict[str, Any]]:
    """Every checklist's usage of exactly this canonical name (the fields we need only)."""
    keep = ("key", "datasetKey", "canonicalName", "taxonomicStatus", "rank")
    q = urllib.parse.quote(name)
    return [{k: u.get(k) for k in keep} for u in _pages(get_json, f"/species?name={q}")
            if (u.get("canonicalName") or "").lower() == name.lower()]


def usage_detail(get_json: GetJson, key: Any) -> Dict[str, Any]:
    """Countries (with establishment means and status) and the invasive flag for one GRIIS usage."""
    dists = (get_json(f"/species/{int(key)}/distributions?limit=100") or {}).get("results") or []
    profiles = (get_json(f"/species/{int(key)}/speciesProfiles?limit=50") or {}).get("results") or []
    invasive = any(p.get("isInvasive") is True or str(p.get("isInvasive")).lower() == "true" for p in profiles)
    places = []
    for d in dists:
        cc = str(d.get("country") or "").upper()
        if COUNTRY.match(cc):
            places.append({"country": cc, "establishmentMeans": str(d.get("establishmentMeans") or "").lower(),
                           "status": str(d.get("status") or d.get("occurrenceStatus") or "").lower()})
    if any(not p["establishmentMeans"] for p in places):  # words GBIF has no value for: "native|introduced"
        said = verbatim_means(get_json, key)
        for p in places:
            words = [v["means"] for v in said if v["means"] and v["country"] in (p["country"], "")]
            p["establishmentMeans"] = p["establishmentMeans"] or ("introduced" if "introduced" in words else words[0] if words else "")
    return {"places": places, "invasive": invasive}


# 2027-01-02: checklists of a part of a country that carry the whole country's code
PARTS = {"hawaii": ("US", "Hawaii"), "alaska": ("US", "Alaska"), "azores": ("PT", "the Azores"), "madeira": ("PT", "Madeira"),
         "juan fernandez": ("CL", "the Juan Fernández Islands"), "rapa nui": ("CL", "Rapa Nui"), "svalbard": ("NO", "Svalbard")}


def part_of(title: str) -> Optional[Tuple[str, str]]:
    """(country, place) where a checklist covers an island group or a state only."""
    return next((v for k, v in PARTS.items() if k in title.lower()), None)


def means_word(raw: Any) -> str:
    """The checklist's own words on origin in one of four: GBIF leaves the field empty for the last two."""
    w = str(raw or "").lower()
    alien = any(x in w for x in ("introduc", "alien", "invasive", "naturali"))
    if "native" in w.replace("non-native", "").replace("nonnative", "") and alien and "|" in w:
        return "native and introduced"
    if "cryptogenic" in w or "uncert" in w:
        return "uncertain"
    return "introduced" if alien else ("native" if w.startswith("native") else "")


def verbatim_means(get_json: GetJson, key: Any) -> List[Dict[str, str]]:
    """Country and origin of one usage as the checklist wrote them."""
    ext = ((get_json(f"/species/{int(key)}/verbatim") or {}).get("extensions") or {}).get("http://rs.gbif.org/terms/1.0/Distribution") or []
    out = []
    for e in ext:
        e = {k.rsplit("/", 1)[-1]: v for k, v in e.items()}
        code = str(e.get("countryCode") or "").upper()
        loc = re.search(r"ISO(?:_?3166)?(?:-\d)?:([A-Z]{2})\b", str(e.get("locationID") or "").upper())
        out.append({"country": code if COUNTRY.match(code) else loc.group(1) if loc else "", "means": means_word(e.get("establishmentMeans"))})
    return out


def lookup_names(names: Dict[str, Any]) -> List[Tuple[str, Any]]:
    """(binomial, species key) pairs to look up: accepted names first, then two-word synonyms."""
    out, seen = [], set()
    for name, sk in names.items():
        n = " ".join(str(name).split())
        parts = n.split(" ")
        if len(parts) != 2 or not parts[0][:1].isalpha():
            continue
        n = parts[0].capitalize() + " " + parts[1].lower()
        if n.lower() not in seen:
            seen.add(n.lower())
            out.append((n, sk))
    return out


def build_griis(get_json: GetJson, accepted: Dict[str, Any], synonyms: Optional[Dict[str, Any]] = None,
                cache_dir: Optional[Path] = None, workers: int = 8, max_names: int = 8000,
                log: Callable[[str], None] = print) -> Dict[str, Any]:
    """species key -> {country: {"em", "status", "invasive", "names"}} for species listed in GRIIS checklists."""
    cache: Dict[str, Any] = {}
    cache_path = cache_dir / "griis_cache.json" if cache_dir else None
    if cache_path and cache_path.exists():
        cache = json.loads(cache_path.read_text("utf-8"))
    cache.pop("usages", None)  # v1 cache kept only usages in the checklists known then
    if cache.get("words") != 1:  # older caches lack the checklists' own words on origin: ask again where GBIF's field is empty
        cache["details"] = {k: v for k, v in (cache.get("details") or {}).items() if all(p.get("establishmentMeans") for p in v.get("places") or [])}
        cache["words"] = 1
    usages_cache: Dict[str, Any] = cache.setdefault("usages_all", {})
    detail_cache: Dict[str, Any] = cache.setdefault("details", {})

    checklists = list_checklists(get_json)
    log(f"GRIIS: {len(checklists)} country checklists")
    pairs = lookup_names(accepted) + lookup_names(synonyms or {})
    seen, todo_pairs = set(), []
    for n, sk in pairs:
        if n.lower() not in seen:
            seen.add(n.lower())
            todo_pairs.append((n, sk))
    todo_pairs = todo_pairs[:max_names]
    todo = [n for n, _ in todo_pairs if n not in usages_cache]
    log(f"GRIIS: {len(todo_pairs)} names to check ({len(todo)} not cached), {workers} in parallel")

    def run(fn, items):
        with ThreadPoolExecutor(max_workers=workers) as pool:
            futs = {pool.submit(fn, it): it for it in items}
            for i, fut in enumerate(as_completed(futs), 1):
                try:
                    yield futs[fut], fut.result()
                except Exception as exc:  # one failed lookup must not stop the build
                    log(f"GRIIS: lookup failed for {futs[fut]}: {exc}")
                if i % 500 == 0:
                    log(f"GRIIS: {i}/{len(items)}")

    for n, res in run(lambda n: name_usages(get_json, n), todo):
        usages_cache[n] = res
    hits = {str(u["key"]) for n, _ in todo_pairs for u in usages_cache.get(n, [])
            if u.get("key") and u.get("datasetKey") in checklists}
    todo_keys = [k for k in hits if k not in detail_cache]
    for k, res in run(lambda k: usage_detail(get_json, k), todo_keys):
        detail_cache[k] = res
    if cache_path:
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(json.dumps(cache, sort_keys=True) + "\n", "utf-8")

    species: Dict[str, Dict[str, Any]] = {}
    for n, sk in todo_pairs:
        for u in usages_cache.get(n, []):
            if u.get("datasetKey") not in checklists:
                continue
            det = detail_cache.get(str(u.get("key")))
            if not det:
                continue
            for p in det["places"]:
                if p["status"] in ("absent", "excluded"):
                    continue
                entry = species.setdefault(str(sk), {}).setdefault(p["country"], {"em": "", "status": "", "invasive": False, "names": []})
                part = part_of(checklists[u["datasetKey"]])
                entry.setdefault("parts", set()).add(part[1] if part and part[0] == p["country"] else "")
                # one list that says "introduced" outweighs another that is not sure
                entry["em"] = "introduced" if "introduced" in (entry["em"], p["establishmentMeans"]) else entry["em"] or p["establishmentMeans"]
                entry["status"] = entry["status"] or p["status"]
                entry["invasive"] = entry["invasive"] or det["invasive"]
                if n not in entry["names"]:
                    entry["names"].append(n)
    for e in (e for v in species.values() for e in v.values()):
        parts = e.pop("parts", {""})
        if "" not in parts:
            e["only"] = sorted(parts)  # listed for Hawaii, not for the country
    listed = {cc for v in species.values() for cc in v}
    log(f"GRIIS: {len(species)} species listed in {len(listed)} countries")
    return {
        "schema": "basinmap-griis/1",
        "source": SOURCE,
        "about": ABOUT,
        "license": "CC BY 4.0 (per checklist; see each GRIIS dataset on GBIF)",
        "checklists": len(checklists),
        "names_checked": len(todo_pairs),
        "species": {k: dict(sorted(v.items())) for k, v in sorted(species.items())},
    }
