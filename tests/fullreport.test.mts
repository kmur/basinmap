// Stage 12d unit tests for src/frontend/fullreport.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { basisLabel, esc, fullReportHtml, parseReportLink, reportLink, reportSlug } from "../src/frontend/fullreport.ts";

function sample(over: any = {}): any {
  return {
    kind: "basin", title: "Río <Tuira>", subtitle: "Level 6 · 4,820 km²", generated: "2026-12-09", release: "v0.9.0",
    doi: "10.15468/dl.zrbh9v", link: "https://basinmap.org/?report=basin&level=06&basin=7060041230&shard=basins%2F7060041230.json",
    mapImage: "data:image/png;base64,AAAA", mapCaption: "Basin (orange outline)",
    metrics: [{ label: "Records", value: "12" }, { label: "Species", value: "10" }],
    scope: ["All GBIF records inside the basin."],
    species: [
      { name: "Oncorhynchus mykiss", family: "Salmonidae", iucn: "LC", count: 2, years: "2020–2022", linksHtml: '<a href="https://x">CoL</a>' },
      { name: "Actinemys marmorata", family: "Emydidae", iucn: "VU", count: 1, years: "", linksHtml: "" },
    ],
    climateHtml: "<svg></svg>", climateSource: "WorldClim v1.4",
    habitat: [{ label: "Forest cover", display: "83%", note: "GLC2000" }],
    context: [{ label: "Dominant surface material", display: "Carbonate sedimentary rocks", note: "" }],
    appendix: { basisOfRecord: { HUMAN_OBSERVATION: 8, PRESERVED_SPECIMEN: 4 }, datasets: [{ name: "iNaturalist", count: 9 }], recordsWithoutSpecies: 3, histogram: { "2019": 1, "2026": 4 } },
    includeAppendix: false,
    sources: ["GBIF.org occurrence download doi:10.15468/dl.zrbh9v"],
    notes: ["Records show where people recorded."],
    ...over,
  };
}

test("report document: sections, escaping, map and citation", () => {
  const html = fullReportHtml(sample());
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<title>Río &lt;Tuira&gt; · basinmap.org report<\/title>/);
  assert.ok(!html.includes("<Tuira>"), "titles are escaped");
  assert.match(html, /<img src="data:image\/png;base64,AAAA" alt="Basin \(orange outline\)"/);
  assert.match(html, /<h2>Species \(2\)<\/h2>/);
  assert.match(html, /<th class="num">Years<\/th>/);
  assert.match(html, /<span class="iucn iucn-VU">VU<\/span>/);
  assert.match(html, /<a href="https:\/\/x">CoL<\/a>/, "app-built links pass through");
  assert.match(html, /Climate through the year/);
  assert.match(html, /Habitat readings/);
  assert.match(html, /Carbonate sedimentary rocks/);
  assert.match(html, /doi:10.15468\/dl.zrbh9v/);
  assert.match(html, /id="fr-print"/);
  assert.match(html, /id="fr-png"/);
  assert.match(html, /@media print/);
  assert.match(html, /<div id="fr-appendix-body" style="display:none">/, "appendix hidden until ticked");
  assert.match(html, /Preserved specimen/);
  assert.match(html, /3 records were identified only above species rank/);
  const withAppendix = fullReportHtml(sample({ includeAppendix: true }));
  assert.match(withAppendix, /<div id="fr-appendix-body">/);
  assert.match(withAppendix, /id="fr-appendix" checked/);
});

test("country report and missing pieces", () => {
  const html = fullReportHtml(sample({ kind: "country", mapImage: "", climateHtml: "", habitat: [], context: [], appendix: null,
    species: [{ name: "Fundulus heteroclitus", family: "", iucn: "", count: 5, years: "", linksHtml: "" }] }));
  assert.match(html, /Country report/);
  assert.ok(!html.includes("<img"), "no map picture when capture failed");
  assert.ok(!html.includes("fr-png"));
  assert.ok(!html.includes("Climate through the year"));
  assert.ok(!html.includes("fr-appendix"));
  assert.ok(!html.includes("<th class=\"num\">Years</th>"), "no years column without years");
  assert.match(html, /iucn-NE/);
  assert.match(fullReportHtml(sample({ species: [] })), /No species-level records/);
});

