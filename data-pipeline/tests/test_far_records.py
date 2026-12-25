import random
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import far_records as fr  # noqa: E402


def pt(lon, lat, sk="S1", est=""):
    return (lon, lat, {"speciesKey": sk, "establishmentMeans": est})


class FarRecordsTest(unittest.TestCase):
    def setUp(self):
        rnd = random.Random(4)
        # a species around Lake Tanganyika (about 29.5E, 6S): 40 records within ~300 km
        self.lake = [pt(29.5 + rnd.uniform(-1.5, 1.5), -6 + rnd.uniform(-2, 2)) for _ in range(40)]

    def test_aquarium_specimen_far_away(self):
        dallas = [pt(-96.8, 32.78333), pt(-96.8, 32.78333)]  # two lots of the same batch at one spot
        pts = self.lake + dallas
        flags = fr.flag_far(pts, [False] * len(pts))
        self.assertEqual(flags, {40: fr.FAR, 41: fr.FAR}, "duplicates at one spot are not neighbours")

    def test_established_population_far_away_is_kept(self):
        # an introduced population: many records spread over a river system far away
        rnd = random.Random(7)
        florida = [pt(-81.5 + rnd.uniform(-0.6, 0.6), 27 + rnd.uniform(-0.6, 0.6)) for _ in range(12)]
        pts = self.lake + florida
        self.assertEqual(fr.flag_far(pts, [False] * len(pts)), {})

    def test_stated_introduced_is_never_flagged(self):
        pts = self.lake + [pt(-96.8, 32.78, est="introduced")]
        self.assertEqual(fr.flag_far(pts, [False] * len(pts)), {})

    def test_few_records_are_not_judged(self):
        pts = self.lake[:8] + [pt(-96.8, 32.78)]
        self.assertEqual(fr.flag_far(pts, [False] * len(pts)), {})

    def test_captive_locality_isolated_but_not_far(self):
        near = pt(33.5, -6.0)  # ~440 km east of the cluster centre: not 10x away, but isolated
        pts = self.lake + [near]
        self.assertEqual(fr.flag_far(pts, [False] * len(pts)), {})
        self.assertEqual(fr.flag_far(pts, [False] * 40 + [True]), {40: fr.CAPTIVE})
        inside = self.lake + [pt(29.5, -6.0)]  # captive wording inside the cluster: not isolated
        self.assertEqual(fr.flag_far(inside, [False] * 40 + [True]), {})

    def test_species_are_judged_separately_and_widespread_ones_untouched(self):
        rnd = random.Random(9)
        carp = [pt(rnd.uniform(-120, 150), rnd.uniform(-40, 60), sk="CARP") for _ in range(300)]
        pts = self.lake + carp
        self.assertEqual(fr.flag_far(pts, [False] * len(pts)), {})

    def _traveller(self):
        """A catfish of a whole river system: 200 records in one well surveyed basin, ten others over 2,700 km
        with four records each."""
        rnd = random.Random(3)
        busy = [pt(-64 + rnd.uniform(-0.3, 0.3), -9 + rnd.uniform(-0.3, 0.3)) for _ in range(200)]
        return busy + [pt(-73 + i * 2.7 + j * 0.1, -4 + (i % 3) * 0.7) for i in range(10) for j in range(4)]

    def test_far_travelling_fish_keeps_its_own_range(self):
        ichilo = [pt(-64.67, -14.5)] * 30  # one spot, 610 km from the busy basin: beyond the 500 km limit
        pts = self._traveller() + ichilo
        self.assertEqual(fr.flag_far(pts, [False] * len(pts)), {}, "within the species' reach")
        stray = pts + [pt(-96.8, 32.78), pt(10.45, 51.17)]
        self.assertEqual(fr.flag_far(stray, [False] * len(stray)), {270: fr.FAR, 271: fr.FAR})

    def test_guessed_places_and_captive_animals_do_not_come_back(self):
        pts = self._traveller() + [pt(-64.67, -14.5)] * 2
        no = [False] * 240
        self.assertEqual(fr.flag_far(pts, [False] * 242, no + [True, False]), {240: fr.FAR})
        self.assertEqual(fr.flag_far(pts, no + [False, True]), {241: fr.FAR})

    def test_one_busy_place_does_not_shrink_or_stretch_the_reach(self):
        few = [(29.5, -6.0)] * 500 + [(29.6, -6.1)] * 5
        self.assertEqual(fr._reach_km(few), fr.REACH_MIN_KM)
        wide = [(float(x), 0.0) for x in range(-170, 170, 5)]
        self.assertEqual(fr._reach_km(wide), fr.REACH_MAX_KM)

    def test_captive_text(self):
        for t in ("bred at Dallas Aq., fr. wild stock.", "Aquarium specimen", "pet shop, Berlin", "captive bred",
                  "Zoologischer Garten aquaria", "Steinhart Aquarium"):
            self.assertTrue(fr.captive_text(t), t)
        for t in ("Lake Tanganyika, Kigoma", "Aquidauana River", "Rio Aquio", "", "zoology dept. survey"):
            self.assertFalse(fr.captive_text(t), t)


