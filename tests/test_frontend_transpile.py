"""2026-12-12: the front end is built with TypeScript's own transpiler (scripts/transpile_frontend.mjs)."""
from __future__ import annotations

import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NODE = shutil.which("node")


@unittest.skipUnless(NODE and (ROOT / "node_modules" / "typescript").exists(), "needs Node and npm install")
class TestTranspileFrontend(unittest.TestCase):
    def run_on(self, files: dict) -> dict:
        with tempfile.TemporaryDirectory() as tmp:
            src, out = Path(tmp) / "src", Path(tmp) / "out"
            src.mkdir()
            for name, text in files.items():
                (src / name).write_text(text, encoding="utf-8")
            r = subprocess.run([NODE, str(ROOT / "scripts" / "transpile_frontend.mjs"), str(src), str(out)],
                               cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr)
            return {p.name: p.read_text(encoding="utf-8") for p in out.iterdir()}

    def test_syntax_the_old_stripper_could_not_take(self) -> None:
        out = self.run_on({
            "a.ts": "export interface P { x: number }\nexport type Cb = (p: P) => void;\nexport const twice = (n: number): number => n * 2;\n",
            "b.ts": (
                'import { twice, P, Cb } from "./a.ts";\n'
                'import { twice as t2 } from "./a.ts";\n'
                "class Box { constructor(public v: number) {} }\n"
                "export function run(cb: Cb, p: P | null): number {\n"
                "  const box = new Box(p!.x);\n"
                "  const re = /['\"]/g;\n"
                "  const m = null as Map<string, number> | null;\n"
                "  cb(p!);\n"
                "  return twice(box.v) + t2(m ? 1 : 0) + (re.test(\"'\") ? 1 : 0);\n"
                "}\n"
            ),
        })
        self.assertEqual(set(out), {"a.js", "b.js"})
        b = out["b.js"]
        self.assertIn('from "./a.js"', b)
        self.assertNotIn('"./a.ts"', b)
        self.assertNotIn("Cb", b.split("export function")[0])  # type-only names are dropped from the import
        self.assertIn("const m = null;", b)
        self.assertNotIn("p!", b)
        self.assertNotIn("interface", out["a.js"])
        with tempfile.TemporaryDirectory() as tmp:
            for name, text in out.items():
                (Path(tmp) / name.replace(".js", ".mjs")).write_text(text.replace('.js"', '.mjs"'), encoding="utf-8")
            r = subprocess.run([NODE, "--input-type=module", "-e",
                                f'import {{ run }} from "{tmp}/b.mjs"; let seen = 0; '
                                'console.log(run(() => { seen++; }, {x: 3}), seen);'], capture_output=True, text=True)
            self.assertEqual(r.stdout.strip(), "7 1", r.stderr)

    def test_reports_syntax_errors(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / "src"
            src.mkdir()
            (src / "bad.ts").write_text("export const x = ;\n", encoding="utf-8")
            r = subprocess.run([NODE, str(ROOT / "scripts" / "transpile_frontend.mjs"), str(src), str(Path(tmp) / "o")],
                               cwd=ROOT, capture_output=True, text=True)
            self.assertNotEqual(r.returncode, 0)
            self.assertIn("bad.ts:1", r.stderr)

    def test_build_dist_has_no_stripper_left(self) -> None:
        text = (ROOT / "scripts" / "build_dist.py").read_text(encoding="utf-8")
        self.assertIn("transpile_frontend.mjs", text)
        for gone in ("_strip_inline_ts", "_skip_regex", "known_types"):
            self.assertNotIn(gone, text)


if __name__ == "__main__":
    unittest.main()
