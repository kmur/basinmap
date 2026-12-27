#!/usr/bin/env python3
"""The order of each family, for the family tree on species, genus and country pages: src/frontend/data/family-orders.json.

    python3 data-pipeline/family_orders.py

From the Catalogue of Life (ChecklistBank), for the families of genera.json; run it after genera.py. Half a minute. A family that the
Catalogue does not have, or has without an order, gets none, and the tree then begins with the family.
"""
from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import urlencode

from ichthyologists import CATALOGUE, CHECKLISTBANK
from killi_collectors import patient

DATA = Path(__file__).parents[1] / "src/frontend/data"


def order_of(family: str, found: List[Dict[str, Any]]) -> str:
    """The family of that name among the answers; a snail family can have the same one, so where two do, the vertebrates win."""
    lines = [{c["rank"]: c["name"] for c in u["classification"]} for u in found
             if u["usage"]["name"]["scientificName"] == family and u["usage"].get("status") in ("accepted", "provisionally accepted")]
    best = sorted(lines, key=lambda c: c.get("phylum") != "Chordata")
    return best[0].get("order", "") if best else ""


def main() -> None:
    genera = json.loads((DATA / "genera.json").read_text(encoding="utf-8"))["genera"]
    families = sorted({f for g in genera.values() for f in g.get("f", [])})
    ask = lambda f: patient(f"{CHECKLISTBANK}/dataset/{CATALOGUE}/nameusage/search?" + urlencode({"q": f, "type": "EXACT", "content": "SCIENTIFIC_NAME", "rank": "family", "limit": 5})).get("result") or []
    with ThreadPoolExecutor(6) as ex:
        orders = {f: order_of(f, found) for f, found in zip(families, ex.map(ask, families))}
    (DATA / "family-orders.json").write_text(json.dumps({"schema": "basinmap-family-orders/1", "families": {f: o for f, o in orders.items() if o}}, separators=(",", ":")).replace('",', '",\n') + "\n", encoding="utf-8")
    print(sum(bool(o) for o in orders.values()), "of", len(families), "families; without an order:", ", ".join(f for f, o in orders.items() if not o))


if __name__ == "__main__":
    main()
