"""2026-12-31: src/frontend/data/named-after.json, the place each fish is named after and the page it leads to, from the
hand-made table named_after.tsv (every line read in its source). Offline: it reads only the repository's own data.

    python3 data-pipeline/named_after.py

A river leads to the page of a basin that carries its name in one of the countries given, a lake to its shore, a town to the
basin it lies in, a region to its state's page, and everything else to its country: a link never guesses. The places that
found no page of their own are listed on the screen."""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "frontend" / "data"
# fishes under a former name whose sentence in basin-names.json does not say the place by itself
FORMER = {"Oxynoemacheilus cyri": "the Cyrus", "Padogobius": "the Padus", "Anatolichthys maeandricus": "the Maeander", "Pseudophoxinus maeandri": "the Maeander", "Gobio maeandricus": "the Maeander",
          "Steindachneridion parahybae": "the Parahyba", "Crenicichla iguassuensis": "the Iguassú", "Puntius cauveriensis": "the Cauvery", "Etheostoma kanawhae": "the Kanawha River"}
FORMER_AT = {"Lacustricola moeruensis": "1061315930"}  # Lake Mweru by its longest shore, not by a side river
KINDS = {"C": "country", "R": "river", "L": "lake", "T": "town", "A": "region"}


def fold(s: str) -> str:
    s = s.replace("ı", "i").replace("’", "'")
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", "".join(c for c in unicodedata.normalize("NFKD", s.lower()) if not unicodedata.combining(c))).split())


def read(path: Path) -> list[dict]:
    rows, source = [], ""
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        if line.startswith(">"):
            source = line[1:].strip()
            continue
        fish, kind, place, codes, *word = line.split("|")
        rows.append({"fish": fish, "kind": kind, "place": place.rstrip("*"), "bare": place.endswith("*"), "codes": codes.split(","), "word": word[0] if word else "", "note": word[1] if len(word) > 1 else "", "source": source})
    return rows


def word_of(row: dict) -> str:
    if row["word"]:
        return row["word"]
    return re.sub(r"^(the )?(upper )?(Lake |Laguna de )?|( River| Creek| Lake| Lakes|, .*)+$", "", row["place"]).strip()


def steps(a: str, b: str) -> int:
    """Letters to change, add or drop to get from one word to the other."""
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        new = [i]
        for j, y in enumerate(b, 1):
            new.append(min(row[j] + 1, new[-1] + 1, row[j - 1] + (x != y)))
        row = new
    return row[-1]


class Names:
    def __init__(self) -> None:
        load = lambda n: json.loads((DATA / n).read_text(encoding="utf-8"))
        self.basins = [(str(b[0]), str(b[1]), b[2], b[4]) for b in load("basin-names-world.json")["basins"]]
        by_hand = {str(b["hybas_id"]): b["name"] for b in load("basin-names.json")["basins"] if b.get("hybas_id") and b.get("name")}
        self.basins = [(i, p, by_hand.get(i, n), c) for i, p, n, c in self.basins]
        self.known = {i for i, *_ in self.basins}
        self.pfaf = {i: p for i, p, *_ in self.basins}
        self.lakes = load("lakes.json")["lakes"]
        self.towns = load("river-towns.json")["towns"]
        self.states = {(c.split("-")[0], fold(n)): c for c, n, *_ in load("place-counts.json")["states"]}

    def rivers(self, word: str, codes: list[str]) -> list[tuple]:
        w = re.escape(fold(word))
        plain = re.compile(rf"^((upper|middle|lower|north|south|east|west|fork) )*{w}(?! (at its|and)\b)\b")
        hits = [b for b in self.basins if b[3] in codes and plain.match(fold(b[2])) and ("ã" in word) == bool(re.search("paranã", b[2].lower()) or "ã" in word)]  # the Paraná is not the Paranã
        return sorted(hits, key=lambda b: (len(b[2].split()), len(b[2]), b[1]))

    def lake(self, word: str, codes: list[str]):
        w = fold(word)
        for names, *shores in self.lakes:
            if any(re.sub(r"^(lake|lago|laguna|lac) | (lake|reservoir)$", "", fold(n)) == w for n in names):
                for s in shores:
                    if s[2] in codes:
                        return names[0], str(s[0])
        return None

    def lookalikes(self, r: dict) -> list[str]:
        """2027-01-02: other rivers of the same country that the species name fits as well as the one given: Macrognathus
        meklongensis stood under the Mekong, as its source has it, and is from the Mae Klong. Only a hint to look again."""
        tail = lambda s: re.sub(r"(iensis|iense|ensis|ense|anus|ae|i|icus)$", "", s)
        stem = tail(fold(r["fish"].split()[-1]))
        own = {fold(x).replace(" ", "") for x in [*re.split(r"[ ,-]+", r["place"] + " " + r["word"]), re.sub(r"^the | River$", "", r["place"])]}
        best = min(steps(stem, x) for x in own if x)
        found = {fold(p).replace(" ", "") for _, _, n, c in self.basins if c in {x[:2] for x in r["codes"]} for p in re.split(r", | and | with |: ", n)}
        return sorted(x for x in found - own if best and len(x) > 4 and steps(stem, x) <= min(best, 1))

    def town(self, word: str, codes: list[str]):
        w = fold(word)
        return next((str(t[3]) for t in self.towns if t[2] in codes and w in [fold(t[0]), *map(fold, t[1].split("|"))]), None)


