import unittest

from species_lite import rover, strays


class Rovers(unittest.TestCase):
    def test_fishes_that_cross_the_sea(self):
        self.assertTrue(rover("Mugil cephalus") and rover("Kuhlia xenura"))
        self.assertFalse(rover("Planiliza haematocheilus") or rover("Perca fluviatilis"))

    def test_many_places_across_an_ocean_are_no_strays_for_them(self):
        places = {f"6{i:02d}": (-50 + i * 0.1, -10 + i * 0.1) for i in range(90)}
        places |= {f"1{i:02d}": (10 + i * 0.1, 5) for i in range(5)} | {"401": (100, 10)}
        away = strays({"a": places, "b": places}, {"a": "Perca aliena", "b": "Mugil alienus"})
        self.assertEqual(away["a"], "1! 4")
        self.assertEqual(away["b"], "4")


if __name__ == "__main__":
    unittest.main()
