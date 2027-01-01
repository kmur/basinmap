#!/usr/bin/env python3
"""Stage 11 tests: Catalogue of Life XR taxonomy pack, COL checklists and string taxon keys."""

from __future__ import annotations

import contextlib
import csv
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parents[1]
TESTS_DIR = Path(__file__).resolve().parent
for p in (PIPELINE_DIR, TESTS_DIR):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

import col_taxonomy as col  # noqa: E402
import ingest_gbif_download as ingest  # noqa: E402
from taxonomy import build_species_outputs  # noqa: E402
from test_ingest_and_benchmark import TestGbifDownloadIngest  # noqa: E402

HEADER = ["col:ID", "col:parentID", "col:status", "col:rank", "col:scientificName", "col:authorship",
          "col:extinct", "col:environment", "col:kingdom", "col:phylum"]


def usage(i, parent, status, rank, name, auth="", extinct="", env="", kingdom="Animalia", phylum="Chordata"):
    return [i, parent, status, rank, name, auth, extinct, env, kingdom, phylum]


ROWS = [
    usage("CH2", "", "accepted", "phylum", "Chordata"),
    usage("8VR36", "CH2", "accepted", "gigaclass", "Actinopterygii", "Klein, 1885"),
    usage("335", "8VR36", "accepted", "order", "Cyprinodontiformes", "Berg, 1940"),
    usage("D558Q", "335", "accepted", "family", "Aphaniidae", "Hoedeman, 1949"),
    usage("D559B", "D558Q", "accepted", "genus", "Apricaphanius", "Freyhof & Yoğurtçuoğlu, 2020"),
    usage("D559C", "D559B", "accepted", "species", "Apricaphanius iberus", "(Valenciennes, 1846)", env="brackish,freshwater"),
    usage("FB5R", "D559C", "synonym", "species", "Aphanius iberus", "(Valenciennes, 1846)"),
    usage("KTX98", "D558Q", "accepted", "genus", "Aphanius", "Nardo, 1827"),
    usage("AF1", "KTX98", "provisionally accepted", "species", "Aphanius fasciatus", "(Valenciennes, 1821)", env="brackish,freshwater,marine"),
    usage("AF2", "KTX98", "accepted", "species", "Aphanius fossilis", "Smith, 1900", extinct="true"),
    usage("AMPH", "CH2", "accepted", "class", "Amphibia", "Gray, 1825"),
    usage("93G", "AMPH", "accepted", "family", "Dendrobatidae", "Cope, 1865"),
    usage("DG1", "93G", "accepted", "genus", "Dendrobates", "Wagler, 1830"),
    usage("DT1", "DG1", "accepted", "species", "Dendrobates tinctorius", "(Cuvier, 1797)", env="freshwater,terrestrial"),
    usage("MAM", "CH2", "accepted", "class", "Mammalia", "Linnaeus, 1758"),
    usage("CAT", "MAM", "accepted", "species", "Felis catus", "Linnaeus, 1758"),
    usage("PLANT", "", "accepted", "species", "Quercus robur", "L.", kingdom="Plantae", phylum="Tracheophyta"),
    # 2026-12-12: a branch outside the chordates, added to the pack by ID (crayfish)
    usage("ART", "", "accepted", "phylum", "Arthropoda", phylum="Arthropoda"),
    usage("7NG28", "ART", "accepted", "family", "Astacidae", "Latreille, 1802", phylum="Arthropoda"),
    usage("ASG", "7NG28", "accepted", "genus", "Astacus", "Fabricius, 1775", phylum="Arthropoda"),
    usage("AST", "ASG", "accepted", "species", "Astacus astacus", "(Linnaeus, 1758)", env="freshwater", phylum="Arthropoda"),
    usage("ASTS", "AST", "synonym", "species", "Astacus fluviatilis", "Fabricius, 1775", phylum="Arthropoda"),
    usage("CRAB", "ART", "accepted", "species", "Carcinus maenas", "(Linnaeus, 1758)", env="marine", phylum="Arthropoda"),
]


