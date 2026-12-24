import { test } from "node:test";
import assert from "node:assert/strict";
import { EMBED_DEFAULT_HEIGHT, basinMessage, embedCode, embedHeight, embedSnippet, embedUrl, fullMapUrl, parseEmbedCommand, wordpressShortcode, PHPBB_BBCODES, phpbbNameCode, phpbbViewCode, embedTitleText } from "../src/frontend/embed.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

const VIEW = "https://basinmap.org/?dataset=cichlidae&taxon=genus:Oreochromis&v=-155.5,19.6,7";

test("embed and full-map addresses", () => {
  assert.equal(embedUrl(VIEW), `${VIEW}&embed=1`);
  assert.equal(embedUrl("https://basinmap.org/"), "https://basinmap.org/?embed=1");
  assert.equal(embedUrl(`${VIEW}&embed=1`), `${VIEW}&embed=1`, "not added twice");
  assert.equal(new URL(fullMapUrl(`${VIEW}&embed=1`)).searchParams.get("embed"), null);
  assert.equal(new URL(fullMapUrl(`${VIEW}&embed=1`)).searchParams.get("taxon"), "genus:Oreochromis");
});

test("heights", () => {
  assert.equal(embedHeight(650), 650);
  assert.equal(embedHeight("80"), 250);
  assert.equal(embedHeight(5000), 1200);
  assert.equal(embedHeight("x"), EMBED_DEFAULT_HEIGHT);
  assert.equal(embedHeight(undefined), EMBED_DEFAULT_HEIGHT);
});

