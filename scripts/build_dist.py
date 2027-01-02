#!/usr/bin/env python3
"""Build ./dist for Cloudflare Workers Static Assets and local dev/CI execution.

Compiles src/frontend/*.ts to ES2022 browser modules with TypeScript's own transpiler
(scripts/transpile_frontend.mjs, one file at a time, no bundling; needs `npm install`),
copies static HTML/CSS, and stages public-r2/releases and public-r2/overlays into ./dist.
2026-12-12: replaced the hand-written Python type stripper.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import re
import shutil
import unicodedata
import subprocess
import tempfile
from collections import Counter
from pathlib import Path
from typing import Callable, Dict, List

ROOT_DIR = Path(__file__).resolve().parents[1]
FRONTEND_DIR = ROOT_DIR / "src" / "frontend"
PUBLIC_R2_DIR = ROOT_DIR / "public-r2"
DIST_DIR = ROOT_DIR / "dist"
# another form of a page's address -> the page; also read by dev_server.py
REDIRECTS = {"/rivers": "/river", "/places": "/place", "/collectors": "/collector", "/museums": "/museum", "/publications": "/publication", "/genera": "/genus"}
WORDPRESS_PLUGIN_DIR = ROOT_DIR / "integrations" / "wordpress" / "basinmap-embed"
TRANSPILER = ROOT_DIR / "scripts" / "transpile_frontend.mjs"


def build_wordpress_zip(plugin_dir: Path, out: Path) -> Path:
    """Zip the plugin folder (as basinmap-embed/...) with fixed timestamps, so the same files give the same zip."""
    import zipfile

    out.parent.mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in plugin_dir.rglob("*") if p.is_file() and not p.name.startswith("."))
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for path in files:
            info = zipfile.ZipInfo(f"{plugin_dir.name}/{path.relative_to(plugin_dir).as_posix()}", date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            zf.writestr(info, path.read_bytes())
    return out
JSC_BIN = Path("/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc")


def compile_frontend(out_dir: Path) -> Dict[str, Path]:
    """Transpile every src/frontend/*.ts into ``out_dir`` as ``<name>.js``; returns {name: path}."""
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is needed to build the frontend (scripts/transpile_frontend.mjs)")
    if not (ROOT_DIR / "node_modules" / "typescript").exists():
        raise RuntimeError("TypeScript is not installed: run `npm install` first")
    result = subprocess.run([node, str(TRANSPILER), str(FRONTEND_DIR), str(out_dir)],
                            cwd=ROOT_DIR, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"TypeScript transpile failed:\n{result.stderr}{result.stdout}")
    paths = [Path(p) for p in json.loads(result.stdout.strip().splitlines()[-1])]
    return {p.stem: p for p in paths}


def build_id() -> str:
    """Which code this build is made of: the commit, with a "+" and a hash of the front end when it was changed since,
    or that hash alone without git. It goes to basinmap:ready and the ?diag=1 panel (src/frontend/buildid.ts)."""
    digest = hashlib.sha256()
    for path in sorted(p for p in FRONTEND_DIR.rglob("*") if p.is_file() and not p.name.startswith(".")):
        digest.update(path.relative_to(FRONTEND_DIR).as_posix().encode() + b"\0" + path.read_bytes())
    content = digest.hexdigest()[:8]
    try:
        def git(*args: str) -> str:
            return subprocess.run(["git", *args], cwd=ROOT_DIR, capture_output=True, text=True, check=True).stdout.strip()

        commit = git("rev-parse", "HEAD")[:10]
        return f"{commit}+{content}" if git("status", "--porcelain", "--", str(FRONTEND_DIR)) else commit
    except (OSError, subprocess.CalledProcessError):
        return f"src-{content}"


def write_build_id(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    if text.count('BUILD_ID = "dev"') != 1:
        raise RuntimeError(f"{path.name}: no BUILD_ID to fill in")
    path.write_text(text.replace('BUILD_ID = "dev"', f"BUILD_ID = {json.dumps(build_id())}"), encoding="utf-8")


def verify_js_module(js_path: Path) -> None:
    """Syntax-check an emitted ES module with JavaScriptCore (macOS) and/or Node.js when available."""
    if JSC_BIN.exists():
        subprocess.run([str(JSC_BIN), "-m", str(js_path)], check=True)
    node = shutil.which("node")
    if node:
        with tempfile.TemporaryDirectory() as tmp:
            probe = Path(tmp) / (js_path.stem + ".mjs")
            probe.write_text(js_path.read_text(encoding="utf-8"), encoding="utf-8")
            result = subprocess.run([node, "--check", str(probe)], capture_output=True, text=True)
            if result.returncode != 0:
                raise RuntimeError(f"Emitted {js_path.name} is not valid JavaScript:\n{result.stderr}")
        # 2026-12-12: also load the module as macOS's jsc -m does (it runs it, imports included), so code that
        # touches window or document at load time fails here and in CI too, not only on a Mac.
        url = js_path.resolve().as_uri()
        result = subprocess.run([node, "--input-type=module", "-e", f"await import({json.dumps(url)});"],
                                capture_output=True, text=True, cwd=str(js_path.parent))
        if result.returncode != 0:
            raise RuntimeError(f"Emitted {js_path.name} fails when loaded outside a browser (as jsc -m runs it):\n{result.stderr[-2000:]}")


def how_to_page(stories_html: str) -> str:
    """2026-12-25: /how-to, the How do I…? tours: the Stories page's file with other words (stories.ts reads data-page)."""
    about = "Short guides to basinmap.org: each one works the map's own tools in front of you, then leaves them to you."
    html = stories_html
    for old, new in (
        (r"<title>[^<]*</title>", "<title>How-to guides: basinmap.org</title>"),
        (r'(<meta (?:name|property)="(?:og:|twitter:)?title" content=")[^"]*', r"\g<1>How-to guides · basinmap.org"),
        (r'(<meta (?:name|property)="(?:og:)?description" content=")[^"]*', r"\g<1>" + about),
        (r'(<meta property="og:url" content=")[^"]*', r"\g<1>https://basinmap.org/how-to"),
        (r"<h1>[^<]*</h1>\s*<p class=\"lead\">.*?</p>", f"<h1>How do I…?</h1>\n      <p class=\"lead\">{about}</p>"),
        (r'data-page="stories"', 'data-page="how"'),
        (r'<p class="lead more">.*?</p>', '<p class="lead more">Rather watch than do? <a href="/stories.html">The map stories</a> tell it for you.</p>'),
    ):
        html, n = re.subn(old, new, html, flags=re.S)
        if not n:
            raise RuntimeError(f"stories.html has no {old} for the how-to page")
    return html


def write_stories_json(storydata_js: Path, out: Path) -> Path:
    """The Stories page's stories (id, title, view) from the compiled storydata module."""
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is needed to list the stories")
    url = storydata_js.resolve().as_uri()
    js = (f"const m = await import({json.dumps(url)});"
          "const out = [];"
          "for (const g of m.STORY_GROUPS) for (const s of g.stories) { const ex = m.storyById(s.id); "
          "if (ex) out.push({ id: s.id, group: g.id, title: ex.title, view: ex.view, "
          "headline: m.storyHeadline(s.id), lede: s.lede, ...(s.image ? { image: s.image } : {}) }); }"
          "console.log(JSON.stringify({ schema: 'basinmap-stories/1', stories: out }));")
    result = subprocess.run([node, "--input-type=module", "-e", js], capture_output=True, text=True, cwd=str(storydata_js.parent))
    if result.returncode != 0:
        raise RuntimeError(f"Could not list the stories:\n{result.stderr[-2000:]}")
    doc = json.loads(result.stdout)
    out.write_text(json.dumps(doc, indent=1) + "\n", encoding="utf-8")
    return out


# 2026-12-23: the map libraries, served from this site (they came from unpkg.com, whose slow days were ours). The version
# is in the file name, so browsers may keep them; index.html must name the installed version.
VENDOR_FILES = (("maplibre-gl", "dist/maplibre-gl.js"), ("maplibre-gl", "dist/maplibre-gl.css"), ("pmtiles", "dist/pmtiles.js"))


def copy_vendor(out_dir: Path) -> None:
    index = (FRONTEND_DIR / "index.html").read_text(encoding="utf-8")
    out_dir.mkdir(parents=True, exist_ok=True)
    for package, rel in VENDOR_FILES:
        root = ROOT_DIR / "node_modules" / package
        version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
        name = f"{package}-{version}{Path(rel).suffix}"
        if f"/vendor/{name}" not in index:
            raise RuntimeError(f"index.html does not load /vendor/{name}: {package} {version} is installed; change the version in index.html")
        shutil.copy2(root / rel, out_dir / name)
    licence = ROOT_DIR / "node_modules" / "maplibre-gl" / "LICENSE.txt"
    if licence.exists():
        shutil.copy2(licence, out_dir / "maplibre-gl-LICENSE.txt")
    copy_letters(out_dir / "open-sans-semibold")


def copy_letters(out_dir: Path) -> None:
    """2026-12-25: the letters of the map's names, 256 to a file. The font has 13 of the 256 files; the others are written
    empty, which MapLibre reads as "no such letters": a missing file would be answered with the home page."""
    out_dir.mkdir(parents=True, exist_ok=True)
    for start in range(0, 65536, 256):
        name = f"{start}-{start + 255}.pbf"
        source = FRONTEND_DIR / "fonts" / "open-sans-semibold" / name
        (out_dir / name).write_bytes(source.read_bytes() if source.exists() else b"")


def keep_back(data: Path) -> "Callable[[str, str, dict], dict]":
    """2026-12-31: every record on a person's page once more against careful-species.json (careful_species.py). The records were read when
    the person was added; a map made since can have the fish as threatened or traded. (key, name, record) -> the record to publish."""
    path = data / "careful-species.json"
    doc = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"species": {}, "withheld": {}}
    two = lambda name: " ".join(str(name or "").lower().split()[:2])
    names, hidden = {two(n) for n in doc["species"].values()}, {two(n): place for n, place in doc["withheld"].items()}

    def careful(key: str, name: str, row: dict) -> dict:
        place = hidden.get(two(name))
        if place is None and key not in doc["species"] and two(name) not in names:
            return row
        return {**{k: v for k, v in row.items() if k not in ("p", "g", "n", "xy", "q", "v", "b", "now")}, "x": 1, **({"p": place} if place else {})}
    return careful


def protect(data: Path, dist: Path) -> None:
    """The records of collectors.json, the type specimens of ichthyologist-*.json and the stops of the expeditions, all kept back alike."""
    careful, gone = keep_back(data), set()
    write = lambda f, doc: f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    def over(rows: list, key: str, name: str) -> list:
        out = [careful(r.get("k", key), r.get("s", name), r) for r in rows]
        gone.update(r["g"] for r, o in zip(rows, out) if r.get("g") and not o.get("g"))
        return out
    if (dist / "collectors.json").exists():
        doc = json.loads((dist / "collectors.json").read_text(encoding="utf-8"))
        for p in doc["people"]:
            p["records"] = over(p["records"], "", "")
        write(dist / "collectors.json", doc)
    for f in sorted(dist.glob("ichthyologist-*.json")):
        doc = json.loads(f.read_text(encoding="utf-8"))
        for s in doc["species"]:
            if s.get("t"):
                s["t"] = over(s["t"], s.get("k", ""), s["s"])
        write(f, doc)
    for f in sorted(dist.glob("expedition-*.json")):
        doc = json.loads(f.read_text(encoding="utf-8"))
        left = [{**s, "g": [g for g in s["g"] if g not in gone]} for s in doc["stops"]]
        write(f, {**doc, "stops": [new for new, old in zip(left, doc["stops"]) if new["g"] or not old["g"]], **({"suggested": [x for x in doc["suggested"] if x["g"] not in gone]} if "suggested" in doc else {})})


def points_astray(data: Path, dist: Path) -> None:
    """2026-12-31: a point that cannot be the place of its record (0, 0, or clearly in another country) goes from `xy` to `q`: off the
    person's map, but in the list and the correction table as the museum has it."""
    if not (dist / "collectors.json").exists() or not (data / "country-shapes.txt").exists():
        return
    audit = place_audit()
    places, shapes, known = audit.table(data), audit.countries(data / "country-shapes.txt"), {}
    doc = json.loads((dist / "collectors.json").read_text(encoding="utf-8"))
    for p in doc["people"]:
        for r in p["records"]:
            if r.get("xy") and not r.get("v") and not r.get("a"):
                q = audit.on_label(places, r.get("p", ""), r["c"], r.get("g"))
                key = (*r["xy"], r["c"], *(q["c"] if q else ()))
                if key not in known:
                    known[key] = audit.astray(r["xy"], r["c"], q["c"] if q else [], shapes)
                if known[key]:
                    r["q"] = r.pop("xy")
    (dist / "collectors.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def split_by_region(dist: Path) -> None:
    """2026-12-24: basin-names/<n>.json and basin-maps/<n>.json, the same files for one part of the world (the first digit
    of a HydroBASINS ID): a river's page needs one part, about a ninth of the whole."""
    names = json.loads((dist / "basin-names-world.json").read_text(encoding="utf-8"))
    maps = json.loads((dist / "basin-maps.json").read_text(encoding="utf-8"))
    for folder in ("basin-names", "basin-maps"):
        (dist / folder).mkdir(exist_ok=True)
    for part in sorted({str(row[0])[0] for row in names["basins"]}):
        mine = {**names, "basins": [row for row in names["basins"] if str(row[0])[0] == part]}
        (dist / "basin-names" / f"{part}.json").write_text(json.dumps(mine, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        mine = {**maps, **{key: {b: v for b, v in maps[key].items() if b[0] == part} for key in ("basins", "whole")}}
        (dist / "basin-maps" / f"{part}.json").write_text(json.dumps(mine, separators=(",", ":")), encoding="utf-8")


def split_small_rivers(dist: Path) -> None:
    """2027-01-01: small-rivers/<two digits>.json, the same for the basins whose Pfafstetter code begins so: what a river's page reads."""
    doc = json.loads((dist / "small-rivers.json").read_text(encoding="utf-8"))
    code = {row[0]: str(row[1])[:2] for row in json.loads((dist / "basin-names-world.json").read_text(encoding="utf-8"))["basins"]}
    (dist / "small-rivers").mkdir(exist_ok=True)
    for part in sorted({c for c in code.values()}):
        mine = {**doc, "rivers": [row for row in doc["rivers"] if code.get(row[1]) == part]}
        (dist / "small-rivers" / f"{part}.json").write_text(json.dumps(mine, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def kin_of(records: list, genera: dict, families: dict) -> dict:
    """2026-12-27: for the family tree of one collector's fishes (collectortree.ts): the family of each genus, the orders of those
    families, and the everyday name and the map of each species by its key."""
    keys = {r["k"] for r in records if r.get("k")}
    names = {r["s"].split(" ")[0] for r in records if r["s"]}
    of = {n: f for n in sorted(names) if (f := (genera.get(n, {}).get("f") or [families.get("genera", {}).get(n, "")])[0])}
    return {"genera": of, "orders": {f: families["families"][f] for f in sorted(set(of.values())) if f in families["families"]},
            "species": {s[0]: [s[2], s[5]] for n in sorted(names) for s in genera.get(n, {}).get("s", []) if s[0] in keys}}


def split_collectors(dist: Path, data: Path = FRONTEND_DIR / "data") -> None:
    """2026-12-26: collector-<id>.json for one collector's page and collectors-front.json for the cards of /collector. The whole
    file, with everybody's records, is read only when a visitor searches in it."""
    if not (dist / "collectors.json").exists():
        return
    doc = json.loads((dist / "collectors.json").read_text(encoding="utf-8"))
    front = []
    tree = (data / "genera.json").exists() and (data / "family-orders.json").exists()
    genera = json.loads((data / "genera.json").read_text(encoding="utf-8"))["genera"] if tree else {}
    families = json.loads((data / "family-orders.json").read_text(encoding="utf-8")) if tree else {}
    for p in doc["people"]:
        if tree:
            p["kin"] = kin_of(p["records"], genera, families)
        by: dict = {}
        for r in p["records"]:
            n, kinds = by.setdefault(r.get("o", "Killifishes"), [0, set()])
            by[r.get("o", "Killifishes")][0] = n + 1
            if " " in r["s"]:
                kinds.add(r.get("k") or r["s"])
        lands = Counter(r["c"] for r in p["records"] if r["c"] and not r.get("a"))
        tens = Counter((r.get("y") or r["e"]) // 10 * 10 for r in p["records"] if r.get("y") or r.get("e"))
        named = {int(y) // 10 * 10 for n in p["named"] for y in re.findall(r"\d{4}", n["by"])[-1:]}
        decades = sorted(named | {d for d, n in tens.items() if n > 1 or len(p["records"]) < 50})  # one record alone may be a slip of the pen
        front.append({**{k: p[k] for k in ("id", "name", "short", "years")}, "nation": p.get("nation", []), "decades": decades, "first": min((y for y in [*(r.get("y") or r.get("e") or 0 for r in p["records"]), *(int(y) for n in p["named"] for y in re.findall(r"\d{4}", n["by"])[-1:])] if y // 10 * 10 in decades), default=None), "records": len(p["records"]), "species": len({r.get("k") or r["s"] for r in p["records"] if " " in r["s"]}),
                      "types": sum(1 for r in p["records"] if r.get("t")), "gave": len(p["records"]) if p.get("given") else sum(1 for r in p["records"] if r.get("d")), "countries": [c for c, _n in lands.most_common(3)], "by": [[g, n, len(kinds)] for g, (n, kinds) in sorted(by.items(), key=lambda kv: -kv[1][0])]})
        if (dist / f"expedition-{p['id']}.json").exists():
            p["trip"] = front[-1]["trip"] = 1
        one = {"read": doc["read"], "datasets": doc["datasets"], "people": [p]}
        (dist / f"collector-{p['id']}.json").write_text(json.dumps(one, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (dist / "collectors-front.json").write_text(json.dumps({"read": doc["read"], "datasets": doc["datasets"], "people": front}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def first_years(dist: Path) -> None:
    """2026-12-26: into the cards of /ichthyologists `first`, the year of the earliest name on the person's page (for the few
    who named nothing, the beginning of their work), and `own`, the records that name the person as collector."""
    if not (dist / "ichthyologists.json").exists():
        return
    doc = json.loads((dist / "ichthyologists.json").read_text(encoding="utf-8"))
    for p in doc["people"]:
        one = json.loads((dist / f"ichthyologist-{p['id']}.json").read_text(encoding="utf-8"))
        years = [n["y"] for part in ("species", "genera", "gone") for n in one.get(part, []) if n.get("y")]
        p["first"] = min(years) if years else one["active"][0]
        if one.get("collected"):
            p["own"] = one["collected"]["records"]
    (dist / "ichthyologists.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def lake_ways(data: Path, dist: Path) -> None:
    """2027-01-01: lake-ways.json for lakeways.ts: the lakes with a page by species, genus, country and level 6 basin, read from the files
    of the lakes. Only species their pages count as recorded in the lake, and nothing of a published list (FishBase's is CC BY-NC)."""
    if not (data / "lake-pages.json").exists():
        return
    lakes = json.loads((data / "lake-pages.json").read_text(encoding="utf-8"))["lakes"]
    out: dict = {"lakes": {k["id"]: k["name"] for k in lakes}, "species": {}, "genera": {}, "countries": {}, "basins": {}}
    for lake in lakes:
        doc, genera = json.loads((data / f"lake-{lake['id']}.json").read_text(encoding="utf-8")), {}
        for s in doc["species"]:
            if s.get("ev") in ("published", "recorded") and not s.get("home") and not s.get("said"):
                out["species"].setdefault(s["k"], []).append(lake["id"])
                genus = s["n"].split()[0]
                genera[genus] = genera.get(genus, 0) + 1
        for genus, n in genera.items():
            out["genera"].setdefault(genus, []).append([lake["id"], n])
        for code in lake["countries"]:
            out["countries"].setdefault(code, []).append(lake["id"])
        for basin, _ in doc["basins"]:
            out["basins"].setdefault(str(basin), []).append(lake["id"])
    (dist / "lake-ways.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def people_index(data: Path, dist: Path) -> None:
    """2026-12-31: people-index.json, by which every page recognizes the people who have a page here (people.ts): made at each build from
    the registry and the lists on their pages (data-pipeline/people_index.py). A clash stops the build."""
    folder = ROOT_DIR / "data-pipeline"
    spec = importlib.util.spec_from_file_location("people_index", folder / "people_index.py")
    made = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(made)
    index = made.people_index(data)
    if wrong := made.problems(index):
        raise SystemExit("people-index.json: " + "; ".join(wrong))
    (dist / "people-index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def tie_pages(data: Path, dist: Path) -> None:
    """2026-12-31: into the file of each person, group and expedition its connections and first specimens (connections.json, made by
    data-pipeline/registry_site.py from the names and links a person confirmed)."""
    if not (data / "connections.json").exists():
        return
    names = {"collector": "collector", "ichthyologists": "ichthyologist", "illustrators": "illustrator"}
    for page, ties in json.loads((data / "connections.json").read_text(encoding="utf-8"))["pages"].items():
        if page.startswith("/lake?id="):
            f = dist / f"lake-{page[9:]}.json"
            f.write_text(json.dumps({**json.loads(f.read_text(encoding="utf-8")), "ties": ties}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            continue
        if "?id=" in page:  # a museum or a publication: see registry_pages
            continue
        kind, who = page[1:].split("?who=")
        f = dist / f"{names[kind]}-{who}.json"
        doc = json.loads(f.read_text(encoding="utf-8"))
        (doc["people"][0] if kind == "collector" else doc)["ties"] = ties
        f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def registry_pages(data: Path, dist: Path) -> None:
    """2027-01-01: museum-<id>.json and publication-<id>.json for /museum and /publication (registrypages.ts), each with its connections,
    and museums.json and publications.json, the lists. From registry-pages.json and connections.json (data-pipeline/registry_site.py)."""
    if not (data / "registry-pages.json").exists():
        return
    doc, ties = (json.loads((data / n).read_text(encoding="utf-8")) for n in ("registry-pages.json", "connections.json"))
    save = lambda name, d: (dist / name).write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")  # noqa: E731
    for kind, rows, keep in (("museum", doc["museums"], ("name", "city", "country", "codes", "species")), ("publication", doc["publications"], ("title", "year", "authors", "access"))):
        for i, row in rows.items():
            save(f"{kind}-{i}.json", {"id": i, **row, "ties": ties["pages"].get(f"/{kind}?id={i}", {})})
            if (size := (dist / f"{kind}-{i}.json").stat().st_size) > 60_000:
                raise SystemExit(f"{kind}-{i}.json has {size:,} bytes; a page reads at most 60,000 of connections: shorten its lists")
        save(f"{kind}s.json", {"rows": [{"id": i, **{k: r[k] for k in keep if k in r}, **({"species": len(r["species"])} if kind == "publication" else {})} for i, r in rows.items()]})


def page_families(data: Path, dist: Path) -> None:
    """2026-12-31: `fam` in the file of each collector and author: the family of every genus named on the page, for the kind of
    fish beside a name (fishkinds.ts). A collector's `kin` has the genera of the records, so only the others are added there."""
    if not (data / "genera.json").exists():
        return
    genera = json.loads((data / "genera.json").read_text(encoding="utf-8"))["genera"]
    more = json.loads((data / "family-orders.json").read_text(encoding="utf-8")).get("genera", {}) if (data / "family-orders.json").exists() else {}
    for f in [*sorted(dist.glob("collector-*.json")), *sorted(dist.glob("ichthyologist-*.json"))]:
        doc = json.loads(f.read_text(encoding="utf-8"))
        for p in doc.get("people", [doc]):
            if not isinstance(p, dict) or "id" not in p:
                continue
            names = {*(x["s"] for part in ("species", "named", "after", "genera") for x in p.get(part, [])), *(g["now"] for g in p.get("gone", [])), *(r[0] for r in p.get("ties", {}).get("first", []))}
            had = p.get("kin", {}).get("genera", {})
            p["fam"] = {g: family for g in sorted({n.split(" ")[0] for n in names}) if g not in had and (family := (genera.get(g, {}).get("f") or [more.get(g, "")])[0])}
        f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def person_pictures(data: Path, dist: Path) -> None:
    """2026-12-31: into the file of each person the portrait and the books to read (people-pictures.json, by hand) and `drawn`: the
    species the person named, or that have the person's name, among the illustrators' drawings, for personpictures.ts."""
    pictures = json.loads((data / "people-pictures.json").read_text(encoding="utf-8"))["people"] if (data / "people-pictures.json").exists() else {}
    artists = json.loads((data / "illustrators.json").read_text(encoding="utf-8"))["people"] if (data / "illustrators.json").exists() else []
    sheets: dict = {}
    for who in artists:
        for f in who["fishes"]:
            if f[1]:
                sheets.setdefault(f[1], []).append([{k: who[k] for k in ("id", "name", "short", "from") if k in who}, f])
    for f in [*sorted(dist.glob("collector-*.json")), *sorted(dist.glob("ichthyologist-*.json")), *sorted(dist.glob("illustrator-*.json"))]:
        doc = json.loads(f.read_text(encoding="utf-8"))
        if f.name == "collector-rivers.json":
            continue
        p = doc["people"][0] if f.name.startswith("collector-") else doc
        page = {"collector": "collector", "ichthyologist": "ichthyologists", "illustrator": "illustrators"}[f.name.split("-", 1)[0]]
        more = dict(pictures.get(f"{page}:{p['id']}", {}))
        if page != "illustrators":
            after = {x["k"] for x in p.get("after", []) if x.get("k") and x.get("rank") != "genus" and not x.get("now")}  # the species itself has the name, not its genus
            named = {x["k"] for x in [*p.get("species", []), *p.get("named", [])] if x.get("k")} - after
            own = {t["u"].split("who=")[1] for t in p.get("ties", {}).get("links", []) if t.get("u", "").startswith("/illustrators?who=")}
            best = lambda k: min(sheets[k], key=lambda s: s[0]["id"] not in own)  # one picture a species, of the person's own artists if they drew it
            rows = [{"who": best(k)[0], "f": best(k)[1], **({"a": 1} if keys is after else {})} for keys in (after, named) for k in keys if k in sheets]
            rows.sort(key=lambda r: ("a" not in r, r["f"][0]))
            if rows:
                more["drawn"] = rows
        if more:
            p.update(more)
            f.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def place_audit():
    """data-pipeline/place_audit.py, which reads labels and points the way the site does."""
    spec = importlib.util.spec_from_file_location("place_audit", ROOT_DIR / "data-pipeline" / "place_audit.py")
    audit = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(audit)
    return audit


def split_beginnings(data: Path, dist: Path) -> None:
    """2026-12-26: beginnings/<last character of the species key>.json for "How this fish reached science" (reached.ts): the type
    specimen of first-specimens.json, the mergers and splits of lineage.json, the people it is named after (from the
    checked lists on their pages) and, for killifishes, the genera it has been in and its first name."""
    if not (data / "first-specimens.json").exists():
        return
    read = lambda name: json.loads((data / name).read_text(encoding="utf-8")) if (data / name).exists() else {}
    first, lines = read("first-specimens.json"), read("lineage.json")
    careful = keep_back(data)
    rows: dict = {k: careful(k, "", v) for k, v in first["species"].items()}
    audit = place_audit()
    places, on_label = audit.table(data), audit.on_label
    for v in rows.values():
        q = on_label(places, v["p"], v.get("land", ""), v.get("g")) if v.get("p") and not v.get("x") else None
        if q:  # 2026-12-31: an old or misplaced name on the label, as we read it today (labelplaces.ts)
            v["now"] = [q["now"], q["c"], q["sure"], q["why"], *q["source"]]
    for k, v in lines.get("species", {}).items():
        rows.setdefault(k, {}).update(v)
    for k, v in read("finds.json").get("species", {}).items():  # 2026-12-31: found before the type specimen, by hand
        if not rows.get(k, {}).get("x"):
            rows.setdefault(k, {})["found"] = {x: y for x, y in v.items() if x != "s"}
    for k, people in read("connections.json").get("specimens", {}).items():
        rows[k]["by"] = people
    for k, people in read("connections.json").get("attributed", {}).items():
        rows[k]["at"] = people
    if (data / "registry-pages.json").exists():  # 2027-01-01: the pages of its museum and of the publication that named it
        ours = read("registry-pages.json")
        keeps = {c: [i, m["name"] if m["city"] in m["name"] else f"{m['name']}, {m['city']}"] for i, m in ours["museums"].items() for c in m["codes"]}
        for v in rows.values():
            if v.get("m") in keeps:
                v["mu"] = keeps[v["m"]]
        for i, p in ours["publications"].items():
            for k, _ in p["species"]:
                rows.setdefault(k, {})["pub"] = [i, p["title"], p["year"]]
    pages = [*((read(f.name), "ichthyologists") for f in sorted(data.glob("ichthyologist-*.json"))), *((p, "collector") for p in read("collectors.json").get("people", []))]
    for p, page in pages:
        for s in p.get("after", []):
            # `k` is today's species. It honors the person only if this very name is still its own (`now`: another one's), and a genus
            # that honors somebody says nothing of whom the species is named after
            if not s.get("k") or s.get("now") or s.get("for", "").endswith("not " + p.get("short", "-")):
                continue
            had = rows.setdefault(s["k"], {}).setdefault("genus" if s.get("rank") == "genus" else "after", [])
            if p["name"] not in [h[0] for h in had]:
                had.append([p["name"], f"/{page}?who={p['id']}", *([s["n"], s["by"]] if s.get("rank") == "genus" else [])])
    for s in read("killi-names.json").get("species", []):
        if s.get("k"):
            row = rows.setdefault(s["k"], {})
            row.update({"was": [g for g in s["g"] if g != s["s"].split()[0]], "o": s.get("f") or row.get("o", "")})
    for f in sorted(data.glob("illustrator-*.json")):  # 2026-12-27: up to three sheets of each person who drew the species
        p = read(f.name)
        sheets: dict = {}
        for d in p["drawings"]:
            for one in d["fish"]:
                if one.get("k"):
                    sheets.setdefault(one["k"], (one["s"], []))[1].append(d)
        for k, (name, ds) in sheets.items():
            ds = list({d["id"]: d for d in ds}.values())
            best = sorted(ds, key=lambda d: (len(d["fish"]), not d.get("date")))[:3]  # sheets of this fish alone first
            rows.setdefault(k, {}).setdefault("drew", []).append({**{x: p[x] for x in ("id", "name", "holder", "keeper", "from", "rights", "rightsUrl") if x in p}, "n": len(ds), "name_of": name,
                                                                  "sheets": [{x: d[x] for x in ("id", "fish", "date", "place", "no", "url", "img", "w", "h") if x in d} for d in best]})
    parts: dict = {}
    for k, v in rows.items():
        part = parts.setdefault(k[-1], {"museums": {}, "species": {}})
        part["species"][k] = {x: y for x, y in v.items() if y not in ("", [])}
        if v.get("m") in first["museums"]:
            part["museums"][v["m"]] = first["museums"][v["m"]]
    (dist / "beginnings").mkdir(exist_ok=True)
    for name, part in parts.items():
        (dist / "beginnings" / f"{name}.json").write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def split_genera(data: Path, dist: Path) -> None:
    """2026-12-27: genera/<first two letters>.json for /genus (genus.ts), with the illustrators' drawings of each genus and
    whether /killi-names tells of it; genus-names.json, the names alone, for the links on them (genuslinks.ts)."""
    if not (data / "genera.json").exists():
        return
    doc = json.loads((data / "genera.json").read_text(encoding="utf-8"))
    genera = doc["genera"]
    for f in sorted(data.glob("illustrator-*.json")):
        p = json.loads(f.read_text(encoding="utf-8"))
        drawn: dict = {}
        for d in p["drawings"]:
            for name in {n.split()[0] for x in d["fish"] for n in (x.get("s"), x.get("lib")) if n}:
                drawn[name] = drawn.get(name, 0) + 1
        for name, n in drawn.items():
            if name in genera:
                genera[name].setdefault("d", []).append([p["id"], p["name"], n])
    killi: list = []
    if (data / "killi-names.json").exists():
        told = json.loads((data / "killi-names.json").read_text(encoding="utf-8"))
        killi = sorted(told["genera"])  # 2027-01-02: for the search: "Chromaphyosemion" leads to its history too
        for c in told["chapters"]:
            for name in c["genera"]:
                if name in genera:
                    genera[name]["k"] = 1
    pages = [*((json.loads(f.read_text(encoding="utf-8")), "ichthyologists") for f in sorted(data.glob("ichthyologist-*.json"))),
             *((c, "collector") for f in data.glob("collectors.json") for c in json.loads(f.read_text(encoding="utf-8"))["people"])]
    for person, page in pages:
        for a in person.get("after", []):
            row = [person["name"], f"/{page}?who={person['id']}", a.get("by", ""), a.get("for", "")]
            genus = a.get("n") or a["s"]
            if a.get("rank") == "genus" and genus in genera and row not in genera[genus].get("e", []):  # 2026-12-31: whom the genus itself honors
                genera[genus].setdefault("e", []).append(row)
        for a in person.get("genera", []) if page == "ichthyologists" else []:  # 2026-12-31: who named the genus, known only for people with a page
            if a["s"] in genera:
                genera[a["s"]]["a"] = a["a"]
    if (data / "gbif-totals.json").exists():  # 2027-01-01: all records on GBIF behind those mapped
        totals = json.loads((data / "gbif-totals.json").read_text(encoding="utf-8"))["species"]
        for g in genera.values():
            for s in g.get("s", []):
                if s[3] and totals.get(s[0], 0) > s[3]:
                    s.append(totals[s[0]])
    if (data / "genus-countries.json").exists():  # 2027-01-01: the countries of each genus (genus_countries.mts)
        for name, rows in json.loads((data / "genus-countries.json").read_text(encoding="utf-8"))["genera"].items():
            if name in genera:
                genera[name]["c"] = rows
    parts: dict = {}
    for name, g in genera.items():
        part = parts.setdefault(name[:2].lower(), {"maps": {}, "genera": {}})
        part["genera"][name] = g
        part["maps"].update({m: doc["maps"][m] for m, _ in g.get("m", [])})
    (dist / "genera").mkdir(exist_ok=True)
    for start, part in parts.items():
        (dist / "genera" / f"{start}.json").write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    in_use = lambda g: any(not s[6] for s in g.get("s", [])) or bool(g.get("x"))
    names = {"now": " ".join(n for n, g in genera.items() if in_use(g)), "old": " ".join(n for n, g in genera.items() if not in_use(g)), "killi": " ".join(killi)}
    (dist / "genus-names.json").write_text(json.dumps(names, separators=(",", ":")), encoding="utf-8")


def split_coverage(data: Path, dist: Path) -> None:
    """2026-12-31: coverage.json for coverage.ts: coverage/genus-<letter>.json and family-<letter>.json, with the names of the
    species and datasets they speak of, and coverage-species.json, the species without a mapped record."""
    if not (data / "coverage.json").exists():
        return
    doc = json.loads((data / "coverage.json").read_text(encoding="utf-8"))
    said = {s[0]: s[1] for g in json.loads((data / "genera.json").read_text(encoding="utf-8"))["genera"].values() for s in g.get("s", [])}
    (dist / "coverage").mkdir(exist_ok=True)
    for part, what in (("genera", "genus"), ("families", "family")):
        files: dict = {}
        for name, m in doc[part].items():
            if m.get("src"):
                m["src"]["sets"] = [[doc["datasets"].get(i, i), n] for i, n in m["src"]["sets"]]
            files.setdefault(name[:1].lower(), {})[name] = {**m, "names": [said.get(k, "") for k, _n in m["top"]], "asked": doc["asked"]}
        for letter, rows in files.items():
            (dist / "coverage" / f"{what}-{letter}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (dist / "coverage-species.json").write_text(json.dumps(doc["species"], separators=(",", ":")), encoding="utf-8")


def split_families(data: Path, dist: Path) -> None:
    """2026-12-27: for the family tree (taxotree.ts): families/<first two letters>.json, each family's order and its genera with the
    number of species on our maps and on none; and basin-shapes/where.json, which file has the outline of a level 6 basin."""
    if (data / "genera.json").exists() and (data / "family-orders.json").exists():
        orders = json.loads((data / "family-orders.json").read_text(encoding="utf-8"))["families"]
        parts: dict = {}
        species: dict = {}
        for name, g in json.loads((data / "genera.json").read_text(encoding="utf-8"))["genera"].items():
            on, off = sum(not s[6] for s in g.get("s", [])), len(g.get("x", []))
            if g.get("f") and on + off:
                family = g["f"][0]
                parts.setdefault(family[:2].lower(), {}).setdefault(family, {"order": orders.get(family, ""), "genera": []})["genera"].append([name, on, off])
                species.setdefault(family, {})[name] = {k: g[k] for k in ("s", "x") if g.get(k)}
        (dist / "families").mkdir(exist_ok=True)
        for start, part in parts.items():
            (dist / "families" / f"{start}.json").write_text(json.dumps(part, separators=(",", ":")), encoding="utf-8")
        (dist / "family-species").mkdir(exist_ok=True)  # read when a whole family is put on the map
        for family, rows in species.items():
            (dist / "family-species" / f"{family}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        (dist / "family-orders.json").write_text(json.dumps(orders, separators=(",", ":")), encoding="utf-8")
    if (data / "basin-shapes.txt").exists():
        where: dict = {}
        for line in (data / "basin-shapes.txt").read_text(encoding="utf-8").splitlines():
            pfaf, key = line.split("\t")[0].split(" ")
            if len(pfaf) == 6:
                where.setdefault(pfaf[:3], []).append(int(key))
        (dist / "basin-shapes" / "where.json").write_text(json.dumps(where, separators=(",", ":")), encoding="utf-8")


def split_descriptions(data: Path, dist: Path) -> None:
    """2026-12-27: descriptions/<first two letters>.json (descriptions.ts), the texts of all taxa whose name begins so, each with its
    sources in full; an empty file where there is no text yet, so that nobody asks for a missing one. /descriptions.json has all."""
    if not (data / "descriptions.json").exists():
        return
    doc = json.loads((data / "descriptions.json").read_text(encoding="utf-8"))
    names = json.loads((data / "genera.json").read_text(encoding="utf-8"))["genera"] if (data / "genera.json").exists() else {}
    orders = json.loads((data / "family-orders.json").read_text(encoding="utf-8"))["families"] if (data / "family-orders.json").exists() else {}
    parts: dict = {n[:2].lower(): {} for n in [*names, *orders, *orders.values(), *(f for g in names.values() for f in g.get("f", []))]}
    for e in doc["entries"]:
        row = {k: e[k] for k in ("rank", "name", "common", "text", "photo", "picture", "status", "reviewer", "reviewed", "written") if k in e}
        row["sources"] = [doc["sources"][s] for s in e["sources"]]
        parts.setdefault(e["name"][:2].lower(), {})[f"{e['rank']}:{e['name']}"] = row
    # 2026-12-31: a genus without a text of its own still shows one of its own species, never the fish of its family's text
    told = {e["name"] for e in doc["entries"] if e["rank"] == "genus"}
    for name, g in names.items():
        best = max((s for s in g.get("s", []) if s[3] and not s[6]), key=lambda s: s[3], default=None)
        if best and name not in told:
            parts[name[:2].lower()][f"stands:{name}"] = [best[0], best[1]]
    (dist / "descriptions").mkdir(exist_ok=True)
    for start, part in parts.items():
        (dist / "descriptions" / f"{start}.json").write_text(json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (dist / "descriptions.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def split_villages(source: Path, out: Path) -> None:
    """2026-12-25: villages/<two letters>.txt for /bag, each line of killi-villages.txt under the first two letters of each word of its names."""
    if not source.exists():
        return
    parts: dict = {}
    for line in source.read_text(encoding="utf-8").splitlines():
        f = line.split("\t")
        plain = unicodedata.normalize("NFKD", " ".join([f[0], *f[4:]])).encode("ascii", "ignore").decode().lower()
        for start in {w[:2] for w in re.split("[^a-z]+", plain) if len(w) > 2}:
            parts.setdefault(start, []).append(line)
    out.mkdir(exist_ok=True)
    for start, lines in parts.items():
        (out / f"{start}.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")


def split_shapes(data: Path, dist: Path) -> None:
    """2026-12-25: outlines for the small maps (minimap.ts). basin-shapes/<ppp>.json: the basins of one level 3 basin (the
    first three digits of the Pfafstetter code) by HYBAS_ID; country-shapes/<CC>.json: one country, and
    country-shapes/<CC>-states.json its states; country-shapes/all.json: all countries."""
    for name in ("basin-shapes", "country-shapes"):
        source = data / f"{name}.txt"
        if not source.exists():
            continue
        parts: dict = {}
        for line in source.read_text(encoding="utf-8").splitlines():
            key, shape = line.split("\t")
            if name == "basin-shapes":
                pfaf, key = key.split(" ")
                part = pfaf[:3]
            else:
                part = f"{key.split('-')[0]}-states" if "-" in key else key
            parts.setdefault(part, {})[key] = shape
        (dist / name).mkdir(exist_ok=True)
        for part, shapes in parts.items():
            (dist / name / f"{part}.json").write_text(json.dumps(shapes, separators=(",", ":")), encoding="utf-8")
        if name == "country-shapes":  # 2026-12-28: every country, for the small maps whose background tiles do not come
            whole = {cc: shapes[cc] for cc, shapes in parts.items() if cc in shapes}
            (dist / name / "all.json").write_text(json.dumps(whole, separators=(",", ":")), encoding="utf-8")


def split_states(source: Path, out: Path) -> None:
    """2027-01-01: state-names/<CC>.json, the names of one country's states and provinces (unmapped.ts)."""
    if not source.exists():
        return
    out.mkdir(exist_ok=True)
    for country, names in json.loads(source.read_text(encoding="utf-8")).items():
        (out / f"{country}.json").write_text(json.dumps(names, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def preload_modules(page: Path, assets: Path) -> None:
    """2026-12-24: names every module the page's code imports, so that they are fetched together and not one layer of
    imports after the other (each a round trip, slow on a phone). Those of the page's first script go in the head; the
    rest are asked for by a script at the end of the page, which waits for the stylesheet, so they never delay the
    first picture."""
    html = page.read_text(encoding="utf-8")

    def imports(start: str, had: List[str]) -> List[str]:
        found: List[str] = []
        todo = [start]
        while todo:
            name = todo.pop(0)
            if name in found or name in had:
                continue
            found.append(name)
            todo += re.findall(r'^(?:import|export)\b[^;]*?from\s*"\./([a-z0-9-]+\.js)"', (assets / name).read_text(encoding="utf-8"), re.M)
        return found

    first, *others = re.findall(r'<script type="module" src="/assets/([a-z0-9-]+\.js)"', html)
    head = imports(first, [])
    rest: List[str] = []
    for name in others:
        rest += imports(name, head + rest)
    links = "".join(f'    <link rel="modulepreload" href="/assets/{name}" />\n' for name in head)
    html = html.replace("  </head>", links + "  </head>", 1)
    if rest:
        names = " ".join(name[:-3] for name in rest)
        html = html.replace("  </body>", f"""    <script>
      "{names}".split(" ").forEach(function (n) {{
        var l = document.createElement("link");
        l.rel = "modulepreload"; l.href = "/assets/" + n + ".js";
        document.head.appendChild(l);
      }});
    </script>
  </body>""", 1)
    page.write_text(html, encoding="utf-8")


def build_dist() -> Dict[str, Path]:
    if DIST_DIR.exists():
        shutil.rmtree(DIST_DIR)
    assets_dir = DIST_DIR / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)

    modules = compile_frontend(assets_dir)
    write_build_id(modules["buildid"])
    for module_out in modules.values():
        verify_js_module(module_out)
    types_out = modules["types"]
    app_out = modules["app"]
    extra_outputs = {f"{name}_js": path for name, path in modules.items() if name not in ("types", "app")}

    index_out = DIST_DIR / "index.html"
    shutil.copy2(FRONTEND_DIR / "index.html", index_out)
    styles_out = assets_dir / "styles.css"
    shutil.copy2(FRONTEND_DIR / "styles.css", styles_out)

    # 2026-12-11: the embedding help page, and the WordPress plugin as a download.
    if (FRONTEND_DIR / "embed.html").exists():
        shutil.copy2(FRONTEND_DIR / "embed.html", DIST_DIR / "embed.html")
    copy_vendor(DIST_DIR / "vendor")
    # 2026-12-14: the Stories page (/stories)
    if (FRONTEND_DIR / "stories.html").exists():
        shutil.copy2(FRONTEND_DIR / "stories.html", DIST_DIR / "stories.html")
        (DIST_DIR / "how-to.html").write_text(how_to_page((FRONTEND_DIR / "stories.html").read_text(encoding="utf-8")), encoding="utf-8")
    # 2026-12-24: the river page (/river); 2026-12-25: visitors' own stories (/story-maker, /story)
    for name, to in (("river.html", DIST_DIR), ("river.css", assets_dir), ("bag.html", DIST_DIR), ("collector.html", DIST_DIR), ("ichthyologists.html", DIST_DIR), ("illustrators.html", DIST_DIR), ("killi-names.html", DIST_DIR), ("place.html", DIST_DIR), ("papers.html", DIST_DIR), ("404.html", DIST_DIR), ("habitat.html", DIST_DIR), ("compare.html", DIST_DIR), ("genus.html", DIST_DIR), ("lake.html", DIST_DIR), ("lakes.html", DIST_DIR), ("museum.html", DIST_DIR), ("publication.html", DIST_DIR), ("tree.html", DIST_DIR), ("story.html", DIST_DIR), ("story-maker.html", DIST_DIR), ("storypages.css", assets_dir), ("siteheader.css", assets_dir)):
        shutil.copy2(FRONTEND_DIR / name, to / name)
    # 2026-12-14: /stories.json, the stories and their views, for the preview pictures (scripts/make_previews.py)
    if (assets_dir / "storydata.js").exists():
        write_stories_json(assets_dir / "storydata.js", DIST_DIR / "stories.json")
    # 2026-12-11: icons and the link-preview image, served from the site root.
    static_dir = FRONTEND_DIR / "static"
    if static_dir.exists():
        for f in sorted(static_dir.iterdir()):
            if f.is_file() and f.suffix.lower() in (".svg", ".png", ".jpg", ".ico", ".webmanifest"):
                shutil.copy2(f, DIST_DIR / f.name)
    # 2026-12-24: river names for basins (src/frontend/basinnames.ts) and everyday species names (riverlife.ts)
    for name in ("basin-names.json", "basin-names-world.json", "species-lite.json", "griis-scope.json", "mollusca-ids.json", "named-after.json", "huc-basins.json", "small-rivers.json", "label-places.json", "far-basins.json", "guessed-places.json", "basin-maps.json", "map-views.json", "river-towns.json", "basin-classes.json", "basin-richness.json", "basin-study.json", "place-counts.json", "dams.json", "fish-traits.json", "fish-water.json", "fish-names.json", "collectors.json", "basin-collectors.json", "collector-rivers.json", "ichthyologists.json", *sorted(f.name for f in (FRONTEND_DIR / "data").glob("ichthyologist-*.json")), *sorted(f.name for f in (FRONTEND_DIR / "data").glob("illustrator*.json")), *sorted(f.name for f in (FRONTEND_DIR / "data").glob("expedition-*.json")), "killi-names.json", "whole-rivers.json", "lakes.json", "lake-pages.json", *sorted(f.name for f in (FRONTEND_DIR / "data").glob("lake-bl-*.json")), "lake-fishes.json", *sorted(f.name for f in (FRONTEND_DIR / "data").glob("lake-shore-bl-*.json")), *sorted(f.name for f in (FRONTEND_DIR / "data").glob("whole-river-*.json")), *(f"nativity-{x}{r}.json" for x in ("", "other-", "countries-", "far-") for r in range(1, 10)), *(f"basin-env-{r}.json" for r in range(1, 10))):
        if (FRONTEND_DIR / "data" / name).exists():
            shutil.copy2(FRONTEND_DIR / "data" / name, DIST_DIR / name)
    protect(FRONTEND_DIR / "data", DIST_DIR)  # before the files are split
    points_astray(FRONTEND_DIR / "data", DIST_DIR)
    split_by_region(DIST_DIR)
    split_small_rivers(DIST_DIR)
    split_collectors(DIST_DIR)
    first_years(DIST_DIR)
    tie_pages(FRONTEND_DIR / "data", DIST_DIR)
    registry_pages(FRONTEND_DIR / "data", DIST_DIR)
    page_families(FRONTEND_DIR / "data", DIST_DIR)
    person_pictures(FRONTEND_DIR / "data", DIST_DIR)
    people_index(FRONTEND_DIR / "data", DIST_DIR)
    lake_ways(FRONTEND_DIR / "data", DIST_DIR)
    split_villages(FRONTEND_DIR / "data" / "killi-villages.txt", DIST_DIR / "villages")
    split_shapes(FRONTEND_DIR / "data", DIST_DIR)
    split_states(FRONTEND_DIR / "data" / "state-names.json", DIST_DIR / "state-names")
    split_beginnings(FRONTEND_DIR / "data", DIST_DIR)
    split_families(FRONTEND_DIR / "data", DIST_DIR)
    split_genera(FRONTEND_DIR / "data", DIST_DIR)
    split_coverage(FRONTEND_DIR / "data", DIST_DIR)
    split_descriptions(FRONTEND_DIR / "data", DIST_DIR)
    for page in ("index.html", "river.html", "bag.html", "collector.html", "ichthyologists.html", "illustrators.html", "killi-names.html", "place.html", "papers.html", "404.html", "habitat.html", "compare.html", "genus.html", "lake.html", "lakes.html", "museum.html", "publication.html", "tree.html"):
        preload_modules(DIST_DIR / page, assets_dir)
    # 2026-12-24: the stories' own pictures (/stories-media/<story>/<file>)
    media_dir = FRONTEND_DIR / "stories-media"
    if media_dir.exists():
        for f in sorted(media_dir.glob("*/*")):
            if f.is_file() and f.suffix.lower() in (".png", ".jpg", ".svg", ".json") and f.stat().st_size <= 2_000_000:
                to = DIST_DIR / "stories-media" / f.parent.name
                to.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, to / f.name)
    # 2026-12-27: the drawings of /illustrators (/drawings/<person>/<number>.jpg)
    if (FRONTEND_DIR / "drawings").exists():
        shutil.copytree(FRONTEND_DIR / "drawings", DIST_DIR / "drawings", dirs_exist_ok=True)
    if (FRONTEND_DIR / "portraits").exists():  # 2026-12-31: portraits on the pages of people
        shutil.copytree(FRONTEND_DIR / "portraits", DIST_DIR / "portraits", dirs_exist_ok=True)
    if (FRONTEND_DIR / "taxon-pictures").exists():  # 2026-12-31: photographs from Wikimedia Commons beside the descriptions
        shutil.copytree(FRONTEND_DIR / "taxon-pictures", DIST_DIR / "taxon-pictures", dirs_exist_ok=True)
    # 2026-12-14: sample files the How do I…? tours load into the site's tools (/samples/<file>)
    samples_dir = FRONTEND_DIR / "samples"
    if samples_dir.exists():
        (DIST_DIR / "samples").mkdir(parents=True, exist_ok=True)
        for f in sorted(samples_dir.iterdir()):
            if f.is_file() and f.suffix.lower() in (".json", ".csv", ".txt", ".png", ".jpg") and f.stat().st_size <= 2_000_000:
                shutil.copy2(f, DIST_DIR / "samples" / f.name)
    # 2026-12-19: the site's scripts and stylesheet are revalidated on every load. Their names do not change between
    # releases, and without a Cache-Control header browsers guessed a lifetime: a frame on another site (its own
    # cache partition) kept running a copy from the night before, with fixes already live on basinmap.org.
    (DIST_DIR / "_headers").write_text(
        "/assets/*\n  Cache-Control: no-cache\n/*.html\n  Cache-Control: no-cache\n/downloads/*\n  Cache-Control: no-cache\n"
        "/vendor/*\n  Cache-Control: public, max-age=31536000, immutable\n",  # the version is in the name
        encoding="utf-8",
    )
    # 2027-01-01: addresses people type or remember: the plural led to the map. The query string is kept by the host.
    (DIST_DIR / "_redirects").write_text("".join(f"{a} {b} 301\n" for a, b in REDIRECTS.items()), encoding="utf-8")
    if WORDPRESS_PLUGIN_DIR.exists():
        build_wordpress_zip(WORDPRESS_PLUGIN_DIR, DIST_DIR / "downloads" / "basinmap-embed.zip")

    # Stage public-r2 releases and overlays into ./dist for local static preview & wrangler dev.
    for sub in ("releases", "overlays"):
        src_sub = PUBLIC_R2_DIR / sub
        if src_sub.exists():
            shutil.copytree(src_sub, DIST_DIR / sub, dirs_exist_ok=True)

    return {
        "index": index_out,
        "styles": styles_out,
        "types_js": types_out,
        **extra_outputs,
        "app_js": app_out,
    }


if __name__ == "__main__":
    built = build_dist()
    print(f"Built frontend bundle into {DIST_DIR}: " + ", ".join(p.name for p in built.values()))
