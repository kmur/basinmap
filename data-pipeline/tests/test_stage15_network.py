"""Stage 15 part 1: river network tables for tracing."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import network  # noqa: E402
from hydrobasins import _normalize_properties  # noqa: E402


def feat(hid, down, main, up=10.0, endo=0, coast=0, x=0.0):
    ring = [[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]
    return {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
            "properties": {"hybas_id": hid, "next_down": down, "main_bas": main, "up_area_km2": up,
                           "endo": endo, "coast": coast, "dist_main_km": 12.34}}


# 1 -> 2 -> 3 (outlet); 4 -> 2; 5 is an inland sink with 6 draining into it.
FEATS = [feat("1", "2", "3", 5), feat("2", "3", "3", 30, x=1), feat("3", "0", "3", 100, x=2),
         feat("4", "2", "3", 8, x=3), feat("5", "0", "5", 50, endo=2, x=4), feat("6", "5", "5", 9, endo=1, x=5),
         feat("7", "0", "7", 1, coast=1, x=6)]


class Network(unittest.TestCase):
    def test_rows(self) -> None:
        rows = [network.network_row(f) for f in FEATS]
        self.assertEqual(rows[0], ["1", "2", "3", 5, 12.3, 0, 0.5, 0.5])
        self.assertEqual([r[5] for r in rows], [0, 0, 0, 0, 3, 2, 1])

    def test_traces(self) -> None:
        rows = [network.network_row(f) for f in FEATS]
        self.assertEqual(network.trace_down(rows, "1"), ["1", "2", "3"])
        self.assertEqual(network.trace_up(rows, "2"), {"2": 0, "1": 1, "4": 1})
        self.assertEqual(network.trace_up(rows, "3"), {"3": 0, "2": 1, "1": 2, "4": 2})
        loop = [["a", "b", "a", 0, 0, 0, 0, 0], ["b", "a", "a", 0, 0, 0, 0, 0]]
        self.assertEqual(network.trace_down(loop, "a"), ["a", "b"], "a loop stops instead of hanging")

    def test_single_file_and_buckets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            entry = network.write_network(Path(tmp), "/releases/v1", 6, FEATS)
            self.assertEqual(entry["path"], "/releases/v1/network_l06.json")
            doc = json.loads((Path(tmp) / "network_l06.json").read_text())
            self.assertEqual((doc["level"], len(doc["basins"]), doc["columns"][1]), (6, 7, "next_down"))
            old = network.SINGLE_FILE_MAX
            network.SINGLE_FILE_MAX = 3
            try:
                entry = network.write_network(Path(tmp), "/releases/v1", 8, FEATS)
            finally:
                network.SINGLE_FILE_MAX = old
            self.assertEqual(entry["template"], "/releases/v1/network_l08/{bucket}.json")
            b3 = json.loads((Path(tmp) / "network_l08" / f"{3 % network.NETWORK_BUCKETS}.json").read_text())
            self.assertEqual(sorted(r[0] for r in b3["basins"]), ["1", "2", "3", "4"], "a river system stays in one file")
            self.assertEqual(len(list((Path(tmp) / "network_l08").iterdir())), network.NETWORK_BUCKETS)

    def test_normalised_attributes(self) -> None:
        p = _normalize_properties({"HYBAS_ID": 7060000010, "NEXT_DOWN": 7060000020, "MAIN_BAS": 7060000030,
                                   "PFAF_ID": 123456, "SUB_AREA": 1.0, "UP_AREA": 2.0, "ENDO": 2, "COAST": 0, "DIST_MAIN": 55.5})
        self.assertEqual((p["endo"], p["coast"], p["dist_main_km"]), (2, 0, 55.5))
        self.assertEqual(_normalize_properties({"hybas_id": "1", "pfaf_id": "1"})["endo"], 0)


if __name__ == "__main__":
    unittest.main()
