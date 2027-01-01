"""Stage 16 part 1: dataset definitions -> GBIF query and build environment."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import datasets  # noqa: E402
import exclusions  # noqa: E402
import publish_release  # noqa: E402

HERE = Path(__file__).resolve().parents[1]


class Definitions(unittest.TestCase):
    def test_shipped_definitions(self) -> None:
        defs = {d["id"]: d for d in datasets.all_definitions()}
        self.assertIn("default", defs)
        self.assertEqual(defs["default"]["taxa"][0]["key"], "335")
        self.assertEqual(defs["dendrobatidae"]["taxa"][0]["key"], "93G")
        self.assertEqual(defs["melanotaeniidae"]["taxa"][0]["key"], "KVH2T")
        self.assertEqual(len(defs["invasive-watch"]["taxa"]), 4)

    def test_default_query_matches_the_main_map(self) -> None:
        generated = datasets.query(datasets.load("default"))["request"]
        shipped = json.loads((HERE / "queries" / "cyprinodontiformes_col.json").read_text())["request"]
        self.assertEqual(generated, shipped, "the definition reproduces the current main-map download")

    def test_every_definition_keeps_sea_records_and_drops_fossils(self) -> None:
        for d in datasets.all_definitions():
            self.assertEqual((d.get("coastal_snap_km"), d.get("land_snap_km")), (0, 2), d["id"])
            preds = datasets.query(d)["request"]["predicate"]["predicates"]
            self.assertIn({"type": "not", "predicate": {"type": "in", "key": "DATASET_KEY",
                                                        "values": sorted(exclusions.PALEO_DATASETS)}}, preds, d["id"])
        self.assertIn("bb5b30b4-827e-4d5e-a86a-825d65cb6583", exclusions.PALEO_DATASETS, "Paleobiology Database")

    def test_offshore_limit_per_dataset(self) -> None:
        """2026-12-11: killifish keep bay and lagoon records up to 10 km out. 2026-12-12: frogs, cichlids and rainbowfishes
        10 km too; invasive fishes 25 km (carp in the IJsselmeer, which the coastline draws as sea)."""
        limits = {d["id"]: d.get("offshore_max_km", 1) for d in datasets.all_definitions()}
        self.assertEqual({k: limits[k] for k in ("default", "dendrobatidae", "cichlidae", "melanotaeniidae", "invasive-watch")},
                         {"default": 10, "dendrobatidae": 10, "cichlidae": 10, "melanotaeniidae": 10, "invasive-watch": 25})
        # 2026-12-12: new maps: 25 km for sturgeons and lampreys (they live at sea), 10 km for the rest
        self.assertEqual({k: v for k, v in limits.items() if v == 25}, {"invasive-watch": 25, "ancient-fishes": 25, "petromyzontiformes": 25})
        self.assertTrue(all(v in (10, 25) for v in limits.values()), limits)
        with tempfile.TemporaryDirectory() as tmp:
            env = datasets.resolve("default", queries=Path(tmp))
            self.assertEqual(env["OFFSHORE_MAX_KM"], "10")
            self.assertEqual(datasets.resolve("cichlidae", queries=Path(tmp))["OFFSHORE_MAX_KM"], "10")
            self.assertEqual(datasets.resolve("invasive-watch", queries=Path(tmp))["OFFSHORE_MAX_KM"], "25")
        root = Path(__file__).resolve().parents[2]
        for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
            self.assertIn('--offshore-max-km "${OFFSHORE_MAX_KM:-1}"', (root / rel).read_text(), rel)
            # 2026-12-14: publish_as (a side-by-side copy) names the run first when given; "on base" comes before "to"
            self.assertIn("run-name: \"${{ inputs.publish_as || inputs.dataset || 'main map' }} ${{ inputs.version }}${{ inputs.base_id && ' on base' || '' }} to ${{ inputs.target }}", (root / rel).read_text(), rel)

    def test_rules_written_in_a_definition(self) -> None:
        """2027-01-01: the mammals leave out four datasets and give the baiji no point; both stand in the query."""
        d = datasets.load("freshwater-mammals")
        preds = datasets.query(d)["request"]["predicate"]["predicates"]
        self.assertNotIn("6QJQR", preds[0]["values"])
        self.assertIn("6QJQR", [t["key"] for t in d["taxa"]])
        self.assertEqual(preds[-1]["type"], "not")
        self.assertEqual(len(preds[-1]["predicate"]["values"]), 4)
        for bad in ({"leave_out_datasets": [{"key": "x"}]}, {"no_points": [{"key": "ABC", "reason": "r"}]}, {"max_uncertainty_km": {"6": 10}}):
            with self.assertRaises(ValueError):
                datasets.validate({**d, **bad})

    def test_far_record_flags_per_dataset(self) -> None:
        """2026-12-12: far_records.py is on for every map except the invasive watch list."""
        off = {d["id"] for d in datasets.all_definitions() if d.get("flag_far_records", True) is False}
        self.assertEqual(off, {"invasive-watch"})
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(datasets.resolve("invasive-watch", queries=Path(tmp))["FLAG_FAR_RECORDS"], "false")
            self.assertEqual(datasets.resolve("cichlidae", queries=Path(tmp))["FLAG_FAR_RECORDS"], "true")
        root = Path(__file__).resolve().parents[2]
        for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
            text = (root / rel).read_text()
            self.assertIn('[ "${FLAG_FAR_RECORDS:-true}" = "false" ] && FAR=(--no-far-record-flags)', text, rel)
            self.assertIn('"${FAR[@]}"', text, rel)

    def test_multi_taxon_query(self) -> None:
        q = datasets.query(datasets.load("invasive-watch"))["request"]
        taxon = q["predicate"]["predicates"][0]
        self.assertEqual(taxon, {"type": "in", "key": "TAXON_KEY", "values": ["33HRJ", "KVM5V", "KV4XF", "KV9VB"],
                                 "checklistKey": datasets.COL_XR})
        self.assertEqual(q["checklistKey"], datasets.COL_XR)

    def test_resolve_env(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            env = datasets.resolve("invasive-watch", queries=Path(tmp))
            self.assertEqual(env["TAXON_KEY"], "33HRJ,KVM5V,KV4XF,KV9VB")
            self.assertEqual(env["MANIFEST_KEY"], publish_release.dataset_manifest_key("invasive-watch"))
            self.assertEqual(env["DATASET_THEME"], "Invasive species")
            self.assertEqual(env["COASTAL_SNAP_KM"], "0")  # 2026-12-11: records at sea are never moved into a basin
            self.assertEqual(env["LAND_SNAP_KM"], "2")  # records on land within 2 km of a basin are counted in it
            self.assertTrue((Path(tmp) / env["QUERY"]).is_file())
            self.assertEqual(datasets.resolve("default", queries=Path(tmp))["MANIFEST_KEY"], "releases/manifest.json")
            for v in env.values():
                self.assertNotIn("\n", v)

    def test_resolve_step_reads_the_inputs(self) -> None:
        """The main-map path (dataset box blank) must read the query and taxon-key inputs, not literal text."""
        root = Path(__file__).resolve().parents[2]
        for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
            wf = (root / rel).read_text()
            self.assertIn("QUERY_IN: ${{ inputs.query }}", wf, rel)
            self.assertIn("TAXON_IN: ${{ inputs.taxon_key }}", wf, rel)

    def test_bad_definitions(self) -> None:
        good = {"id": "x", "title": "X", "theme": "Fishes", "taxa": [{"key": "335", "name": "A", "rank": "order"}]}
        datasets.validate(good, "x")
        datasets.validate({**good, "coastal_snap_km": 0.5}, "x")
        for bad in [{**good, "theme": "Birds"}, {**good, "taxa": []}, {**good, "taxa": [{"key": "a b", "name": "A", "rank": "order"}]},
                    {**good, "taxa": [{"key": "335", "name": "A", "rank": "clade"}]}, {**good, "title": ""},
                    {**good, "taxa": [{"key": "335", "name": "A", "rank": "order"}] * 2},
                    {**good, "coastal_snap_km": 25}, {**good, "coastal_snap_km": "1"}, {**good, "coastal_snap_km": True}, {**good, "land_snap_km": 11}]:
            with self.assertRaises(ValueError):
                datasets.validate(bad, "x")
        datasets.validate({**good, "offshore_max_km": 0}, "x")
        datasets.validate({**good, "offshore_max_km": 10}, "x")
        for bad in [{**good, "offshore_max_km": 51}, {**good, "offshore_max_km": -1}, {**good, "offshore_max_km": "10"},
                    {**good, "offshore_max_km": False}]:
            with self.assertRaises(ValueError):
                datasets.validate(bad, "x")
        with self.assertRaises(ValueError):
            datasets.validate(good, "y")
        with self.assertRaises(ValueError):
            datasets.load("../etc")

    def test_catalog_theme(self) -> None:
        cat = publish_release.update_dataset_catalog(None, "dendrobatidae", "Frogs", "v1", "d", theme="Amphibians")
        self.assertEqual(cat["datasets"][0]["theme"], "Amphibians")
        cat = publish_release.update_dataset_catalog(cat, "dendrobatidae", "", "v2")
        self.assertEqual(cat["datasets"][0]["theme"], "Amphibians", "the theme is kept when not given")


class ManifestKey(unittest.TestCase):
    def test_dataset_builds_never_switch_the_main_map(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            v = root / "releases" / "v1"
            v.mkdir(parents=True)
            (v / "release_manifest.json").write_text(json.dumps({"current_version": "v1", "layers": {}}))
            (root / "releases" / "manifest.json").write_text(json.dumps({"current_version": "v1", "layers": {}}))
            plan = publish_release.build_upload_plan(root, "v1", "releases/datasets/cichlidae/manifest.json")
            self.assertEqual(plan[-1]["key"], "releases/datasets/cichlidae/manifest.json")
            self.assertNotIn("releases/manifest.json", [p["key"] for p in plan])
            self.assertEqual(publish_release.build_upload_plan(root, "v1")[-1]["key"], "releases/manifest.json")
            with self.assertRaises(ValueError):
                publish_release.build_upload_plan(root, "v1", "media/x.json")


class CatalogCli(unittest.TestCase):
    def test_definition_fills_blanks(self) -> None:
        import contextlib, io
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "c.json"
            with contextlib.redirect_stdout(io.StringIO()):
                publish_release.main(["catalog", "--dataset-id", "dendrobatidae", "--version", "v1", "--out", str(out),
                                      "--definition", str(HERE / "datasets" / "dendrobatidae.json")])
            e = json.loads(out.read_text())["datasets"][0]
            self.assertEqual((e["title"], e["theme"]), ("Poison dart frogs (Dendrobatidae)", "Amphibians"))
            self.assertTrue(e["description"].startswith("Poison dart frogs"))
            with self.assertRaises(SystemExit), contextlib.redirect_stdout(io.StringIO()):
                publish_release.main(["catalog", "--dataset-id", "cichlidae", "--version", "v1", "--out", str(out),
                                      "--definition", str(HERE / "datasets" / "dendrobatidae.json")])


if __name__ == "__main__":
    unittest.main()
