import { test } from "node:test";
import assert from "node:assert/strict";
import { alsoInHtml, mapsForSpecies, notCoveredHtml, parseSpeciesKeys, planMultiSpeciesLink, planSpeciesLink, speciesLinkKey, nameOnlyLink, withResolvedName, genusOnlyLink } from "../src/frontend/specieslink.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const index = {
  schema: "basinmap-species-maps/1",
  maps: [{ id: "gouramis-snakeheads", title: "Gouramis" }, { id: "invasive-watch", title: "Watch list" }, { id: "retired", title: "Old" }],
  species: { CHA1: ["Channa argus", [[0, 212], [1, 40]]], OLD1: ["Old fish", [[2, 5]]], W1: ["Carp", [[1, 9000], [2, 9999]]] },
};
const live = ["default", "gouramis-snakeheads", "invasive-watch"];

test("which addresses ask for a map-less species page", () => {
  assert.deepEqual(speciesLinkKey("?report=species&species=CHA1"), { key: "CHA1", search: "" });
  assert.deepEqual(speciesLinkKey("?species=CHA1&v=1,2,3"), { key: "CHA1", search: "?species=CHA1&v=1%2C2%2C3&report=species" });
  assert.deepEqual(speciesLinkKey("?dataset=cichlidae&report=species&species=X"), { key: "", search: "" }, "a named map wins");
  assert.deepEqual(speciesLinkKey("?dataset=cichlidae&species=X1"), { key: "", search: "?dataset=cichlidae&species=X1&report=species" }, "as the river page links");
  assert.deepEqual(speciesLinkKey("?dataset=cichlidae&species=A,B"), { key: "", search: "" }, "several species: another road");
  assert.deepEqual(speciesLinkKey("?report=basin&species=X"), { key: "", search: "" });
  assert.deepEqual(speciesLinkKey("?species=<script>"), { key: "", search: "" });
  assert.deepEqual(speciesLinkKey(""), { key: "", search: "" });
});

test("several maps: most records first; retired maps ignored", () => {
  assert.deepEqual(mapsForSpecies(index, "CHA1", live).map((m) => m.id), ["gouramis-snakeheads", "invasive-watch"]);
  assert.deepEqual(mapsForSpecies(index, "W1", live), [{ id: "invasive-watch", title: "Watch list", records: 9000 }]);
  const p = planSpeciesLink("?report=species&species=CHA1", index, live);
  assert.equal(p.datasetId, "gouramis-snakeheads");
  assert.equal(p.name, "Channa argus");
  assert.equal(p.missing, false);
  const also = alsoInHtml(p.maps, "gouramis-snakeheads", (id) => `?dataset=${id}&report=species&species=CHA1`, esc);
  assert.match(also, /Also in: <a href="\?dataset=invasive-watch&amp;report=species&amp;species=CHA1">Watch list<\/a> <span class="muted">\(40 records\)/);
  assert.equal(alsoInHtml(p.maps.slice(0, 1), "gouramis-snakeheads", (id) => id, esc), "");
});

test("not in any live map, and no index", () => {
  const p = planSpeciesLink("?species=OLD1", index, live);
  assert.equal(p.missing, true);
  assert.equal(p.datasetId, "");
  assert.equal(p.name, "Old fish");
  assert.equal(planSpeciesLink("?species=NOPE", index, live).missing, true);
  const none = planSpeciesLink("?species=NOPE", null, live);
  assert.equal(none.missing, false, "no index: behave as before");
  assert.equal(none.search, "?species=NOPE&report=species");
  const html = notCoveredHtml("NOPE", "Thunnus <thynnus>", esc);
  assert.match(html, /Thunnus &lt;thynnus&gt;<\/em> is not in any basinmap.org map yet/);
  assert.match(html, /catalogueoflife.org\/data\/taxon\/NOPE/);
  assert.match(html, /gbif.org\/species\/search\?q=Thunnus%20%3Cthynnus%3E/);
  assert.match(notCoveredHtml("K1", "", esc), /Species <code>K1<\/code>/);
});

