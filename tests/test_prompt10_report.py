#!/usr/bin/env python3
"""Stage 10: run the basin-level / report / country-browser / export unit tests (tests/report.test.mts)
and check the built bundle wires the report module and its UI into the app."""

from __future__ import annotations

import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import build_dist  # noqa: E402
from test_prompt5_auth_review import _node_supports_type_stripping  # noqa: E402


@unittest.skipUnless(_node_supports_type_stripping(), "Node >= 22.18 required to run the TypeScript tests")
class TestReportModule(unittest.TestCase):
    def test_report_unit_tests_pass(self) -> None:
        proc = subprocess.run(
            [shutil.which("node") or "node", "--test", "--test-reporter=tap", "--disable-warning=ExperimentalWarning",
             "tests/report.test.mts", "tests/climate.test.mts", "tests/relief.test.mts", "tests/fullreport.test.mts", "tests/compare.test.mts", "tests/exportview.test.mts", "tests/viewstate.test.mts", "tests/recordfilters.test.mts", "tests/establishment.test.mts", "tests/griis.test.mts", "tests/alertsview.test.mts", "tests/spread.test.mts", "tests/network.test.mts", "tests/risk.test.mts", "tests/cooccur.test.mts", "tests/profile.test.mts", "tests/crosssearch.test.mts", "tests/localities.test.mts", "tests/basinassign.test.mts", "tests/locexport.test.mts", "tests/dwca.test.mts", "tests/sensitive.test.mts", "tests/rangecheck.test.mts", "tests/embed.test.mts", "tests/featured.test.mts", "tests/tour.test.mts", "tests/dotcolor.test.mts", "tests/photos.test.mts", "tests/locsearch.test.mts", "tests/bagname.test.mts", "tests/collectors.test.mts", "tests/ichthyologists.test.mts", "tests/killinames.test.mts", "tests/sitepages.test.mts", "tests/confidence.test.mts", "tests/panels.test.mts", "tests/leftout.test.mts", "tests/ramps.test.mts", "tests/citation.test.mts", "tests/countrymulti.test.mts", "tests/overlays.test.mts", "tests/mappicker.test.mts", "tests/effort.test.mts", "tests/upstream.test.mts", "tests/specieslink.test.mts", "tests/farrecords.test.mts", "tests/photoviewer.test.mts", "tests/figuremap.test.mts", "tests/figuredetect.test.mts", "tests/figurepanel.test.mts", "tests/checklist.test.mts", "tests/papersites.test.mts", "tests/pageview.test.mts", "tests/basinmerge.test.mts", "tests/viewspecies.test.mts", "tests/huc8.test.mts", "tests/gbifrecords.test.mts", "tests/linkpreview.test.mts", "tests/demo.test.mts", "tests/stories.test.mts", "tests/citeformats.test.mts", "tests/sheet.test.mts", "tests/bhl.test.mts", "tests/speciesrefs.test.mts", "tests/basemerge.test.mts", "tests/fullscreen.test.mts", "tests/storyroute.test.mts", "tests/xlsx.test.mts", "tests/climatematch.test.mts", "tests/globalsearch.test.mts", "tests/pagesearch.test.mts", "tests/inatlink.test.mts", "tests/springs.test.mts", "tests/rivers.test.mts", "tests/lakes.test.mts", "tests/embedoverlay.test.mts", "tests/resolve.test.mts", "tests/feow.test.mts", "tests/layerpicker.test.mts", "tests/filterchips.test.mts", "tests/sparkbar.test.mts", "tests/jumplinks.test.mts", "tests/viewsnapshot.test.mts", "tests/imageexport.test.mts", "tests/basinnames.test.mts", "tests/visibletime.test.mts", "tests/riverlife.test.mts", "tests/americanspelling.test.mts"],
            cwd=ROOT_DIR, capture_output=True, text=True, timeout=300,
        )
        self.assertEqual(proc.returncode, 0, msg=proc.stdout[-4000:] + proc.stderr[-2000:])
        self.assertRegex(proc.stdout, r"(#|ℹ) fail 0")


class TestReportBundle(unittest.TestCase):
    def test_bundle_contains_report_and_stage10_ui(self) -> None:
        built = build_dist.build_dist()
        self.assertIn("report_js", built)
        app_js = built["app_js"].read_text(encoding="utf-8")
        self.assertIn('from "./report.js"', app_js)
        html = built["index"].read_text(encoding="utf-8")
        for element_id in ("select-basin-level", "hud-legend", "report-drawer", "report-body", "country-card",
                           "country-list", "btn-export", "export-modal", "export-form"):
            self.assertIn(f'id="{element_id}"', html, element_id)


if __name__ == "__main__":
    unittest.main()