test("helpers: escaping, labels, slugs", () => {
  assert.equal(esc(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  assert.equal(esc(null), "");
  assert.equal(basisLabel("PRESERVED_SPECIMEN"), "Preserved specimen");
  assert.equal(basisLabel("SOMETHING_NEW"), "something new");
  assert.equal(reportSlug("Río Tuira / Chucunaque", "2026-12-09"), "rio-tuira-chucunaque-2026-12-09");
  assert.equal(reportSlug("!!!", "2026-12-09"), "report-2026-12-09");
});

test("report links round-trip and reject anything odd", () => {
  const link = reportLink("https://basinmap.org/", { dataset: "", report: "basin", level: "08", basin: "7080012340", shard: "basins_l08/7060041230.json" });
  assert.equal(link, "https://basinmap.org/?report=basin&level=08&basin=7080012340&shard=basins_l08%2F7060041230.json");
  assert.deepEqual(parseReportLink(link.slice(link.indexOf("?"))), { kind: "basin", id: "7080012340", level: "08", shard: "basins_l08/7060041230.json" });
  assert.deepEqual(parseReportLink("?report=country&country=mx"), { kind: "country", id: "MX", level: "", shard: "" });
  assert.deepEqual(parseReportLink("?report=country&country=unknown"), { kind: "country", id: "unknown", level: "", shard: "" });
  assert.equal(parseReportLink(""), null);
  assert.equal(parseReportLink("?report=basin&basin=123&shard=basins/123.json"), null, "too-short id");
  assert.equal(parseReportLink("?report=basin&basin=7060041230&shard=../secrets/7060041230.json"), null, "no path tricks");
  assert.equal(parseReportLink("?report=basin&basin=7060041230&shard=https://evil.example/7060041230.json"), null);
  assert.equal(parseReportLink("?report=country&country=Mexico"), null);
  assert.equal(parseReportLink("?report=other"), null);
});

test("species page links (2026-12-11)", () => {
  assert.deepEqual(parseReportLink("?report=species&species=5000051"), { kind: "species", id: "5000051", level: "", shard: "" });
  assert.deepEqual(parseReportLink("?report=species&species=D559C"), { kind: "species", id: "D559C", level: "", shard: "" });
  assert.equal(parseReportLink("?report=species&species=%3Cx%3E"), null);
  assert.equal(parseReportLink("?report=species"), null);
});

test("species report: tables instead of the species list (2026-12-11)", () => {
  const html = fullReportHtml({
    kind: "species", title: "Aphyosemion australe", subtitle: "Nothobranchiidae", generated: "2026-12-11", release: "v0.14.0", doi: "10.15468/dl.x",
    link: "https://basinmap.org/?report=species&species=1", mapImage: "", mapCaption: "", metrics: [{ label: "Records", value: "40" }], scope: [],
    species: [], climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null, includeAppendix: false, sources: ["GBIF"], notes: [],
    tables: [{ title: "Basins with records (1)", columns: ["Basin", "HYBAS_ID", "Records"], rows: [["HydroBASINS 1 · Gabon <b>", "1060000010", "40"]], note: "Level 6" }],
  } as any);
  assert.match(html, /Species report/);
  assert.doesNotMatch(html, /<h2>Species \(/);
  assert.match(html, /<h2>Basins with records \(1\)<\/h2>/);
  assert.match(html, /HydroBASINS 1 · Gabon &lt;b&gt;/);
  assert.match(html, /<td class="num">40<\/td>/);
});

test("species names link to basinmap's species report; figures fit one printed page (2026-12-13)", () => {
  const html = fullReportHtml(sample({ species: [
    { name: "Poecilia reticulata", family: "Poeciliidae", iucn: "LC", count: 1, years: "2022–2022", linksHtml: "", url: "https://basinmap.org/?dataset=default&report=species&species=2350050" },
    { name: "No key", family: "", iucn: "NE", count: 1, years: "", linksHtml: "" },
  ] }));
  assert.match(html, /<a class="sp-link" href="https:\/\/basinmap.org\/\?dataset=default&amp;report=species&amp;species=2350050"><em>Poecilia reticulata<\/em><\/a>/);
  assert.match(html, /<td><em>No key<\/em>/, "no link without a key");
  assert.match(html, /figure img \{ width: auto; max-width: 100%; max-height: 205mm/);
});

test("species report: synonyms, photos with credits, range bars, linked basin rows, copy citation (2026-12-13)", () => {
  const html = fullReportHtml(sample({
    kind: "species", title: "Epiplatys singa", aka: "Also known as Panchax singa (synonyms in this map's taxonomy; their records are counted here).",
    species: [], citation: "basinmap.org (2026). Species report: Epiplatys singa.",
    photos: [{ src: "https://api.gbif.org/v1/image/cache/200x/x", link: "https://www.gbif.org/occurrence/1", credit: "A. Person", licence: "CC BY-NC 4.0", source: "iNaturalist" }],
    profileHtml: '<div class="prof-row">bar</div>', profileTitle: "Where it has been recorded: conditions (3 basins)",
    climateHtml: "<svg></svg>", climateTitle: "Climate through the year: median of its 3 basins",
    tables: [{ title: "Basins with records (2)", columns: ["Basin", "HYBAS_ID", "Records"], rows: [["Ogooué · Gabon", "1060020580", "7"], ["Basin 2", "2", "1"]],
      links: ["https://basinmap.org/?report=basin&basin=1060020580", undefined] }],
  }));
  assert.match(html, /<p class="aka">Also known as Panchax singa/);
  assert.match(html, /A\. Person · CC BY-NC 4\.0 · iNaturalist/);
  assert.match(html, /<h2>Where it has been recorded: conditions \(3 basins\)<\/h2><div class="prof-row">bar<\/div>/);
  assert.ok(!html.includes("<h2>Habitat readings</h2>"), "range bars replace the text readings");
  assert.match(html, /<a class="sp-link" href="https:\/\/basinmap.org\/\?report=basin&amp;basin=1060020580">Ogooué · Gabon<\/a>/);
  assert.match(html, /<td>Basin 2<\/td>/);
  assert.match(html, /id="fr-cite">Copy citation/);
  assert.ok(html.indexOf("conditions (3 basins)") < html.indexOf("Basins with records"), "conditions before the tables");
  assert.ok(html.indexOf("conditions (3 basins)") < html.indexOf("median of its 3 basins"), "conditions, then climate");
});

test("species report: ranked taxonomy table near the top (2026-12-13)", () => {
  const html = fullReportHtml(sample({ kind: "species", species: [], taxonomy: [
    { rank: "Order", name: "Cyprinodontiformes", note: "", italic: false },
    { rank: "Family", name: "Fundulidae", note: "42 species in this map", italic: false },
    { rank: "Genus", name: "Fundulus", note: "38 species in this map", italic: true },
    { rank: "Species", name: "Fundulus heteroclitus", note: "(Linnaeus, 1766)", italic: true }], taxonomySource: "Names: Catalogue of Life 2026-10-16 XR (CC BY 4.0)" }));
  assert.match(html, /<h2>Taxonomy<\/h2><table class="taxo-table">/);
  assert.match(html, /<th scope="row">Genus<\/th><td><em>Fundulus<\/em> <span class="muted">38 species in this map<\/span>/);
  assert.match(html, /Names: Catalogue of Life 2026-10-16 XR/);
  assert.ok(html.indexOf("Taxonomy") < html.indexOf('class="metrics"'), "above the figures");
  assert.ok(!fullReportHtml(sample({ taxonomy: [{ rank: "Species", name: "x", note: "", italic: true }] })).includes("<h2>Taxonomy"), "one row is not a lineage");
});
