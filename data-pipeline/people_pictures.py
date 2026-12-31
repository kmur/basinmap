#!/usr/bin/env python3
"""The portraits on the pages of people: src/frontend/portraits/<page>-<id>.jpg and src/frontend/data/people-pictures.json.

    python3 data-pipeline/people_pictures.py [--only ichthyologists:cuvier,collector:bates]

Which picture, who made it and why it may be used stand in people-pictures.json beside this file, edited by hand. Wikimedia is
asked for the license once more and a picture whose page no longer gives a free one stops the run. One picture at a time, made
smaller; what is already there is kept, unless named with --only.
"""
from __future__ import annotations

import argparse
import io
import json
from pathlib import Path
from typing import Any, Dict, List
from urllib.parse import urlencode

from PIL import Image

from illustrators import COMMONS, WIDTH, fetch

HERE = Path(__file__)
FRONTEND = HERE.parents[1] / "src" / "frontend"
FREE = ("Public domain", "CC0", "CC BY", "CC BY-SA", "No restrictions")
WHY = ("maker", "printed", "age", "given")
PUBLIC_DOMAIN = ["Public domain", "https://commons.wikimedia.org/wiki/Commons:Public_domain"]


def key_file(key: str) -> str:
    return key.replace(":", "-") + ".jpg"


def small(i: Dict[str, Any]) -> str:
    """The address of a reduced picture at a size Wikimedia keeps ready. It refuses programs the whole file, also a small one."""
    width = next(w for w in (WIDTH, 330, 250, 120) if w < i["width"])
    path = i["url"].split("?")[0].split("/commons/")[1]
    return f"https://thumb.wikimedia.org/wikipedia/commons/thumb/{path}/{width}px-{path.rsplit('/', 1)[1]}"


def pages_of(files: List[str]) -> Dict[str, Dict[str, Any]]:
    """What Commons says of each file, by the name used here."""
    out: Dict[str, Dict[str, Any]] = {}
    for i in range(0, len(files), 20):
        some = files[i:i + 20]
        q = {"action": "query", "format": "json", "formatversion": 2, "titles": "|".join(f"File:{f}" for f in some), "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiextmetadatafilter": "LicenseShortName"}
        doc = json.loads(fetch(f"{COMMONS}?{urlencode(q)}"))["query"]
        was = {n["to"]: n["from"] for n in doc.get("normalized", [])}
        for p in doc["pages"]:
            if "imageinfo" not in p:
                raise SystemExit(f"not on Commons: {p['title']}")
            out[was.get(p["title"], p["title"])[5:]] = p["imageinfo"][0]
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--only", default="", help="fetch these again, with commas")
    a = ap.parse_args()
    people = json.loads(HERE.with_name("people-pictures.json").read_text("utf-8"))["people"]
    target = FRONTEND / "data" / "people-pictures.json"
    old = json.loads(target.read_text("utf-8"))["people"] if target.exists() else {}
    wanted = {k: p for k, p in people.items() if "file" in p}
    new = [k for k in wanted if k in a.only.split(",") or not old.get(k, {}).get("portrait") or not (FRONTEND / "portraits" / key_file(k)).exists()]
    pages = pages_of([wanted[k]["file"] for k in new])
    (FRONTEND / "portraits").mkdir(exist_ok=True)
    out: Dict[str, Any] = {k: old[k] for k in people if k in old}
    for k, p in people.items():
        row: Dict[str, Any] = {x: p[x] for x in ("works", "journeys", "plates") if p.get(x)}
        if k in wanted:
            if k in new:
                i = pages[p["file"]]
                free = i["extmetadata"].get("LicenseShortName", {}).get("value", "")
                if not free.startswith(FREE):
                    raise SystemExit(f"{k}: not free any more: {free}")
                picture = Image.open(io.BytesIO(fetch(small(i)))).convert("RGB")
                picture.thumbnail((WIDTH, 640))
                picture.save(FRONTEND / "portraits" / key_file(k), quality=82, optimize=True)
                size, url = list(picture.size), i["descriptionurl"]
                print(k, free, size, flush=True)
            else:
                size, url = [old[k]["portrait"][x] for x in ("w", "h")], old[k]["portrait"]["url"]
            rights, rights_url = p.get("license") or PUBLIC_DOMAIN
            row["portrait"] = {"img": f"/portraits/{key_file(k)}", "w": size[0], "h": size[1], "what": p["what"], **({"from": p["from"]} if p.get("from") else {}), "rights": rights, "rightsUrl": rights_url, "url": url}
        out[k] = row
        save(target, out, people)


def save(target: Path, out: Dict[str, Any], people: Dict[str, Any]) -> None:
    """After each picture: Wikimedia can make a run last long, and the next one goes on from here."""
    target.write_text(json.dumps({"schema": "basinmap-people-pictures/1", "people": {k: out[k] for k in people if k in out}}, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")


if __name__ == "__main__":
    main()
