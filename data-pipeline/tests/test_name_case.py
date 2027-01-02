"""The Python copy of namecase.ts writes names as the site does (species_lite.py)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import species_lite as S


class NameCase(unittest.TestCase):
    def test_places_and_titles(self):
        for said, shown in {"Guadaloupe Bass": "Guadalupe bass", "andean killfish": "Andean killifish", "Grand cayman limia": "Grand Cayman limia", "Red Texas Cichlid": "Red Texas cichlid",
                            "west texas shiner": "West Texas shiner", "Porcupine River Stingray": "Porcupine river stingray", "Almada Spined loach": "Almada spined loach", "False X-Ray Tetra": "False x-ray tetra"}.items():
            self.assertEqual(S.common_name([said], "Genus species"), shown)


if __name__ == "__main__":
    unittest.main()
