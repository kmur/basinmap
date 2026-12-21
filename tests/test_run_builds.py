"""2026-12-12: scripts/run_builds.py runs builds one after another and stops at the first that fails."""
from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import run_builds as rb  # noqa: E402


def row(did, version, records):
    return {"dataset": did, "records": records, "problems": [], "inputs": {
        "version": version, "dataset": did, "taxonomy": "col", "extra_levels": "3 8", "download_key": "k",
        "target": "staging", "publish": "true"}}


class FakeGh:
    """Pretends to be GitHub: each dispatched build runs for two status checks, then ends as told."""

    def __init__(self, outcomes, busy=0):
        self.outcomes = dict(outcomes)
        self.runs = [{"databaseId": 1, "displayTitle": "old run", "status": "completed"}]
        self.views = {}
        self.dispatched = []
        self.busy = busy

    def __call__(self, args):
        if args[:2] == ["workflow", "run"]:
            f = dict(a.split("=", 1) for a in args[args.index("-f"):] if "=" in a)
            title = rb.run_title(f)
            self.dispatched.append((title, args[args.index("--ref") + 1]))
            rid = 100 + len(self.dispatched)
            self.runs.insert(0, {"databaseId": rid, "displayTitle": title, "status": "queued"})
            self.views[rid] = 0
            return ""
        if args[:2] == ["run", "list"]:
            if "status" in args[args.index("--json") + 1]:
                if self.busy:
                    self.busy -= 1
                    return json.dumps([{"databaseId": 9, "status": "in_progress", "displayTitle": "someone else's build"}])
                return json.dumps([r for r in self.runs if r["status"] != "completed"])
            return json.dumps(self.runs)
        if args[:2] == ["run", "view"]:
            rid = int(args[2])
            self.views[rid] += 1
            title = next(r["displayTitle"] for r in self.runs if r["databaseId"] == rid)
            if self.views[rid] < 3:
                return json.dumps({"status": "in_progress", "jobs": [{"steps": [{"name": "Build release", "status": "in_progress"}]}]})
            for r in self.runs:
                if r["databaseId"] == rid:
                    r["status"] = "completed"
            return json.dumps({"status": "completed", "conclusion": self.outcomes.get(title.split()[0], "success")})
        raise AssertionError(args)


