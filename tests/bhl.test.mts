// 2026-12-14: links to the Biodiversity Heritage Library.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bhlNameUrl, speciesLinks } from "../src/frontend/explore.ts";

test("BHL name pages: genus, binomial, trinomial; not sp. or cf. names", () => {
  assert.equal(bhlNameUrl("Fundulus heteroclitus"), "https://www.biodiversitylibrary.org/name/Fundulus_heteroclitus");
  assert.equal(bhlNameUrl("Cobitis heteroclita"), "https://www.biodiversitylibrary.org/name/Cobitis_heteroclita");
  assert.equal(bhlNameUrl("Fundulus heteroclitus macrolepidotus"), "https://www.biodiversitylibrary.org/name/Fundulus_heteroclitus_macrolepidotus");
  assert.equal(bhlNameUrl("Aphyosemion"), "https://www.biodiversitylibrary.org/name/Aphyosemion");
  assert.equal(bhlNameUrl("Aphyosemion sp."), "");
  assert.equal(bhlNameUrl("Aphyosemion cf australe"), "");
  assert.equal(bhlNameUrl("Fundulus heteroclitus (Linnaeus, 1766)"), "");
  assert.equal(bhlNameUrl(""), "");
});

test("species links end with BHL, so short link lists keep their order", () => {
  const links = speciesLinks({ key: "4KSF6", name: "Poecilia reticulata", iucn: "LC" }, "col", "Actinopterygii");
  assert.equal(links[0].label, "Catalogue of Life");
  assert.equal(links[links.length - 1].label, "BHL");
});

test("the printable species report lists BHL pages with full links", async () => {
  const { fullReportHtml } = await import("../src/frontend/fullreport.ts");
  const base: any = { kind: "species", title: "T", subtitle: "", generated: "2026-12-14", release: "v1", doi: "", link: "", mapImage: "",
    mapCaption: "", metrics: [], scope: [], species: [], climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null,
    includeAppendix: false, sources: ["S"], notes: [],
    literature: [{ name: "Poecilia reticulata", url: "https://www.biodiversitylibrary.org/name/Poecilia_reticulata" }, { name: "Lebistes reticulatus", url: "https://www.biodiversitylibrary.org/name/Lebistes_reticulatus" }] };
  const html = fullReportHtml(base);
  assert.match(html, /<h2>Literature<\/h2>/);
  assert.match(html, /the name or its synonyms/);
  assert.match(html, /<a href="https:\/\/www.biodiversitylibrary.org\/name\/Lebistes_reticulatus">https:\/\/www.biodiversitylibrary.org\/name\/Lebistes_reticulatus<\/a>/);
  assert.doesNotMatch(fullReportHtml({ ...base, literature: [] }), /<h2>Literature<\/h2>/);
});
