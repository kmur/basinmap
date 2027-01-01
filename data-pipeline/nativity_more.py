#!/usr/bin/env python3
"""More published lists of what is native, beside nativity.py: mussels, crayfishes, and fishes by country.

    pip install pyarrow openpyxl
    python3 data-pipeline/nativity_more.py --work WORK --names basin_names_WORK --data https://staging.basinmap.org/api/r2 --out src/frontend/data

Writes, for each HydroBASINS region that has any:
  nativity-other-<region>.json      mussels and crayfishes, by level 6 basin
  nativity-countries-<region>.json  fishes (and a few crayfishes) by country, from FishBase and SeaLifeBase: CC BY-NC 4.0,
                                    so a file of its own that embeds do not load
WORK holds:
  rivers-of-basins.json   from nativity.py's WORK
  sheld/   Hopper and others 2023, A trait dataset for freshwater mussels of the United States of America (Scientific Data
           10:745, doi 10.1038/s41597-023-02635-9; figshare 24115998; article CC BY 4.0): in which of 17 faunal regions
           (Haag) and in which states (NatureServe) each native mussel occurs
  wpal/    A curated dataset on the distribution of West Palaearctic freshwater bivalves (Scientific Data 2025, doi
           10.1038/s41597-025-05318-9; figshare 25731573), as pts.json: [species, latitude, longitude]
  nas/     USGS Nonindigenous Aquatic Species, nas.er.usgs.gov/api/v2/occurrence/search, one file a species of crayfish
           or mussel: {"name", "rows": [[8-digit watershed, status, state, accuracy]]} (public domain)
  fb/      country, countref, species of FishBase 04/2025 and SeaLifeBase 07/2024 (huggingface.co, cboettig/fishbase),
           as fb_country.parquet, slb_country.parquet and so on
  santos/  Santos and others 2009, Amazonian Amphibian Diversity Is Primarily Derived from Late Miocene Andean Lineages
           (PLoS Biology 7:e1000056; figshare 148565, CC BY 4.0): tables S3 and S11 through pdftotext -layout, as S3.txt and S11.txt
Run it after nativity.py, when maps were added. For new maps of shrimp, mussels, crayfishes, crocodilians or mammals alone, --only MAP,MAP is enough.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import shapely

from animal_groups import INVERTEBRATES, MAMMALS
from basin_names import load_basins
from nativity import ranges, stem
from species_lite import SKIP, get

SEALIFE = {*INVERTEBRATES, "crocodilians"}  # SeaLifeBase has them, FishBase does not
OTHERS = {*SEALIFE, *MAMMALS}
HUC_SHARE = 10
# parts of the world by the first digit of a basin, each with those it touches: a country list is too coarse to call a fish of the next one a stray
NEAR = {"1": "12", "2": "1234", "3": "2348", "4": "2345", "5": "45", "6": "67", "7": "678", "8": "3789", "9": "123456789"}
FEW, STRAY_SHARE = 4, 0.005  # a mussel outside its faunal regions: at most this many records there, or this share of all
# our name (Catalogue of Life) -> the name in the lists
OLDER = {"Pseudoon olivarium": "Obovaria olivaria", "Sulcularia viridis": "Pressodonta viridis", "Mesonaias tampicoensis": "Cyrtonaias tampicoensis",
         "Ortmanniana abrupta": "Lampsilis abrupta", "Ortmanniana higginsii": "Lampsilis higginsii", "Cambarunio nebulosus": "Cambarunio nebulosa",
         "Sagittunio vaughanianus": "Sagittunio vaughnianus", "Toxolasma pullum": "Toxolasma pullus", "Toxolasma cylindrellum": "Toxolasma cylindrellus",
         "Venustaconcha trabalis": "Venustaconcha trabilis", "Villosa amygdalum": "Villosa amygdala", "Ptychobranchus foremanianus": "Ptychobranchus formanianus",
         "Epioblasma sampsonii": "Epioblasma sampsonnii"}
FB_NAMES = {"Ophichthys cuchia": "Monopterus cuchia"}  # the name FishBase has
NAS_NAMES = {"Potamilus fragilis": "Leptodea fragilis"}
# Countries left out: names that meant another fish there, or a fish that was native in one of the country's rivers.
NOT_LAND = {("Coregonus lavaretus", ""), ("Acipenser ruthenus", "DE"), ("Cyprinus carpio", "GR"), ("Astacus astacus", "SE"), ("Astacus astacus", "NO"),
            ("Atherina boyeri", "NL"),  # FishBase gives both views: carried by ships, and native
            ("Mugil cephalus", "RU")}  # FishBase has it introduced, yet from the coastal waters of Primorye, its own range
# Canada's side of two faunal regions, by the river of nativity.py's first list
CANADA = {"Saint.Laurent": "stLawrenceGreatLakes", "Moose": "stLawrenceGreatLakes", "Albany": "stLawrenceGreatLakes", "Rupert": "stLawrenceGreatLakes", "Eastmain": "stLawrenceGreatLakes",
          "Nelson": "greatPlains", "Churchill": "greatPlains"}
# Crayfishes whose native range the USGS species profiles (nas.er.usgs.gov, read 2026-12-25) describe in words: hydrologic
# units, with the states where the text names them. Only what the text says plainly; its doubtful parts are left out.
NATIVE = {
    "Faxonius propinquus": "04 020200 0512:IN 0712:IL 0713:IL 0706:IA 0704:MN",
    "Faxonius virilis": "04 07 10 0514 11010007 110100:AR,OK 11110103",
    "Faxonius immunis": "0408 0409 0410 0411 0412 0413 0414 07 0514",
    "Faxonius rusticus": "05:OH,IN,KY 0513:TN",
    "Faxonius obscurus": "0501 0502 0503:OH,PA,WV 041300",
    "Faxonius sanbornii": "0504 0506 0503:OH,WV 050901:KY",
    "Faxonius neglectus": "1101:MO,AR 1107:MO,AR,OK 1025 1026 1027",
    "Faxonius luteus": "1029 0714:MO,IL 0708:IA,MN 0710:IA,MN",
    "Faxonius causeyi": "1108 1109 1110 1103 1106 1104",
    "Faxonius cristavarius": "0505 0507 0510 0513 0509:KY 060102",
    "Faxonius juvenilis": "051002 05140102 05130101 05130102 050902:IN,KY",
    "Faxonius hylas": "11010007 07140102 07140104",
    "Faxonius harrisonii": "07140102 07140104",
    "Faxonius palmeri": "0318 0317:MS 0807:LA",
    "Cambarus robustus": "04:MI,OH,NY 05:OH,PA,NY,WV,KY,TN",
    "Cambarus cumberlandensis": "051301 05110001",
    "Procambarus clarkii": "0314 0317 0318 08 1204 1210 1211 0714:IL,KY,MO",
    "Procambarus acutus": "0202 0203 0204 0205 0206 0207 0208 0301 0302 0303 0304 0305 0306 0307 0712 0713 0714 0514 08 12 0314 0316 0317 0318",
    "Procambarus simulans": "11:TX,LA,OK,NM,KS,CO,AR 12:TX,LA",
    "Procambarus seminolae": "0307:GA 0308:FL",
    "Procambarus alleni": "0308:FL 0309 0310:FL",
    "Procambarus fallax": "030702:GA,FL 0308 0309 0310 0311:FL",
    "Procambarus hayi": "031601:MS 080302",
    "Cambarellus (Pandicambarus) shufeldtii": "08 0317 0318 031401 111402 1204",
    "Pacifastacus leniusculus": "1702 1703 1706 1707 1708 1709 1710 180102",
}
FROGS_LEFT = {"ventrimacul"}  # one name in 2009, several species since
BROUGHT = {"Sinanodonta woodiana"}  # the one large mussel that the European dataset names as not native

# The faunal regions by hydrologic unit, the longest beginning first; "a|b" where the border runs through the unit.
ZONES = {
    "01": "northernAtlantic", "02": "northernAtlantic", "020802": "southernAtlantic", "03": "southernAtlantic", "030702": "southernAtlantic|peninsularFlorida",
    "0308": "peninsularFlorida", "0309": "peninsularFlorida", "0310": "peninsularFlorida", "0311": "apalachicolan", "03110101": "peninsularFlorida", "0312": "apalachicolan", "0313": "apalachicolan",
    "03140101": "apalachicolan", "0314": "escambiaChoctawhatchee", "03140106": "escambiaChoctawhatchee|mobileBasin", "03140107": "escambiaChoctawhatchee|mobileBasin",
    "0315": "mobileBasin", "0316": "mobileBasin", "0317": "pontchartrainPearlPascagoula", "0318": "pontchartrainPearlPascagoula", "04": "stLawrenceGreatLakes",
    "05": "ohioan", "0513": "tennesseeCumberland", "051302": "ohioan|tennesseeCumberland", "06": "tennesseeCumberland", "0604": "ohioan|tennesseeCumberland", "06030005": "ohioan|tennesseeCumberland",
    "07": "upperMississippi", "08": "mississippiEmbayment", "0804": "mississippiEmbayment|interiorHighlands", "0807": "mississippiEmbayment|pontchartrainPearlPascagoula", "0808": "mississippiEmbayment|sabineTrinity",
    "0809": "mississippiEmbayment|pontchartrainPearlPascagoula", "09": "greatPlains", "10": "greatPlains", "1028": "greatPlains|upperMississippi", "1029": "upperMississippi|greatPlains", "1030": "upperMississippi",
    "11": "greatPlains", "1101": "interiorHighlands|mississippiEmbayment", "1107": "interiorHighlands", "1111": "interiorHighlands|mississippiEmbayment|greatPlains", "1114": "interiorHighlands|mississippiEmbayment",
    "1201": "sabineTrinity", "1202": "sabineTrinity", "1203": "sabineTrinity", "1204": "sabineTrinity", "12": "westernGulf", "13": "westernGulf",
    "14": "pacific", "15": "pacific", "17": "pacific", "18": "pacific", "19": "pacific",
}
ZONE_NAMES = {"mississippiEmbayment": "lower Mississippi", "upperMississippi": "upper Mississippi", "ohioan": "Ohio", "tennesseeCumberland": "Tennessee and Cumberland", "interiorHighlands": "Ozark and Ouachita highlands",
              "greatPlains": "Great Plains", "stLawrenceGreatLakes": "Great Lakes and Saint Lawrence", "westernGulf": "Texas coast and Rio Grande", "sabineTrinity": "Sabine to Trinity",
              "pontchartrainPearlPascagoula": "Pearl and Pascagoula", "mobileBasin": "Mobile Bay", "escambiaChoctawhatchee": "Escambia to Choctawhatchee", "apalachicolan": "Apalachicola and Suwannee",
              "peninsularFlorida": "Florida peninsula", "southernAtlantic": "southern Atlantic slope", "northernAtlantic": "northern Atlantic slope", "pacific": "Pacific slope"}
STATES = {"Alabama": "AL", "Alaska": "AK", "Arizona": "AZ", "Arkansas": "AR", "California": "CA", "Colorado": "CO", "Connecticut": "CT", "Delaware": "DE", "Florida": "FL", "Georgia": "GA", "Hawaii": "HI", "Idaho": "ID", "Illinois": "IL",
          "Indiana": "IN", "Iowa": "IA", "Kansas": "KS", "Kentucky": "KY", "Louisiana": "LA", "Maine": "ME", "Maryland": "MD", "Massachusetts": "MA", "Michigan": "MI", "Minnesota": "MN", "Mississippi": "MS", "Missouri": "MO", "Montana": "MT",
          "Nebraska": "NE", "Nevada": "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", "Ohio": "OH", "Oklahoma": "OK", "Oregon": "OR", "Pennsylvania": "PA",
          "Rhode Island": "RI", "South Dakota": "SD", "South Carolina": "SC", "Tennessee": "TN", "Texas": "TX", "Utah": "UT", "Vermont": "VT", "Virginia": "VA", "Washington": "WA", "West Virginia": "WV", "Wisconsin": "WI", "Wyoming": "WY"}


def zone(huc: str) -> set:
    for n in range(8, 1, -1):
        if huc[:n] in ZONES:
            return set(ZONES[huc[:n]].split("|"))
    return set()


def sheld(folder: Path) -> tuple:
    """({mussel: faunal regions with more than two records}, {mussel: states})."""
    import openpyxl
    rows = list(openpyxl.load_workbook(next(folder.glob("*TraitMatrix*.xlsx")), read_only=True).worksheets[0].iter_rows(values_only=True))
    clean = lambda s: " ".join(str(s).replace("_", " ").split())  # noqa: E731
    name, cols = rows[0].index("scientificName"), {z: rows[0].index(z) for z in ZONE_NAMES}
    where = {clean(r[name]): {z for z, i in cols.items() if str(r[i]).strip() == "present"} for r in rows[1:] if r[name]}
    with open(next(folder.glob("*StateMatrix*.csv")), encoding="latin-1") as fh:
        head, *body = csv.reader(fh)
    return where, {clean(r[0]): {STATES[clean(h)] for h, v in zip(head[1:], r[1:]) if v.strip() == "1"} for r in body}


def described(n: str, huc: str, states: set) -> bool:
    return any(huc.startswith(u) and (not where or states & set(where.split(","))) for u, _, where in (x.partition(":") for x in NATIVE.get(n, "").split()))


def frogs(folder: Path) -> dict:
    """{ending of the species name: ISO countries} for poison frogs: Santos and others 2009, tables S3 and S11 as text (pdftotext -layout)."""
    codes = {"SU": "SR", "FG": "FR", "GF": "FR"}  # basin-names-world.json has French Guiana as FR
    lands = {"Peru": "PE", "Venezuela": "VE", "Brazil": "BR", "Colombia": "CO", "Ecuador": "EC", "Panama": "PA", "Costa Rica": "CR", "Bolivia": "BO", "Guyana": "GY", "Suriname": "SR", "French Guiana": "FR", "Nicaragua": "NI"}
    other = re.compile(r"^(Mannophryne|Aromobates|Anomaloglossus|Rheobates)$")
    out: dict = defaultdict(set)
    for line in (folder / "S3.txt").read_text(encoding="utf-8").splitlines():  # every frog of the study, with where it was collected
        m = re.search(r"\s([A-Z][a-z]{4,})\s+([a-z]{4,})\b(.*)", line)
        c = m and re.search(r"\s(EC|PE|CO|BR|PA|CR|NI|VE|GY|SR|SU|GF|FG|BO)\s", m[3])
        if c and not other.match(m[1]) and not re.search(r"\b(cf|aff|sp)\.", line):
            out[stem(m[2])].add(codes.get(c[1], c[1]))
    now = ""
    for line in (folder / "S11.txt").read_text(encoding="utf-8").splitlines():  # the species it had no sample of, with their distribution
        m = re.match(r"\s*([A-Z][a-z]{4,})\s{2,}([a-z]{3,})\s{2,}", line)
        if m:
            now = "" if other.match(m[1]) else stem(m[2])
        if now:
            out[now] |= {c for n, c in lands.items() if re.search(rf"\b{n}\b", line)}
    return {k: v for k, v in out.items() if v and k not in FROGS_LEFT}


def points(folder: Path, names: Path) -> dict:
    """{species: {level 6 basin: points}} of the European dataset."""
    kept = folder / "points-by-basin.json"
    if kept.exists():
        return defaultdict(Counter, {k: Counter(v) for k, v in json.loads(kept.read_text(encoding="utf-8")).items()})
    recs, geoms = load_basins(names / "x", 6)
    tree = shapely.STRtree(geoms)
    rows = [r for r in json.loads((folder / "pts.json").read_text(encoding="utf-8")) if r[1] is not None and r[2] is not None]
    at, basin = tree.query(shapely.points([float(r[2]) for r in rows], [float(r[1]) for r in rows]), predicate="within")
    out: dict = defaultdict(Counter)
    for i, b in zip(at.tolist(), basin.tolist()):
        out[rows[i][0]][str(recs[b]["HYBAS_ID"])] += 1
    kept.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    return out


def by_country(folder: Path, lib: str) -> dict:
    """{species: {ISO country: "n" or "i"}}. Only plain words: native, endemic and introduced."""
    import pyarrow.parquet as pq
    read = lambda t, c: pq.read_table(folder / f"{lib}_{t}.parquet", columns=c).to_pylist()  # noqa: E731
    iso = {r["C_Code"]: r["ISO2Alpha"] for r in read("countref", ["C_Code", "ISO2Alpha"]) if r["ISO2Alpha"]}
    called = {r["SpecCode"]: f"{r['Genus']} {r['Species']}" for r in read("species", ["SpecCode", "Genus", "Species"])}
    out: dict = defaultdict(dict)
    for r in read("country", ["SpecCode", "C_Code", "Status"]):
        c = iso.get(r["C_Code"]) or iso.get(re.sub(r"\D", "", str(r["C_Code"])))
        s = {"native": "n", "endemic": "n", "extirpated": "n", "introduced": "i"}.get(str(r["Status"]).lower())
        if not c or not s or r["SpecCode"] not in called:
            continue
        if r["C_Code"] == "840B" and s == "n":
            out[called[r["SpecCode"]]]["Hawaii"] = "n"  # not only to the mainland, which is another part of the world
        had = out[called[r["SpecCode"]]].get(c)
        out[called[r["SpecCode"]]][c] = s if had in (None, s) else "n"  # native in one part of the country
    return out


# The countries of the Mammal Diversity Database as basin-names-world.json codes them (French Guiana as FR)
COUNTRY = {"Bolivia": "BO", "Brunei": "BN", "Cote d'Ivoire": "CI", "Czech Republic": "CZ", "Democratic Republic of the Congo": "CD", "Republic of the Congo": "CG", "Eswatini": "SZ", "French Guiana": "FR", "Iran": "IR",
           "Kosovo": "XK", "Laos": "LA", "Moldova": "MD", "North Korea": "KP", "South Korea": "KR", "North Macedonia": "MK", "Palestine": "PS", "Russia": "RU", "Syria": "SY", "Taiwan": "TW", "Tanzania": "TZ", "Turkey": "TR",
           "United Kingdom": "GB", "United States": "US", "Venezuela": "VE", "Vietnam": "VN", "Gambia": "GM"}
MAMMAL_NAMES = {"Aonyx capensis": "Lutra capensis", "Aonyx congicus": "Lutra congica", "Aonyx cinereus": "Lutra cinerea", "Lutrogale perspicillata": "Lutra perspicillata"}
TOGETHER = {"Lontra longicaudis": ["Lontra annectens"]}  # two species there, one in the Catalogue of Life
# Brought by people and settled: GRIIS's countries count as introduced. Of other mammals GRIIS names returns and zoo animals (the European beaver, the otter).
SETTLED_MAMMALS = {"Myocastor coypus", "Castor canadensis", "Ondatra zibethicus"}


def mammals(folder: Path, names: set, griis: dict) -> dict:
    """{species: {ISO country: "n" or "i"}}: WORK/mdd/mdd.csv, the species table of the Mammal Diversity Database (doi 10.5281/zenodo.21654811,
    CC BY 4.0). Countries with a question mark are left out. griis: {species: countries of its lists of introduced species}."""
    import pycountry
    code = lambda c: COUNTRY.get(c) or pycountry.countries.get(name=c).alpha_2  # noqa: E731
    with open(folder / "mdd.csv", encoding="utf-8") as fh:
        lands = {r["sciName"].replace("_", " "): {code(c) for c in r["countryDistribution"].split("|") if c and not c.endswith("?")}
                 for r in csv.DictReader(fh) if r["sciName"].replace("_", " ") in names | set(MAMMAL_NAMES.values()) | {x for v in TOGETHER.values() for x in v}}
    out = {}
    for n in names:
        home = set().union(lands.get(MAMMAL_NAMES.get(n, n), set()), *(lands.get(x, set()) for x in TOGETHER.get(n, [])))
        out[n] = {**({c: "i" for c in griis.get(n, ())} if n in SETTLED_MAMMALS else {}), **{c: "n" for c in home}}
    return out


def by_basin(a: argparse.Namespace, names: dict, of_map: dict, records: dict, world: list) -> None:
    """Mussels, crayfishes and shrimp, by level 6 basin."""
    crosswalk = {b: [(str(x[0]).zfill(8), x[1]) for x in h if x[1] >= HUC_SHARE] for b, h in get(a.data, "/releases/huc8/l06.json")["basins"].items()}
    states = {k: set(re.split(r"[,\s]+", str(v[1]))) - {"CN", "MX", ""} for k, v in get(a.data, "/releases/huc8/units.json")["units"].items()}
    pfaf = {str(b[0]): str(b[1]) for b in world}

    zones, in_state = sheld(a.work / "sheld")
    europe = points(a.work / "wpal", a.names)
    europeans = {b for rows in europe.values() for b in rows}
    foreign: dict = {}
    for f in sorted((a.work / "nas").glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        # a record without a place stands at the middle of its state
        foreign.setdefault(d["name"], set()).update(str(r[0]) for r in d["rows"] if r[0] and r[1] not in ("failed", "eradicated") and r[3] != "Centroid")
    zone_of = {b: set().union(*(zone(h) for h, _ in hs)) for b, hs in crosswalk.items() if hs}
    rivers = a.work / "rivers-of-basins.json"  # nativity.py keeps it in its own WORK: copy it here
    for b, r in json.loads(rivers.read_text(encoding="utf-8")).items():
        if b[0] == "7" and b not in zone_of and r[2] in CANADA:
            zone_of[b] = {CANADA[r[2]]}
    states_of = {b: set().union(*(states.get(h, set()) for h, _ in hs)) for b, hs in crosswalk.items() if hs}

    said = Counter()
    for region in "123456789":
        used = {b for k, rows in records.items() if of_map[k] in INVERTEBRATES for b in rows if b in pfaf and b[0] == region}
        order = sorted(used, key=lambda b: pfaf[b])
        no = {b: i for i, b in enumerate(order)}
        species: dict = {}
        for k, rows in records.items():
            here = {b for b in rows if b in no}
            if of_map[k] not in INVERTEBRATES or not here:
                continue
            n, listed = names[k], OLDER.get(names[k], names[k])
            row = [set(), set(), set(), set(), set(), set()]  # native: US list, European list; introduced: NAS, European list; a few strays; native in the words of USGS
            if listed in zones:
                per_zone: Counter = Counter()
                for b in here & zone_of.keys():
                    for z in zone_of[b]:
                        per_zone[z] += rows[b]
                for b in here & zone_of.keys():
                    known = zones[listed] & zone_of[b]
                    if known and (not states_of.get(b) or states_of[b] & in_state.get(listed, set())):
                        row[0].add(b)
                    elif not known and zones[listed] and zone_of[b] and max(per_zone[z] for z in zone_of[b]) <= max(FEW, STRAY_SHARE * sum(rows.values())):
                        row[4].add(b)
            if listed in europe:
                row[3 if listed in BROUGHT else 1] |= {b for b in here if europe[listed][b] >= 2 or (listed in BROUGHT and b in europeans)}
            hucs = foreign.get(n, set()) | foreign.get(NAS_NAMES.get(n, listed), set())
            if hucs:
                got = {b for b in here & crosswalk.keys() if sum(s for h, s in crosswalk[b] if h in hucs) >= 0.5 * sum(s for _, s in crosswalk[b]) > 0}
                row[2] |= got
                row[0] -= got
            row[5] = {b for b in here & crosswalk.keys() if n in NATIVE and sum(s for h, s in crosswalk[b] if described(n, h, states.get(h, set()))) >= 0.5 * sum(s for _, s in crosswalk[b]) > 0} - row[2]
            if any(row):
                out = [ranges([no[b] for b in x]) for x in row]
                for i, x in enumerate(row):
                    said[i] += len(x)
                out = [*out[:5], listed if listed != n else "", out[5]]
                while out and not out[-1]:
                    out.pop()
                species[n] = out
        if species:
            doc = {"schema": "basinmap-nativity-other/1", "about": "Mussels and crayfishes, native or introduced, by level 6 basin: Hopper and others 2023; West Palaearctic freshwater bivalves 2025; USGS Nonindigenous Aquatic Species. Made by data-pipeline/nativity_more.py.",
                   "at": [int(pfaf[b]) for b in order], "species": dict(sorted(species.items()))}
            text = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
            (a.out / f"nativity-other-{region}.json").write_text(text + "\n", encoding="utf-8")
            print("other", region, len(species), "species,", len(order), "basins,", len(text.encode()) // 1024, "KB")
    print("native in the US list, in the European; introduced by USGS, by the European; strays; native by USGS:", [said[i] for i in range(6)])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--names", type=Path, help="not needed with --only")
    ap.add_argument("--only", default="", help="map ids, comma-separated: adds the countries of these maps of SeaLifeBase to the files there are, and needs nothing but slb_*.parquet in WORK/fb, or WORK/mdd/mdd.csv for mammals")
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    only = {x for x in a.only.split(",") if x}
    if only - OTHERS or not (only or a.names):
        ap.error(f"--only takes {', '.join(sorted(OTHERS))}; without it --names is needed")
    maps = [m for m in json.loads((a.out / "basin-maps.json").read_text(encoding="utf-8"))["maps"] if m[0] not in SKIP and (not only or m[0] in only)]
    ask = [(m[0], f"/releases/{m[1]}/{f}.json") for m in maps for f in ("species_index", "species_basins")]
    with ThreadPoolExecutor(8) as pool:
        docs = list(pool.map(lambda x: get(a.data, x[1]), ask))
    names, of_map, records = {}, {}, defaultdict(dict)
    for (mid, path), doc in zip(ask, docs):
        if path.endswith("species_index.json"):
            names.update({s["key"]: s["name"] for s in doc["species"]})
        else:
            for k, rows in doc["species"].items():
                of_map.setdefault(k, mid)
                for r in rows:
                    records[k][str(r[0])] = max(records[k].get(str(r[0]), 0), int(r[2]))
    world = json.loads((a.out / "basin-names-world.json").read_text(encoding="utf-8"))["basins"]
    if not only:
        by_basin(a, names, of_map, records, world)
    more = by_country(a.work / "fb", "slb") if not only or only & SEALIFE else {}
    beasts = {names[k] for k, m in of_map.items() if m in MAMMALS}
    if beasts:
        lite = json.loads((a.out / "species-lite.json").read_text(encoding="utf-8"))["species"]
        more.update(mammals(a.work / "mdd", beasts, {names[k]: {c.rstrip("!") for c in str(lite[k][1]).split()} for k, m in of_map.items() if m in MAMMALS and len(lite.get(k, [])) > 1 and lite[k][1]}))
    fish, frog = ({}, {}) if only else (by_country(a.work / "fb", "fb"), frogs(a.work / "santos"))
    fish.update({n: fish[old] for n, old in FB_NAMES.items() if old in fish})
    parts: dict = {}  # the parts of the world (first digit of a basin) each country lies in
    for b in world:
        if b[4]:
            parts.setdefault(str(b[4]), set()).add(str(b[0])[0])
    for region in "123456789":
        lands = {str(b[4]) for b in world if str(b[0])[0] == region and b[4]}
        species = {}
        for k, rows in records.items():
            if names.get(k) and any(b[0] == region for b in rows):
                at = {c: "n" for c in frog.get(stem(names[k]), ())} if of_map[k] == "dendrobatidae" else (more if of_map[k] in OTHERS else fish).get(names[k])
                home = {c for c, v in (at or {}).items() if v == "n"}
                if home and of_map[k] not in {*OTHERS, "dendrobatidae"} and not any(c in lands for c in at) and all(parts.get(c) and not parts[c] & set(NEAR[region]) for c in home):
                    species[names[k]] = ["-"]  # native only to far parts of the world, and in no country of this one
                    continue
                got = [" ".join(sorted(c for c, v in at.items() if v == s and c in lands and not {(names[k], c), (names[k], "")} & NOT_LAND)) for s in "ni"] if at else []
                if any(got):
                    species[names[k]] = got if got[1] else got[:1]
        path = a.out / f"nativity-countries-{region}.json"
        if only and species:
            species = {**json.loads(path.read_text(encoding="utf-8"))["species"], **species}
        if species:
            doc = {"schema": "basinmap-nativity-countries/1", "about": "Countries where a species is native, and where it was introduced: FishBase 04/2025 and SeaLifeBase 07/2024, CC BY-NC 4.0; poison frogs: Santos and others 2009, CC BY 4.0; mammals: Mammal Diversity Database 2.5, CC BY 4.0. Made by data-pipeline/nativity_more.py.", "species": dict(sorted(species.items()))}
            text = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
            path.write_text(text + "\n", encoding="utf-8")
            print("countries", region, len(species), "species,", len(text.encode()) // 1024, "KB")


if __name__ == "__main__":
    main()