if __name__ == "__main__":
    unittest.main()


class FarRecordsBoxTest(unittest.TestCase):
    def test_species_box_leaves_flagged_records_out(self):
        pts = [pt(9.0 + i * 0.1, 0.5 - i * 0.1, sk="OG") for i in range(10)] + [pt(10.43, 51.08, sk="OG")] * 4 + [pt(5, 5, sk="X")]
        flagged = {10: fr.FAR, 11: fr.FAR, 12: fr.FAR, 13: fr.FAR}
        boxes = fr.bboxes_without(pts, flagged)
        self.assertEqual(list(boxes), ["OG"], "only species with flagged records")
        w, s, e, n = boxes["OG"]
        self.assertAlmostEqual(n, 0.5)
        self.assertAlmostEqual(e, 9.9)


class FarRecordsCountriesTest(unittest.TestCase):
    def test_country_counts_leave_flagged_records_out(self):
        from countries import add_record
        stats = {}
        pts = []
        for i in range(5):
            add_record(stats, "CM", 10 + i * 0.1, 4, "EPI", "Epiplatys sexfasciatus", "Nothobranchiidae", 2000)
            pts.append((10 + i * 0.1, 4, {"speciesKey": "EPI", "cc": "CM"}))
        add_record(stats, "DE", 10.4, 51.1, "EPI", "Epiplatys sexfasciatus", "Nothobranchiidae", 2010)
        pts.append((10.4, 51.1, {"speciesKey": "EPI", "cc": "DE"}))
        add_record(stats, "DE", 10.5, 51.0, "ODD", "Other fish", "Fam", 2010)
        pts.append((10.5, 51.0, {"speciesKey": "ODD", "cc": "DE"}))
        n = fr.drop_from_country_stats(stats, pts, {5: fr.FAR})
        self.assertEqual(n, 1)
        self.assertNotIn("EPI", stats["DE"]["species"], "Germany no longer lists the stray species")
        self.assertEqual(stats["DE"]["count"], 1, "Germany keeps its other record")
        self.assertEqual(stats["CM"]["species"]["EPI"]["count"], 5)
        fr.drop_from_country_stats(stats, pts, {6: fr.FAR})
        self.assertNotIn("DE", stats, "a country left with no records is dropped")


class FarRecordsInTilesTest(unittest.TestCase):
    """Flagged records stay out of the overview bins and keep "far" at record zooms."""

    def test_overview_skips_flagged_records(self):
        import gzip
        import release_tiling
        from pmtiles_writer import decode_mvt_tile  # type: ignore
        pts = [(29.5 + i * 1e-4, -6.0, {"gbifID": i + 1, "speciesKey": 7, "scientificName": "A b", "year": 2000,
                                         "occurrenceID": f"o{i}"}) for i in range(4)]
        pts.append((-96.8, 32.78, {"gbifID": 99, "speciesKey": 7, "scientificName": "A b", "year": 1995,
                                    "occurrenceID": "dallas", "far": fr.FAR}))
        tiles = release_tiling.build_occurrence_tiles(pts, 0, 6, 12, species_bins=True, taxon_groups={"7": ("Fam", "Gen")})
        z1 = [decode_mvt_tile(gzip.decompress(v)) for k, v in tiles.items() if k[0] == 1]
        for name in ("occurrence_bins", "species_bins", "group_bins"):
            self.assertEqual(sum(f["properties"]["count"] for t in z1 for f in t.get(name, {"features": []})["features"]), 4, name)
        z12 = [decode_mvt_tile(gzip.decompress(v)) for k, v in tiles.items() if k[0] == 12]
        recs = [f for t in z12 for f in t["occurrences"]["features"]]
        self.assertEqual(sorted(f["properties"].get("far", 0) for f in recs), [0, 0, 0, 0, fr.FAR])
