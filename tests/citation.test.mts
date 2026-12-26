import { test } from "node:test";
import assert from "node:assert/strict";
import { csvSource, citationText, gbifCitation } from "../src/frontend/citation.ts";
import { fullReportHtml } from "../src/frontend/fullreport.ts";

const manifest = {
  current_version: "v0.14.0", generated_at: "2026-12-11T22:00:00Z", environment: { scalars: {} },
  provenance: {
    gbif_doi: "10.15468/dl.6bu5e6", gbif_download_created: "2026-12-11T21:15:23.961+00:00",
    citations: [{ citation: "GBIF.org (11 December 2026) GBIF Occurrence Download https://doi.org/10.15468/dl.6bu5e6", doi: "10.15468/dl.6bu5e6" }],
    taxonomy: { source: "Catalogue of Life 2026-10-16 XR", source_doi: "10.48580/dgzlf" },
  },
};

test("the citation names the map, release, link and every source", () => {
  const t = citationText(manifest, "Killifish (Cyprinodontiformes): worldwide", "https://basinmap.org/?dataset=default", "2026-12-12");
  const lines = t.split("\n");
  assert.equal(lines[0], "basinmap.org (2026). Killifish (Cyprinodontiformes): worldwide, release v0.14.0. https://basinmap.org/?dataset=default Accessed 2026-12-12.");
  assert.equal(lines[1], "Occurrence data: GBIF.org (11 December 2026) GBIF Occurrence Download https://doi.org/10.15468/dl.6bu5e6");
  assert.match(lines[2], /^River basins: Lehner, B\. & Grill, G\. \(2013\).*10\.1002\/hyp\.9740/);
  assert.match(lines[3], /^Basin environment: Linke, S\..*10\.1038\/s41597-019-0300-6/);
  assert.equal(lines[4], "Names: Catalogue of Life 2026-10-16 XR. https://doi.org/10.48580/dgzlf");
  assert.equal(lines.length, 5, "no coastline line without a coastline citation");
});

test("older manifests: GBIF citation from the DOI and date; no environment or names lines", () => {
  const old = { current_version: "v0.2.0", generated_at: "2026-11-21T00:00:00Z",
    provenance: { gbif_doi: "10.15468/dl.84n75r", gbif_download_created: "2026-11-20T10:00:00Z" } };
  assert.equal(gbifCitation(old), "GBIF.org (20 November 2026) GBIF Occurrence Download https://doi.org/10.15468/dl.84n75r");
  const t = citationText(old, "", "", "2026-12-12");
  assert.match(t, /^basinmap\.org \(2026\)\. Freshwater species by river basin, release v0\.2\.0\. Accessed 2026-12-12\./);
  assert.doesNotMatch(t, /Basin environment|Names:/);
  assert.equal(gbifCitation({}), "");
});

test("reports show the citation, escaped", () => {
  const base: any = { kind: "basin", title: "T", subtitle: "", generated: "2026-12-12", release: "v1", doi: "", link: "", mapImage: "",
    mapCaption: "", metrics: [], scope: [], species: [], climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null,
    includeAppendix: false, sources: ["S"], notes: [] };
  assert.doesNotMatch(fullReportHtml(base), /Cite this report as/);
  const html = fullReportHtml({ ...base, citation: "basinmap.org <x>\nline 2" });
  assert.match(html, /Cite this report as:<\/strong><\/p><pre class="cite">basinmap\.org &lt;x&gt;\nline 2<\/pre>/);
});

test("the lines under a table: settings, release, sources, each one line behind a #", () => {
  const t = csvSource({ current_version: "v9", generated_at: "2026-12-01", provenance: { gbif_doi: "10.15468/dl.x" } }, "Cichlids", "https://x/", "2026-12-26", ["basins used:\nNative", ""]);
  assert.ok(t.trim().split("\n").every((l) => l.startsWith("# ")));
  for (const need of ["Settings: basins used: Native", "release v9", "10.15468/dl.x", "Accessed 2026-12-26"]) assert.ok(t.includes(need), need);
});
