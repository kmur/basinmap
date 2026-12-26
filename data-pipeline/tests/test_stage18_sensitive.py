"""Stage 18 part 1: the sensitive species list of a release."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import sensitive  # noqa: E402


class SensitiveList(unittest.TestCase):
    def test_shipped_list(self) -> None:
        doc = sensitive.load_list()
        names = {t["name"] for t in doc["cites"]}
        self.assertIn("Oophaga", names)
        self.assertIn("Ranitomeya", names)
        self.assertTrue(all(t["appendix"] in ("I", "II", "III") for t in doc["cites"]))

    def test_reasons(self) -> None:
        out = sensitive.build([
            ("A", "Oophaga pumilio", "LC"), ("B", "Aphyosemion bitaeniatum", "EN"), ("C", "Ranitomeya imitator", "VU"),
            ("D", "Gambusia holbrooki", "LC"), ("E", "Hyloxalus azureiventris", ""), ("F", "Hyloxalus nexipus", ""),
            ("G", "Newgenus oldname", "NT"),
        ], synonyms={"G": ["Dendrobates oldname"]})
        sp = out["species"]
        self.assertEqual(sp["A"]["reasons"], ["CITES II"])
        self.assertEqual(sp["B"]["reasons"], ["IUCN EN"])
        self.assertEqual(sp["C"]["reasons"], ["IUCN VU", "CITES II"])
        self.assertNotIn("D", sp)
        self.assertIn("E", sp)
        self.assertNotIn("F", sp, "a species entry does not cover its genus")
        self.assertEqual(sp["G"]["reasons"], ["CITES II"], "matched through a synonym")
        self.assertEqual(out["counts"], {"sensitive": 5, "iucn": 2, "cites": 4, "trade": 0})
        self.assertEqual(out["schema"], "basinmap-sensitive/1")

    def test_trade_entries_and_validation(self) -> None:
        taxa = {"cites": [], "trade": [{"name": "Nothobranchius", "rank": "genus", "reason": "collected for the hobby"}]}
        out = sensitive.build([("N", "Nothobranchius guentheri", "LC")], taxa=taxa)
        self.assertEqual(out["species"]["N"]["reasons"], ["trade"])
        self.assertEqual(out["species"]["N"]["trade"], "collected for the hobby")
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "bad.json"
            bad.write_text(json.dumps({"cites": [{"name": "Oophaga", "rank": "genus"}], "trade": []}))
            with self.assertRaises(ValueError):
                sensitive.load_list(bad)

    def test_species_whose_authors_keep_the_site_back(self) -> None:
        self.assertEqual(sensitive.withheld(["", "Betta mulyadii Ding, Lei, Haryono, Shi & Zhang, 2025"])["place"], "Riau, Sumatra")
        self.assertIsNone(sensitive.withheld(["Betta", "Betta splendens", None]))
        out = sensitive.build([("B", "Betta iaspis", "")])["species"]["B"]
        self.assertEqual((out["reasons"], out["withheld"]), (["site withheld"], "Jambi, Sumatra"))
        import ingest_gbif_download as ingest
        fish = {"decimalLatitude": "1.0", "decimalLongitude": "101.0", "taxonRank": "SPECIES", "species": "Betta splendens"}
        self.assertIsNotNone(ingest.normalize_row(fish))
        self.assertIsNone(ingest.normalize_row({**fish, "species": "Betta mulyadii"}), "no point on any map")
        self.assertIsNone(ingest.normalize_row({**fish, "species": "", "taxonRank": "GENUS", "verbatimScientificName": "Betta iaspis"}))


if __name__ == "__main__":
    unittest.main()
