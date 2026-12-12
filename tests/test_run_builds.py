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

    def test_run_name_matches_the_workflow(self) -> None:
        wf = (ROOT / "ops" / "github-workflows" / "build-release.yml").read_text()
        self.assertIn('''run-name: "${{ inputs.dataset || 'main map' }} ${{ inputs.version }} to ${{ inputs.target }}${{ !inputs.publish && ' (not published)' || '' }}"''', wf)


if __name__ == "__main__":
    unittest.main()
