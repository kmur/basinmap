"""Scheduled GBIF refresh planning (data-pipeline/refresh_plan.py)."""
import datetime as dt
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import refresh_plan as rp  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TODAY = dt.date(2027, 4, 1)
CFG = rp.load_config()
PHILA = CFG["holds"][0]["dataset_key"]


def m(did, age, records=1000, version=None, base=""):
    return {"id": did, "version": version or ("v0.1.0" if did == "default" else f"v0.1.0-{did}"),
            "created": TODAY - dt.timedelta(days=age), "records": records, "base_id": base}


def choose(maps, runs=(), holds=(), count=1000, problems=(), **kw):
    return rp.choose(CFG, {"maps": maps, "problems": list(problems)}, list(runs), TODAY, list(holds), lambda _id: count, **kw)


def run(title, days_ago=0, status="completed"):
    return {"display_title": title, "status": status, "created_at": f"{TODAY - dt.timedelta(days=days_ago)}T10:00:00Z"}


class Choosing(unittest.TestCase):
    def test_shipped_limits(self) -> None:
        self.assertEqual(CFG["max_age_days"], 120)

    def test_young_maps_wait_whatever_gbif_counts(self) -> None:
        p = choose([m("shads", 30), m("default", 80)], count=5000)
        self.assertIsNone(p["inputs"])
        self.assertIn("default, 80 days old (limit 120)", p["summary"])
        self.assertEqual(p["errors"], [])

    def test_a_lone_map_is_built_before_its_limit(self) -> None:
        self.assertIsNone(choose([m("shads", 105)])["inputs"])
        self.assertEqual(choose([m("shads", 106)])["dataset"], "shads")

    def test_maps_due_together_start_early_oldest_first(self) -> None:
        maps = [m(f"m{i:02d}", 80) for i in range(30)] + [m("old", 81)]
        p = choose(maps)
        self.assertEqual(p["dataset"], "old")

    def test_every_map_stays_within_the_limit(self) -> None:
        """63 maps first built within 16 days, as on 2027-01-01: one a day at most, none past the slack."""
        maps = [{**m(f"m{i:02d}", 0), "created": dt.date(2026, 12, 11) + dt.timedelta(days=i // 4)} for i in range(63)]
        plan = rp.forecast(maps, CFG, dt.date(2027, 1, 1), 500)
        self.assertEqual(len({x["id"] for x in plan}), 63)
        self.assertEqual(len({x["day"] for x in plan}), len(plan))
        self.assertLessEqual(max(x["age"] for x in plan), CFG["max_age_days"] - CFG["slack_days"] + 1)
        self.assertGreaterEqual(min(x["age"] for x in plan), CFG["min_age_days"])

    def test_a_map_tried_lately_lets_the_next_go(self) -> None:
        maps = [m("shads", 115), m("gobies", 110)]
        runs = [run("shads v0.1.0-shads-r20270330 on base to staging", 2)]
        self.assertEqual(choose(maps, runs)["dataset"], "gobies")
        self.assertEqual(choose(maps, [run("shads v0.1.0-shads-r20270320 to staging", 12)])["dataset"], "shads")

    def test_waits_for_a_running_staging_build(self) -> None:
        maps = [m("shads", 115)]
        p = choose(maps, [run("gobies v0.2.0-gobies on base to staging", 0, "in_progress")])
        self.assertIsNone(p["inputs"])
        self.assertIn("not finished (gobies v0.2.0-gobies)", p["summary"])
        self.assertEqual(choose(maps, [run("gobies v0.2.0-gobies to production", 0, "queued")])["dataset"], "shads")

    def test_a_hold_stops_all_but_forced_builds(self) -> None:
        p = choose([m("shads", 115)], holds=["GBIF fault"])
        self.assertIsNone(p["inputs"])
        self.assertIn("nothing is built while a hold lasts", p["summary"])
        p = choose([m("shads", 3)], holds=["GBIF fault"], only="shads", force=True)
        self.assertEqual(p["inputs"]["force_refresh"], "true")
        with self.assertRaises(ValueError):
            choose([m("shads", 3)], force=True)

    def test_overdue_and_unreadable_maps_fail_the_run(self) -> None:
        p = choose([m("shads", 121)], holds=["GBIF fault"])
        self.assertIn("shads (121 days)", p["errors"][0])
        p = choose([m("shads", 110)], problems=["gobies: could not be read (x)"])
        self.assertEqual(p["dataset"], "shads", "the others go on")
        self.assertEqual(len(p["errors"]), 1)
        self.assertTrue(choose([])["errors"])

    def test_sharp_drop_is_flagged(self) -> None:
        self.assertIn("20.0% fewer records** (1,000 in the release on staging, 800 now)", choose([m("shads", 110)], count=800)["summary"])
        self.assertNotIn("Warning", choose([m("shads", 110)], count=950)["summary"])


class Inputs(unittest.TestCase):
    def test_versions(self) -> None:
        v = lambda did, version: rp.refresh_version(m(did, 1, version=version), TODAY)  # noqa: E731
        self.assertEqual(v("default", "v0.14.4"), "v0.14.4-r20270401")
        self.assertEqual(v("default", "v0.14.4-r20261203"), "v0.14.4-r20270401")
        self.assertEqual(v("shads", "v0.1.1-shads-r20261207"), "v0.1.1-shads-r20270401")
        self.assertEqual(v("shads", "v0.2.0"), "v0.2.0-shads-r20270401")
        with self.assertRaises(ValueError):
            v("default", "0.10; rm -rf")

    def test_staging_fresh_same_base_and_large_maps(self) -> None:
        i = choose([m("salmonidae", 110, base="hb-v1c-ha-v10-2")], count=6_934_928)["inputs"]
        self.assertEqual((i["target"], i["download_key"], i["base_id"], i["max_records"]), ("staging", "", "hb-v1c-ha-v10-2", "9000000"))
        self.assertNotIn("force_refresh", i)
        i = choose([m("default", 110)])["inputs"]
        self.assertNotIn("base_id", i)
        self.assertNotIn("max_records", i)
        i = choose([m("salmonidae", 1, base="b-1", records=7_000_000)], only="salmonidae", force=True)["inputs"]
        wf = (ROOT / ".github" / "workflows" / "build-release.yml").read_text()
        for name in i:
            self.assertIn(f"\n      {name}:\n", wf, f"Build data release has no input {name}")


class Holds(unittest.TestCase):
    def answer(self, total, named):
        return lambda path: {"count": total, "facets": [{"field": "SPECIES_KEY", "counts": [{"name": "1", "count": named}]}]}

    def test_hold_lifts_by_itself(self) -> None:
        self.assertIn("52 of 160,100", rp.active_holds(CFG, self.answer(160100, 52))[0])
        self.assertEqual(rp.active_holds(CFG, self.answer(160100, 90000)), [])
        self.assertTrue(rp.active_holds(CFG, self.answer(0, 0)), "an emptied dataset is no cure")

        def down(path):
            raise OSError("no answer")
        self.assertIn("could not be asked", rp.active_holds(CFG, down)[0])


class Gate(unittest.TestCase):
    def go(self, version, age=110, holds=(), forced=False):
        return rp.gate(CFG, version, "shads", forced, TODAY, lambda: {"maps": [m("shads", age)], "problems": []}, lambda: list(holds))["go"]

    def test_gate(self) -> None:
        self.assertTrue(self.go("v0.1.0-shads-r20270401"))
        self.assertFalse(self.go("v0.1.0-shads-r20270401", age=23), "an older schedule that follows the record count")
        self.assertFalse(self.go("v0.1.0-shads-r20270401", holds=["fault"]))
        self.assertTrue(self.go("v0.1.0-shads-r20270401", age=23, holds=["fault"], forced=True))
        self.assertTrue(self.go("v0.1.2-shads", age=1, holds=["fault"]), "builds by hand are not judged")


class Config(unittest.TestCase):
    def test_bad_config_is_refused(self) -> None:
        for change in ({"max_age_days": "120"}, {"min_age_days": 110}, {"build": {**CFG["build"], "col_release": "latest"}},
                       {"build": {**CFG["build"], "extra_levels": "3;8"}}, {"skip": {"Bad id": "x"}},
                       {"holds": [{"dataset_key": "x", "name": "n", "why": "w", "min_species_share": 0.2}]}):
            with tempfile.TemporaryDirectory() as tmp:
                p = Path(tmp) / "r.json"
                p.write_text(json.dumps({**CFG, **change}))
                with self.assertRaises(ValueError, msg=str(change)):
                    rp.load_config(p)

    def test_maps_come_from_stagings_menu(self) -> None:
        man = {"current_version": "v0.1.0-shads", "layers": {"base": {"id": "b-1"}},
               "provenance": {"gbif_download_created": "2026-12-24T14:25:00Z", "gbif_total_records": 5}}
        site = {"/releases/datasets.json": {"datasets": [{"id": i, "manifest_path": f"/{i}"} for i in ("shads", "gobies", "siluriformes-base")]},
                "/shads": man}
        s = rp.read_maps(CFG, get=lambda u: site[u[1:]], data="x")
        self.assertEqual([(x["id"], x["base_id"], x["records"]) for x in s["maps"]], [("shads", "b-1", 5)])
        self.assertEqual(len(s["problems"]), 1, "gobies cannot be read; the copy without a definition is left out")

    def test_workflows(self) -> None:
        for folder in (".github/workflows", "ops/github-workflows"):
            wf = (ROOT / folder / "scheduled-refresh.yml").read_text()
            self.assertIn('cron: "41 10 * * *"', wf)
            self.assertIn("--ref staging", wf)
            build = (ROOT / folder / "build-release.yml").read_text()
            self.assertIn("refresh_plan.py gate", build)
            self.assertIn("if: needs.gate.outputs.go == 'true'", build)


if __name__ == "__main__":
    unittest.main()
