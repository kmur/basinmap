#!/usr/bin/env python3
"""Descriptions of orders, families, genera and species, with sources and review status: src/frontend/data/descriptions.json.

    python3 data-pipeline/descriptions.py [--fishbase /tmp/fb]

Reads the hand-written lines in data-pipeline/descriptions (its README has the form) and joins them to today's names in
genera.json and family-orders.json. The texts never live in the taxonomy. --fishbase: a folder with families.parquet and
species.parquet of FishBase 04/2025 (huggingface.co/datasets/cboettig/fishbase), only for the page numbers of sources that
descriptions.json does not have yet. Stops when a line is too short or long, has no source, or names a taxon we do not know.
build_dist.py cuts the result into /descriptions/<first two letters>.json.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).parents[1]
TEXTS = Path(__file__).parent / "descriptions"
DATA = ROOT / "src/frontend/data"
RANKS = {"order": ("orders", 60, 100), "family": ("families", 40, 80), "subfamily": ("subfamilies", 25, 50), "genus": ("genera", 25, 50), "species": ("species", 15, 40)}
WRITTEN = "2026-12-31"  # the date a new or changed text gets


def lines(name: str, parts: int) -> list[list[str]]:
    path = TEXTS / f"{name}.txt"
    rows = [[x.strip() for x in line.split("|", parts - 1)] for line in path.read_text(encoding="utf-8").splitlines() if line.strip() and not line.startswith("#")] if path.exists() else []
    bad = [r for r in rows if len(r) != parts]
    if bad:
        raise SystemExit(f"{name}.txt: not {parts} parts: {bad[0]}")
    return rows


def fishbase_pages(folder: Path | None) -> tuple[dict, dict]:
    if not folder:
        return {}, {}
    import pyarrow.parquet as pq
    families = {r["Family"]: r["FamCode"] for r in pq.read_table(folder / "families.parquet", columns=["Family", "FamCode"]).to_pylist()}
    species = {f"{r['Genus']} {r['Species']}": r["SpecCode"] for r in pq.read_table(folder / "species.parquet", columns=["Genus", "Species", "SpecCode"]).to_pylist()}
    return families, species


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fishbase", type=Path)
    ap.add_argument("--out", type=Path, default=DATA / "descriptions.json")
    ap.add_argument("--today", default=WRITTEN)
    args = ap.parse_args()

    genera = json.loads((DATA / "genera.json").read_text(encoding="utf-8"))["genera"]
    orders = json.loads((DATA / "family-orders.json").read_text(encoding="utf-8"))["families"]
    before = json.loads(args.out.read_text(encoding="utf-8")) if args.out.exists() else {"sources": {}, "entries": []}
    old = {e["id"]: e for e in before["entries"]}
    fam_code, sp_code = fishbase_pages(args.fishbase)
    keyed = {k: {"t": t, "u": u} for k, t, u in lines("sources", 3)}
    renamed = {(r, was): now for r, was, now in lines("renamed", 3)}
    chosen = {(r, n): (sp, shot.split()) for r, n, sp, shot in lines("photos", 4)}
    pictures = {(r, n): {"species": sp, "src": src, "note": note, "by": by, "licence": lic, "licenceUrl": url, "page": page} for r, n, sp, src, note, by, lic, url, page in lines("pictures", 9)}
    reviews = {(r, n): (who, when) for r, n, who, when in lines("reviews", 4)}

    by_key: dict = {}  # species key -> name, records, map
    in_family: dict = {}
    for g, row in genera.items():
        for s in row.get("s", []):
            by_key[s[0]] = s
            for f in row.get("f", [])[:1]:
                in_family.setdefault(f, []).append(s)
    by_name = {s[1]: s for s in by_key.values()}
    sources: dict = {}
    trouble: list[str] = []

    def source(token: str, rank: str, name: str) -> str:
        """The key of a source, which it adds to `sources`."""
        if token in keyed:
            sources[token] = keyed[token]
            return token
        if token.startswith("wiki:"):
            sources[token] = {"t": f"Wikipedia: {token[5:].replace('_', ' ')}", "u": f"https://en.wikipedia.org/wiki/{token[5:].replace(chr(39), '%27')}"}
            return token
        kind, page = ("S", name) if token == "." else ("FAM", name) if token == "F" and rank == "family" else ("S", token[2:].replace("~", " ")) if token.startswith("S:") else ("FAM", token[4:]) if token.startswith("FAM:") else ("", "")
        if token == "F" and rank == "order":
            sources["fishbase"] = {"t": "FishBase, version 04/2025, table of orders", "u": "https://www.fishbase.org"}
            return "fishbase"
        key = f"{kind}:{page}"
        if key in before["sources"] and not args.fishbase:
            sources[key] = before["sources"][key]
            return key
        code = (sp_code if kind == "S" else fam_code).get(page) if kind else None
        if not code:
            trouble.append(f"{rank} {name}: no page for the source {token}")
            return key
        sources[key] = {"t": f"FishBase: {page}", "u": f"https://www.fishbase.org/summary/{code}" if kind == "S" else f"https://www.fishbase.org/summary/FamilySummary.php?ID={code}"}
        return key

    entries = []
    for rank, (file, low, high) in RANKS.items():
        for row in lines(file, 4 if rank == "family" else 3):
            name, common, tokens, text = row if rank == "family" else [row[0], "", row[1], row[2]]
            words = len(text.split())
            if not low <= words <= high:
                trouble.append(f"{rank} {name}: {words} words, not {low} to {high}")
            uid = f"{rank}:{name}"
            was = old.get(uid, {})
            today = renamed.get((rank, name), name)
            entry = {"id": uid, "rank": rank, "name": today}
            if today != name:
                entry["was"] = name
            if common:
                entry["common"] = common
            entry["text"] = text
            entry["sources"] = [source(t, rank, name) for t in tokens.split()]
            if not entry["sources"]:
                trouble.append(f"{uid}: no source")
            if rank == "species":
                key = by_name[today][0] if today in by_name else was.get("key", "")
                if key in by_key:  # the key follows a species to its new name
                    entry["key"] = key
                    if by_key[key][1] != name:
                        entry["name"], entry["was"] = by_key[key][1], name
                else:
                    trouble.append(f"{uid}: not in genera.json")
            elif rank != "subfamily":
                if today not in (genera if rank == "genus" else {*orders, *in_family} if rank == "family" else set(orders.values())):
                    trouble.append(f"{uid}: not in the taxonomy")
                group = genera.get(today, {}).get("s", []) if rank == "genus" else [s for f, rows in in_family.items() if (f == today if rank == "family" else orders.get(f) == today) for s in rows]
                named = [by_name[n] for n in (t[2:].replace("~", " ") for t in tokens.split() if t.startswith("S:")) if n in by_name]
                # the fish whose photograph stands for the group: one the text is about, else the one with most records
                pick, shot = chosen.get((rank, name), ("", []))
                if pick and by_name.get(pick) not in group:
                    trouble.append(f"{uid}: its photograph is of {pick}, which is not in it")
                best = by_name.get(pick) or next((s for s in named if s in group), None) or max((s for s in group if not s[6]), key=lambda s: s[3], default=None)
                if best and best[3]:
                    entry["photo"] = [best[0], best[1], *([shot[0], int(shot[1])] if shot else [])]
                if (rank, name) in pictures:
                    pic = {k: v for k, v in pictures[rank, name].items() if v}
                    if by_name.get(pic["species"]) not in group:
                        trouble.append(f"{uid}: its picture is of {pic['species']}, which is not in it")
                    if not (DATA.parent / "taxon-pictures" / pic["src"]).exists():
                        trouble.append(f"{uid}: no file {pic['src']}")
                    entry["picture"] = pic
            mark = hashlib.sha256(text.encode()).hexdigest()[:12]
            entry["written"] = was["written"] if was.get("mark") == mark else args.today
            entry["mark"] = mark
            review = reviews.get((rank, name))
            entry["status"] = "draft"
            if review and review[1] >= entry["written"]:
                entry["status"], entry["reviewer"], entry["reviewed"] = "reviewed", *review
            elif review:
                print(f"{uid}: the text changed after the review of {review[1]}")
            entries.append(entry)
    ids = [e["id"] for e in entries]
    trouble += [f"{i}: twice" for i in {i for i in ids if ids.count(i) > 1}]
    if trouble:
        raise SystemExit("\n".join(trouble))
    doc = {"schema": "basinmap-descriptions/1", "about": "Our own short texts on orders, families, genera and species. draft: written by Claude, an AI, from the sources named, not yet read by a specialist. reviewed: a specialist has read it.", "sources": dict(sorted(sources.items())), "entries": entries}
    args.out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print({r: sum(e["rank"] == r for e in entries) for r in RANKS}, len(sources), "sources")


if __name__ == "__main__":
    main()
