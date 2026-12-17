import json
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
        doc = springs.fetch_usgs(log=lambda *_: None, getter_json=gj, getter_text=lambda u: csv_text, states=["12"],
                                 getter_wqp=lambda u: csv_text)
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

    def test_usgs_headers_plain_agent(self):
        # 2026-12-16: USGS refuses custom User-Agents; as USGS advised, its requests send the client's default one
        import os
        old = os.environ.pop("USGS_API_KEY", None)
        try:
            self.assertEqual(springs._usgs_headers(), {"User-Agent": None})
            os.environ["USGS_API_KEY"] = " k1 "
            self.assertEqual(springs._usgs_headers()["X-Api-Key"], "k1")
            seen = {}
            def op(req, timeout):
                seen.update(req.header_items())
                class R:
                    def __enter__(self): return self
                    def __exit__(self, *a): return False
                    def read(self): return b"{}"
                return R()
            springs._get("https://x/y", opener=op, headers=springs._usgs_headers())
            self.assertNotIn("User-agent", seen)  # urllib adds its own default when the request goes out
            self.assertEqual(seen.get("X-api-key"), "k1")
        finally:
            os.environ.pop("USGS_API_KEY", None)
            if old is not None:
                os.environ["USGS_API_KEY"] = old


    def test_state_lists(self):
        # 2026-12-16: Florida and Texas spring lists, any temperature
        fl = springs.parse_fl([
            {"OBJECTID": 1, "SPRING_NAME": "VOLUSIA BLUE SPRING", "COUNTY": "Volusia", "MAGNITUDE": "1",
             "LAT_DD": 28.9473, "LON_DD": -81.3394},
            {"OBJECTID": 2, "SPRING_NAME": "", "STATION_NAME": "JOHN'S SPRING", "COUNTY": "Leon", "MAGNITUDE": "Unknown",
             "LAT_DD": 30.4, "LON_DD": -84.3},
            {"OBJECTID": 3, "SPRING_NAME": "OFFSHORE", "LAT_DD": None, "LON_DD": -84.3}])
        self.assertEqual([r[3] for r in fl], ["Volusia Blue Spring", "John's Spring"])
        self.assertEqual(fl[0][2:7], ["fl", "Volusia Blue Spring", None, "fl:1", {"county": "Volusia", "magnitude": "1"}])
        self.assertIsNone(fl[1][6]["magnitude"])
        tx = springs.parse_tx([
            {"site_no": "08155500", "spring_nm": "Barton Springs", "dec_lat_va": 30.2635, "dec_long_va": -97.7714},
            {"site_no": "08155500", "spring_nm": "Barton Springs", "dec_lat_va": 30.2635, "dec_long_va": -97.7714},
            {"site_no": "08155395", "spring_nm": "Upper Barton Springs", "dec_lat_va": 30.2637, "dec_long_va": -97.7742}])
        self.assertEqual([r[5] for r in tx], ["tx:08155500", "tx:08155395"])  # one row per site
        # a state-list spring within 150 m of a NOAA or USGS spring is the same spring
        usgs = [[-97.7713, 30.2636, "usgs", "Barton Springs at Austin, TX", 21.9, "usgs:USGS-08155500", {}]]
        self.assertEqual([r[5] for r in springs.drop_near(tx, usgs)], ["tx:08155395"])
        doc = springs.build_doc([], [], {}, "2026-12-16", usgs, {"fl": fl, "tx": springs.drop_near(tx, usgs)})
        self.assertEqual([r[2] for r in doc["springs"]], ["usgs", "fl", "fl", "tx"])
        self.assertEqual({k: v["count"] for k, v in doc["sources"].items()}, {"noaa": 0, "usgs": 1, "fl": 2, "tx": 1, "osm": 0})
        self.assertNotIn("fl", springs.build_doc([], [], {}, "2026-12-16")["sources"])

    def test_arcgis_paging(self):
        pages = [{"features": [{"attributes": {"a": 1}}, {"attributes": {"a": 2}}], "exceededTransferLimit": True},
                 {"features": [{"attributes": {"a": 3}}]}]
        urls = []
        def get(u):
            urls.append(u)
            return pages[len(urls) - 1]
        rows = springs.arcgis_rows("https://x/query", "a,b", getter=get, distinct=True, page=2)
        self.assertEqual([r["a"] for r in rows], [1, 2, 3])
        self.assertIn("resultOffset=2", urls[1])
        self.assertIn("returnDistinctValues=true", urls[0])
        with self.assertRaises(RuntimeError):
            springs.arcgis_rows("https://x/query", "a", getter=lambda u: {"error": {"code": 400}})

    def test_build_keeps_previous_rows(self):
        # 2026-12-16: a download that failed keeps that source's rows (and date) from the published file
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            (d / "noaa.tab").write_text("", encoding="utf-8")
            (d / "fl.json").write_text(json.dumps([{"OBJECTID": 7, "SPRING_NAME": "SILVER GLEN SPRINGS", "COUNTY": "Marion",
                                                  "MAGNITUDE": "1", "LAT_DD": 29.2458, "LON_DD": -81.6431}]), encoding="utf-8")
            prev = {"schema": springs.SCHEMA, "generated": "2026-12-15",
                    "sources": {"osm": {"retrieved": "2026-12-15"}, "tx": {"retrieved": "2026-12-14"}},
                    "springs": [[1.0, 2.0, "osm", "A hot spring", 40.0, "osm:node/1"],
                                [-97.77, 30.26, "tx", "Barton Springs", None, "tx:08155500", {"site": "08155500"}]]}
            (d / "previous.json").write_text(json.dumps(prev), encoding="utf-8")
            springs.main(["build", "--noaa", str(d / "noaa.tab"), "--osm", str(d / "missing-osm.json"),
                          "--fl", str(d / "fl.json"), "--tx", str(d / "missing-tx.json"),
                          "--previous", str(d / "previous.json"), "--out", str(d / "out.json")])
            out = json.loads((d / "out.json").read_text(encoding="utf-8"))
            self.assertEqual(sorted(r[2] for r in out["springs"]), ["fl", "osm", "tx"])
            self.assertEqual(out["sources"]["osm"]["retrieved"], "2026-12-15")  # kept, with its own date
            self.assertEqual(out["sources"]["tx"]["retrieved"], "2026-12-14")
            self.assertNotEqual(out["sources"]["fl"]["retrieved"], "2026-12-15")  # fresh
            (d / "previous.json").write_text("", encoding="utf-8")  # an empty download keeps nothing, and does not fail
            springs.main(["build", "--noaa", str(d / "noaa.tab"), "--osm", str(d / "missing-osm.json"),
                          "--previous", str(d / "previous.json"), "--out", str(d / "out2.json")])
            self.assertEqual(json.loads((d / "out2.json").read_text(encoding="utf-8"))["springs"], [])

    def test_usgs_time_budget(self):
        # 2026-12-16: the USGS fetch stops starting requests once its time budget is used, and keeps what it has
        import inspect
        self.assertIn("budget_s", inspect.signature(springs.fetch_usgs).parameters)
        t = [0.0]
        def clock():
            t[0] += 400.0  # every check moves the clock on
            return t[0]
        orig = (springs.spring_locations, springs.temperature_series, springs.daily_values, springs.sample_temperatures)
        try:
            springs.spring_locations = lambda g, log: {f"USGS-{i}": {"lon": -97.0, "lat": 30.0, "name": f"S{i}"} for i in range(5)}
            springs.temperature_series = lambda sp, g, log: {k: "ts" for k in sp}
            springs.daily_values = lambda mid, g: [("2025-01-15", 21.0), ("2025-07-15", 22.0)]
            states_asked = []
            springs.sample_temperatures = lambda st, g, **kw: states_asked.append(st) or {}
            logs = []
            doc = springs.fetch_usgs(log=logs.append, states=["48", "12"], budget_s=2000, clock=clock)
        finally:
            springs.spring_locations, springs.temperature_series, springs.daily_values, springs.sample_temperatures = orig
        self.assertFalse(doc["complete"])
        self.assertTrue(0 < len(doc["sites"]) < 5)
        self.assertEqual(states_asked, [])
        self.assertTrue(any("time budget used" in m for m in logs))

    def test_usgs_carries_on_from_previous(self):
        # 2026-12-17: a run keeps the last run's springs and fetches the states it never reached first
        orig = (springs.spring_locations, springs.temperature_series, springs.daily_values, springs.sample_temperatures)
        try:
            springs.spring_locations = lambda g, log: {f"USGS-{i}": {"lon": -97.0, "lat": 30.0, "name": f"S{i}"} for i in range(3)}
            springs.temperature_series = lambda sp, g, log: {}
            asked = []
            springs.sample_temperatures = lambda st, g, **kw: asked.append(st) or {"USGS-2": [("2025-01-15", 12.0)]}
            prev = {"states": {"01": "2026-12-16", "02": "2026-12-10"},
                    "sites": [{"id": "USGS-0", "lon": -97.0, "lat": 30.0, "name": "S0", "how": "samples", "median": 15.0}]}
            doc = springs.fetch_usgs(log=lambda *_: None, states=["01", "02", "04"], previous=prev)
        finally:
            springs.spring_locations, springs.temperature_series, springs.daily_values, springs.sample_temperatures = orig
        self.assertEqual(asked, ["04", "02", "01"])  # never fetched, then oldest
        self.assertEqual({s["id"] for s in doc["sites"]}, {"USGS-0", "USGS-2"})
        self.assertTrue(doc["complete"])
        self.assertEqual(set(doc["states"]), {"01", "02", "04"})

    def test_wqp_stations_and_temperatures(self):
        # 2026-12-17: Water Quality Portal stations give listed springs a temperature, or show as their own springs
        st_csv = ("OrganizationIdentifier,OrganizationFormalName,MonitoringLocationIdentifier,MonitoringLocationName,LatitudeMeasure,LongitudeMeasure\n"
                  "21FLGW_WQX,Florida Dept. of Environmental Protection,21FLGW_WQX-1,FALMOUTH SPRING,30.36116,-83.13499\n"
                  "21FLBRA,FL DEP Bureau,21FLBRA-2,Wakulla Springs - 70m dwnstr of dock,30.2358,-84.3007\n"
                  "21FLBRA,FL DEP Bureau,21FLBRA-3,Wakulla Springs boil,30.2352,-84.3010\n")
        res_csv = ("MonitoringLocationIdentifier,ActivityStartDate,CharacteristicName,ResultMeasureValue,ResultMeasure/MeasureUnitCode\n"
                   "21FLGW_WQX-1,2010-01-10,\"Temperature, water\",21.0,deg C\n"
                   "21FLGW_WQX-1,2012-07-10,\"Temperature, water\",71.6,deg F\n"
                   "21FLBRA-2,2015-03-01,\"Temperature, water\",20.5,deg C\n"
                   "21FLBRA-3,2015-03-01,\"Temperature, water\",20.7,deg C\n"
                   "21FLBRA-3,2016-03-01,\"Temperature, water\",20.9,deg C\n")
        doc = springs.fetch_wqp(log=lambda *_: None, getter=lambda u: st_csv if "/Station/" in u else res_csv, states=["12"])
        self.assertTrue(doc["complete"])
        by = {s["id"]: s for s in doc["sites"]}
        self.assertEqual(by["21FLGW_WQX-1"]["median"], 21.5)  # 71.6 °F is 22 °C
        rows = springs.one_per_place(springs.wqp_rows(doc))
        self.assertEqual(sorted(r[5] for r in rows), ["wqp:21FLBRA-3", "wqp:21FLGW_WQX-1"])  # one per spring: most measured
        listed = [[-83.1352, 30.3613, "fl", "Falmouth Spring", None, "fl:1", {"county": "Suwannee"}],
                  [-82.0, 29.0, "fl", "Far Spring", None, "fl:2", {}]]
        left = springs.give_temperatures(listed, rows)
        self.assertEqual(listed[0][4], 21.5)
        self.assertEqual(listed[0][6]["t"]["org"], "Florida Dept. of Environmental Protection")
        self.assertEqual(listed[0][6]["county"], "Suwannee")
        self.assertIsNone(listed[1][4])
        self.assertEqual([r[5] for r in left], ["wqp:21FLBRA-3"])

    def test_usgs_failed_states_go_after_new_ones(self):
        # 2026-12-17: a state whose request failed is retried only after the states never tried
        orig = (springs.spring_locations, springs.temperature_series, springs.sample_temperatures)
        try:
            springs.spring_locations = lambda g, log: {}
            springs.temperature_series = lambda sp, g, log: {}
            asked = []
            def samples(st, g, **kw):
                asked.append(st)
                if st == "04":
                    raise TimeoutError("slow")
                return {}
            springs.sample_temperatures = samples
            prev = {"states": {"01": "2026-12-16"}, "failed": {"02": "2026-12-16"}}
            doc = springs.fetch_usgs(log=lambda *_: None, states=["01", "02", "04", "05"], previous=prev)
        finally:
            springs.spring_locations, springs.temperature_series, springs.sample_temperatures = orig
        self.assertEqual(asked, ["04", "05", "02", "01"])
        self.assertEqual(set(doc["failed"]), {"04"})
        self.assertFalse(doc["complete"])

    def test_usgs_samples_by_date_range_when_the_state_times_out(self):
        # 2026-12-17: a state with no answer in 3 minutes is asked for again in four date ranges
        urls = []
        csv_ = ("Location_Identifier,Activity_StartDate,Result_Measure,Result_MeasureUnit\n"
                "USGS-1,{d},20.0,deg C\n")
        def getter(u):
            urls.append(u)
            if "activityStartDate" not in u:
                raise TimeoutError("The read operation timed out")
            return csv_.format(d="1990-06-01" if "Lower=1980" in u else "2015-06-01")
        def wqp_down(u):
            raise TimeoutError("WQP down")
        got = springs.sample_temperatures("13", getter, log=lambda *_: None, wqp_getter=wqp_down)
        self.assertEqual(len(urls), 5)
        self.assertIn("activityStartDateUpper=1979-12-31", urls[1])
        self.assertNotIn("activityStartDateUpper", urls[4])
        self.assertEqual(len(got.get("USGS-1", [])), 4)

    def test_usgs_samples_from_the_water_quality_portal_first(self):
        # 2026-12-17: USGS field measurements come from the Water Quality Portal's NWIS copy; the samples service is not asked
        asked = []
        res = ("MonitoringLocationIdentifier,ActivityStartDate,CharacteristicName,ResultMeasureValue,ResultMeasure/MeasureUnitCode\n"
               "USGS-354512085123401,2001-07-01,\"Temperature, water\",14.5,deg C\n")
        got = springs.sample_temperatures("47", lambda u: asked.append(u) or "", log=lambda *_: None,
                                          wqp_getter=lambda u: asked.append(u) or res)
        self.assertEqual(list(got), ["USGS-354512085123401"])
        self.assertEqual(len(asked), 1)
        self.assertIn("providers=NWIS", asked[0])
        self.assertIn("statecode=US%3A47", asked[0])

if __name__ == "__main__":
    unittest.main()
