"""Common names in a useful order (2026-12-15).

Builds used to keep the first five English names in file order and sort them alphabetically, so the usual name
could be cut (longnose gar lost to "Billy Gar" and "Champy"). Now each species keeps up to ten names, the main one
first: a name its source marks as preferred, else the name most sources give (spellings that differ only in case,
hyphens or spaces count as one), else the order the source lists them. The species index says so with
``vernacular_order: "ranked"``; the site shows the first name as the main common name only then.
"""
from __future__ import annotations

import re
from collections import OrderedDict
from typing import Iterable, List, Optional, Sequence, Tuple, Union

PER_TAXON = 10
ORDER = "ranked"


def name_key(text: str) -> str:
    """Spellings that differ only in case, hyphens, apostrophes or spaces share a key."""
    return re.sub(r"[\s\-‐'’`.]+", "", str(text or "").lower())


Item = Union[str, Tuple[str, bool], Sequence]


def rank_names(items: Iterable[Item], limit: int = PER_TAXON) -> List[str]:
    """Names (text, or (text, preferred)) of one taxon: main name first, then by how many sources give it."""
    groups: "OrderedDict[str, dict]" = OrderedDict()
    for it in items:
        if isinstance(it, str):
            text, preferred = it, False
        else:
            text, preferred = (it[0] if len(it) > 0 else ""), bool(it[1]) if len(it) > 1 else False
        text = " ".join(str(text or "").split())
        if not text:
            continue
        k = name_key(text)
        g = groups.setdefault(k, {"n": 0, "preferred": False, "spellings": OrderedDict(), "first": len(groups)})
        g["n"] += 1
        g["preferred"] = g["preferred"] or preferred
        sp = g["spellings"]
        sp[text] = sp.get(text, 0) + (2 if preferred else 1)
    ranked = sorted(groups.values(), key=lambda g: (not g["preferred"], -g["n"], g["first"]))
    out: List[str] = []
    for g in ranked[:limit]:
        # the spelling most sources use (a preferred spelling counts double); ties: the first seen
        best: Optional[Tuple[str, int]] = None
        for text, n in g["spellings"].items():
            if best is None or n > best[1]:
                best = (text, n)
        out.append(best[0])
    return out