def main() -> None:
    names, rows = Names(), read(Path(__file__).with_name("named_after.tsv"))
    genera = json.loads((DATA / "genera.json").read_text(encoding="utf-8"))["genera"]
    species = {s[1]: (s[0], s[5]) for g in genera.values() for s in g.get("s", [])}
    out, sources, places, lost, unknown, doubt = [], [], [], [], [], []
    index: dict[str, int] = {}
    for r in rows:
        genus = " " not in r["fish"]
        if (r["fish"] not in genera) if genus else (r["fish"] not in species):
            unknown.append(r["fish"])
            continue
        word, url, at = word_of(r), "", []
        page = ""
        if r["word"].startswith("@"):
            code = next((names.states[(c, fold(word[1:]))] for c in r["codes"] if (c, fold(word[1:])) in names.states), None)
            if code:
                url, r["codes"] = f"/place?in={code}", list(dict.fromkeys([*r["codes"], code]))
            word = ""
        elif r["word"].startswith("="):
            page, _, word = r["word"][1:].partition(":")
            at = [names.pfaf[page][:3]] if word else []
        elif r["kind"] == "R":
            hits = names.rivers(word, r["codes"])
            if hits:
                page, at = hits[0][0], sorted({h[1][:3] for h in hits})
        elif r["kind"] == "L":
            hit = names.lake(word, r["codes"])
            if hit:
                url, page = f"/river?basin={hit[1]}&lake={hit[0].replace(' ', '%20')}", hit[1]
        elif r["kind"] == "T":
            page = names.town(word, r["codes"]) or ""
        if page and page not in names.known:
            raise SystemExit(f"{r['fish']}: no basin {page}")
        if page:
            url = url or f"/river?basin={page}"
        if not url:
            url = "/place?in=" + ",".join([c for c in r["codes"] if "-" in c] or r["codes"])
            if r["kind"] != "C":
                lost.append(f"{r['fish']} {r['kind']} {word or r['place']} {r['codes']}")
        # at: a river's parts by their number and its name, any other place by the one basin
        place = [r["place"], KINDS[r["kind"]], "" if r["bare"] or r["kind"] == "C" else r["codes"][0], url, r["codes"], page, *([word, at] if at else [])]
        key = json.dumps(place, ensure_ascii=False)
        if key not in index:
            index[key] = len(places)
            places.append(place)
        if r["source"] not in sources:
            sources.append(r["source"])
        k, m = ("", "") if genus else species[r["fish"]]
        out.append([r["fish"], k, m, index[key], sources.index(r["source"]), *(["", r["note"]] if r["note"] else [])])
        if not genus and r["kind"] == "R" and not r["note"] and (near := names.lookalikes(r)):
            doubt.append(f"{r['fish']}: {r['place']}, or {', '.join(near)}?")
    # the fishes told of on the river pages under a former name (basin-names.json): the same link from their own pages
    done = {f[0] for f in out}
    for row in json.loads((DATA / "basin-names.json").read_text(encoding="utf-8"))["former"]:
        here = [b for b in names.basins if any(b[1].startswith(a) for a in row["at"]) and (not row.get("word") or re.search(rf"(?<!\w)(?:{row['word']})(?!\w)", b[2]))]
        basin = min(here, key=lambda b: (len(b[2].split()), len(b[2]), b[1]))
        for name, k, m, text, (_, source) in row["fish"]:
            basin = next((b for b in here if b[0] == FORMER_AT.get(name)), basin)
            after = re.search(r"named after (.+?)(?: too)?(?:, | and |[.]|$)", text)
            place = FORMER.get(name) or (after and after[1])
            if name in done or not place:
                raise SystemExit(f"{name}: add the place to FORMER: {text}")
            if source not in sources:
                sources.append(source)
            places.append([place, "former", "", f"/river?basin={basin[0]}", list(dict.fromkeys([basin[3], *sorted({b[3] for b in here if b[3]})])), basin[0]])
            out.append([name, k, m, len(places) - 1, sources.index(source), row["said"]])
            done.add(name)
            if "-v" in sys.argv:
                print("  former:", name, "|", place, "->", basin[2], basin[3], "|", row["said"])
    out.sort()
    doc = {"schema": "basinmap-named-after/1", "about": "Made by data-pipeline/named_after.py from named_after.tsv; correct it there. places: [the place, its kind, a country to add in words, its page, countries and states, basin, a river's name in our names, its parts (first digits of their Pfafstetter numbers)]; fish: [name, key, map, place, source, what the place is called today, a note].",
           "sources": sources, "places": places, "fish": out}
    text = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('],["', '],\n["')
    (DATA / "named-after.json").write_text(text + "\n", encoding="utf-8")
    if "-v" in sys.argv:
        said = {i: n for i, _, n, _ in names.basins}
        for f, _, _, p, *_ in out:
            print(f"  {f}: {places[p][0]} [{places[p][2]}] -> {places[p][3]} {said.get(places[p][5], '')} {places[p][6:]}")
    print(len(out), "fishes,", len(places), "places")
    print("the species name is as near to another river of the country, check the type locality:", *doubt, sep="\n  ")
    print("not among our names:", unknown)
    print("only a country or state:", *lost, sep="\n  ")


if __name__ == "__main__":
    main()