def make_coldp(path: Path) -> None:
    out = io.StringIO()
    w = csv.writer(out, delimiter="\t", lineterminator="\n")
    w.writerow(HEADER)
    w.writerows(ROWS)
    vern = io.StringIO()
    vw = csv.writer(vern, delimiter="\t", lineterminator="\n")
    vw.writerow(["col:taxonID", "col:name", "col:language"])
    vw.writerows([["D559C", "Spanish toothcarp", "eng"], ["D559C", "Fartet", "spa"], ["DT1", "Dyeing poison frog", "eng"],
                  ["CAT", "Cat", "eng"]])
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("metadata.yaml", "key: 316691\ntitle: Catalogue of Life\nversion: 2026-10-16 XR\n"
                                    "issued: 2026-10-16\ndoi: 10.48580/dgzlf\n")
        z.writestr("NameUsage.tsv", out.getvalue())
        z.writestr("VernacularName.tsv", vern.getvalue())


class TestColPack(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.coldp = self.dir / "xr_coldp.zip"
        make_coldp(self.coldp)
        with zipfile.ZipFile(self.coldp) as z:
            self.pack = col.build_pack(col.iter_chordate_usages(z), metadata=col.read_metadata(z))
            col.add_vernacular(self.pack, col.iter_vernacular(z, set(self.pack["taxa"])))

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_pack_scope_and_metadata(self) -> None:
        p = self.pack
        self.assertEqual(p["source"]["version"], "2026-10-16 XR")
        self.assertEqual(p["source"]["doi"], "10.48580/dgzlf")
        self.assertEqual(p["roots"], {"Actinopterygii": "8VR36", "Amphibia": "AMPH"})
        self.assertIn("D559C", p["taxa"])
        self.assertIn("DT1", p["taxa"])
        self.assertNotIn("CAT", p["taxa"])  # mammals are outside the freshwater branches
        self.assertNotIn("PLANT", p["taxa"])
        self.assertEqual(p["taxa"]["8VR36"][0], "")  # roots have no parent inside the pack
        self.assertEqual(p["taxa"]["D559C"][0], "D559B")
        self.assertEqual(p["taxa"]["D559C"][5], col.ENV_BITS["freshwater"] | col.ENV_BITS["brackish"])
        self.assertEqual(p["taxa"]["AF1"][4] & 1, 1)  # provisionally accepted
        self.assertEqual(p["taxa"]["AF2"][4] & 2, 2)  # extinct
        self.assertEqual(p["synonyms"], [["Aphanius iberus", "(Valenciennes, 1846)", "D559C", "species"]])
        self.assertEqual(p["vernacular"], {"D559C": ["Spanish toothcarp"], "DT1": ["Dyeing poison frog"]})

    def test_checklists_per_root(self) -> None:
        kill = col.checklist_from_pack(self.pack, "335")
        self.assertEqual(kill["key_type"], "col")
        self.assertEqual(kill["taxon"], {"key": "335", "name": "Cyprinodontiformes", "rank": "ORDER"})
        self.assertEqual(kill["group"], "Actinopterygii")
        self.assertEqual([s["key"] for s in kill["species"]], ["AF1", "AF2", "D559C"])
        ib = next(s for s in kill["species"] if s["key"] == "D559C")
        self.assertEqual((ib["family"], ib["genus"], ib["environment"]), ("Aphaniidae", "Apricaphanius", ["freshwater", "brackish"]))
        self.assertEqual(ib["vernacularNames"], ["Spanish toothcarp"])
        self.assertEqual(kill["synonyms"][0]["acceptedKey"], "D559C")
        frogs = col.checklist_from_pack(self.pack, "93G")
        self.assertEqual(frogs["group"], "Amphibia")
        self.assertEqual([s["name"] for s in frogs["species"]], ["Dendrobates tinctorius"])
        self.assertEqual(frogs["species"][0]["environment"], ["freshwater", "terrestrial"])
        with self.assertRaises(KeyError):
            col.checklist_from_pack(self.pack, "MAM")
        # Stage 16: several roots at any rank (a species root includes itself)
        mixed = col.checklist_from_pack(self.pack, "93G, D559C")
        self.assertEqual(sorted(x["key"] for x in mixed["species"]), ["D559C", "DT1"])
        self.assertEqual(mixed["taxon"]["rank"], "MIXED")
        self.assertEqual([t["key"] for t in mixed["taxa"]], ["93G", "D559C"])
        self.assertEqual(set(mixed["group"].split(",")), {"Amphibia", "Actinopterygii"})
        self.assertEqual(mixed["synonyms"][0]["acceptedKey"], "D559C")
        with self.assertRaises(KeyError):
            col.checklist_from_pack(self.pack, "335,MAM")

    def test_cli_and_references(self) -> None:
        fish = {"release": "2026-10-16 XR", "sources": {"coldp": {"title": "Catalogue of Life XR", "version": "2026-10-16 XR"}},
                "taxa": [{"accepted_name": "Apricaphanius iberus", "col_id": "D559C"}, {"accepted_name": "Other", "col_id": "ZZZ"}],
                "references": {"fields": ["inat_taxon_id", "iucn_category", "fishbase_name"],
                               "rows": [[0, 99, "NT", 7], [1, 5, "CR", None]]}}
        ref_path = self.dir / "fish.json"
        ref_path.write_text(json.dumps(fish))
        pack_path = self.dir / "col-pack.json"
        self.assertEqual(col.main(["pack", "--coldp", str(self.coldp), "--out", str(pack_path), "--references", str(ref_path)]), 0)
        pack = json.loads(pack_path.read_text())
        self.assertEqual(pack["references"], {"D559C": {"iucn_category": "NT", "fishbase_name": 7, "inat_taxon_id": 99}})
        info = col.publish_files(pack_path, self.dir / "pub", "2026-10-16")
        man = json.loads((self.dir / "pub" / "packs" / "col-xr" / "manifest.json").read_text())
        payload = (self.dir / "pub" / info["payload_key"]).read_bytes()
        import hashlib
        self.assertEqual(man["sha256"], hashlib.sha256(payload).hexdigest())
        self.assertEqual(man["byte_count"], len(payload))
        self.assertEqual(man["download_path"], "/" + info["payload_key"])
        self.assertEqual(man["counts"]["species"], 4)
        self.assertIn("doi.org/10.48580/dgzlf", man["attribution"])
        with self.assertRaises(ValueError):
            col.publish_files(pack_path, self.dir / "pub", "latest")
        out = self.dir / "checklist.json"
        self.assertEqual(col.main(["checklist", "--pack", str(pack_path), "--root", "335", "--out", str(out)]), 0)
        checklist = json.loads(out.read_text())
        ib = next(s for s in checklist["species"] if s["key"] == "D559C")
        self.assertEqual(ib["iucn"], "NT")

        # Species outputs keep COL IDs as strings and resolve the old combination to the accepted species.
        occ = {"D559C": {"count": 12, "name": "Apricaphanius iberus", "family": "Aphaniidae", "basins": {"1", "2"},
                         "firstYear": 1990, "lastYear": 2020, "bbox": [-1, 37, 0.5, 40]},
               "NEW1": {"count": 3, "name": "Aphanius newi", "family": "Aphaniidae", "basins": {"3"}}}
        outputs = build_species_outputs(checklist, occ, {}, ("CR", "EN", "VU"))
        idx = outputs["species_index"]
        self.assertEqual(idx["key_type"], "col")
        self.assertEqual(idx["group"], "Actinopterygii")
        rows = {r["key"]: r for r in idx["species"]}
        self.assertEqual(rows["D559C"]["iucn"], "NT")  # from the pack when the download has no category
        self.assertEqual(rows["D559C"]["environment"], ["freshwater", "brackish"])
        self.assertTrue(rows["AF1"]["provisional"])
        self.assertFalse(rows["NEW1"]["in_checklist"])
        aliases = outputs["taxonomy_aliases"]["aliases"]
        self.assertEqual(aliases["aphanius iberus"], "D559C")
        self.assertEqual(aliases["spanish toothcarp"], "D559C")


class TestStringTaxonKeys(unittest.TestCase):
    def test_normalize_row_keeps_col_ids_as_strings(self) -> None:
        row = {"decimalLatitude": "37.7", "decimalLongitude": "-0.8", "speciesKey": "D559C", "taxonKey": "FB5R",
               "species": "Apricaphanius iberus", "taxonRank": "SPECIES", "gbifID": "6360314340"}
        rec = ingest.normalize_row(row, string_keys=True)
        self.assertEqual((rec["speciesKey"], rec["taxonKey"]), ("D559C", "FB5R"))
        numeric = ingest.normalize_row(dict(row, speciesKey="335"), string_keys=True)
        self.assertEqual(numeric["speciesKey"], "335")  # all-digit COL IDs stay strings
        legacy = ingest.normalize_row(dict(row, speciesKey="2348049", taxonKey="2348049"))
        self.assertEqual(legacy["speciesKey"], 2348049)

    def test_col_iucn_uses_v2_match_by_usage_key(self) -> None:
        seen = []

        class Resp:
            def __init__(self, body):
                self.body = body

            def read(self):
                return self.body

            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

        def urlopen(req, timeout=0):
            seen.append(req.full_url)
            key = req.full_url.split("usageKey=")[1]
            body = {"usage": {"key": key}, "additionalStatus": [{"datasetAlias": "IUCN", "statusCode": "NT"}]} if key == "D559C" \
                else {"usage": {"key": "OTHER"}}
            return Resp(json.dumps(body).encode())

        client = ingest.GbifClient(urlopen=urlopen)
        self.assertEqual(client.col_iucn("D559C"), "NT")
        self.assertEqual(client.col_iucn("NOPE"), "")  # a different usage came back: no category
        self.assertTrue(seen[0].startswith("https://api.gbif.org/v2/species/match?checklistKey=7ddf754f"))
        with tempfile.TemporaryDirectory() as tmp:
            iucn, _ = ingest.enrich(client, ["D559C", "NOPE"], [], Path(tmp), col_keys=True)
            self.assertEqual(iucn, {"D559C": "NT", "NOPE": ""})
            self.assertTrue((Path(tmp) / "iucn_by_col_key.json").exists())

    def test_col_query_file(self) -> None:
        q = ingest.load_query(PIPELINE_DIR / "queries" / "cyprinodontiformes_col.json")
        self.assertEqual(q["request"]["checklistKey"], ingest.COL_XR_CHECKLIST_KEY)
        taxon = next(p for p in q["request"]["predicate"]["predicates"] if p["key"] == "TAXON_KEY")
        self.assertEqual((taxon["value"], taxon["checklistKey"]), ("335", ingest.COL_XR_CHECKLIST_KEY))


def _to_col_download(gbif_dir: Path) -> dict:
    """Rewrite a fetched fixture download as if requested with the COL XR checklistKey."""
    meta_path = gbif_dir / "download_metadata.json"
    meta = json.loads(meta_path.read_text())
    meta["request"]["checklistKey"] = ingest.COL_XR_CHECKLIST_KEY
    meta_path.write_text(json.dumps(meta))
    zip_path = gbif_dir / f"{meta['key']}.zip"
    with zipfile.ZipFile(zip_path) as z:
        name = z.namelist()[0]
        text = z.read(name).decode("utf-8")
    rows = list(csv.DictReader(io.StringIO(text), delimiter="\t"))
    names = {}
    for r in rows:
        for k in ("speciesKey", "taxonKey"):
            if r.get(k):
                r[k] = "C" + r[k]
        if r.get("speciesKey") and r.get("species"):
            names[r["speciesKey"]] = (r["species"], r.get("family", ""))
    out = io.StringIO()
    w = csv.DictWriter(out, fieldnames=list(rows[0].keys()), delimiter="\t", lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    with zipfile.ZipFile(zip_path, "w") as z:
        z.writestr(name, out.getvalue())
    (gbif_dir / "SHA256SUMS").unlink(missing_ok=True)
    return names


class TestColRelease(TestGbifDownloadIngest):
    """One full build from the shared fixture rewritten with COL-style string keys."""

    def test_build_release_from_download(self) -> None:
        gbif_dir = self._fetch()
        names = _to_col_download(gbif_dir)
        checklist = {"schema": col.CHECKLIST_SCHEMA, "key_type": "col", "source": "Catalogue of Life eXtended Release 2026-10-16 XR",
                     "source_dataset_key": ingest.COL_XR_CHECKLIST_KEY, "source_doi": "10.48580/dgzlf",
                     "taxon": {"key": "ROOT", "name": "Fixture", "rank": "ORDER"},
                     "species": [{"key": k, "name": n, "family": f, "genus": n.split(" ")[0], "environment": ["freshwater"]}
                                 for k, (n, f) in sorted(names.items())],
                     "synonyms": []}
        cpath = self.tmp_path / "checklist.json"
        cpath.write_text(json.dumps(checklist))
        root = self.tmp_path / "col-r2"
        m = ingest.build_release_from_download(gbif_dir, self.hb_zip, "v0.7.0-test", root, client=None,
                                               checklist_path=cpath, basin_zooms=(0, 8), occurrence_zooms=(0, 6, 9))
        self.assertEqual(m["provenance"]["taxon_keys"], "col")
        self.assertEqual(m["provenance"]["taxonomy"]["key_type"], "col")
        idx = json.loads((root / "releases" / "v0.7.0-test" / "species_index.json").read_text())
        self.assertTrue(all(isinstance(r["key"], str) and r["key"].startswith("C") for r in idx["species"]))
        self.assertTrue(all(r["in_checklist"] for r in idx["species"]))
        bins = next(l for l in m["layers"]["species_bins"]["fields"] if l == "speciesKey")
        self.assertEqual(bins, "speciesKey")
        self.assertEqual(m["provenance"]["gbif_download_key"], json.loads((gbif_dir / "download_metadata.json").read_text())["key"])
        # Stage 18: every release lists its sensitive species (here: the fixture's IUCN-threatened ones).
        sl = m["layers"]["sensitive"]
        sdoc = json.loads((root / sl["path"].lstrip("/")).read_text())
        self.assertEqual(sdoc["schema"], "basinmap-sensitive/1")
        self.assertEqual(sl["sensitive"], len(sdoc["species"]))
        self.assertTrue(all(any(r.startswith(("IUCN ", "CITES ")) for r in v["reasons"]) for v in sdoc["species"].values()))

        # GRIIS with synonyms walks the taxonomy aliases; that loop once reused the name of the download
        # key, so every manifest stored a species ID as its GBIF download key (fixed 2026-12-10).
        first_key = sorted(names)[0]
        checklist["synonyms"] = [{"name": "Fixturus oldname", "key": "S1", "acceptedKey": first_key}]
        cpath.write_text(json.dumps(checklist))
        orig = ingest.build_griis
        ingest.build_griis = lambda get_json, accepted, synonyms, cache_dir, log=print: {
            "schema": "basinmap-griis/1", "checklists": 0, "names_checked": len(accepted) + len(synonyms), "species": {}}

        class NoNetwork:  # just enough client for the enrichment and GRIIS steps
            def get_json(self, *a, **k):
                raise OSError("offline")

            def col_iucn(self, key):
                return ""

            def dataset_title(self, key):
                return ""
        try:
            m2 = ingest.build_release_from_download(gbif_dir, self.hb_zip, "v0.7.2-griis", root, client=NoNetwork(),
                                                    checklist_path=cpath, griis=True, basin_zooms=(0, 6), occurrence_zooms=(0, 6, 8))
        finally:
            ingest.build_griis = orig
        key = json.loads((gbif_dir / "download_metadata.json").read_text())["key"]
        self.assertEqual(m2["provenance"]["gbif_download_key"], key)

        # A Backbone download with a COL checklist is refused instead of producing an empty index.
        meta_path = gbif_dir / "download_metadata.json"
        meta = json.loads(meta_path.read_text())
        meta["request"].pop("checklistKey")
        meta_path.write_text(json.dumps(meta))
        with self.assertRaises(ValueError):
            ingest.build_release_from_download(gbif_dir, self.hb_zip, "v0.7.1-test", root, client=None, checklist_path=cpath)


for _name in [n for n in dir(TestGbifDownloadIngest) if n.startswith("test_") and n != "test_build_release_from_download"]:
    setattr(TestColRelease, _name, None)

if __name__ == "__main__":
    unittest.main()


class TestExtraBranches(unittest.TestCase):
    """Maps outside fishes and amphibians: the pack takes other branches by COL ID (2026-12-12)."""

    def test_crayfish_branch(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            coldp = Path(tmp) / "xr_coldp.zip"
            make_coldp(coldp)
            with zipfile.ZipFile(coldp) as z:
                plain = col.build_pack(col.iter_chordate_usages(z))
                self.assertNotIn("AST", plain["taxa"])
                with self.assertRaises(KeyError):
                    col.checklist_from_pack(plain, "7NG28")
                ids = col.subtree_ids(z, ["7NG28"])
                self.assertEqual(ids, {"7NG28", "ASG", "AST", "ASTS"})
                pack = col.build_pack(col.iter_chordate_usages(z, ids), extra_root_ids=["7NG28"])
            self.assertIn("D559C", pack["taxa"], "fishes stay in")
            self.assertNotIn("CRAB", pack["taxa"])
            self.assertEqual(pack["roots"]["Astacidae"], "7NG28")
            cl = col.checklist_from_pack(pack, "7NG28")
            self.assertEqual([s["key"] for s in cl["species"]], ["AST"])
            self.assertEqual([(x["name"], x["acceptedKey"]) for x in cl["synonyms"]], [("Astacus fluviatilis", "AST")])

    def test_cli(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            coldp = Path(tmp) / "xr_coldp.zip"
            make_coldp(coldp)
            out = Path(tmp) / "pack.json"
            with contextlib.redirect_stdout(io.StringIO()):
                col.main(["pack", "--coldp", str(coldp), "--out", str(out), "--extra-root-ids", "7NG28"])
                col.main(["checklist", "--pack", str(out), "--root", "7NG28", "--out", str(Path(tmp) / "cl.json")])
            self.assertEqual(len(json.loads((Path(tmp) / "cl.json").read_text())["species"]), 1)



class TestPublishedIn(unittest.TestCase):
    """2026-12-14: where each species name was published (NameUsage nameReferenceID/publishedInPage* and Reference.tsv)."""

    def test_pack_checklist_and_species_refs(self) -> None:
        header = HEADER + ["col:nameReferenceID", "col:publishedInYear", "col:publishedInPage", "col:publishedInPageLink"]
        rows = [r + ["", "", "", ""] for r in ROWS]
        for r in rows:
            if r[0] == "D559C":
                r[-4:] = ["R1", "1846", "151", "https://www.biodiversitylibrary.org/page/12345"]
            if r[0] == "AF1":
                r[-4:] = ["R2", "", "", ""]
        out = io.StringIO()
        w = csv.writer(out, delimiter="\t", lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)
        refs = io.StringIO()
        rw = csv.writer(refs, delimiter="\t", lineterminator="\n")
        rw.writerow(["col:ID", "col:citation", "col:author", "col:title", "col:issued", "col:containerTitle", "col:doi", "col:link"])
        rw.writerow(["R1", "Cuvier, G. & Valenciennes, A. (1846). Histoire naturelle des poissons 18.", "", "", "", "", "", ""])
        rw.writerow(["R2", "", "Valenciennes, A.", "Description", "1821", "Mem. Mus.", "10.1/x", ""])
        rw.writerow(["R9", "Unused reference", "", "", "", "", "", ""])
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "c.zip"
            with zipfile.ZipFile(path, "w") as z:
                z.writestr("NameUsage.tsv", out.getvalue())
                z.writestr("Reference.tsv", refs.getvalue())
            with zipfile.ZipFile(path) as z:
                pack = col.build_pack(col.iter_chordate_usages(z))
                wanted = {v[0] for v in pack["published"].values() if v[0]}
                n = col.add_published_references(pack, col.iter_reference_citations(z, wanted))
        self.assertEqual(n, 2)
        self.assertNotIn("R9", pack["reference_citations"])
        self.assertEqual(pack["published"]["D559C"], ["R1", "151", "https://www.biodiversitylibrary.org/page/12345", "1846"])
        checklist = col.checklist_from_pack(pack, "335")
        ib = next(s for s in checklist["species"] if s["key"] == "D559C")
        self.assertEqual(ib["publishedIn"], {"citation": "Cuvier, G. & Valenciennes, A. (1846). Histoire naturelle des poissons 18.",
                                             "page": "151", "pageLink": "https://www.biodiversitylibrary.org/page/12345", "year": "1846"})
        fa = next(s for s in checklist["species"] if s["key"] == "AF1")
        self.assertEqual(fa["publishedIn"], {"citation": "Valenciennes, A. (1821). Description. Mem. Mus.", "doi": "10.1/x"})
        self.assertNotIn("publishedIn", next(s for s in checklist["species"] if s["key"] == "AF2"))
        outputs = build_species_outputs(checklist, {}, {}, ("CR", "EN", "VU"))
        self.assertEqual(sorted(outputs["species_refs"]["species"]), ["AF1", "D559C"])
        self.assertNotIn("publishedIn", outputs["species_index"]["species"][0])  # the index stays small
