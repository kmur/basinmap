"""The readable build summary on the GitHub run page."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import release_summary as rs  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
RAINBOW = {
    "current_version": "v0.1.0-melanotaeniidae",
    "provenance": {"gbif_doi": "10.15468/dl.p6w4mf", "gbif_download_key": "0013540-261203113834103", "hydrobasins": {"level": 6}},
    "counts": {"occurrences": 31408, "species": 90, "threatened_species": 47, "basins": 16397, "unassigned_occurrences": 174,
               "snapped_occurrences": 0, "coastal_snap_km": 0,
               "outside_basin_within_km": {"<=0.1": 6, "<=0.25": 37, "<=0.5": 53, "<=1": 75, "<=2": 91, "<=5": 110, "<=10": 124,
                                           "<=25": 141, "<=50": 156}},
    "layers": {"alerts": {"baseline": True}},
}


class ReleaseSummary(unittest.TestCase):
    def test_without_land_check(self) -> None:
        md = rs.summary_markdown(RAINBOW)
        self.assertIn("| Records outside every basin | 174 (0.6%) |", md)
        self.assertIn("| 1 km | 75 |", md)
        self.assertIn("No land check in this build", md)
        self.assertIn("first release of this map", md)
        self.assertIn("no land check", md)
        self.assertNotIn("is not a download key", md)

    def test_land_and_sea_and_checks(self) -> None:
        m = {**RAINBOW, "provenance": {**RAINBOW["provenance"], "gbif_download_key": "3F7X8", "landmask": {"file": "gshhg-shp-2.3.7.zip"}},
             "counts": {**RAINBOW["counts"], "outside_basin_on_land": 120, "outside_basin_at_sea": 54,
                        "outside_basin_on_land_within_km": {"<=1": 60, "<=5": 100}, "outside_basin_at_sea_within_km": {"<=1": 15, "<=5": 10}},
             "layers": {"alerts": {"baseline": False, "previous_version": "v0.0.9", "alerts": 3, "possible_introductions": 1}}}
        md = rs.summary_markdown(m)
        self.assertIn("120 on land, 54 at sea", md)
        self.assertIn("| 1 km | 75 | 60 | 15 |", md)
        self.assertIn("`3F7X8` is not a download key", md)
        self.assertIn("against v0.0.9: 3 (1 possible introductions)", md)
        self.assertNotIn("Left out", md, "older manifests have no such counts")
        m2 = {**m, "counts": {**m["counts"], "excluded_fossil": 772, "offshore_max_km": 1.0, "dropped_offshore": 1301}}
        md2 = rs.summary_markdown(m2)
        self.assertIn("| Left out: paleontology | 772 |", md2)
        self.assertIn("| Left out: at sea, more than 1.0 km from the shore | 1,301 |", md2)
        self.assertNotIn("top species", md2)
        m3 = {**m2, "counts": {**m2["counts"], "dropped_offshore_species": [["Lucania parva", 1000], ["A|b <x>", 5]],
                               "dropped_offshore_countries": [["US", 1200]],
                               "dropped_offshore_squares": [["52.5N 4.5E", 203]]}}
        md3 = rs.summary_markdown(m3)
        self.assertIn("Left out at sea, top species", md3)
        self.assertIn("| Lucania parva | 1,000 |", md3)
        self.assertIn("| A/b x | 5 |", md3)
        self.assertIn("| US | 1,200 |", md3)
        self.assertIn("top places (0.5 degree squares", md3)
        self.assertIn("| 52.5N 4.5E | 203 |", md3)

    def test_workflow_prints_it(self) -> None:
        for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
            self.assertIn("data-pipeline/release_summary.py", (ROOT / rel).read_text())


if __name__ == "__main__":
    unittest.main()
