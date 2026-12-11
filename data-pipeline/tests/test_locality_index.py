"""2026-12-11: locality-name index (data-pipeline/locality_index.py)."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import locality_index as li  # noqa: E402


class TestLocalityIndex(unittest.TestCase):
    def test_tokens_fold_accents_and_keep_codes(self) -> None:
        self.assertEqual(li.tokens("Cap Estérias, GHP 98/5 (près de Libreville)"),
                         ["cap", "esterias", "ghp", "98", "5", "pres", "libreville"])
        self.assertEqual(li.tokens("a b ß"), ["ss"])
        self.assertEqual(li.clean_text("  Rio\tNegro \x00 bank  " + "x" * 300)[:16], "Rio Negro bank x")
        self.assertEqual(len(li.clean_text("y" * 500)), li.MAX_TEXT)

    def test_places_group_same_text_and_spot(self) -> None:
        rows = [
            (9.35, 0.62, "Cap Esterias", 1, "GA", 11, "1060034490"),
            (9.3501, 0.6201, "cap  ESTÉRIAS", 2, "GA", 12, "1060034490"),  # same place: case, accents, spacing
            (9.3501, 0.6201, "Cap Esterias", 1, "GA", 13, "1060034490"),
            (9.9, 0.4, "Cap Esterias", 1, "GA", 14, "1060034490"),  # same text, another spot
            (10.0, 1.0, "", 1, "GA", 15, ""),  # no locality
            (10.0, 1.0, " , ; ", 1, "GA", 16, ""),  # no words
        ]
        places = li.group_places(rows)
        self.assertEqual([(p[0], p[3], p[4]) for p in places], [("Cap Esterias", 3, [1, 2]), ("Cap Esterias", 1, [1])])
        self.assertEqual(places[0][5:], ["GA", 11, "1060034490"])

    def test_shards_and_manifest(self) -> None:
        places = li.group_places([(9.35, 0.62, "Cap Esterias", 1, "GA", 11, "b1"), (11.2, -0.3, "GHP 98/5", 2, "GA", 12, "b2"),
                                  (12.0, 0.1, "Lac Ezanga", 3, "GA", 13, "b3")])
        with tempfile.TemporaryDirectory() as tmp:
            spec = li.write_index(Path(tmp), "/releases/v9", places)
            self.assertEqual(spec["prefixes"], ["5", "98", "ca", "es", "ez", "gh", "la"])
            self.assertEqual(spec["template"], "/releases/v9/localities/{prefix}.json")
            self.assertEqual((spec["places"], spec["records"]), (3, 3))
            es = json.loads((Path(tmp) / "localities" / "es.json").read_text("utf-8"))
            self.assertEqual(es["schema"], li.SCHEMA)
            self.assertEqual([p[0] for p in es["places"]], ["Cap Esterias"])
            self.assertEqual(spec["bytes"], sum(f.stat().st_size for f in (Path(tmp) / "localities").iterdir()))
            self.assertIsNone(li.write_index(Path(tmp) / "empty", "/x", []))


if __name__ == "__main__":
    unittest.main()


class TestShardSplitting(unittest.TestCase):
    def test_filler_words_are_not_indexed(self) -> None:
        self.assertEqual(li.tokens("Rio de la Plata, 3 km N of the bridge"), ["rio", "plata", "3", "bridge"])

    def test_big_shards_split_into_longer_prefixes(self) -> None:
        rows = [(float(i % 90), 1.0, f"Rio{chr(97 + i % 26)} {'river' if i % 2 else 'rivulet'} {i}", 1, "BR", i, "b") for i in range(400)]
        places = li.group_places(rows)
        shards = li.plan_shards(places, limit=6_000)
        self.assertNotIn("ri", shards)
        self.assertTrue(any(k.startswith("rio") for k in shards))
        self.assertTrue(any(k.startswith("riv") for k in shards))
        for k, ps in shards.items():
            # every place in a shard has a word starting with the shard key
            self.assertTrue(all(any(w.startswith(k) for w in li.tokens(p[0])) for p in ps), k)
        # every word of every place is in exactly the shard its longest matching key names
        keys = set(shards)
        for p in places:
            for w in li.tokens(p[0]):
                best = max((k for k in keys if w.startswith(k)), key=len, default=None)
                self.assertIsNotNone(best, w)
                self.assertIn(p, shards[best])
        with tempfile.TemporaryDirectory() as tmp:
            spec = li.write_index(Path(tmp), "/r", places, limit=6_000)
            self.assertEqual(set(spec["sizes"]), set(spec["prefixes"]))
            self.assertEqual(spec["max_prefix"], li.MAX_PREFIX)
