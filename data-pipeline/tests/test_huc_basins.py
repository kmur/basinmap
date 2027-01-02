"""huc_basins.py: the river basins of a small USGS watershed inside a large basin (2027-01-02, the Lower Guadalupe)."""
import json
import os
import sys

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, ".."))
from huc_basins import build  # noqa: E402


def test_small_parts_are_added_up_by_the_basin_that_holds_them():
    l08 = {"basins": {"801": [["12100204", 100]], "802": [["12100204", 50], ["12100303", 50]], "803": [["12100303", 100]]}}
    small = [("801", "75140011", 100.0), ("802", "75140012", 100.0), ("803", "75150011", 400.0)]
    large = [("601", "751400", 9000.0), ("602", "751500", 9000.0)]
    assert build(l08, small, large) == {"12100204": [["601", 100]], "12100303": [["602", 89], ["601", 11]]}


def test_the_file_holds_the_lower_guadalupe():
    with open(os.path.join(HERE, "..", "..", "src", "frontend", "data", "huc-basins.json"), encoding="utf-8") as f:
        units = json.load(f)["units"]
    assert units["12100204"] == [["7060048620", 100]]
    assert len(units) > 2390
    assert "20060000" not in units  # Oahu: no match, which the site says
