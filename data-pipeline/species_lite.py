#!/usr/bin/env python3
"""One small file with what a river's species list needs to say about every species on any map: its everyday name, its
group and the countries whose GRIIS checklist lists it as introduced. src/frontend/data/species-lite.json.

    python3 data-pipeline/species_lite.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/species-lite.json

Reads only files the site already publishes (datasets.json, each map's species_index.json and griis.json). Run it again
after new maps or releases; a species missing here still shows, under its scientific name.
"""
from __future__ import annotations

import argparse
import json
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

# The Catalogue of Life's first everyday name is often a local or rare one ("Lake trout" for the brown trout): the
# usual English names of much recorded, much fished, much kept and much introduced species.
USUAL = {
    "Salmo trutta": "Brown trout",
    "Salmo salar": "Atlantic salmon",
    "Anguilla anguilla": "European eel",
    "Anguilla rostrata": "American eel",
    "Phoxinus phoxinus": "Eurasian minnow",
    "Gobio gobio": "Gudgeon",
    "Squalius cephalus": "Chub",
    "Barbatula barbatula": "Stone loach",
    "Perca fluviatilis": "European perch",
    "Cyprinus carpio": "Common carp",
    "Barbus barbus": "Barbel",
    "Abramis brama": "Common bream",
    "Oncorhynchus mykiss": "Rainbow trout",
    "Lepomis gibbosus": "Pumpkinseed",
    "Lepomis macrochirus": "Bluegill",
    "Leuciscus leuciscus": "Dace",
    "Scardinius erythrophthalmus": "Rudd",
    "Oncorhynchus nerka": "Sockeye salmon",
    "Oncorhynchus keta": "Chum salmon",
    "Oncorhynchus gorbuscha": "Pink salmon",
    "Micropterus salmoides": "Largemouth bass (Florida bass)",
    "Micropterus nigricans": "Largemouth bass",
    "Micropterus dolomieu": "Smallmouth bass",
    "Morone saxatilis": "Striped bass",
    "Morone americana": "White perch",
    "Morone chrysops": "White bass",
    "Blicca bjoerkna": "Silver bream",
    "Lampetra planeri": "European brook lamprey",
    "Lampetra fluviatilis": "River lamprey",
    "Petromyzon marinus": "Sea lamprey",
    "Tinca tinca": "Tench",
    "Telestes souffia": "Vairone",
    "Pungitius pungitius": "Ninespine stickleback",
    "Culaea inconstans": "Brook stickleback",
    "Apeltes quadracus": "Fourspine stickleback",
    "Gymnocephalus cernua": "Ruffe",
    "Salvelinus fontinalis": "Brook trout",
    "Salvelinus namaycush": "Lake trout",
    "Sander lucioperca": "Zander (pikeperch)",
    "Sander vitreus": "Walleye",
    "Oreochromis niloticus": "Nile tilapia",
    "Oreochromis mossambicus": "Mozambique tilapia",
    "Coptodon zillii": "Redbelly tilapia",
    "Procambarus clarkii": "Red swamp crayfish",
    "Procambarus acutus": "White River crayfish",
    "Lota lota": "Burbot",
    "Gambusia affinis": "Western mosquitofish",
    "Osmerus eperlanus": "European smelt",
    "Carassius auratus": "Goldfish",
    "Carassius carassius": "Crucian carp",
    "Carassius gibelio": "Prussian carp",
    "Acipenser oxyrinchus": "Atlantic sturgeon",
    "Ictalurus punctatus": "Channel catfish",
    "Austropotamobius pallipes": "White-clawed crayfish",
    "Astacus astacus": "Noble crayfish",
    "Thymallus thymallus": "European grayling",
    "Ariopsis felis": "Hardhead catfish",
    "Ameiurus melas": "Black bullhead",
    "Ameiurus nebulosus": "Brown bullhead",
    "Lepisosteus oculatus": "Spotted gar",
    "Dicentrarchus labrax": "European seabass",
    "Lates calcarifer": "Barramundi",
    "Silurus glanis": "Wels catfish",
    "Hoplias malabaricus": "Trahira (wolf fish)",
    "Galaxias maculatus": "Inanga",
    "Anguilla australis": "Short-finned eel",
    "Anguilla dieffenbachii": "New Zealand longfin eel",
    "Anguilla reinhardtii": "Australian longfin eel",
    "Margaritifera margaritifera": "Freshwater pearl mussel",
    "Coregonus lavaretus": "European whitefish",
    "Coregonus clupeaformis": "Lake whitefish",
    "Coregonus albula": "Vendace",
    "Coregonus artedi": "Cisco (lake herring)",
    "Lepomis megalotis": "Longear sunfish",
    "Oncorhynchus clarkii": "Cutthroat trout",
    "Maccullochella peelii": "Murray cod",
    "Maccullochella macquariensis": "Trout cod",
    "Maccullochella mariensis": "Mary River cod",
    "Macquaria ambigua": "Golden perch",
    "Macquaria australasica": "Macquarie perch",
    "Leiopotherapon unicolor": "Spangled perch",
    "Rhinichthys osculus": "Speckled dace",
    "Rhinichthys atratulus": "Eastern blacknose dace",
    "Poecilia reticulata": "Guppy",
    "Clarias gariepinus": "African sharptooth catfish",
    "Channa argus": "Northern snakehead",
    "Channa striata": "Striped snakehead",
    "Channa marulius": "Bullseye snakehead",
    "Hypophthalmichthys nobilis": "Bighead carp",
    "Amia calva": "Bowfin",
    "Amia ocellicauda": "Eyespot bowfin",
    "Catostomus catostomus": "Longnose sucker",
    "Cherax destructor": "Common yabby",
    "Menidia menidia": "Atlantic silverside",
    "Menidia beryllina": "Inland silverside",
    "Astyanax mexicanus": "Mexican tetra",
    "Atherinops affinis": "Topsmelt",
    "Erimyzon oblongus": "Eastern creek chubsucker",
    "Pylodictis olivaris": "Flathead catfish",
    "Mallotus villosus": "Capelin",
    "Percalates novemaculeatus": "Australian bass",
    "Leuciscus aspius": "Asp",
    "Esox lucius": "Northern pike",
    "Esox americanus": "Redfin and grass pickerel",
    "Vimba vimba": "Vimba bream",
    "Barbus meridionalis": "Mediterranean barbel",
    "Phoxinus bigerri": "Pyrenean minnow",
    "Rhodeus amarus": "European bitterling",
    "Alburnus alburnus": "Bleak",
    "Unio crassus": "Thick-shelled river mussel",
    "Pseudaspius hakonensis": "Japanese dace (ugui)",
    "Colossoma macropomum": "Tambaqui",
    "Pangasianodon gigas": "Mekong giant catfish",
    "Arapaima gigas": "Arapaima",
    "Electrophorus electricus": "Electric eel",
    "Pygocentrus nattereri": "Red-bellied piranha",
    "Paracheirodon axelrodi": "Cardinal tetra",
    "Paracheirodon innesi": "Neon tetra",
    "Pterophyllum scalare": "Freshwater angelfish",
    "Danio rerio": "Zebrafish",
    "Betta splendens": "Siamese fighting fish",
    "Lates niloticus": "Nile perch",
    "Neogobius melanostomus": "Round goby",
    "Dreissena polymorpha": "Zebra mussel",
    "Astyanax bimaculatus": "Two-spot astyanax",
    "Prochilodus magdalenae": "Bocachico",
    "Hucho hucho": "Huchen (Danube salmon)",
    "Melanotaenia fluviatilis": "Murray River rainbowfish",
}
SKIP = {"siluriformes-base"}  # test copies of another map