test("snippet: iframe and credit line, attributes escaped", () => {
  const html = embedSnippet(VIEW, 'Tilapias "watch" <list>', 500, "10.15468/dl.fk8gth");
  assert.match(html, /^<iframe src="https:\/\/basinmap\.org\/\?dataset=cichlidae&amp;taxon=genus:Oreochromis&amp;v=-155\.5,19\.6,7&amp;embed=1"/);
  assert.match(html, /title="Tilapias &quot;watch&quot; &lt;list&gt; \(basinmap\.org\)"/);
  assert.match(html, /height="500"/);
  assert.match(html, /loading="lazy"/);
  assert.ok(!html.includes("<list>"));
  assert.match(html, /<a href="https:\/\/doi\.org\/10\.15468\/dl\.fk8gth">GBIF\.org, DOI 10\.15468\/dl\.fk8gth<\/a>/);
  assert.match(html, /on basinmap\.org<\/a>/);
  assert.ok(!/embed=1[^"]*">Tilapias/.test(html), "the credit link opens the full map");
  const plain = embedSnippet(VIEW, "", 99999, "not a doi");
  assert.match(plain, /height="1200"/);
  assert.match(plain, /basinmap\.org map on basinmap\.org/);
  assert.ok(!plain.includes("doi.org"));
});

test("view state keeps embed", () => {
  const v = parseView("?dataset=cichlidae&embed=1&v=1,2,3", "2026-12-11");
  assert.equal(v.embed, true);
  assert.match(encodeView(v), /embed=1/);
  assert.equal(parseView("?dataset=cichlidae", "2026-12-11").embed, undefined);
  assert.ok(!encodeView({ dataset: "x" }).includes("embed"));
});

test("responsive and fixed code", () => {
  const r = embedCode(VIEW, "Tilapias", "responsive", 500, "10.15468/dl.fk8gth");
  assert.match(r, /^<div style="position:relative;width:100%;aspect-ratio:16\/10;min-height:400px"><iframe /);
  assert.match(r, /style="position:absolute;inset:0;width:100%;height:100%;border:0"/);
  assert.ok(!/ height="/.test(r.split("</div>")[0]), "no fixed height inside the responsive box");
  assert.match(r, /<\/iframe><\/div>\n<p /);
  assert.match(r, /GBIF\.org, DOI 10\.15468\/dl\.fk8gth/);
  const f = embedCode(VIEW, "Tilapias", "fixed", 650);
  assert.match(f, /width="100%" height="650"/);
  assert.equal(embedCode(VIEW, "T", "fixed", 500, "10.15468/dl.x"), embedSnippet(VIEW, "T", 500, "10.15468/dl.x"), "fixed = the earlier snippet");
});

test("WordPress shortcode", () => {
  assert.equal(wordpressShortcode(`${VIEW}&embed=1`, 'Tilapias "watch" [list]', "fixed", 500),
    `[basinmap view="${VIEW}" height="500" title="Tilapias 'watch' list"]`);
  assert.equal(wordpressShortcode(VIEW, "", "responsive", 500), `[basinmap view="${VIEW}" layout="responsive"]`);
});

test("commands from the host page", () => {
  assert.deepEqual(parseEmbedCommand({ type: "basinmap:setView", lng: 34.6, lat: -12.2, zoom: 7 }), { kind: "setView", lng: 34.6, lat: -12.2, zoom: 7 });
  assert.deepEqual(parseEmbedCommand({ type: "basinmap:setView", lng: "10", lat: "5" }), { kind: "setView", lng: 10, lat: 5, zoom: null });
  for (const bad of [null, "x", {}, { type: "other" }, { type: "basinmap:setView", lng: 200, lat: 0 },
    { type: "basinmap:setView", lng: 0, lat: 90 }, { type: "basinmap:setView", lng: 0, lat: 0, zoom: 40 },
    { type: "basinmap:setView", lng: "a", lat: 0 }]) assert.equal(parseEmbedCommand(bad), null, JSON.stringify(bad));
});

test("basin message: public identifiers and counts only", () => {
  const m = basinMessage({ hybas_id: "7060041230", basin_name: "Upper Willamette", occurrence_count: 12, species_count: 10,
    threatened_count: 4, shard_path: "basins/x.json", env_air_temp_c: 9.1 }, "06");
  assert.deepEqual(m, { type: "basinmap:basin", version: 1, level: "06", hybas_id: "7060041230", name: "Upper Willamette",
    records: 12, species: 10, threatened_records: 4, stand_in: "" });
  assert.equal(basinMessage({ hybas_id: "1990600001", stand_in: "island" }, "06").stand_in, "island");
});

test("compact embed for a side panel (2026-12-13)", async () => {
  const E = await import("../src/frontend/embed.ts");
  assert.equal(E.compactEmbedUrl("https://basinmap.org/?dataset=x&v=1,2,3"), "https://basinmap.org/?dataset=x&v=1,2,3&embed=1&compact=1");
  assert.equal(E.compactEmbedUrl("https://basinmap.org/?embed=1&compact=1&d=x#species=a,b"), "https://basinmap.org/?d=x&embed=1&compact=1#species=a,b");
  assert.equal(E.fullMapUrl("https://basinmap.org/?d=x&embed=1&compact=1"), "https://basinmap.org/?d=x");
  assert.equal(E.isCompactEmbed("?embed=1&compact=1"), true);
  assert.equal(E.isCompactEmbed("?compact=1"), false, "compact only inside an embed");
  assert.equal(E.isCompactEmbed("?embed=1"), false);
  const code = E.embedCode("https://basinmap.org/?d=x", "Cichlids", "compact", 500, "10.15468/dl.abc");
  assert.match(code, /src="https:\/\/basinmap\.org\/\?d=x&amp;embed=1&amp;compact=1"/);
  assert.match(code, /height="420"/);
  assert.match(code, /max-width:400px/);
  assert.match(code, /DOI 10\.15468\/dl\.abc/, "the credit line stays");
  assert.equal(E.wordpressShortcode("https://basinmap.org/?d=x", "Cichlids", "compact", 500), '[basinmap view="https://basinmap.org/?d=x" height="420" title="Cichlids"]');
});

test("the compact flag survives the frame's own address updates (2026-12-13)", () => {
  const v = parseView("?embed=1&compact=1&v=1,2,3", "2026-12-13");
  assert.equal(v.compact, true);
  assert.match(encodeView(v), /embed=1&compact=1/);
  assert.equal(parseView("?compact=1", "2026-12-13").compact, undefined, "not without embed");
});

test("Layers button in embeds: controls=layers (2026-12-13)", async () => {
  const E = await import("../src/frontend/embed.ts");
  assert.equal(E.withLayerControls("https://basinmap.org/?d=x&v=1,2,3", true), "https://basinmap.org/?d=x&v=1,2,3&controls=layers");
  assert.equal(E.withLayerControls("https://basinmap.org/?controls=layers&d=x#species=a,b", true), "https://basinmap.org/?d=x&controls=layers#species=a,b", "kept once");
  assert.equal(E.withLayerControls("https://basinmap.org/?d=x&controls=layers", false), "https://basinmap.org/?d=x");
  assert.equal(E.withLayerControls("https://basinmap.org/", true), "https://basinmap.org/?controls=layers");
  assert.equal(E.hasLayerControls("?embed=1&controls=layers"), true);
  assert.equal(E.hasLayerControls("?embed=1"), false);
  assert.match(E.embedUrl(E.withLayerControls("https://basinmap.org/?d=x", true)), /controls=layers&embed=1$/);
  const v = parseView("?embed=1&controls=layers&v=1,2,3", "2026-12-13");
  assert.equal(v.layerControls, true);
  assert.match(encodeView(v), /embed=1&controls=layers/);
  assert.equal(parseView("?controls=layers", "2026-12-13").layerControls, undefined, "only in an embed");
});

test("captions for embeds (2026-12-13)", async () => {
  const E = await import("../src/frontend/embed.ts");
  assert.equal(E.cleanCaption("  Our   June <b>species</b>\n"), "Our June b species /b");
  assert.equal(E.cleanCaption("x".repeat(100)).length, 80);
  assert.equal(E.embedCaption("?embed=1&caption=Our%20species%20of%20the%20month"), "Our species of the month");
  assert.equal(E.withCaption("https://basinmap.org/?d=x#species=a,b", "Fish kept by our members"), "https://basinmap.org/?d=x&caption=Fish%20kept%20by%20our%20members#species=a,b");
  assert.equal(E.withCaption("https://basinmap.org/?d=x&caption=Old", ""), "https://basinmap.org/?d=x");
  const v = parseView("?embed=1&caption=Our%20June%20fish&v=1,2,3", "2026-12-13");
  assert.equal(v.caption, "Our June fish");
  assert.match(encodeView(v), /caption=Our%20June%20fish/);
  assert.equal(parseView("?caption=x", "2026-12-13").caption, undefined, "only in an embed");
});

test("the month-only colour scale survives in links (2026-12-13)", () => {
  const v = parseView("?m=month_air_temp&mo=1&ms=month", "2026-12-13");
  assert.equal(v.monthScale, "month");
  assert.equal(v.lockScale, undefined);
  assert.match(encodeView(v), /ms=month/);
  assert.equal(parseView("?ms=lock", "2026-12-13").lockScale, true);
});

test("several groups in one link (2026-12-13)", () => {
  const v = parseView("?taxon=family:Nothobranchiidae,genus:Pachypanchax", "2026-12-13");
  assert.deepEqual(v.taxon, { kind: "family", label: "Nothobranchiidae" });
  assert.deepEqual(v.moreTaxa, [{ kind: "genus", label: "Pachypanchax" }]);
  assert.match(encodeView(v), /taxon=family%3ANothobranchiidae%2Cgenus%3APachypanchax|taxon=family:Nothobranchiidae,genus:Pachypanchax/);
  assert.deepEqual(parseView("?taxon=genus:Apistogramma", "2026-12-13").moreTaxa, undefined);
  assert.deepEqual(parseView("?taxon=common:catfish, armoured", "2026-12-13").taxon, { kind: "common", label: "catfish, armoured" }, "a comma inside one name stays one group");
});

import { SITE_ORIGIN, hostOffersFullMap, hostOffersReports, hostSaysInOverlay, isInOverlay, isSiteOrigin, onSite, openFullLabels, openReportMessage, reportOfLink, siteBase } from "../src/frontend/embed.ts";

test("2026-12-18: the host can show species and basin pages in its own overlay", () => {
  assert.equal(hostOffersReports({ type: "basinmap:host", version: 1, openReport: true, inOverlay: true }), true);
  assert.equal(hostOffersReports({ type: "basinmap:host", version: 1, openFull: true }), false);
  assert.deepEqual(reportOfLink("https://basinmap.org/?dataset=default&report=species&species=72PBS"),
    { url: "https://basinmap.org/?dataset=default&report=species&species=72PBS", kind: "species", key: "72PBS" });
  assert.equal(reportOfLink("https://basinmap.org/?dataset=default&report=basin&basin=7060")?.kind, "basin");
  assert.equal(reportOfLink("https://host.example.org/?report=species&species=1"), null);
  assert.equal(reportOfLink("https://basinmap.org/?dataset=default"), null);
  assert.equal(reportOfLink("not a url"), null);
  const m = openReportMessage("https://host.example.org/?dataset=default&report=species&species=72PBS", "species", "  Lucania\n goodei ");
  assert.deepEqual(m, { type: "basinmap:openReport", version: 1, url: "https://basinmap.org/?dataset=default&report=species&species=72PBS", kind: "species", title: "Lucania goodei", key: "", name: "Lucania goodei" });
  const s = openReportMessage("https://basinmap.org/?report=species&species=72PBS", "species", "Lucania goodei", "72PBS", "Lucania goodei");
  assert.equal(s.key, "72PBS");
  const g = openReportMessage("https://basinmap.org/?dataset=default&taxon=genus:Rivulus", "genus", "Rivulus", "", "Rivulus");
  assert.deepEqual([g.kind, g.name, g.key], ["genus", "Rivulus", ""]);
});

test("2026-12-18: an embed inside the host's own overlay has no Open full map link", () => {
  assert.equal(isInOverlay("?embed=1&compact=1&inOverlay=1"), true);
  assert.equal(isInOverlay("?embed=1&inOverlay=true"), false);
  assert.equal(isInOverlay("?embed=1"), false);
  assert.equal(hostSaysInOverlay({ type: "basinmap:host", version: 1, inOverlay: true }), true);
  assert.equal(hostSaysInOverlay({ type: "basinmap:host", version: 1, openFull: true }), false);
  assert.equal(hostOffersFullMap({ type: "basinmap:host", version: 1, inOverlay: true }), false);
});

test("2026-12-18: links leaving an embed go to basinmap's own address", () => {
  assert.equal(isSiteOrigin("https://basinmap.org"), true);
  assert.equal(isSiteOrigin("https://staging.basinmap.org"), true);
  assert.equal(isSiteOrigin("http://localhost:8787"), true);
  assert.equal(isSiteOrigin("https://test.example.org"), false);
  assert.equal(isSiteOrigin("https://basinmap.org.example.com"), false);
  assert.equal(isSiteOrigin("null"), false);
  assert.equal(siteBase("https://staging.basinmap.org", "/"), "https://staging.basinmap.org/");
  assert.equal(siteBase("https://host.example.org", "/species/x/"), `${SITE_ORIGIN}/`);
  assert.equal(siteBase("null", ""), `${SITE_ORIGIN}/`);
  assert.equal(onSite("https://host.example.org/?dataset=default&report=species&species=72PBS"), "https://basinmap.org/?dataset=default&report=species&species=72PBS");
  assert.equal(onSite("https://staging.basinmap.org/?dataset=x#a"), "https://staging.basinmap.org/?dataset=x#a");
});

test("2026-12-18: the host's offer to show the full map, and the link's label", () => {
  assert.equal(hostOffersFullMap({ type: "basinmap:host", version: 1, openFull: true }), true);
  assert.equal(hostOffersFullMap({ type: "basinmap:host", version: 1, openFull: "yes" }), false);
  assert.equal(hostOffersFullMap({ type: "basinmap:host", version: 2, openFull: true }), false);
  assert.equal(hostOffersFullMap(null), false);
  assert.deepEqual(openFullLabels(false), ["Open map on basinmap.org ↗", "basinmap.org ↗"]);
  assert.deepEqual(openFullLabels(true), ["Open full map", "Full map"]);
});

test("phpBB: view and name codes, and BBCodes that keep the frame on basinmap.org", () => {
  assert.equal(phpbbViewCode("https://basinmap.org/?dataset=killifish&taxon=species:Lucania%20goodei&caption=%5Bx%5D#a"),
    "[basinmapview]dataset=killifish&taxon=species:Lucania%20goodei&caption=%5Bx%5D&embed=1[/basinmapview]");
  assert.equal(phpbbNameCode(" Lucania  goodei "), "[basinmap]Lucania goodei[/basinmap]");
  assert.equal(phpbbNameCode("Aphyosemion sp. Bayanga"), "[basinmap]Aphyosemion sp. Bayanga[/basinmap]");
  assert.equal(phpbbNameCode("Lucania goodei<script>"), "");
  for (const b of PHPBB_BBCODES) assert.match(b.html, /<iframe src="https:\/\/basinmap\.org\/\?/);
  assert.match(PHPBB_BBCODES[0].html, /\{SIMPLETEXT\}/);
});

test("the bar's title names the place without calling the map worldwide", () => {
  const map = "Killifish (Cyprinodontiformes): worldwide";
  assert.equal(embedTitleText(map, "", null), map);
  assert.equal(embedTitleText(map, "Rivulidae", null), `${map}: Rivulidae`);
  assert.equal(embedTitleText(map, "", { name: "Panama", mode: "only" }), "Killifish (Cyprinodontiformes) in Panama");
  assert.equal(embedTitleText(map, "Rivulidae", { name: "Panama", mode: "only" }), "Killifish (Cyprinodontiformes): Rivulidae in Panama");
  assert.equal(embedTitleText("", "Rivulidae", { name: "Panama", mode: "only" }), "Rivulidae in Panama");
  assert.equal(embedTitleText(map, "", { name: "Panama", mode: "fade" }), `${map}, with Panama highlighted`);
  assert.equal(embedTitleText("Fishes of the Willamette", "", { name: "Oregon", mode: "only" }), "Fishes of the Willamette in Oregon");
});
