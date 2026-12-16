import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import springs  # noqa: E402

TAB = "\n".join([
    "/* DATA DESCRIPTION:",
    "Citation:\tBerry et al.",
    "*/",
    "State\tLatitude\tLongitude\tName\tOrig val ([°F])\tTemp [°C]\tTemp descr\tID (P.P. 492)\tID (Circ. 790)\tID (NOAA)\tMap sheet\tMap sheet",
    "TX\t30.823\t-105.315\tINDIAN HOT SPRINGS\t117\t47\t\t1\t2\t77\tVan Horn\t",
    "TX\t29.805\t-102.376\tNA\t90\t32\t\t\t\t\t\t",
    "FL\t27.060\t-82.261\tWARM MINERAL SPRINGS (BIG SALT SPR)\t87\t30\t\t\t\t81\t\t",
    "XX\tbad\t-1\tBROKEN\t\t\t\t\t\t\t\t",
])

OSM = {"elements": [
    {"type": "node", "id": 1, "lat": 64.0, "lon": -21.0, "tags": {"natural": "hot_spring", "name": "Hveravellir", "temperature": "90 °C"}},
    {"type": "way", "id": 2, "center": {"lat": 36.1, "lon": 139.2}, "tags": {"natural": "hot_spring", "temperature": "104 °F"}},
    {"type": "node", "id": 3, "tags": {}},
]}


class Springs(unittest.TestCase):
    def test_noaa(self):
        rows = springs.parse_noaa(TAB)
        self.assertEqual(len(rows), 3)
        self.assertEqual(rows[0], [-105.315, 30.823, "noaa", "Indian Hot Springs, TX", 47.0, "noaa:77"])
        self.assertEqual(rows[1][3], "Unnamed spring, TX")
        self.assertEqual(rows[2][4], 30.0)

    def test_osm(self):
        rows = springs.parse_osm(OSM)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0][3:6], ["Hveravellir", 90.0, "osm:node/1"])
        self.assertEqual(rows[1][3], "Unnamed hot spring")
        self.assertEqual(rows[1][4], 40.0)

    def test_temperature(self):
        self.assertEqual(springs.osm_temperature("38,5"), 38.5)
        self.assertIsNone(springs.osm_temperature("warm"))
        self.assertIsNone(springs.osm_temperature("500"))

    def test_assign(self):
        sq = lambda x0, y0, hid: {"properties": {"hybas_id": hid}, "geometry": {"type": "Polygon", "coordinates": [[[x0, y0], [x0 + 10, y0], [x0 + 10, y0 + 10], [x0, y0 + 10], [x0, y0]]]}}
        regions = {"a": [sq(-110, 25, "1")], "b": [sq(-85, 25, "2")]}
        rows = springs.parse_noaa(TAB)
        got = springs.assign_basins(rows, {6: [Path("a"), Path("b")]}, loader=lambda p, l: regions[str(p)], log=lambda *_: None)
        self.assertEqual(got, {"06": {"1": [0, 1], "2": [2]}})
        doc = springs.build_doc(rows, [], got, "2026-12-15")
        self.assertEqual(doc["schema"], "basinmap-springs/1")
        self.assertEqual(doc["sources"]["noaa"]["count"], 3)

    def test_usgs(self):
        pages = {
            "loc": {"features": [
                {"id": "USGS-08155500", "properties": {"monitoring_location_name": "Barton Spgs at Austin, TX"}, "geometry": {"coordinates": [-97.77, 30.26]}},
                {"id": "USGS-1", "properties": {"monitoring_location_name": "Cold Spg"}, "geometry": {"coordinates": [-110, 40]}},
                {"id": "USGS-2", "properties": {"monitoring_location_name": "Blue Spg nr Orange City, FL"}, "geometry": {"coordinates": [-81.34, 28.94]}}],
                "links": []},
            "ts": {"features": [{"id": "ts1", "properties": {"monitoring_location_id": "USGS-08155500"}},
                                {"id": "ts9", "properties": {"monitoring_location_id": "USGS-river"}}], "links": []},
            "daily": {"features": [{"properties": {"time": "2020-01-15", "value": "20.5"}},
                                   {"properties": {"time": "2020-07-15", "value": "21.9"}},
                                   {"properties": {"time": "2021-01-15", "value": "20.7"}}], "links": []},
        }
        def gj(url):
            return pages["loc" if "monitoring-locations" in url else "ts" if "time-series" in url else "daily"]
        csv_text = "Location_Identifier,Activity_StartDate,Result_Measure,Result_MeasureUnit\n" \
                   "USGS-2,2019-02-01,72,deg F\nUSGS-2,2019-08-01,23,deg C\nUSGS-1,2019-08-01,9,deg C\nUSGS-08155500,2019-01-01,5,deg C\n"
        doc = springs.fetch_usgs(log=lambda *_: None, getter_json=gj, getter_text=lambda u: csv_text, states=["12"])
        by = {s["id"]: s for s in doc["sites"]}
        self.assertEqual(by["USGS-08155500"]["how"], "daily")  # the daily series wins over samples
        self.assertEqual(by["USGS-08155500"]["median"], 20.7)
        self.assertEqual(by["USGS-08155500"]["cold_month"], 1)
        self.assertEqual(by["USGS-2"]["how"], "samples")
        self.assertAlmostEqual(by["USGS-2"]["median"], 22.6, places=1)
        rows = springs.usgs_rows(doc)
        self.assertEqual(sorted(r[5] for r in rows), ["usgs:USGS-08155500", "usgs:USGS-1", "usgs:USGS-2"])  # 2026-12-16: cold springs too
        self.assertEqual(sorted(r[5] for r in springs.usgs_rows(doc, 18.0)), ["usgs:USGS-08155500", "usgs:USGS-2"])
        self.assertEqual(next(r for r in rows if r[5] == "usgs:USGS-08155500")[3], "Barton Springs at Austin, TX")
        built = springs.build_doc([], [], {}, "2026-12-15", rows)
        self.assertEqual(built["sources"]["usgs"]["count"], 3)
        self.assertNotIn("usgs", springs.build_doc([], [], {}, "2026-12-15")["sources"])

    def test_overpass_fallback(self):
        tried = []
        def get(url, data):
            tried.append(url)
            if "kumi" not in url:
                raise OSError(101, "Network is unreachable")
            return b'{"elements": []}'
        body = springs.fetch_overpass(get=get, urls=["https://a/api", "https://overpass.kumi.systems/api"], log=lambda *_: None)
        self.assertEqual(body, b'{"elements": []}')
        self.assertEqual(tried, ["https://a/api", "https://a/api", "https://overpass.kumi.systems/api"])


if __name__ == "__main__":
    unittest.main()