test("multi-species link: parseSpeciesKeys and planMultiSpeciesLink", () => {
  assert.deepEqual(parseSpeciesKeys("FL4M, D559C,FL4M,bad key,33HRJ"), ["FL4M", "D559C", "33HRJ"]);
  assert.equal(parseSpeciesKeys(Array.from({ length: 250 }, (_, i) => `K${i}`).join(",")).length, 200, "2026-12-13: up to 200");

  const multiIdx = {
    schema: "basinmap-species-maps/1",
    maps: [
      { id: "default", title: "Killifish" },
      { id: "cichlidae", title: "Cichlids" },
      { id: "invasive-watch", title: "Watch list" },
    ],
    species: {
      FL4M: ["Aphyosemion australe", [[0, 38]]],
      D559C: ["Apricaphanius iberus", [[0, 1214]]],
      ORENIL: ["Oreochromis niloticus", [[1, 8000], [2, 8000]]],
    },
  };
  const plan = planMultiSpeciesLink("?species=FL4M,D559C,ORENIL", multiIdx, ["default", "cichlidae", "invasive-watch"]);
  assert.equal(plan.datasetId, "default");
  assert.deepEqual(plan.keys, ["FL4M", "D559C", "ORENIL"]);

  const named = planMultiSpeciesLink("?dataset=cichlidae&species=FL4M,D559C", multiIdx, ["default", "cichlidae"]);
  assert.equal(named.datasetId, "", "named dataset wins");
  assert.equal(planMultiSpeciesLink("?report=species&species=FL4M,D559C", multiIdx, ["default"]).keys.length, 0);
  assert.equal(planMultiSpeciesLink("?species=FL4M", multiIdx, ["default"]).keys.length, 0);
});

test("map-less genus and family links pick the map with most of them; lat/lon links (2026-12-13)", async () => {
  const S = await import("../src/frontend/specieslink.ts");
  const index = { maps: [{ id: "default", title: "Killifish" }, { id: "cichlidae", title: "Cichlids" }, { id: "old", title: "Retired" }],
    species: {
      a: ["Apistogramma agassizii", [[1, 50, 3]], { family: "Cichlidae" }],
      b: ["Apistogramma borellii", [[1, 20, 2], [0, 1, 1]], { family: "Cichlidae" }],
      c: ["Aphyosemion australe", [[0, 300, 9]], { family: "Nothobranchiidae" }],
      d: ["Apistogramma x", [[2, 999, 1]], {}],
    } };
  const live = ["default", "cichlidae"];
  assert.equal(S.planTaxonLink("?taxon=genus:Apistogramma", index, live).datasetId, "cichlidae");
  assert.equal(S.planTaxonLink("?taxon=family:cichlidae", index, live).datasetId, "cichlidae", "case-insensitive");
  assert.equal(S.planTaxonLink("?taxon=family:Nothobranchiidae", index, live).datasetId, "default");
  assert.equal(S.planTaxonLink("?taxon=genus:Apistogramma&dataset=default", index, live).datasetId, "", "a named map wins");
  assert.equal(S.planTaxonLink("?taxon=species:Apistogramma agassizii", index, live).datasetId, "");
  assert.equal(S.planTaxonLink("?taxon=genus:Nope", index, live).datasetId, "");
  assert.deepEqual(S.pointFromLink("?lat=44.6&lon=-122.6"), { lat: 44.6, lon: -122.6 });
  assert.deepEqual(S.pointFromLink("?lat=-7&lng=39"), { lat: -7, lon: 39 });
  assert.equal(S.pointFromLink("?lat=95&lon=0"), null);
  assert.equal(S.pointFromLink("?lat=&lon=3"), null);
  assert.equal(S.pointFromLink("?lon=3"), null);
});

