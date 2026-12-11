#!/usr/bin/env python3
"""Locality-name index for a release (2026-12-11): find GBIF records by the locality text their
publishers wrote ("Cap Esterias", "10 km SE Fortaleza", a collection code such as "GHP 98/5").

Records are grouped into *places*: the same locality text at (about) the same spot. Each place is
written to one small shard per word prefix, so the map fetches only the shards for the words typed.

``localities/<prefix>.json``::

    {"schema": "basinmap-localities/1", "prefix": "ca",
     "places": [[text, lon, lat, records, [speciesKey, ...], country, gbifID, basin], ...]}

Places are sorted by record count (most first). ``prefix`` starts as the first two characters of a word
of the locality text after folding accents and case (single-character words and common filler words
such as "de", "the", "km" are left out, except digits); a shard over ``SHARD_LIMIT`` bytes is split into
longer prefixes (up to 5 characters), and the manifest lists every shard with its size, so the map
fetches the smallest shard among the words typed. The text is the publishers' own, trimmed to 160
characters; nothing is added or corrected.
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

SCHEMA = "basinmap-localities/1"
MAX_TEXT = 160
MAX_SPECIES = 12
SHARD_LIMIT = 400_000
MAX_PREFIX = 5
_SPLIT = re.compile(r"[^a-z0-9]+")
# Words too common to find anything by (English, Spanish, Portuguese, French, German, Dutch; units).
STOPWORDS = frozenset("""
de da do das dos del la las el los le les du des et en au aux of the and at in on to from near nr ca approx
von der die und am im an bei zum zur van het een y e o a km mi m ft
""".split())


def clean_text(raw: Any) -> str:
    """Collapse whitespace, drop control characters, cap the length."""
    s = "".join(ch for ch in str(raw or "") if unicodedata.category(ch)[0] != "C" or ch in " \t")
    return " ".join(s.split())[:MAX_TEXT]


def fold(text: str) -> str:
    s = unicodedata.normalize("NFKD", str(text or ""))
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    return s.replace("ß", "ss").replace("æ", "ae").replace("œ", "oe").lower()


def tokens(text: str) -> List[str]:
    """Words of a locality text, as the map's search splits them."""
    out: List[str] = []
    for t in _SPLIT.split(fold(text)):
        if (len(t) >= 2 or t.isdigit()) and t not in STOPWORDS:
            out.append(t)
    return out


def prefix_of(token: str) -> str:
    return token[:2]


def group_places(rows: Iterable[Tuple[float, float, Any, Any, str, Any, str]]) -> List[List[Any]]:
    """rows: (lon, lat, locality, speciesKey, countryCode, gbifID, basin id). Returns place rows."""
    places: Dict[Tuple[str, float, float], List[Any]] = {}
    for lon, lat, locality, sk, country, gbif_id, basin in rows:
        text = clean_text(locality)
        if not text or not tokens(text):
            continue
        key = (fold(text), round(float(lon), 3), round(float(lat), 3))
        p = places.get(key)
        if p is None:
            p = places[key] = [text, round(float(lon), 4), round(float(lat), 4), 0, [], str(country or ""), gbif_id or 0, str(basin or "")]
        p[3] += 1
        if sk not in (None, "", 0) and sk not in p[4] and len(p[4]) < MAX_SPECIES:
            p[4].append(sk)
    return sorted(places.values(), key=lambda p: (-p[3], p[0], p[1], p[2]))


def _encode(pre: str, rows: Sequence[List[Any]]) -> str:
    return json.dumps({"schema": SCHEMA, "prefix": pre, "places": list(rows)}, separators=(",", ":"), ensure_ascii=False) + "\n"


def plan_shards(places: Sequence[List[Any]], limit: int = SHARD_LIMIT) -> Dict[str, List[List[Any]]]:
    """Shard key -> places. A word goes to the longest key that is a prefix of it; a key over ``limit``
    bytes is split by one more character (words no longer than the key stay in it)."""
    words = [(p, sorted(set(tokens(p[0])))) for p in places]

    def build(keys_for) -> Dict[str, List[List[Any]]]:
        out: Dict[str, List[List[Any]]] = {}
        for p, ws in words:
            for k in sorted({keys_for(w) for w in ws}):
                out.setdefault(k, []).append(p)
        return out

    split: set = set()  # keys that were split
    def key_for(w: str) -> str:
        k = w[:2]
        while k in split and len(w) > len(k) and len(k) < MAX_PREFIX:
            k = w[:len(k) + 1]
        return k

    shards = build(key_for)
    while True:
        big = [k for k, rows in shards.items() if k not in split and len(k) < MAX_PREFIX
               and len(_encode(k, rows).encode("utf-8")) > limit]
        if not big:
            return shards
        split.update(big)
        shards = build(key_for)


def write_index(staging_dir: Path, url_prefix: str, places: Sequence[List[Any]], limit: int = SHARD_LIMIT) -> Optional[Dict[str, Any]]:
    """Write the shards and return the manifest entry (None when no record has a locality)."""
    if not places:
        return None
    shards = plan_shards(places, limit)
    out_dir = Path(staging_dir) / "localities"
    out_dir.mkdir(parents=True, exist_ok=True)
    sizes: Dict[str, int] = {}
    for pre, rows in sorted(shards.items()):
        f = out_dir / f"{pre}.json"
        f.write_text(_encode(pre, rows), "utf-8")
        sizes[pre] = f.stat().st_size
    return {
        "schema": SCHEMA,
        "template": f"{url_prefix}/localities/{{prefix}}.json",
        "prefixes": sorted(shards),
        "sizes": sizes,
        "places": len(places),
        "records": sum(p[3] for p in places),
        "bytes": sum(sizes.values()),
        "max_prefix": MAX_PREFIX,
    }
