#!/usr/bin/env python3
"""Stage 19 part 3: the contributor archive's dataset description (EML) for GBIF registration.

The Worker (src/worker/publication.ts) and the dev exporter (scripts/export_dwca.py) must describe the dataset in the
same words and in the element order of EML 2.1.1 (GBIF profile 1.2): checked here by running both.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import unittest
import xml.dom.minidom
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import export_dwca  # noqa: E402

DATASET_ORDER = ["alternateIdentifier", "title", "creator", "metadataProvider", "pubDate", "language", "abstract",
                 "keywordSet", "keywordSet", "keywordSet", "intellectualRights", "distribution", "coverage", "purpose",
                 "maintenance", "contact", "methods"]
PARTY_ORDER = ["individualName", "organizationName", "positionName", "electronicMailAddress", "onlineUrl", "userId"]

NODE = """
import * as p from "./src/worker/publication.ts";
const eml = p.buildEmlXml("id1", "CC-BY 4.0", [-123, 43, -121, 46], "2026-01-01", "2026-12-01", "2026-12-11",
  { givenName: "Ada", surName: "Lovelace", email: "a@example.org", orcid: "https://orcid.org/0000-0002-1825-0097" },
  ["Salmonidae", "Cichlidae", "Salmonidae", ""]);
const bare = p.buildEmlXml("id2", "CC-BY 4.0", [0, 0, 1, 1], "2026-01-01", "2026-01-01", "2026-01-01");
console.log(JSON.stringify({ eml, bare, abstract: p.EML_ABSTRACT, purpose: p.EML_PURPOSE, steps: p.EML_METHOD_STEPS,
  qc: p.EML_QUALITY_CONTROL, maintenance: p.EML_MAINTENANCE }));
"""


def children(node):
    return [c.tagName for c in node.childNodes if c.nodeType == 1]


class EmlForGbif(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        out = subprocess.run(["node", "--input-type=module", "-e", NODE], cwd=ROOT, capture_output=True, text=True, check=True)
        cls.ts = json.loads(out.stdout)

    def test_same_words_in_both(self) -> None:
        self.assertEqual(self.ts["abstract"], export_dwca.EML_ABSTRACT)
        self.assertEqual(self.ts["purpose"], export_dwca.EML_PURPOSE)
        self.assertEqual(self.ts["steps"], export_dwca.EML_METHOD_STEPS)
        self.assertEqual(self.ts["qc"], export_dwca.EML_QUALITY_CONTROL)
        self.assertEqual(self.ts["maintenance"], export_dwca.EML_MAINTENANCE)

    def _check(self, text: str, families: int, orcid: bool) -> None:
        doc = xml.dom.minidom.parseString(text.encode())
        ds = doc.getElementsByTagName("dataset")[0]
        want = list(DATASET_ORDER)
        self.assertEqual(children(ds), want)
        for tag in ("creator", "metadataProvider", "contact"):
            party = children(doc.getElementsByTagName(tag)[0])
            want_party = [t for t in PARTY_ORDER if (orcid or t != "userId") and (orcid or t != "individualName")]
            self.assertEqual(party, want_party, tag)
        cov = children(doc.getElementsByTagName("coverage")[0])
        self.assertEqual(cov, ["geographicCoverage", "temporalCoverage"] + (["taxonomicCoverage"] if families else []))
        self.assertEqual(len(doc.getElementsByTagName("taxonomicClassification")), families)
        self.assertEqual(children(doc.getElementsByTagName("methods")[0]), ["methodStep"] * 4 + ["qualityControl"])
        self.assertEqual(doc.getElementsByTagName("maintenanceUpdateFrequency")[0].firstChild.data, "daily")
        kws = [k.firstChild.data for k in doc.getElementsByTagName("keyword")]
        self.assertEqual(kws[:2], ["Occurrence", "Observation"])
        if orcid:
            uid = doc.getElementsByTagName("userId")[0]
            self.assertEqual((uid.getAttribute("directory"), uid.firstChild.data), ("https://orcid.org/", "0000-0002-1825-0097"))

    def test_worker_eml(self) -> None:
        self._check(self.ts["eml"], families=2, orcid=True)
        self._check(self.ts["bare"], families=0, orcid=False)

    def test_python_eml(self) -> None:
        os.environ.update({"DATASET_CONTACT_GIVEN_NAME": "Ada", "DATASET_CONTACT_SURNAME": "Lovelace",
                           "DATASET_CONTACT_ORCID": "0000-0002-1825-0097"})
        try:
            text = export_dwca._build_eml_xml("id1", "CC-BY 4.0", [-123, 43, -121, 46], "2026-01-01", "2026-12-01",
                                              "2026-12-11", ["Salmonidae", "Cichlidae", "Salmonidae", None])
        finally:
            for k in ("DATASET_CONTACT_GIVEN_NAME", "DATASET_CONTACT_SURNAME", "DATASET_CONTACT_ORCID"):
                os.environ.pop(k, None)
        self._check(text, families=2, orcid=True)
        self._check(export_dwca._build_eml_xml("id2", "CC-BY 4.0", [0, 0, 1, 1], "2026-01-01", "2026-01-01", "2026-01-01"),
                    families=0, orcid=False)

    def test_occurrence_status_column(self) -> None:
        names = [c for c, _ in export_dwca.OCCURRENCE_FIELDS]
        self.assertEqual(names[2], "occurrenceStatus")
        self.assertIn('["occurrenceStatus", "http://rs.tdwg.org/dwc/terms/occurrenceStatus"]',
                      (ROOT / "src" / "worker" / "publication.ts").read_text())


if __name__ == "__main__":
    unittest.main()
