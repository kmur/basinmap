"""Stage 13 part 3: record-level fields for filters (establishment, type status, collector, uncertainty, flags)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import ingest_gbif_download as ingest  # noqa: E402
from release_tiling import OCCURRENCE_POINT_FIELDS  # noqa: E402


def row(**over):
    base = {"decimalLatitude": "9.1", "decimalLongitude": "-79.5", "gbifID": "123", "scientificName": "Rivulus sp.",
            "taxonKey": "1", "speciesKey": "1", "species": "Rivulus sp.", "year": "2001", "basisOfRecord": "PRESERVED_SPECIMEN"}
    base.update(over)
    return base


class RecordFields(unittest.TestCase):
    def test_new_fields(self) -> None:
        r = ingest.normalize_row(row(establishmentMeans="Introduced", typeStatus="HOLOTYPE; PARATYPE",
                                     recordedBy="  J.  Smith |  A. Jones ", coordinateUncertaintyInMeters="250.4",
                                     issue="COORDINATE_ROUNDED;RECORDED_DATE_UNLIKELY;TAXON_MATCH_FUZZY"))
        self.assertEqual(r["establishmentMeans"], "introduced")
        self.assertEqual(r["typeStatus"], "HOLOTYPE")
        self.assertEqual(r["recordedBy"], "J. Smith | A. Jones")
        self.assertEqual(r["coordinateUncertaintyInMeters"], 250)
        self.assertEqual(r["issues"], "du,tf", "only the flags the map can hide, as short codes")

    def test_vocabulary_and_placeholders(self) -> None:
        self.assertEqual(ingest.normalize_row(row(establishmentMeans="Naturalized"))["establishmentMeans"], "naturalised")
        self.assertEqual(ingest.normalize_row(row(establishmentMeans="weird"))["establishmentMeans"], "")
        self.assertEqual(ingest.normalize_row(row(year="1800"))["issues"], "dp", "1800 is a common placeholder year")
        self.assertEqual(ingest.normalize_row(row())["issues"], "")
        self.assertIsNone(ingest.normalize_row(row(coordinateUncertaintyInMeters="0"))["coordinateUncertaintyInMeters"])
        self.assertIsNone(ingest.normalize_row(row(coordinateUncertaintyInMeters="abc"))["coordinateUncertaintyInMeters"])
        self.assertEqual(len(ingest.normalize_row(row(recordedBy="x" * 200))["recordedBy"]), 80)

    def test_fields_reach_the_tiles(self) -> None:
        for k in ("establishmentMeans", "typeStatus", "recordedBy", "coordinateUncertaintyInMeters", "issues"):
            self.assertIn(k, OCCURRENCE_POINT_FIELDS)


if __name__ == "__main__":
    unittest.main()