class TestRunBuilds(unittest.TestCase):
    def setUp(self) -> None:
        self.rows = rb.order([row("default", "v0.14.2", 514749), row("dendrobatidae", "v0.1.2-dendrobatidae", 82905),
                              row("cichlidae", "v0.1.3-cichlidae", 453151)], None)
        self.said = []

    def go(self, fake):
        return rb.run_all(self.rows, run=fake, poll=0, wait=lambda s: None, say=self.said.append)

    def test_smallest_first_and_one_at_a_time(self) -> None:
        self.assertEqual([r["dataset"] for r in self.rows], ["dendrobatidae", "cichlidae", "default"])
        fake = FakeGh({})
        self.assertEqual(self.go(fake), 0)
        self.assertEqual(fake.dispatched, [("dendrobatidae v0.1.2-dendrobatidae to staging", "staging"),
                                           ("cichlidae v0.1.3-cichlidae to staging", "staging"),
                                           ("default v0.14.2 to staging", "staging")])
        self.assertIn("All 3 builds succeeded.", self.said[-1])

    def test_stops_at_a_failure(self) -> None:
        fake = FakeGh({"cichlidae": "failure"})
        self.assertEqual(self.go(fake), 1)
        self.assertEqual(len(fake.dispatched), 2, "killifish is not started after the cichlid build failed")
        self.assertIn("Not started: default", self.said[-1])

    def test_waits_for_builds_already_running(self) -> None:
        fake = FakeGh({}, busy=2)
        self.go(fake)
        self.assertTrue(any("already running" in s for s in self.said))
        self.assertEqual(len(fake.dispatched), 3)

    def test_explicit_order_and_titles(self) -> None:
        self.assertEqual([r["dataset"] for r in rb.order(self.rows, ["default", "cichlidae"])], ["default", "cichlidae"])
        self.assertEqual(rb.run_title({"dataset": "", "version": "v1", "target": "production", "publish": "true"}), "main map v1 to production")
        self.assertEqual(rb.dispatch_args({"version": "v1", "target": "production"})[:5], ["workflow", "run", "build-release.yml", "--ref", "main"])

    def test_new_maps_build_then_switch_live(self) -> None:
        rows = rb.new_map_rows(["siluriformes", "crayfish"])
        self.assertEqual([r["inputs"]["version"] for r in rows], ["v0.1.0-siluriformes", "v0.1.0-crayfish"])
        self.assertTrue(all(r["switch"] and r["inputs"]["download_key"] == "" for r in rows))
        fake = FakeGh({})
        said = []
        self.assertEqual(rb.run_all(rows, run=fake, poll=0, wait=lambda s: None, say=said.append), 0)
        self.assertEqual([t for t, _ in fake.dispatched], [
            "siluriformes v0.1.0-siluriformes to staging", "siluriformes v0.1.0-siluriformes to staging (not published)",
            "crayfish v0.1.0-crayfish to staging", "crayfish v0.1.0-crayfish to staging (not published)"])
        self.assertTrue(any("siluriformes live on staging: success" in s for s in said))
        with self.assertRaises(ValueError):
            rb.new_map_rows(["no-such-map"])

    def test_production_switches_maps_new_there(self) -> None:
        rows = [row("cichlidae", "v0.1.3-cichlidae", 1), row("siluriformes", "v0.1.0-siluriformes", 2), row("default", "v0.14.2", 3)]
        for r in rows:
            r["inputs"]["target"] = "production"
        rb.mark_new_on(rows, {"default", "cichlidae"})
        self.assertEqual([bool(r.get("switch")) for r in rows], [False, True, False])
        files = {"https://basinmap.org/api/config": {"public_data_url": "https://data.basinmap.org"},
                 "https://data.basinmap.org/releases/datasets.json": {"datasets": [{"id": "default"}, {"id": "cichlidae"}]}}
        self.assertEqual(rb.site_map_ids("https://basinmap.org", files.__getitem__), {"default", "cichlidae"})
        fake = FakeGh({})
        rb.run_all(rows[1:2], run=fake, poll=0, wait=lambda s: None, say=lambda s: None)
        self.assertEqual(fake.dispatched[1][1], "main", "production switches run from main")

    def test_production_leaves_out_maps_already_there(self) -> None:
        # 2026-12-13: production builds of maps basinmap.org already serves at that version failed (immutable releases)
        files = {"https://basinmap.org/api/config": {"public_data_url": "https://data.basinmap.org"},
                 "https://data.basinmap.org/releases/datasets.json": {"datasets": [
                     {"id": "default", "manifest_path": "/releases/default.json"}, {"id": "cichlidae", "manifest_path": "/releases/cichlidae.json"}]},
                 "https://data.basinmap.org/releases/default.json": {"current_version": "v0.14.2"},
                 "https://data.basinmap.org/releases/cichlidae.json": {"current_version": "v0.1.3-cichlidae"}}
        live = rb.site_versions("https://basinmap.org", files.__getitem__)
        self.assertEqual(live, {"default": "v0.14.2", "cichlidae": "v0.1.3-cichlidae"})
        rows = [row("default", "v0.14.2", 1), row("cichlidae", "v0.1.4-cichlidae", 2), row("siluriformes", "v0.1.0-siluriformes", 3)]
        said = []
        kept = rb.mark_new_on(rb.drop_already_there(rows, live, said.append), set(live))
        self.assertEqual([r["dataset"] for r in kept], ["cichlidae", "siluriformes"])
        self.assertEqual([bool(r.get("switch")) for r in kept], [False, True])
        self.assertTrue(any("default" in t and "already on basinmap.org" in t for t in said))

    def test_waits_for_another_queue_on_this_mac(self) -> None:
        self.assertEqual(rb.other_queues((10, 9), run_cmd=lambda a: "9\n10\n42\n"), [42])
        calls = iter([[42], [42], []])
        said = []
        rb.run_all(self.rows[:1], run=FakeGh({}), poll=0, wait=lambda s: None, say=said.append, queues=lambda: next(calls))
        self.assertIn("other staging build queue", said[0])

    def test_staging_and_production_queues_run_side_by_side(self) -> None:
        self.assertEqual(rb.queue_target("caffeinate -i python3 scripts/run_builds.py --rebuild"), "staging")
        self.assertEqual(rb.queue_target("python3 scripts/run_builds.py --new siluriformes,crayfish"), "staging")
        self.assertEqual(rb.queue_target("python3 scripts/run_builds.py --dataset default"), "production")
        ps = ("101 caffeinate -i python3 scripts/run_builds.py --new siluriformes\n"
              "102 python3 scripts/run_builds.py --new siluriformes\n"
              "201 caffeinate -i python3 scripts/run_builds.py\n"
              "202 python3 scripts/run_builds.py\n")
        self.assertEqual(rb.other_queues((201, 202), "production", run_cmd=lambda a: ps), [], "the staging queue does not hold up production")
        self.assertEqual(rb.other_queues((901,), "staging", run_cmd=lambda a: ps), [101, 102])
        self.assertEqual(rb.run_target("cichlidae v0.1.3-cichlidae to production"), "production")
        self.assertEqual(rb.run_target("switch cichlidae v0.1.3-cichlidae on staging"), "staging")
        self.assertEqual(rb.run_target("Switch live release"), "")

        def busy(args):
            return json.dumps([{"databaseId": 1, "status": "in_progress", "displayTitle": "siluriformes v0.1.0-siluriformes to staging"},
                               {"databaseId": 2, "status": "queued", "displayTitle": "Switch live release"}])
        self.assertEqual([r["databaseId"] for r in rb.active_builds(busy, "production")], [2, 2], "an unnamed run counts for both sites")
        self.assertEqual([r["databaseId"] for r in rb.active_builds(busy, "staging")], [1, 2, 1, 2])

    def test_own_caffeinate_is_not_another_queue(self) -> None:
        # What macOS showed on 2026-12-12: python 73541 started by zsh 500, its caffeinate 73542 a child of python.
        ps = "1 0\n500 400\n73541 500\n73542 73541\n80000 500\n80001 80000\n"
        own = rb.related_pids(73541, run_cmd=lambda a: ps)
        self.assertIn(73542, own)
        self.assertNotIn(80000, own, "a sibling queue started from the same shell is another queue")
        pg = ("73541 /usr/local/Python.app/Contents/MacOS/Python scripts/run_builds.py --new siluriformes\n"
              "73542 caffeinate -i python3 scripts/run_builds.py --new siluriformes\n")
        self.assertEqual(rb.other_queues(sorted(own), "staging", run_cmd=lambda a: pg), [])
        # and the case where caffeinate is the parent
        self.assertIn(10, rb.related_pids(11, run_cmd=lambda a: "1 0\n10 5\n11 10\n"))

    def test_switch_runs_are_named(self) -> None:
        want = "run-name: \"switch ${{ inputs.dataset || 'default' }} ${{ inputs.version }} on ${{ inputs.target }}\""
        for rel in ("ops/github-workflows/switch-release.yml", ".github/workflows/switch-release.yml"):
            self.assertIn(want, (ROOT / rel).read_text(), rel)

    def test_run_name_matches_the_workflow(self) -> None:
        wf = (ROOT / "ops" / "github-workflows" / "build-release.yml").read_text()
        # 2026-12-14: publish_as and base_id are blank in the runs run_builds.py starts, so its titles are unchanged
        self.assertIn('''run-name: "${{ inputs.publish_as || inputs.dataset || 'main map' }} ${{ inputs.version }}${{ inputs.base_id && ' on base' || '' }} to ${{ inputs.target }}${{ !inputs.publish && ' (not published)' || '' }}"''', wf)