def get(base: str, path: str):
    if not base.startswith("http"):
        return json.loads((Path(base) / path.lstrip("/")).read_text(encoding="utf-8"))
    req = urllib.request.Request(base.rstrip("/") + path, headers={"User-Agent": "Mozilla/5.0 (basinmap build)"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.load(r)


def common_name(names, scientific: str) -> str:
    """The first everyday name, in sentence case ("Largemouth bass"); "" when there is none in Latin letters."""
    for n in names or []:
        n = re.sub(r"\s+", " ", str(n)).strip()
        if not n or n.lower() == scientific.lower() or not all(ord(c) < 0x250 for c in n) or len(n) > 48:
            continue
        words = n.split(" ")
        n = re.sub(r"\s*\[[^\]]*\]", "", n)
        words = n.split(" ")
        keep = re.compile(r"^(American|European|African|Asian|Asiatic|Chinese|Japanese|Siberian|Indian|Mexican|Atlantic|Pacific|Danube|Nile|Congo|Amazon|Mississippi|Ohio|Colorado|Florida|Texas|Potomac|Alabama|Tennessee|Carolina|Northern|Eurasian|Mozambique|Malawi|Tanganyika|Victoria|Mekong|Murray|Iberian|Arctic|Baltic|Volga|Caspian|Rio|Lake|River)$")
        out = [words[0][:1].upper() + words[0][1:]]
        out += [w if keep.match(w) or "'" in w and w[:1].isupper() else w.lower() for w in words[1:]]
        return " ".join(out)
    return ""


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True, help="the site's public data: an address, or a folder like public-r2")
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]

    def one(d):
        root = f"/releases/{d['version']}"
        index = get(a.data, f"{root}/species_index.json")
        try:
            griis = get(a.data, f"{root}/griis.json").get("species", {})
        except Exception:  # noqa: BLE001 - a map without the layer
            griis = {}
        return index["species"], griis

    out: dict = {}
    with ThreadPoolExecutor(8) as ex:
        for species, griis in ex.map(one, maps):
            for s in species:
                listed = griis.get(s["key"]) or {}
                if not s.get("occurrence_count") and not listed:
                    continue
                name = USUAL.get(s["name"]) or common_name(s.get("vernacular"), s["name"])
                places = " ".join(sorted(cc + ("!" if (listed[cc] or {}).get("invasive") else "") for cc in listed))
                if (name or places) and (s["key"] not in out or len(places) > len((out[s["key"]] + ["", ""])[1])):
                    out[s["key"]] = [name, places] if places else [name]
    doc = {"schema": "basinmap-species-lite/1", "about": "key: [everyday name, GRIIS countries (! = invasive)]. Made by data-pipeline/species_lite.py.",
           "species": dict(sorted(out.items()))}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('],"', '],\n"') + "\n", encoding="utf-8")
    print(len(out), "species", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
