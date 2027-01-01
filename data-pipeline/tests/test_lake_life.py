import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lake_life as lk  # noqa: E402
from lake_topo import drains_to  # noqa: E402


class Zones(unittest.TestCase):
    def zone(self, km, label="", lake=False, unsure=0.0, land=True, middle=False):
        return lk.zone_of(km, land, label, lake, unsure, middle)

    def test_zones(self):
        self.assertEqual(self.zone(0), "lake")
        self.assertEqual(self.zone(0, "Songwe River"), "lake")  # the point decides inside the outline
        self.assertEqual(self.zone(0.4), "shore")
        self.assertEqual(self.zone(1.5), "catchment")
        self.assertEqual(self.zone(1.5, unsure=1.6), "shore")
        self.assertEqual(self.zone(3, unsure=4), "catchment")  # a stated error moves a record 2 km at most
        self.assertEqual(self.zone(4, "Kumba, Barombi Mbo", True), "label")
        self.assertEqual(self.zone(0.3, "stream near the village"), "inflow")
        self.assertEqual(self.zone(4, "Linthipe River, 3 km from Lake Malawi", True), "inflow")
        self.assertEqual(self.zone(0.2, "Lake Malawi, mouth of Linthipe River", True), "shore")
        self.assertEqual(self.zone(30, "Lake Malawi", True, land=False), "out")
        self.assertEqual(self.zone(0, unsure=15), "vague")
        self.assertEqual(self.zone(0, "Lago Niassa", True, unsure=15), "lake")
        self.assertEqual(self.zone(0, "Lake Malawi", True, middle=True), "vague")

    def test_evidence(self):
        self.assertEqual(lk.evidence_of("endemic", {"shore": 1}), "published")
        self.assertEqual(lk.evidence_of("", {"shore": 9, "label": 1}), "possible")
        self.assertEqual(lk.evidence_of("", {"lake": 1}), "recorded")
        self.assertEqual(lk.evidence_of("", {"lake": 1}, True), "uncertain")
        self.assertEqual(lk.evidence_of("", {"lake": 3}, True), "recorded")

    def test_names_and_lines(self):
        self.assertEqual(lk.stem("Coptodon flava"), lk.stem("Coptodon flavus"))
        self.assertNotEqual(lk.stem("Coptodon thysi"), lk.stem("Coptodon bemini"))
        self.assertEqual(lk.encode([[(-120.2, 38.5), (-120.95, 40.7), (-126.453, 43.252)]], 100000), "100000 _p~iF~ps|U_ulLnnqC_mqNvxq`@")

    def test_shallows_that_run_to_a_shore_are_no_shoal(self):
        try:
            import numpy as np
            import scipy  # noqa: F401
        except ImportError:
            self.skipTest("needs scipy")
        import lake_shoals
        off = np.tile(np.arange(12.0), (12, 1))  # the shore on the left, a km a cell
        shelf, bank, near = np.zeros((3, 12, 12), bool)
        shelf[0:2, 0:6], bank[5:7, 5:7], near[9, 1:3] = True, True, True
        found = lake_shoals.apart(shelf | bank | near, off, 1.0)
        self.assertEqual([int(q.sum()) for q in found], [4])
        self.assertTrue((found[0] == bank).all())

    def test_registry(self):
        reg = lk.registry()
        for l in reg["lakes"]:
            self.assertRegex(l["id"], r"^bl-\d{4}$")
            self.assertTrue((l["hylak"] or l.get("drawn")) and l["facts"] and l["label"], l["name"])
            for f in l["facts"]:
                self.assertIn(f["source"], reg["sources"])
        self.assertNotIn("invasive-watch", lk.taxa().values())


class Dammed(unittest.TestCase):
    def test_the_time_of_a_record(self):
        p = {"before": 1911, "after": 1915}
        self.assertEqual([lk.period_of(y, p) for y in (1911, 1912, 1914, 1915, None)], ["before", "filling", "filling", "after", "undated"])

    def test_equal_numbers_of_records(self):
        self.assertAlmostEqual(lk.expected([5, 5], 1), 1)
        self.assertEqual(lk.expected([5, 5], 10), 2)
        self.assertLess(lk.expected([97, 1, 1, 1], 50), 3)  # rare ones are easily missed


class Files(unittest.TestCase):
    def test_every_lake_says_where_its_water_goes(self):
        lakes = {l["id"]: l for l in json.loads((Path(lk.__file__).parent / "lake_registry.json").read_text(encoding="utf-8"))["lakes"]}
        small = {"bl-0004", "bl-0005", "bl-0015", "bl-0023", "bl-0024", "bl-0030", "bl-0031", "bl-0040", "bl-0043", "bl-0044", "bl-0048", "bl-0050", "bl-0061", "bl-0069"}  # their own land is smaller than one level 8 basin
        for f in lk.OUT.glob("lake-bl-*.json"):
            flow, lake = json.loads(f.read_text(encoding="utf-8"))["flow"], lakes[f.stem[5:]]
            self.assertEqual(bool(flow.get("out") and flow["way"]), not lake.get("outflowNote"), f.name)  # closed lakes have no way out
            self.assertEqual(flow["in"] is None, lake["id"] in small, f.name)

    def test_seasonal_lakes_grow_with_shorter_stays_of_the_water(self):
        seen = 0
        for f in lk.OUT.glob("lake-bl-*.json"):
            s = json.loads(f.read_text(encoding="utf-8")).get("seasons")
            if s:
                seen += 1
                areas = [a for _, a, _ in s["months"]]
                self.assertEqual([s["months"][0][0], s["months"][-1][0]], [12, 1])
                self.assertEqual(areas, sorted(areas))
                self.assertGreaterEqual(s["ever"][0], areas[-1])
        self.assertEqual(seen, 2)

    def test_only_slopes_inside_the_edge_drain_to_a_crater_lake(self):
        row = [0, 5, 9, 3, 1, 3, 9, 5, 0]  # a lake at 1 between two edges at 9
        high = [[0] * 9, [9] * 9, row, [9] * 9, [0] * 9]
        lake = [[i == 2 and j == 4 for j in range(9)] for i in range(5)]
        got = drains_to(high, lake)[2]
        self.assertEqual([got[j] for j in (1, 3, 4, 5, 7)], [False, True, True, True, False])

    def test_no_shape_without_basins(self):
        self.assertIsNone(lk.flow_shape(None, 1.0))


if __name__ == "__main__":
    unittest.main()
