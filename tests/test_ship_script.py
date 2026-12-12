"""2026-12-11: scripts/ship.sh safety checks (workflow copies in step, no stray files), run with --check in a
throw-away git repository, and the committed workflow copies match."""
from __future__ import annotations

import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def sh(cwd: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(list(args), cwd=cwd, capture_output=True, text=True)


class TestShipChecks(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        r = self.repo = Path(self.tmp.name)
        (r / "scripts").mkdir()
        shutil.copy(ROOT / "scripts" / "ship.sh", r / "scripts" / "ship.sh")
        for d in ("ops/github-workflows", ".github/workflows", "src"):
            (r / d).mkdir(parents=True)
        for d in ("ops/github-workflows", ".github/workflows"):
            (r / d / "build.yml").write_text("name: build\n")
        (r / ".github/workflows/deploy.yml").write_text("name: deploy\n")  # only in .github: fine
        (r / "src/app.ts").write_text("x\n")
        for cmd in (["git", "init", "-q"], ["git", "-c", "user.email=t@t", "-c", "user.name=t", "add", "-A"],
                    ["git", "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init"]):
            sh(r, *cmd)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def check(self, *extra: str) -> subprocess.CompletedProcess:
        return sh(self.repo, "bash", "scripts/ship.sh", "--check", *extra)

    def test_clean(self) -> None:
        out = self.check()
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("nothing unexpected", out.stdout)

    def test_edited_copy_wins(self) -> None:
        (self.repo / "ops/github-workflows/build.yml").write_text("name: build v2\n")
        out = self.check()
        self.assertEqual(out.returncode, 0, out.stdout)
        self.assertEqual((self.repo / ".github/workflows/build.yml").read_text(), "name: build v2\n")
        (self.repo / ".github/workflows/build.yml").write_text("name: build v3\n")
        sh(self.repo, "git", "checkout", "--", "ops/github-workflows/build.yml")
        self.assertEqual(self.check().returncode, 0)
        self.assertEqual((self.repo / "ops/github-workflows/build.yml").read_text(), "name: build v3\n")

    def test_both_edited_stops(self) -> None:
        (self.repo / "ops/github-workflows/build.yml").write_text("a\n")
        (self.repo / ".github/workflows/build.yml").write_text("b\n")
        out = self.check()
        self.assertEqual(out.returncode, 1)
        self.assertIn("differ", out.stdout)

    def test_new_workflow_is_added(self) -> None:
        (self.repo / "ops/github-workflows/new.yml").write_text("name: new\n")
        self.assertEqual(self.check().returncode, 0)
        self.assertTrue((self.repo / ".github/workflows/new.yml").exists())

    def test_stray_files(self) -> None:
        (self.repo / "src/new.ts").write_text("ok\n")
        (self.repo / "NOTES.md").write_text("ok\n")
        (self.repo / "docs/images").mkdir(parents=True)
        (self.repo / "docs/images/hero.jpg").write_bytes(b"\xff\xd8 small image")
        self.assertEqual(self.check().returncode, 0, "new files in the usual places are fine")
        for name in (".s18d-test.zip", "scratch.txt", "src/.env.local", "tests_dump.sqlite", "src/api_secret.ts",
                     "src/app 2.ts", "src/notes copy.md", "src/x 12.py"):
            p = self.repo / name
            p.write_text("x\n")
            out = self.check()
            self.assertEqual(out.returncode, 1, name)
            self.assertIn(name, out.stdout)
            self.assertEqual(self.check("--all").returncode, 0, name)
            p.unlink()
        big = self.repo / "src/big.json"
        big.write_bytes(b"0" * (5 * 1024 * 1024 + 1))
        self.assertEqual(self.check().returncode, 1, "over 5 MB")

    def test_message_still_required(self) -> None:
        out = sh(self.repo, "bash", "scripts/ship.sh")
        self.assertEqual(out.returncode, 2)


class TestWorkflowCopies(unittest.TestCase):
    def test_copies_match(self) -> None:
        for ops in sorted((ROOT / "ops/github-workflows").glob("*.yml")):
            live = ROOT / ".github/workflows" / ops.name
            self.assertTrue(live.exists(), ops.name)
            self.assertEqual(ops.read_text(), live.read_text(), f"{ops.name}: run scripts/ship.sh --check to sync")


if __name__ == "__main__":
    unittest.main()
