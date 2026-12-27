#!/usr/bin/env python3
"""The people who drew the fishes, for /illustrators: src/frontend/data/illustrator-<id>.json, illustrators.json for the
directory, and the pictures in src/frontend/drawings/<id>/.

    python3 data-pipeline/illustrators.py --data <the site's public data address> --out src/frontend/data [--only burkhardt] [--labels labels.json] [--no-pictures]

People, biographies, sources and place names are in illustrators.json, edited by hand. The labels come from the files' own
pages on Wikimedia Commons (`category`), which repeat the library's catalogue: its name for the fish, the words on the sheet,
the date, the number and the statement of rights. A file is taken only if its number fits `numbers` and it is marked as in the
public domain. Kept are fishes with a page on one of our maps, and others drawn at a river place (`places`, third value 1);
the rest, mostly sea fishes, are counted in `left`. Today's name is the Catalogue of Life's for the library's name; nobody
here has identified a fish anew. Wikimedia turns away many quick questions and whole files in bulk: small pictures are fetched one by one, the wait it asks for is kept, and --labels keeps
what was read for the next run. The plates of books are in illustrator-plates.json, read by hand off the plates (see plates()).
"""
from __future__ import annotations

import argparse
import json
import re
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from ichthyologists import GROUPS
from killi_collectors import COL, get, patient

PEOPLE = Path(__file__).with_name("illustrators.json")
COMMONS = "https://commons.wikimedia.org/w/api.php"
AGENT = {"User-Agent": "basinmap-illustrators/1.0 (https://basinmap.org)"}
WIDTH = 500  # one of the sizes Wikimedia keeps ready; it turns away programs that fetch many whole files


def fetch(url: str) -> bytes:
    for _ in range(12):
        try:
            with urlopen(Request(url, headers=AGENT), timeout=60) as r:
                return r.read()
        except HTTPError as error:
            if error.code != 429:
                raise
            time.sleep(int(error.headers.get("retry-after") or 30) + 1)
    raise SystemExit(f"still turned away: {url}")


def labels(which: Dict[str, Any]) -> List[Dict[str, Any]]:
    """The files asked for with the text of their pages."""
    rows: List[Dict[str, Any]] = []
    more: Dict[str, Any] = {}
    while True:
        q = {"action": "query", "format": "json", "formatversion": 2, **which,
             "prop": "imageinfo|revisions", "iiprop": "url|size", "iiurlwidth": WIDTH, "rvprop": "content", "rvslots": "main", **more}
        doc = json.loads(fetch(f"{COMMONS}?{urlencode(q)}"))
        for p in doc["query"]["pages"]:
            i = p["imageinfo"][0]
            rows.append({"title": p["title"], "text": p["revisions"][0]["slots"]["main"]["content"], "page": i["descriptionurl"], "thumb": i["thumburl"], "w": i["width"], "h": i["height"]})
        if "continue" not in doc:
            return rows
        more = doc["continue"]


def in_category(category: str) -> List[Dict[str, Any]]:
    return labels({"generator": "categorymembers", "gcmtitle": f"Category:{category}", "gcmlimit": 50, "gcmtype": "file"})


def by_title(titles: List[str]) -> List[Dict[str, Any]]:
    """"File:Book.pdf#47" is page 47 of a scanned book."""
    whole = [t for t in titles if "#" not in t]
    rows = [x for i in range(0, len(whole), 40) for x in labels({"titles": "|".join(whole[i:i + 40])})]
    for title, number in (t.split("#") for t in titles if "#" in t):
        x = labels({"titles": title, "iiurlparam": f"page{number}-{WIDTH}px"})[0]
        rows.append({**x, "title": f"{title}#{number}", "page": f"{x['page']}?page={number}"})
    return rows


