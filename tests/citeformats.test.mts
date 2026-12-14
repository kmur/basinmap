// 2026-12-14: BibTeX and RIS citations; Red List and origin bars.
import { test } from "node:test";
import assert from "node:assert/strict";
import { citationBibtex, citationRis } from "../src/frontend/citation.ts";
import { breakdownHtml, iucnParts, originParts } from "../src/frontend/breakdown.ts";

const manifest = {
  current_version: "v0.14.3", generated_at: "2026-12-14T05:53:49Z", environment: {},
  provenance: { gbif_doi: "10.15468/dl.6bu5e6", gbif_download_created: "2026-12-10T12:00:00Z",
    taxonomy: { source: "Catalogue of Life 2026-10-16 XR", source_doi: "10.48580/dgzlf" } },
};

test("BibTeX: the release, the GBIF download with its DOI, HydroBASINS, BasinATLAS and the names", () => {
  const b = citationBibtex(manifest, "Killifish & relatives", "https://basinmap.org/?v=1,2,3", "2026-12-14");
  assert.equal((b.match(/^@/gm) || []).length, 5);
  assert.match(b, /@misc\{basinmap2026v0143,/);
  assert.match(b, /title = \{\{Killifish \\& relatives, release v0.14.3\}\}/);
  assert.match(b, /author = \{\{GBIF.org\}\}/);
  assert.match(b, /doi = \{10.15468\/dl.6bu5e6\}/);
  assert.match(b, /pages = \{2171--2186\}/);
  assert.match(b, /urldate = \{2026-12-14\}/);
  assert.match(b, /and others\}/);
});

test("RIS: one record per source, DATA and JOUR, ending ER", () => {
  const r = citationRis(manifest, "Killifish", "https://basinmap.org/", "2026-12-14");
  assert.equal((r.match(/^TY  - /gm) || []).length, 5);
  assert.equal((r.match(/^ER  - /gm) || []).length, 5);
  assert.match(r, /TY  - JOUR\r\nAU  - Lehner, Bernhard/);
  assert.match(r, /DO  - 10.15468\/dl.6bu5e6/);
  assert.ok(!citationRis({ current_version: "v1" }, "", "", "2026-12-14").includes("GBIF"));
});

test("bars count species; nothing stated is its own part", () => {
  const items = [{ iucn: "EN", origin: "native" }, { iucn: "LC", origin: "" }, { iucn: "", origin: "introduced" }, { iucn: "XX", origin: "uncertain" }];
  assert.deepEqual(iucnParts(items).map((p) => [p.code, p.n]), [["EN", 1], ["LC", 1], ["NE", 2]]);
  assert.deepEqual(originParts(items).map((p) => [p.code, p.n]), [["native", 1], ["introduced", 1], ["none", 2]]);
  assert.equal(breakdownHtml([], String), "");
  assert.match(breakdownHtml(items, String), /does not mean native/);
});

test("the printable basin report shows the bars and the citation files (not printed)", async () => {
  const { fullReportHtml } = await import("../src/frontend/fullreport.ts");
  const base: any = { kind: "basin", title: "T", subtitle: "", generated: "2026-12-14", release: "v1", doi: "", link: "", mapImage: "",
    mapCaption: "", metrics: [], scope: [], climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null,
    includeAppendix: false, sources: ["S"], notes: [], citation: "c", citationFiles: 'Download: <a href="data:x" download="a.bib">BibTeX</a>',
    species: [{ name: "A b", family: "F", iucn: "EN", count: 3, years: "", linksHtml: "", origin: "introduced" }] };
  const html = fullReportHtml(base);
  assert.match(html, /class="breakdown"/);
  assert.match(html, /Stated introduced <strong>1<\/strong>/);
  assert.match(html, /<p class="meta no-print">Download: <a href="data:x"/);
  assert.match(html, /\.bd-bar\{/);
  assert.doesNotMatch(fullReportHtml({ ...base, species: [{ ...base.species[0], origin: undefined }] }), /class="breakdown"/);
});