if __name__ == "__main__":
    unittest.main()


class TestSharedBase(unittest.TestCase):
    """2026-12-14: new maps on a shared base, and their production copies keeping it."""

    def test_new_maps_on_a_base(self):
        rows = rb.new_map_rows(["catostomidae", "gasterosteidae"], base_id="hb-v1c-ha-v10-1")
        self.assertEqual([r["inputs"]["base_id"] for r in rows], ["hb-v1c-ha-v10-1"] * 2)
        self.assertEqual(rb.run_title(rows[0]["inputs"]), "catostomidae v0.1.0-catostomidae on base to staging")
        self.assertNotIn("base_id", rb.new_map_rows(["catostomidae"])[0]["inputs"])

    def test_new_version_for_a_widened_map(self):  # 2026-12-18: gouramis-snakeheads became the whole order
        rows = rb.new_map_rows(["gouramis-snakeheads", "tincidae"], base_id="hb-v1c-ha-v10-1", version="v0.2.0")
        self.assertEqual(rows[0]["inputs"]["version"], "v0.2.0-gouramis-snakeheads")
        self.assertEqual(rows[0]["title"], "Gouramis, snakeheads and leaffishes (Anabantiformes)")
        self.assertEqual(rb.new_map_rows(["tincidae"])[0]["inputs"]["version"], "v0.1.0-tincidae")
        with self.assertRaises(SystemExit):
            rb.main(["--new-version", "v0.2.0", "--dry-run"])
        with self.assertRaises(SystemExit):
            rb.main(["--new", "tincidae", "--new-version", "0.2", "--dry-run"])

    def test_production_keeps_the_base_of_the_staging_release(self):
        import production_plan as pp
        m = {"current_version": "v0.1.0-catostomidae", "layers": {"base": {"id": "hb-v1c-ha-v10-1"}},
             "provenance": {"gbif_download_key": "0016490-261203113834103", "hydrobasins": {"level": 6}}}
        i = pp.build_inputs("catostomidae", m)
        self.assertEqual((i["base_id"], i["basinatlas"], i["target"]), ("hb-v1c-ha-v10-1", "true", "production"))
        self.assertEqual(rb.run_title(i), "catostomidae v0.1.0-catostomidae on base to production")
        self.assertNotIn("base_id", pp.build_inputs("x", {**m, "layers": {}}))

    def test_base_needs_new(self):
        with self.assertRaises(SystemExit):
            rb.main(["--base", "hb-v1c-ha-v10-1", "--dry-run"])


