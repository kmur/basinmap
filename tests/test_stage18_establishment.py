#!/usr/bin/env python3
"""Stage 18 part 4: the dev backend's establishmentMeans / rangeCheck validation (mirrors src/worker/index.ts)."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import backend_engine  # noqa: E402
import export_dwca  # noqa: E402

BASE = {"scientificName": "Poecilia reticulata", "eventDate": "2026-11-10", "decimalLatitude": 44.05, "decimalLongitude": -122.4}


class TestEstablishment(unittest.TestCase):
    def test_values(self) -> None:
        v = backend_engine.validate_observation_input({**BASE, "establishmentMeans": "introduced", "rangeCheck": "new_basin"}, None)
        self.assertEqual((v["establishmentMeans"], v["rangeCheck"]), ("introduced", "new_basin"))
        v = backend_engine.validate_observation_input(dict(BASE), None)
        self.assertEqual((v["establishmentMeans"], v["rangeCheck"]), (None, None))
        v = backend_engine.validate_observation_input({**BASE, "establishmentMeans": ""}, None)
        self.assertIsNone(v["establishmentMeans"])
        for body in ({**BASE, "establishmentMeans": "escaped"}, {**BASE, "rangeCheck": "x"}):
            with self.assertRaises(backend_engine.HttpError) as cm:
                backend_engine.validate_observation_input(body, None)
            self.assertEqual(cm.exception.status, 400)

    def test_same_sets_as_worker(self) -> None:
        worker = (Path(__file__).resolve().parents[1] / "src" / "worker" / "index.ts").read_text("utf-8")
        for v in backend_engine.ESTABLISHMENT_MEANS | backend_engine.RANGE_CHECKS:
            self.assertIn(f'"{v}"', worker)
        self.assertIn(("establishmentMeans", "http://rs.tdwg.org/dwc/terms/establishmentMeans"), export_dwca.OCCURRENCE_FIELDS)


if __name__ == "__main__":
    unittest.main()
