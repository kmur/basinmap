import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import species_maps as sm  # noqa: E402


def index(rows, source="Catalogue of Life eXtended Release 2026-10-16 XR"):
    """rows: (key, name, records[, basins[, iucn]])"""
    return {"key_type": "col", "source": source, "source_doi": "10.48580/dgzlf",
            "species": [{"key": r[0], "name": r[1], "occurrence_count": r[2],
                         "basin_count": r[3] if len(r) > 3 else 1, "iucn": r[4] if len(r) > 4 else ""} for r in rows]}


class SpeciesMapsTest(unittest.TestCase):
    def test_update_replace_remove(self):
        doc = sm.update(None, "invasive-watch", "Watch list", "v0.1.3-invasive-watch",
                        index([("CHA1", "Channa argus", 40, 6), ("CARP", "Cyprinus carpio", 9000, 900, "VU"), ("NONE", "Unseen fish", 0)]),
                        {"species": {"CARP": {"iucn": "VU"}}})
        doc = sm.update(doc, "gouramis-snakeheads", "Gouramis", "v0.1.0-gouramis-snakeheads",
                        index([("CHA1", "Channa argus", 212, 30), ("BET", "Betta splendens", 30, 1, "LC")]))
        self.assertEqual([m["id"] for m in doc["maps"]], ["gouramis-snakeheads", "invasive-watch"])
        self.assertEqual(doc["species"]["CHA1"], ["Channa argus", [[0, 212, 30], [1, 40, 6]]], "most records first")
        self.assertEqual(doc["species"]["CARP"], ["Cyprinus carpio", [[1, 9000, 900]], {"iucn": "VU", "sensitive": 1}])
        self.assertEqual(doc["species"]["BET"], ["Betta splendens", [[0, 30, 1]]], "LC is not a flag")
        self.assertEqual(doc["maps"][0]["taxonomy_doi"], "10.48580/dgzlf")
        self.assertIn("basinmap.org/?species=", doc["about"])
        self.assertNotIn("NONE", doc["species"], "species without records are left out")
        self.assertEqual(doc["maps"][1]["species"], 2)
        self.assertEqual(doc["maps"][1]["taxonomy"], "Catalogue of Life eXtended Release 2026-10-16 XR")
        # a new release of one map replaces only its entries
        doc = sm.update(doc, "invasive-watch", "", "v0.1.4-invasive-watch", index([("CARP", "Cyprinus carpio", 9100, 901)]))
        self.assertEqual(doc["species"]["CHA1"], ["Channa argus", [[0, 212, 30]]])
        self.assertEqual(doc["species"]["CARP"], ["Cyprinus carpio", [[1, 9100, 901]]], "a new release without the flag drops it")
        self.assertEqual(doc["maps"][1]["title"], "Watch list", "a blank title keeps the old one")
        self.assertEqual(doc["maps"][1]["version"], "v0.1.4-invasive-watch")
        doc = sm.remove(doc, "gouramis-snakeheads")
        self.assertEqual([m["id"] for m in doc["maps"]], ["invasive-watch"])
        self.assertEqual(doc["species"], {"CARP": ["Cyprinus carpio", [[0, 9100, 901]]]})
        json.dumps(doc)

    def test_family_kept_through_updates(self):
        # 2026-12-13: family in each species' flags, for map-less ?taxon=family: links
        d = sm.update(None, "cichlidae", "Cichlids", "v1", {"species": [
            {"key": "A1", "name": "Apistogramma agassizii", "family": "Cichlidae", "occurrence_count": 5, "basin_count": 2}]})
        d = sm.update(d, "default", "Killifish", "v2", {"species": [
            {"key": "B", "name": "Aphyosemion australe", "family": "Nothobranchiidae", "occurrence_count": 3}]})
        self.assertEqual(d["species"]["A1"][2], {"family": "Cichlidae"})
        self.assertEqual(d["species"]["B"][2], {"family": "Nothobranchiidae"})

    def test_habitat_extent_countries(self):
        # 2026-12-13: habitat (all maps), extent (all maps, whole degrees), top countries (map with most records)
        cty = {"countries": [
            {"code": "BR", "species": [{"key": "A1", "count": 9}, {"key": "B", "count": 1}]},
            {"code": "PE", "species": [{"key": "A1", "count": 4}]},
            {"code": "CO", "species": [{"key": "A1", "count": 4}]},
            {"code": "EC", "species": [{"key": "A1", "count": 1}]},
            {"code": "ZZ", "species": [{"key": "A1", "count": 99}]}]}
        d = sm.update(None, "cichlidae", "Cichlids", "v1", {"species": [
            {"key": "A1", "name": "Apistogramma agassizii", "occurrence_count": 18, "environment": ["freshwater"],
             "bbox": [-75.2, -12.5, -48.1, 2.3]},
            {"key": "B", "name": "B b", "occurrence_count": 1, "bbox": [200, 0, 0, 0]}]}, None, cty)
        self.assertEqual(d["species"]["A1"][2], {"habitat": ["freshwater"], "extent": [-76, -13, -48, 3], "countries": ["BR", "CO", "PE"]})
        self.assertEqual(d["species"]["B"][2], {"countries": ["BR"]}, "a bad box is left out")
        d = sm.update(d, "invasive-watch", "Watch", "v1", {"species": [
            {"key": "A1", "name": "Apistogramma agassizii", "occurrence_count": 3, "environment": "brackish,freshwater",
             "bbox": [-80, -2, -79, 1]}]}, None, {"countries": [{"code": "US", "species": [{"key": "A1", "count": 3}]}]})
        f = d["species"]["A1"][2]
        self.assertEqual(f["habitat"], ["freshwater", "brackish"])
        self.assertEqual(f["extent"], [-80, -13, -48, 3])
        self.assertEqual(f["countries"], ["BR", "CO", "PE"], "from the map with most records")
        # survives a round trip through another map's update
        d = sm.update(d, "default", "Killifish", "v2", {"species": [{"key": "Z", "name": "Z z", "occurrence_count": 1}]})
        self.assertEqual(d["species"]["A1"][2], f)
        # remove can't take a merged extent apart (the workflows rebuild the file in full with build); countries go
        d = sm.remove(d, "cichlidae")
        self.assertEqual(d["species"]["A1"][2], {"habitat": ["freshwater", "brackish"], "extent": [-80, -13, -48, 3]})
        # the full build from the catalog gives the right values
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            (t / "invasive-watch.manifest.json").write_text(json.dumps({"current_version": "v1"}))
            (t / "invasive-watch.species_index.json").write_text(json.dumps({"species": [
                {"key": "A1", "name": "Apistogramma agassizii", "occurrence_count": 3, "bbox": [-80, -2, -79, 1]}]}))
            (t / "invasive-watch.countries.json").write_text(json.dumps({"countries": [{"code": "US", "species": [{"key": "A1", "count": 3}]}]}))
            doc = sm.build({"datasets": [{"id": "invasive-watch", "title": "Watch"}]}, t)
            self.assertEqual(doc["species"]["A1"][2], {"extent": [-80, -2, -79, 1], "countries": ["US"]})
            # published as two files: species-maps.json stays light
            light, details = sm.split_details(doc)
            self.assertEqual(len(light["species"]["A1"]), 2, "no flags left, so no third element")
            self.assertEqual(details["species"]["A1"], {"extent": [-80, -2, -79, 1], "countries": ["US"]})
            self.assertEqual(details["schema"], "basinmap-species-details/1")
            self.assertEqual(doc["species"]["A1"][2], {"extent": [-80, -2, -79, 1], "countries": ["US"]}, "input untouched")
            f = dict(d["species"]["A1"][2], iucn="VU")
            light, _ = sm.split_details({"species": {"Q": ["Q q", [[0, 1, 1]], f]}})
            self.assertEqual(light["species"]["Q"][2], {"iucn": "VU"})
            # the CLI writes both
            (t / "cat.json").write_text(json.dumps({"datasets": [{"id": "invasive-watch", "title": "Watch"}]}))
            import contextlib, io
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(sm.main(["build", "--catalog", str(t / "cat.json"), "--dir", str(t), "--out", str(t / "m.json"),
                                          "--details-out", str(t / "d.json")]), 0)
            self.assertEqual(json.loads((t / "m.json").read_text())["species"]["A1"], ["Apistogramma agassizii", [[0, 3, 0]]])
            self.assertEqual(json.loads((t / "d.json").read_text())["species"]["A1"]["countries"], ["US"])

    def test_bad_inputs(self):
        with self.assertRaises(ValueError):
            sm.update(None, "Bad Id", "", "v1", index([]))
        with self.assertRaises(ValueError):
            sm.update(None, "x", "", "v1", {"nope": 1})
        doc = sm.update({"schema": "something else"}, "x", "X", "v1", index([("A", "A a", 1)]))
        self.assertEqual(list(doc["species"]), ["A"])

    def test_cli_with_missing_and_broken_index(self):
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            (t / "si.json").write_text(json.dumps(index([("A", "A a", 3)])))
            (t / "broken.json").write_text("")  # wrangler leaves an empty file for a missing object
            out = t / "out.json"
            import contextlib, io
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(sm.main(["update", "--index", str(t / "broken.json"), "--map-id", "x", "--title", "X",
                                          "--version", "v1", "--species-index", str(t / "si.json"), "--out", str(out)]), 0)
                self.assertEqual(json.loads(out.read_text())["species"], {"A": ["A a", [[0, 3, 1]]]})
                self.assertEqual(sm.main(["remove", "--index", str(out), "--map-id", "x", "--out", str(out)]), 0)
            self.assertEqual(json.loads(out.read_text())["maps"], [])

    def test_build_from_catalog(self):
        with tempfile.TemporaryDirectory() as tmp:
            t = Path(tmp)
            cat = {"datasets": [
                {"id": "default", "title": "Killifish", "manifest_path": "/releases/manifest.json"},
                {"id": "cichlidae", "title": "Cichlids", "manifest_path": "/releases/datasets/cichlidae/manifest.json"},
                {"id": "missing", "title": "No files", "manifest_path": "/releases/datasets/missing/manifest.json"},
                {"id": "evil", "title": "x", "manifest_path": "/../secrets.json"},
            ]}
            self.assertEqual(sm.list_manifests(cat), ["default\treleases/manifest.json",
                                                      "cichlidae\treleases/datasets/cichlidae/manifest.json",
                                                      "missing\treleases/datasets/missing/manifest.json"])
            for mid, rows in (("default", [("FL4M", "Fundulus a", 5)]), ("cichlidae", [("CI1", "Tilapia b", 7)])):
                (t / f"{mid}.manifest.json").write_text(json.dumps({"current_version": f"v1-{mid}",
                                                                   "layers": {"species_index": f"/releases/v1-{mid}/species_index.json"}}))
                (t / f"{mid}.species_index.json").write_text(json.dumps(index(rows)))
            self.assertEqual(sm.species_index_key(json.loads((t / "default.manifest.json").read_text())),
                             "releases/v1-default/species_index.json")
            self.assertEqual(sm.species_index_key({"layers": {"species_index": "/releases/../x.json"}}), "")
            import contextlib, io
            with contextlib.redirect_stderr(io.StringIO()):
                doc = sm.build(cat, t)
            self.assertEqual([(m["id"], m["version"]) for m in doc["maps"]], [("cichlidae", "v1-cichlidae"), ("default", "v1-default")])
            self.assertEqual(doc["species"]["FL4M"], ["Fundulus a", [[1, 5, 1]]])
            (t / "default.manifest.json").write_text(json.dumps({"current_version": "v1-default", "layers": {
                "species_index": "/releases/v1-default/species_index.json", "sensitive": {"path": "/releases/v1-default/sensitive.json"}}}))
            self.assertEqual(sm.layer_key(json.loads((t / "default.manifest.json").read_text()), "sensitive"), "releases/v1-default/sensitive.json")
            (t / "default.sensitive.json").write_text(json.dumps({"species": {"FL4M": {"iucn": "EN"}}}))
            with contextlib.redirect_stderr(io.StringIO()):
                doc = sm.build(cat, t)
            self.assertEqual(doc["species"]["FL4M"][2], {"sensitive": 1})

    def test_names_file(self):
        # 2026-12-13: scientific names and synonyms -> species keys (species-names.json)
        catalog = {"datasets": [{"id": "default", "title": "Killifish"}, {"id": "cichlidae", "title": "Cichlids"}]}
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            kil = index([("AOG", "Aphyosemion ogoense", 120), ("NOR", "Nothobranchius rachovii", 40), ("ZERO", "Fundulus unseen", 0)])
            kil["species"][0]["vernacular"] = ["Ogowe killi"]
            (d / "default.species_index.json").write_text(json.dumps(kil))
            (d / "default.taxonomy_aliases.json").write_text(json.dumps({"aliases": {
                "roloffia ogoensis": "AOG", "ogowe killi": "AOG", "aphyosemion ogoense": "AOG",
                "fundulus unseen": "ZERO", "nothobranchius": "NOR", "aphyosemion pro parte": "AOG"}}))
            (d / "cichlidae.species_index.json").write_text(json.dumps(index([("TIL", "Coptodon zillii", 900)])))
            (d / "cichlidae.taxonomy_aliases.json").write_text(json.dumps({"aliases": {
                "tilapia zillii": "TIL", "aphyosemion pro parte": "TIL", "coptodon zillii": "TIL"}}))
            maps = sm.update(None, "default", "Killifish", "v1", kil)
            maps = sm.update(maps, "cichlidae", "Cichlids", "v1", index([("TIL", "Coptodon zillii", 900)]))
            names = sm.names_doc(catalog, d, maps)
        self.assertEqual(names["schema"], "basinmap-species-names/1")
        n = names["names"]
        self.assertEqual(n["aphyosemion ogoense"], ["AOG"])
        self.assertEqual(n["roloffia ogoensis"], ["AOG"], "synonyms resolve to the accepted species")
        self.assertEqual(n["tilapia zillii"], ["TIL"])
        self.assertEqual(n["aphyosemion pro parte"], ["AOG", "TIL"], "a name of two species keeps both")
        self.assertNotIn("ogowe killi", n, "common names are left out")
        self.assertNotIn("fundulus unseen", n, "species without records are left out")
        self.assertNotIn("nothobranchius", n, "genus-only names are left out")
        self.assertEqual(sm.normalize_name("  Aphyosémion   OGOENSE "), "aphyosemion ogoense")


if __name__ == "__main__":
    unittest.main()