def roman(n: int) -> str:
    out = ""
    for value, sign in ((100, "C"), (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")):
        out, n = out + sign * (n // value), n % value
    return out


def fields(text: str) -> Dict[str, str]:
    return {k.strip(): v.strip() for k, v in re.findall(r"^ ?\|([A-Za-z_ ]+?)=(.*?)(?=^ ?\||^\}\})", text, re.M | re.S)}


def classified(description: str) -> List[Dict[str, str]]:
    """What the library's catalogue calls each fish on the sheet: `species` ("Heros efasciatus"), or only `genus` or `family`; the
    `old` name written with it and the day the fish was `caught`, where given."""
    out = []
    for part in description.split("Taxonomic Classification:")[1:]:
        named, *rest = re.split(r"\.?\s*(?=(?:Common Name|Original Name|Specimen Collection Date):)", part.strip())
        extra = dict(re.findall(r"(Original Name|Specimen Collection Date): ?([^:]*?)\.?$", " ".join(r + "\n" for r in rest), re.M))
        steps = [t for t in (re.sub(r"\s*\(.*", "", x).strip(" .") for x in named.split("--")) if t]
        last = steps[-1] if steps else ""
        row = {"old": extra.get("Original Name", "").strip(" .").replace("None", ""), "caught": extra.get("Specimen Collection Date", "")}
        doubt = "?" in named or "cf." in named
        if re.fullmatch(r"[A-Z][a-z]+ [a-z]{3,}", last) and not last.endswith(" juv") and not doubt:
            row["species"] = last
        elif re.match(r"[A-Z][a-z]+", last) and not re.search(r"(idae|formes|pterygii)$", last) and last not in ("Animalia", "Chordata", "Pisces"):
            row["genus"] = re.match(r"[A-Z][a-z]+", last)[0]
        else:
            row["family"] = next((x for x in steps if re.fullmatch(r"[A-Z][a-z]+idae", x)), "")
        if any(row.get(k) for k in ("species", "genus", "family")):
            out.append({k: v for k, v in row.items() if v})
    return out


def museum_names(p: Dict[str, Any], number: str, f: Dict[str, str]) -> List[Dict[str, str]]:
    """Naturalis gives one name a sheet, which visitors of Commons have edited here and there: the first full name, or those in `names`, read by hand."""
    m = re.search(r"\b([A-Z][a-z]+ [a-z]{3,})", f.get("Scientific name", ""))
    return [{"species": n} for n in p.get("names", {}).get(number, [m[1]] if m else [])]


def drawn(text: str) -> str:
    """"1865-08-23", "1865-08" or "1865", or "1823/1829" for a time between two years; "??" is what the library doesn't know."""
    between = re.search(r"between\|(\d{4})\|(\d{4})", text)
    if between:
        return "/".join(between.groups())
    m = re.match(r"(1[78]\d\d)(?:-(\d\d))?(?:-(\d\d))?", text)
    return "-".join(x for x in m.groups() if x) if m else ""


def place_of(title: str, places: Dict[str, List[Any]]) -> Optional[List[Any]]:
    """The place in the last brackets of the title, in today's words: [name, stops of the journey, 1 for a river place]."""
    for inside in reversed(re.findall(r"\(([^()]*)\)", title)):
        for name in sorted(places, key=len, reverse=True):
            if inside.startswith(name):
                return places[name]
    return None


def family(name: str) -> str:
    """The family of a species or genus, by the Catalogue of Life; "" when it does not have the very name."""
    r = patient(f"https://api.gbif.org/v2/species/match?{urlencode({'scientificName': name, 'phylum': 'Chordata', 'checklistKey': COL})}")
    if r.get("diagnostics", {}).get("matchType") not in ("EXACT", "VARIANT"):
        return ""
    return next((x["name"] for x in r.get("classification") or [] if x["rank"] == "FAMILY"), "")


def is_family(name: str) -> bool:
    """A family's name, not a species like Jordanella floridae."""
    return name.endswith("idae") and " " not in name


def with_families(rows: List[Dict[str, Any]], ex: ThreadPoolExecutor) -> None:
    """Puts `f`, the family, on every fish that has none yet: of the species, or of the genus where only that is known."""
    fishes = [o for d in rows for o in d["fish"] if not is_family(o.get("f", ""))]
    ask = sorted({o.get("s") or o["lib"] for o in fishes if not is_family(o.get("s") or o["lib"])})
    known = dict(zip(ask, ex.map(family, ask)))
    genera = sorted({n.split()[0] for n in ask if not known[n]})
    known.update({n: f for g, f in zip(genera, ex.map(family, genera)) for n in ask if not known[n] and n.split()[0] == g})
    for o in fishes:
        name = o.get("s") or o["lib"]
        if known.get(name, name if is_family(name) else ""):
            o["f"] = known.get(name) or name


def today(name: str) -> Dict[str, str]:
    """The Catalogue of Life's accepted name and key, or nothing when it doesn't have the very name."""
    r = patient(f"https://api.gbif.org/v2/species/match?{urlencode({'scientificName': name, 'phylum': 'Chordata', 'checklistKey': COL})}")
    u = r.get("acceptedUsage") or r.get("usage") or {}
    if r.get("diagnostics", {}).get("matchType") not in ("EXACT", "VARIANT") or u.get("rank") != "SPECIES":
        return {}
    return {"s": u["canonicalName"], "k": u["key"]}


def full(x: Dict[str, Any]) -> str:
    """The sheet as large as the viewer shows it: the largest size Wikimedia makes that is not larger than the scan. Whole files are turned
    away (429) sooner or later, for visitors' browsers too; the sizes are https://w.wiki/GHai."""
    size = max((s for s in (500, 960, 1280, 1920) if s < x["w"]), default=500)
    return re.sub(r"(?<=[/-])500px-(?=[^/]*$)", f"{size}px-", x["thumb"].split("?")[0])


SOURCES = [(r"https?://id\.lib\.harvard\.edu/curiosity/[^\s|]+", "{}"), (r"https?://www\.biodiversitylibrary\.org/page/\d+", "{}"), (r"https?://purl\.org/nga/[^\s|{]+", "{}"),
           (r"Naturalis-link\|([^|}]+)", "https://data.biodiversitydata.nl/naturalis/specimen/{}"), (r"FMIB-accession\|(\d+)", "https://digitalcollections.lib.washington.edu/cdm/singleitem/collection/fishimages/id/{}")]


def source(text: str) -> str:
    """The sheet in its keeper's own catalogue, or the page of the book, as the file's page gives it."""
    for pattern, url in SOURCES:
        m = re.search(pattern, text)
        if m:
            return url.format(m[1] if m.groups() else m[0]).replace("http://", "https://")
    return ""


def plain_words(rows: List[Dict[str, Any]], data: Path) -> None:
    """Puts `c`, the everyday name, and `w` on the fishes of our maps: s lives in the sea, d travels between river and sea, e of a family of
    the sea and of river mouths; nothing for a fish of fresh water (species-lite.json, fish-traits.json)."""
    lite, traits = (json.loads((data / f"{n}.json").read_text(encoding="utf-8"))["species"] for n in ("species-lite", "fish-traits"))
    for o in (o for d in rows for o in d["fish"] if o.get("k")):
        a, b = [*lite.get(o["k"], []), "", "", "", ""][:4], [*traits.get(o["k"], []), "", "", "", "", ""][:5]
        water = "s" if a[3] == 1 else b[4] if b[4] in ("d", "e") else ""
        o.update({k: v for k, v in (("c", a[0]), ("w", water)) if v})


def drawings(p: Dict[str, Any], files: List[Dict[str, Any]], maps: Dict[str, Any], ex: ThreadPoolExecutor) -> Dict[str, Any]:
    seen: Dict[str, Dict[str, Any]] = {}
    left = 0
    for x in files:
        f = fields(x["text"])
        number = f.get("accession number", "").replace("MH:MCZArtwork", "").strip()
        c = classified(f.get("description", ""))
        if p.get("labels") == "naturalis":
            number, f["date"] = f.get("Catalog number", ""), f.get("Date artwork", "")
            c = museum_names(p, number, f)
        if not re.search(p["numbers"], number) or not re.search(r"\{\{PD-", x["text"]) or re.search(p.get("skip", "$^"), x["title"]):
            continue
        if number not in seen:  # a second file of one sheet is a detail of it
            seen[number] = {"x": x, "f": f, "c": c}
    names = sorted({c["species"] for r in seen.values() for c in r["c"] if c.get("species")})
    now = dict(zip(names, ex.map(today, names)))
    rows = []
    for number, r in sorted(seen.items()):
        x, f = r["x"], r["f"]
        where = place_of(x["title"], p["places"]) or p["places"].get(f.get("Locality", ""))
        fishes: List[Dict[str, str]] = []
        for c in r["c"]:
            sp = now.get(c.get("species", ""), {})
            one = {"s": sp.get("s") or c.get("species", ""), "k": sp.get("k", "") if sp.get("k") in maps["species"] else "", "lib": c.get("species") or c.get("genus") or c["family"]}
            one = {k: v for k, v in one.items() if v and not (k == "lib" and v == one["s"])}
            if one not in fishes:
                fishes.append(one)
        when = drawn(f.get("date", "")) or next((drawn(c["caught"]) for c in r["c"] if c.get("caught")), "")
        if (when and not p["active"][0] <= int(when[:4]) <= p["active"][1]) or not fishes or not (any(o.get("k") for o in fishes) or (where and where[2]) or number in p.get("names", {})):
            left += 1
            continue
        name = re.sub(r"[\W_]+", "-", number.lower()).strip("-")
        row = {"id": name, "as": ", ".join(dict.fromkeys(c["old"] for c in r["c"] if c.get("old"))), "fish": fishes, "date": when, "place": where[0] if where else "", "stops": where[1] if where else [],
               "words": re.sub(r"--Burkhardt, Jacques\??", "", re.sub(r"\s+", " ", f.get("inscriptions", ""))).strip(), "no": number, "url": x["page"],
               "img": f"/drawings/{p['id']}/{name}.jpg", "w": WIDTH, "h": round(WIDTH * x["h"] / x["w"]), "full": full(x), "cat": source(x["text"]), "file": x["thumb"].split("?")[0]}
        rows.append({k: v for k, v in row.items() if v not in ("", [])})
    rows.sort(key=lambda d: (d.get("date") or "9", d["id"]))  # in the order of their dates, undated last
    return {"rows": rows, "left": left, "all": len(seen)}


def fishes_of(rows: List[Dict[str, Any]], maps: Dict[str, Any]) -> List[List[Any]]:
    """For the directory: each species drawn with its key, group, number of sheets, the sheet to show, the family and the everyday name; the sheet is one of this fish alone if there is one."""
    by: Dict[str, List[Any]] = {}
    for d in rows:
        for o in d["fish"]:
            if o.get("s"):
                by.setdefault(o["s"], [o.get("k", ""), {}, o.get("f", ""), o.get("c", "")])[1][d["id"]] = d
    out = []
    for name, (key, ds, fam, common) in sorted(by.items()):
        best = min(ds.values(), key=lambda d: (len(d["fish"]), not d.get("date"), d["id"]))
        groups = [GROUPS.get(maps["maps"][m[0]]["id"], "") for m in maps["species"][key][1]] if key else []
        out.append([name, key, next((g for g in groups if g), ""), len(ds), best["id"], best["w"], best["h"], fam, common])
    return out


def plates(p: Dict[str, Any], table: Dict[str, List[Any]], files: List[Dict[str, Any]], maps: Dict[str, Any], ex: ThreadPoolExecutor) -> Dict[str, Any]:
    """The plates of a book, read by hand off the plates (illustrator-plates.json): number -> [file, names printed on it, what it says of
    the artist or what it calls the fish, year, what else is printed with it]. " #2" after a number only tells two plates apart. Kept are the plates with a species on our maps."""
    page = {x["title"]: x for x in files}
    names = sorted({n for r in table.values() for n in r[1]})
    now = dict(zip(names, ex.map(today, [p.get("now", {}).get(n, n) for n in names])))  # `now`: the same species in today's words, where the Catalogue doesn't have the old ones
    rows, left = [], 0
    for number, (title, printed, said, year, words) in ((n, [*r, "", "", ""][:5]) for n, r in table.items()):
        x = page[title]
        assert re.search(r"\{\{(PD-|CC0|Biodiversity Heritage Library)", x["text"], re.I), title
        fishes: List[Dict[str, str]] = []
        for n in printed:
            sp = now[n]
            one = {"s": sp.get("s", ""), "k": sp.get("k", "") if sp.get("k") in maps["species"] else "", "lib": "" if sp.get("s") == n else n}
            fishes.append({k: v for k, v in one.items() if v})
        if not any(o.get("k") for o in fishes) and number not in p.get("also", []):  # `also`: river fishes without a map
            left += 1
            continue
        book = p["labels"] == "plates"
        name = f"plate-{int(number):03d}" if book else re.sub(r"[\W_]+", "-", number.lower())
        no = f"Plate {roman(int(number))}" if book else f"FMIB {number}" if number.isdigit() else number.split(" #")[0] if p["labels"] == "prints" else f"{said}, plate in the report for 1896"
        row = {"id": name, "by": said if book else "", "as": "" if book else said, "fish": fishes, "date": year or p["dated"], "words": words, "no": no, "url": x["page"],
               "img": f"/drawings/{p['id']}/{name}.jpg", "w": WIDTH, "h": round(WIDTH * x["h"] / x["w"]), "full": full(x), "cat": source(x["text"]), "file": x["thumb"].split("?")[0]}
        rows.append({k: v for k, v in row.items() if v})
    rows.sort(key=lambda d: (d["date"], d["id"]))
    return {"rows": rows, "left": left, "all": len(table)}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--labels", type=Path)
    ap.add_argument("--no-pictures", action="store_true")
    a = ap.parse_args()
    people = json.loads(PEOPLE.read_text(encoding="utf-8"))["people"]
    read = json.loads(PEOPLE.with_name("illustrator-plates.json").read_text(encoding="utf-8"))
    maps = get(f"{a.data.rstrip('/')}/releases/species-maps.json")
    front = []
    for p in people:
        target = a.out / f"illustrator-{p['id']}.json"
        if not a.only or p["id"] in a.only:
            files = json.loads(a.labels.read_text(encoding="utf-8")) if a.labels and a.labels.exists() else by_title([r[0] for r in read[p["id"]].values()]) if p["id"] in read else in_category(p["category"])
            if a.labels:
                a.labels.write_text(json.dumps(files, ensure_ascii=False), encoding="utf-8")
            with ThreadPoolExecutor(4) as ex:
                got = plates(p, read[p["id"]], files, maps, ex) if p["id"] in read else drawings(p, files, maps, ex)
            pictures = a.out.parent / "drawings" / p["id"]
            pictures.mkdir(parents=True, exist_ok=True)
            for d in got["rows"]:
                file, to = d.pop("file"), pictures / Path(d["img"]).name
                if not a.no_pictures and not to.exists():
                    to.write_bytes(fetch(file))
                    time.sleep(0.3)
            keep = {k: v for k, v in p.items() if k not in ("category", "numbers", "skip", "places", "active", "labels", "names", "dated", "now", "also")}
            target.write_text(json.dumps({"schema": "basinmap-illustrator/1", **keep, "read": date.today().isoformat(), "left": got["left"], "drawings": got["rows"]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            print(p["id"], got["all"], "sheets,", len(got["rows"]), "kept;", Counter(any(o.get("k") for o in d["fish"]) for d in got["rows"]))
        doc = json.loads(target.read_text(encoding="utf-8"))
        with ThreadPoolExecutor(6) as ex:
            with_families(doc["drawings"], ex)
        plain_words(doc["drawings"], a.out)
        face = next(d for d in doc["drawings"] if d["id"] == p["face"])
        large = a.out.parent / "drawings" / p["id"] / "face.jpg"  # the picture at the top of the page
        if not a.no_pictures and not large.exists():
            large.write_bytes(fetch(face["full"] if "500px-" in face["full"] else re.sub(r"(?<=[/-])\d+px-(?=[^/]*$)", "960px-", face["full"])))
        doc.update({"face": p["face"], "where": p["where"]})
        target.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        front.append({**{k: doc[k] for k in ("id", "name", "short", "years", "nation", "first", "did", "from", "where") if k in doc}, "decades": sorted({int(y[:3]) * 10 for d in doc["drawings"] for y in d.get("date", "").split("/") if y}), "drawings": len(doc["drawings"]),
                      "species": len({o["s"] for d in doc["drawings"] for o in d["fish"] if o.get("s")}), "groups": sorted({GROUPS.get(maps["maps"][m[0]]["id"], "") for d in doc["drawings"] for o in d["fish"] if o.get("k") for m in maps["species"][o["k"]][1]} - {""}),
                      "face": [face["img"], face["w"], face["h"]], "span": [f(y for d in doc["drawings"] for y in d.get("date", "").split("/") if y)[:4] for f in (min, max)],
                      "fishes": fishes_of(doc["drawings"], maps)})
    (a.out / "illustrators.json").write_text(json.dumps({"schema": "basinmap-illustrators/1", "people": front}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
