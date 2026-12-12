"""Stage 13: scheduled GBIF refresh planning."""
import datetime as dt
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import refresh_plan as rp  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
TODAY = dt.date(2027, 1, 3)


def live(version="v0.10.0", created="2026-12-03T10:00:00Z", key="0005008-261203113834103"):
    return {"current_version": version, "provenance": {"gbif_download_key": key, "gbif_download_created": created}}


class RefreshPlan(unittest.TestCase):
    def setUp(self) -> None:
        self.d = rp.load_config(ROOT / "data-pipeline" / "refresh.json")[0]

    def test_shipped_config(self) -> None:
        self.assertEqual(self.d["id"], "default")
        self.assertTrue((ROOT / "data-pipeline" / "queries" / self.d["query"]).is_file())
        self.assertEqual(self.d["taxon_key"], "335")

    def test_versions(self) -> None:
        self.assertEqual(rp.refresh_version("v0.10.0", TODAY), "v0.10.0-r20270103")
        self.assertEqual(rp.refresh_version("v0.10.0-r20261203", TODAY), "v0.10.0-r20270103")
        with self.assertRaises(ValueError):
            rp.refresh_version("0.10; rm -rf", TODAY)

    def test_decisions(self) -> None:
        p = rp.plan(self.d, live(), 510_000, 509_384, TODAY)
        self.assertFalse(p["rebuild"], p["reason"])
        self.assertIsNone(p["inputs"])
        p = rp.plan(self.d, live(), 515_000, 509_384, TODAY)
        self.assertTrue(p["rebuild"])
        self.assertIn("+1.10%", p["reason"])
        p = rp.plan(self.d, live(), 500_000, 509_384, TODAY)
        self.assertTrue(p["rebuild"], "a drop counts too")
        p = rp.plan(self.d, live(created="2026-09-01"), 509_400, 509_384, TODAY)
        self.assertTrue(p["rebuild"])
        self.assertIn("124 days old", p["reason"])
        p = rp.plan(self.d, live(), 509_400, None, TODAY)
        self.assertFalse(p["rebuild"], "unknown size falls back to the age rule")
        self.assertTrue(rp.plan(self.d, live(), 509_400, 509_384, TODAY, force=True)["rebuild"])

    def test_sharp_drop_is_flagged(self) -> None:
        """2026-12-11: a fall of max_drop_pct or more is flagged; the staging rebuild still goes ahead."""
        today = rp.dt.date(2027, 1, 2)
        d = rp.decide(500000, 440000, "2026-12-11", today, 0.5, 90)
        self.assertTrue(d["rebuild"])
        self.assertTrue(d["drop_warning"])
        self.assertFalse(rp.decide(500000, 460000, "2026-12-11", today, 0.5, 90)["drop_warning"], "8% is below 10%")
        self.assertFalse(rp.decide(500000, 600000, "2026-12-11", today, 0.5, 90)["drop_warning"], "growth is not a drop")
        self.assertTrue(rp.decide(500000, 480000, "2026-12-11", today, 0.5, 90, max_drop_pct=3)["drop_warning"])
        self.assertFalse(rp.decide(None, 480000, "2026-12-11", today, 0.5, 90)["drop_warning"], "unknown live size")
        line = rp.summary_line({"dataset": "default", "live_version": "v0.14.1", "version": "v0.14.1-r20270102",
                                "rebuild": True, "reason": "x", **d})
        self.assertIn("**Warning: GBIF now has 12.0% fewer records** (500,000 in the live release, 440,000 now)", line)
        plain = rp.summary_line({"dataset": "default", "live_version": "v0.14.1", "version": "v", "rebuild": False,
                                 "reason": "y", "drop_warning": False})
        self.assertNotIn("Warning", plain)

    def test_no_live_release_needs_force(self) -> None:
        self.assertFalse(rp.plan(self.d, None, 509_400, None, TODAY)["rebuild"])
        p = rp.plan(self.d, None, 509_400, None, TODAY, force=True)
        self.assertTrue(p["rebuild"])
        self.assertEqual(p["version"], "v0.0.0-r20270103")

    def test_build_inputs_are_staging_and_fresh(self) -> None:
        p = rp.plan(self.d, live(), 520_000, 509_384, TODAY)
        i = p["inputs"]
        self.assertEqual(i["target"], "staging")
        self.assertEqual(i["download_key"], "")
        self.assertEqual(i["version"], "v0.10.0-r20270103")
        self.assertEqual(i["col_release"], "2026-10-16")
        self.assertEqual(i["extra_levels"], "3 8")
        self.assertEqual(i["basinatlas"], "true")
        wf = (ROOT / ".github" / "workflows" / "build-release.yml").read_text()
        for name in i:
            self.assertIn(f"\n      {name}:\n", wf, f"Build data release has no input {name}")

    def test_bad_config_is_refused(self) -> None:
        bad = [{"id": "Default", "query": "x.json"}, {"id": "willamette", "query": "pilot_willamette.json"},
               {"id": "nosuch", "definition": True},
               {"id": "default", "query": "../x.json"}, {"id": "default", "query": "x.json", "extra_levels": "3;8"},
               {"id": "default", "query": "x.json", "taxon_key": "335", "col_release": "latest"}]
        for entry in bad:
            with tempfile.TemporaryDirectory() as tmp:
                p = Path(tmp) / "r.json"
                p.write_text(json.dumps({"datasets": [entry]}))
                with self.assertRaises(ValueError, msg=str(entry)):
                    rp.load_config(p)

    def test_definition_entries(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "r.json"
            p.write_text(json.dumps({"datasets": [{"id": "dendrobatidae", "definition": True, "col_release": "2026-10-16"}]}))
            d = rp.load_config(p)[0]
            self.assertEqual(d["query"], "_dataset_dendrobatidae.json")
            i = rp.plan(d, live(), 600_000, 509_384, TODAY)["inputs"]
            self.assertEqual((i["dataset"], i["target"], i["download_key"]), ("dendrobatidae", "staging", ""))
            self.assertNotIn("query", i)
            wf = (ROOT / ".github" / "workflows" / "build-release.yml").read_text()
            for name in i:
                self.assertIn(f"\n      {name}:\n", wf)

    def test_starter_groups_and_days(self) -> None:
        """Stage 16 part 4: every starter map is refreshed, each on its own day, with versions carrying its id."""
        ds = rp.load_config(ROOT / "data-pipeline" / "refresh.json")
        ids = [d["id"] for d in ds]
        self.assertEqual(ids, ["default", "dendrobatidae", "melanotaeniidae", "invasive-watch", "cichlidae"])
        days = [d["refresh_day"] for d in ds]
        self.assertEqual(len(set(days)), len(days), "two maps on one day would queue builds together")
        for d in ds[1:]:
            self.assertTrue(d["definition"])
            p = rp.plan(d, live(version=f"v0.1.0-{d['id']}"), 999_999, 1, TODAY)
            self.assertEqual(p["version"], f"v0.1.0-{d['id']}-r20270103")
            self.assertEqual(p["inputs"]["dataset"], d["id"])
        frog = ds[1]
        self.assertFalse(rp.plan(frog, None, 80_000, None, TODAY)["rebuild"], "a first build is made by hand")
        self.assertEqual(rp.plan(frog, None, 80_000, None, TODAY, force=True)["version"], "v0.1.0-dendrobatidae-r20270103")
        self.assertEqual(rp.plan(frog, live(version="v0.1.0-dendrobatidae-r20261207"), 1, 1, TODAY, force=True)["version"],
                         "v0.1.0-dendrobatidae-r20270103")
        self.assertEqual(rp.plan(frog, live(version="v0.2.0"), 1, 1, TODAY, force=True)["version"],
                         "v0.2.0-dendrobatidae-r20270103")

    def test_day_filter(self) -> None:
        import contextlib
        import io
        cfg = str(ROOT / "data-pipeline" / "refresh.json")

        def run(*extra):
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rp.main(["datasets", "--config", cfg, *extra])
            return out.getvalue().split()
        self.assertEqual(len(run()), 5)
        self.assertEqual(run("--day", "3"), ["default"])
        self.assertEqual(run("--day", "19"), ["cichlidae"])
        self.assertEqual(run("--day", "4"), [])
        self.assertEqual(run("--only", "cichlidae"), ["cichlidae"])
        with tempfile.TemporaryDirectory() as tmp:
            for bad in (0, 29, "3", True):
                p = Path(tmp) / "r.json"
                p.write_text(json.dumps({"datasets": [{"id": "default", "query": "x.json", "refresh_day": bad}]}))
                with self.assertRaises(ValueError, msg=str(bad)):
                    rp.load_config(p)

    def test_workflow_starts_one_build_per_run(self) -> None:
        for rel in (".github/workflows/scheduled-refresh.yml", "ops/github-workflows/scheduled-refresh.yml"):
            wf = (ROOT / rel).read_text()
            self.assertIn('cron: "41 10 * * *"', wf)
            self.assertIn('--day "$DAY"', wf)
            self.assertIn('[ -n "$started" ]', wf)

    def test_live_key_and_total(self) -> None:
        """Releases built before 2026-12-10 hold a species ID as gbif_download_key: use the URL, or the stored count."""
        bad = {"gbif_download_key": "3F7X8",
               "gbif_download_url": "https://api.gbif.org/v1/occurrence/download/request/0013285-261203113834103.zip"}
        self.assertEqual(rp.download_key(bad), "0013285-261203113834103")
        self.assertEqual(rp.download_key({"gbif_download_key": "0005008-261203113834103"}), "0005008-261203113834103")
        self.assertEqual(rp.download_key({}), "")
        self.assertEqual(rp.manifest_total({"provenance": {**bad, "gbif_total_records": 509507}}), 509507)
        self.assertEqual(rp.manifest_total(None), 0)
        p = rp.plan(self.d, {"current_version": "v0.13.0", "provenance": {**bad, "gbif_download_created": "2026-12-10"}}, 1, 1, TODAY)
        self.assertEqual(p["live_download_key"], "0013285-261203113834103")
        for rel in (".github/workflows/scheduled-refresh.yml", "ops/github-workflows/scheduled-refresh.yml"):
            self.assertIn("live-total --manifest /tmp/live.json", (ROOT / rel).read_text())

    def test_cli_plan(self) -> None:
        import contextlib
        import io
        with tempfile.TemporaryDirectory() as tmp:
            m = Path(tmp) / "live.json"
            m.write_text(json.dumps(live()))
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rp.main(["plan", "--config", str(ROOT / "data-pipeline" / "refresh.json"), "--dataset", "default",
                         "--live-manifest", str(m), "--live-total", "509384", "--new-count", "530000", "--today", "2027-01-03"])
            res = json.loads(out.getvalue())
            self.assertTrue(res["rebuild"])
            self.assertIn("building **v0.10.0-r20270103** on staging", res["summary"])
            self.assertEqual(rp.live_total("not-a-key"), 0)


if __name__ == "__main__":
    unittest.main()