class TestRerunAfterAStop(unittest.TestCase):
    """2026-12-14: running the same --new queue again skips what an earlier run finished."""

    def test_skip_built(self):
        rows = rb.new_map_rows(["catostomidae", "gasterosteidae", "esociformes"], base_id="hb-v1c-ha-v10-1")
        live = {"catostomidae": "v0.1.0-catostomidae"}
        out = rb.skip_built(rows, live, lambda v: v == "v0.1.0-gasterosteidae", say=lambda s: None)
        self.assertEqual([r["dataset"] for r in out], ["gasterosteidae", "esociformes"])
        self.assertTrue(out[0].get("skip_build"))
        self.assertFalse(out[1].get("skip_build"))

    def test_an_already_built_map_is_only_switched(self):
        calls = []

        def run(args):
            calls.append(args)
            if args[:2] == ["run", "list"]:
                dispatched = any(a[:2] == ["workflow", "run"] for a in calls)
                return json.dumps([{"databaseId": 5, "displayTitle": "switch gasterosteidae v0.1.0-gasterosteidae on staging", "status": "queued"}]) if dispatched else "[]"
            if args[:2] == ["run", "view"]:
                return json.dumps({"status": "completed", "conclusion": "success"})
            return ""
        rows = rb.new_map_rows(["gasterosteidae"])
        rows[0]["skip_build"] = True
        self.assertEqual(rb.run_all(rows, run=run, poll=0, wait=lambda s: None, say=lambda s: None), 0)
        started = [a for a in calls if a[:2] == ["workflow", "run"]]
        self.assertEqual([a[2] for a in started], ["switch-release.yml"], "no second build, only the switch")


class RebaseTest(unittest.TestCase):
    """2026-12-19: --rebuild --base moves maps already on a shared base; others keep building their own basins."""

    def test_rebase(self):
        rows = [{"dataset": "a", "inputs": {"base_id": "hb-v1c-ha-v10-1", "version": "v1"}},
                {"dataset": "b", "inputs": {"version": "v2"}}]
        out = rb.rebase_rows(rows, "hb-v1c-ha-v10-2")
        self.assertEqual(out[0]["inputs"]["base_id"], "hb-v1c-ha-v10-2")
        self.assertNotIn("base_id", out[1]["inputs"])
        self.assertEqual(rows[0]["inputs"]["base_id"], "hb-v1c-ha-v10-1")  # input left alone



class GhRetryTest(unittest.TestCase):
    """2026-12-20: passing network errors are retried; a dispatch only when it never reached GitHub."""

    class Out:
        def __init__(self, code, err=""):
            self.returncode, self.stderr, self.stdout = code, err, "ok" if code == 0 else ""

    def test_network_error_retried(self):
        outs = [self.Out(1, "error connecting to api.github.com"), self.Out(0)]
        self.assertEqual(rb.gh(["run", "list"], sleep=lambda s: None, runner=lambda *a, **k: outs.pop(0)), "ok")

    def test_dispatch_not_retried_after_a_timeout(self):
        outs = [self.Out(1, "net/http: request canceled (timeout)"), self.Out(0)]
        with self.assertRaises(RuntimeError):
            rb.gh(["workflow", "run", "x"], sleep=lambda s: None, runner=lambda *a, **k: outs.pop(0))

    def test_other_errors_stop(self):
        with self.assertRaises(RuntimeError):
            rb.gh(["run", "list"], sleep=lambda s: None, runner=lambda *a, **k: self.Out(1, "HTTP 404: Not Found"))
