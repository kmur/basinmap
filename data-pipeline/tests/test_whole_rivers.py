"""whole_rivers.py: a great river's basins as one list. nativity.py and lakes.py: their pure parts (they need shapely)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import whole_rivers  # noqa: E402

try:
    import lakes
    import nativity
except ImportError:  # numpy, scipy or shapely is missing: not part of a map build
    lakes = nativity = None


class TestWholeRivers(unittest.TestCase):
    def test_upstream_largest_first(self):
        net = [[1, 0, 0, 90], [2, 1, 0, 30], [3, 1, 0, 50], [4, 3, 0, 20], [9, 0, 0, 5]]
        self.assertEqual(whole_rivers.upstream(net, "1"), ["1", "3", "2", "4"])

    def test_river_names(self):
        said = ["Ohio at Paducah", "Lower Ohio", "Lena, 56 km west of Tiksi", "Irtysh at the mouth of the Sukhokarasuk", "Tributary of the Amur near X", "Volga basin", "Rhine and Meuse, with nearby coast"]
        self.assertEqual([whole_rivers.river_of(x) for x in said], ["Ohio", "Ohio", "Lena", "Irtysh", "", "", ""])

    def test_merge_adds_up(self):
        def doc(b, n, first, last, est=None):
            return {"basin": {"hybas_id": b, "pfaf_id": b, "occurrence_count": n}, "bbox": [0, 0, 1, 1], "temporal_histogram": {"1990": n}, "basis_of_record": {"X": n}, "countries": {"US": n},
                    "datasets": [{"datasetKey": "d", "count": n}], "provenance": {"gbif_doi": "10.1/x"}, "species": [{"scientificName": "Aus bus", "taxonKey": "K", "count": n, "firstYear": first, "lastYear": last, **({"est": est} if est else {})}]}
        a = doc("1", 2, None, None)
        got = whole_rivers.merge([a, doc("2", 3, 1950, 1980, {"introduced": 1}), None, doc("3", 1, 1900, 1960)])
        self.assertEqual(got["basin"], {"hybas_id": "1", "pfaf_id": "1", "occurrence_count": 6})
        self.assertEqual((got["temporal_histogram"], got["datasets"][0]["count"]), ({"1990": 6}, 6))
        self.assertEqual(got["species"][0], {"scientificName": "Aus bus", "taxonKey": "K", "count": 6, "firstYear": 1900, "lastYear": 1980, "est": {"introduced": 1}})
        self.assertEqual(a["species"][0]["count"], 2, "the files read stay as they are")


@unittest.skipIf(nativity is None, "needs numpy, scipy and shapely")
class TestNativity(unittest.TestCase):
    def test_shortest_codes_say_the_same(self):
        codes = {"711100": 0, "711200": 0, "712000": 1, "712100": -1, "720000": 2}
        short = nativity.shortest(codes)

        def look(c):
            return next((short[c[:n]] for n in range(6, 0, -1) if c[:n] in short), -1)
        self.assertEqual({c: look(c) for c in codes}, codes)
        self.assertLess(len(short), len(codes) + 1)

    def test_ranges_and_names(self):
        self.assertEqual(nativity.ranges([36, 3, 4, 5]), "3-5 10")
        self.assertEqual(nativity.stem("Barbus paludinosus"), nativity.stem("Enteromius paludinosa"))
        self.assertEqual([nativity.readable(r) for r in ("Saint.Laurent", "Colorado.USA", "Rio.Doce")], ["Saint Lawrence", "Colorado", "Rio Doce"])

    def test_lake_titles(self):
        self.assertEqual([lakes.title(p) for p in ({"name": "Lake Victoria", "name_en": "Nyanza"}, {"name": "Biwa Ko", "name_en": "Biwa"}, {"name": "Vänern", "name_en": "Vänern"})], ["Lake Victoria", "Lake Biwa", "Vänern"])


if __name__ == "__main__":
    unittest.main()
