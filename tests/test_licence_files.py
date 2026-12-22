"""2026-12-22: the licence and citation files agree with each other and with package.json."""
from __future__ import annotations

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def text(name: str) -> str:
    return (ROOT / name).read_text(encoding="utf-8")


class TestLicenceFiles(unittest.TestCase):
    def test_code_is_mit_everywhere(self) -> None:
        self.assertTrue(text("LICENSE").startswith("MIT License\n\nCopyright (c) "))
        self.assertEqual(json.loads(text("package.json"))["license"], "MIT")
        self.assertRegex(text("CITATION.cff"), r"(?m)^license: MIT$")

    def test_citation_names_the_copyright_holder(self) -> None:
        holder = re.search(r"Copyright \(c\) \d{4} (.+)", text("LICENSE")).group(1)
        cff = text("CITATION.cff")
        first = re.search(r"(?m)^authors:\n  - family-names: (.+)\n    given-names: (.+)$", cff)
        self.assertEqual(f"{first.group(2)} {first.group(1)}", holder)

    def test_the_plugin_keeps_its_own_licence(self) -> None:
        self.assertIn("GNU GENERAL PUBLIC LICENSE", text("integrations/wordpress/basinmap-embed/LICENSE"))
        self.assertIn("basinmap-embed", text("THIRD_PARTY_NOTICES.md"))


if __name__ == "__main__":
    unittest.main()