test("species lists after #, species on other maps, and list links (2026-12-13)", async () => {
  const S = await import("../src/frontend/specieslink.ts");
  assert.deepEqual(S.hashSpeciesSearch("", "#species=A1,B2"), { search: "?species=A1,B2", hash: "" });
  assert.deepEqual(S.hashSpeciesSearch("?dataset=x", "#species=A1,B2&z=1"), { search: "?dataset=x&species=A1,B2", hash: "#z=1" });
  assert.equal(S.hashSpeciesSearch("?species=Q1,Q2", "#species=A1"), null, "the query wins");
  assert.equal(S.hashSpeciesSearch("", "#tour"), null);
  const many = Array.from({ length: 250 }, (_, i) => `K${i}`).join(",");
  assert.equal(S.parseSpeciesKeys(many).length, 200);
  const index = { maps: [{ id: "default", title: "Killifish" }, { id: "cichlidae", title: "Cichlids" }, { id: "invasive-watch", title: "Invasive watch list" }],
    species: { a: ["A", [[0, 9, 1]]], b: ["B", [[1, 50, 1], [0, 2, 1]]], c: ["C", [[1, 5, 1]]], d: ["D", [[2, 7, 1]]], e: ["E", [[0, 1, 1]]] } };
  const r = S.speciesElsewhere(index, ["b", "c", "d", "x"], ["default", "cichlidae", "invasive-watch"], "default");
  assert.deepEqual(r.maps.map((m: any) => [m.id, m.keys]), [["cichlidae", ["b", "c"]], ["invasive-watch", ["d"]]]);
  assert.deepEqual(r.none, ["x"]);
  assert.equal(S.speciesListLink("/", "cichlidae", ["b", "c"]), "/?dataset=cichlidae&species=b,c");
  assert.match(S.speciesListLink("/", "cichlidae", Array.from({ length: 41 }, (_, i) => `k${i}`)), /^\/\?dataset=cichlidae#species=k0,/);
});

test("links by name alone", () => {
  assert.equal(nameOnlyLink("?taxon=Lucania%20goodei&embed=1"), "Lucania goodei");
  assert.equal(nameOnlyLink("?taxon=species:Lucania%20goodei"), "Lucania goodei");
  assert.equal(nameOnlyLink("?dataset=default&taxon=species:Lucania%20goodei"), "");
  assert.equal(nameOnlyLink("?dataset=default&taxon=Lucania%20goodei"), "Lucania goodei"); // no kind: still tidied
  assert.equal(nameOnlyLink("?taxon=genus:Lucania"), "");
  assert.equal(nameOnlyLink("?taxon=Lucania"), "");
  assert.equal(withResolvedName("?taxon=Chriopeops%20goodei&embed=1", "default", "Lucania goodei"),
    "?taxon=species:Lucania+goodei&embed=1&dataset=default");
});

test("a genus by name alone", () => {
  assert.equal(genusOnlyLink("?taxon=Aphyosemion&embed=1"), "Aphyosemion");
  assert.equal(genusOnlyLink("?taxon=genus:Aphyosemion"), "");
  assert.equal(genusOnlyLink("?taxon=aphyosemion"), "");
  assert.equal(genusOnlyLink("?taxon=Lucania%20goodei"), "");
});

test("species keys and genera of any link (audit of 2026-12-31)", async () => {
  const S = await import("../src/frontend/specieslink.ts");
  assert.deepEqual(S.badSpeciesKeys("FL4M,UNKNOWN_TEST,percidae:3BL2Q,,<b>"), ["UNKNOWN_TEST", "<b>"]);
  assert.deepEqual(S.badSpeciesKeys(null), []);
  const idx = { maps: [{ id: "default", title: "Killifish" }, { id: "percidae", title: "Perches" }, { id: "sculpins", title: "Sculpins" }, { id: "invasive-watch", title: "Watch" }],
    species: { FL4M: ["Aphyosemion australe", [[0, 38, 3]]], "3BL2Q": ["Etheostoma x", [[1, 10, 1]]], BOTH: ["Fundulus y", [[1, 90, 1], [0, 2, 1]]], W: ["Carp z", [[3, 9, 1]]],
      C1: ["Cottus gobio", [[2, 900, 9]]], C2: ["Cottus cognatus", [[2, 90, 9]]] } };
  const live = ["default", "percidae", "sculpins", "invasive-watch"];
  // a map's list without the family still answers for it
  assert.equal(S.planTaxonLink("?taxon=family:Cottidae", idx, live).datasetId, "sculpins");
  assert.equal(S.homeMapOf(idx, "3BL2Q"), "percidae");
  assert.equal(S.homeMapOf(idx, "BOTH"), "default", "a key alone meant the killifish map, and still does where that has it");
  assert.equal(S.homeMapOf(idx, "W"), "invasive-watch", "where no other map has it");
  assert.equal(S.homeMapOf(null, "W"), "");
  assert.deepEqual(S.linkedOn(idx, ["FL4M", "3BL2Q", "C1"], "percidae"), ["3BL2Q"]);
  // in an embed the map with the species, not its report
  assert.equal(S.embedSpeciesSearch("?species=FL4M&embed=1", idx, live), "?embed=1&dataset=default&taxon=species:Aphyosemion+australe");
  assert.equal(S.embedSpeciesSearch("?species=FL4M&embed=1&report=species", idx, live), "");
  assert.equal(S.embedSpeciesSearch("?species=FL4M", idx, live), "");
  assert.equal(S.embedSpeciesSearch("?species=NOPE&embed=1", idx, live), "");
});

import { speciesNameIn } from "../src/frontend/specieslink.ts";
test("a scientific name in species= is found, keys and lists are left alone (2027-01-02)", () => {
  assert.equal(speciesNameIn("?species=Cyprinus%20carpio"), "Cyprinus carpio");
  assert.equal(speciesNameIn("?dataset=unionida&report=species&species=Epioblasma+torulosa"), "Epioblasma torulosa");
  for (const s of ["", "?species=33HRJ", "?species=FL4M,33HRJ", "?species=UNKNOWN_TEST", "?species=Cyprinus", "?report=basin&species=Cyprinus%20carpio"]) assert.equal(speciesNameIn(s), "", s);
});
