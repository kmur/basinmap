import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCoordinate, parsePair, readTable, suggestMapping, reviewRows, swapRow, editRow, summarize,
  acceptedRows, rowsToCsv, pickTable, tableToText, trailingPair, suggestMappingDetailed, headingsKey,
} from "../src/frontend/localities.ts";

const near = (a: number | null, b: number, d = 1e-5) => assert.ok(a !== null && Math.abs(a - b) < d, `${a} != ${b}`);

test("single coordinates: decimal, DDM, DMS, letters and symbols", () => {
  near(parseCoordinate("-12.5", "lat").value, -12.5);
  near(parseCoordinate("12.5 S", "lat").value, -12.5);
  near(parseCoordinate("S 12.5", "lat").value, -12.5);
  near(parseCoordinate("12°30'15\" S", "lat").value, -(12 + 30 / 60 + 15 / 3600));
  near(parseCoordinate("12°30′15″S", "lat").value, -(12 + 30 / 60 + 15 / 3600));
  near(parseCoordinate("12 30 15 W", "lon").value, -(12 + 30 / 60 + 15 / 3600));
  near(parseCoordinate("9°21.5'E", "lon").value, 9 + 21.5 / 60);
  near(parseCoordinate("12d30m", "lat").value, 12.5);
  near(parseCoordinate("12,5", "lat").value, 12.5);
  near(parseCoordinate("12°30''", "lat").value, 12 + 30 / 3600);
  near(parseCoordinate("45 O", "lon").value, -45);
  assert.equal(parseCoordinate("12°75'", "lat").error, "minutes must be under 60");
  assert.equal(parseCoordinate("Cap Esterias", "lat").value, null);
  assert.equal(parseCoordinate("", "lat").error, "empty");
  assert.match(parseCoordinate("9.35E", "lat").error, /longitude/);
  assert.equal(parseCoordinate("12", "lat").whole, true);
  assert.equal(parseCoordinate("12.25", "lat").decimals, 2);
});

test("pairs: order from letters, latitude first otherwise", () => {
  const a = parsePair("0.62N 9.35E");
  assert.ok(a.ok);
  near(a.lat.value, 0.62);
  near(a.lon.value, 9.35);
  const b = parsePair("9.35E, 0.62S");
  near(b.lat.value, -0.62);
  near(b.lon.value, 9.35);
  const c = parsePair("-12.5, 45.2");
  near(c.lat.value, -12.5);
  near(c.lon.value, 45.2);
  const d = parsePair("12°30'S 45°12'E");
  near(d.lat.value, -12.5);
  near(d.lon.value, 45.2);
  const e = parsePair("N 5 30 E 10 15");
  near(e.lat.value, 5.5);
  near(e.lon.value, 10.25);
  near(parsePair("-3.1 -60.02").lon.value, -60.02);
  near(parsePair("12,5, 45,2").lat.value, 12.5);
  assert.equal(parsePair("0.6N 9.3N").ok, false);
  assert.equal(parsePair("Libreville").ok, false);
});

test("CSV with headers, quotes and mapping by name", () => {
  const t = readTable('species,latitude,longitude,locality,date\n"Aphyosemion australe",0.62,9.35,"Cap Esterias, Gabon",2019-03-02\nNothobranchius guentheri,-6.81,39.22,Dar es Salaam,2020\n');
  assert.equal(t.format, "delimited");
  assert.ok(t.hasHeader);
  assert.equal(t.rows.length, 2);
  assert.equal(t.rows[0][3], "Cap Esterias, Gabon");
  const m = suggestMapping(t);
  assert.deepEqual([m.species, m.lat, m.lon, m.locality, m.date, m.coords], [0, 1, 2, 3, 4, -1]);
  const rows = reviewRows(t, m);
  assert.deepEqual(rows.map((r) => r.status), ["ok", "ok"]);
  near(rows[1].lat, -6.81);
});

test("TSV (a web table) without headers: columns found from their content", () => {
  const t = readTable("Fundulopanchax gardneri\t6.45\t10.2\tMamfe\nAplocheilus lineatus\t11.15\t76.95\tKerala\n");
  assert.equal(t.hasHeader, false);
  const m = suggestMapping(t);
  assert.deepEqual([m.species, m.lat, m.lon], [0, 1, 2]);
  assert.equal(summarize(reviewRows(t, m)).ok, 2);
});

test("semicolon files with decimal commas", () => {
  const t = readTable("Art;Breite;Länge\nA b;48,1;11,5\n");
  const m = suggestMapping(t);
  assert.deepEqual([m.lat, m.lon], [1, 2]);
  near(reviewRows(t, m)[0].lon, 11.5);
});

test("bracketed lists and free text", () => {
  const t = readTable("Aphyosemion australe [Cap Esterias, 0.62N 9.35E]\nEpiplatys dageti (Accra 5.55N 0.2W)\nno place here\n");
  assert.equal(t.format, "bracketed");
  const m = suggestMapping(t);
  const rows = reviewRows(t, m);
  assert.equal(rows[0].species, "Aphyosemion australe");
  assert.equal(rows[0].locality, "Cap Esterias");
  near(rows[1].lon, -0.2);
  assert.equal(rows[2].status, "rejected");
  const f = readTable("Rivulus cylindraceus near Havana 23.05 -82.4\nRivulus sp. 22.9, -82.1\n");
  assert.equal(f.format, "text");
  const fr = reviewRows(f, suggestMapping(f));
  assert.equal(fr[0].species, "Rivulus cylindraceus near Havana");
  near(fr[1].lat, 22.9);
  assert.deepEqual(trailingPair("nothing"), ["", ""]);
});

test("GeoJSON and GBIF search results", () => {
  const g = readTable(JSON.stringify({ type: "FeatureCollection", features: [
    { type: "Feature", geometry: { type: "Point", coordinates: [9.35, 0.62] }, properties: { name: "Aphyosemion australe" } },
    { type: "Feature", geometry: { type: "LineString", coordinates: [[0, 0], [1, 1]] }, properties: {} }] }));
  assert.equal(g.format, "geojson");
  assert.equal(g.rows.length, 1);
  const gm = suggestMapping(g);
  const gr = reviewRows(g, gm);
  near(gr[0].lat, 0.62);
  near(gr[0].lon, 9.35);
  assert.equal(gr[0].species, "Aphyosemion australe");
  const s = readTable(JSON.stringify({ count: 1, results: [{ key: 1, scientificName: "Gambusia holbrooki Girard, 1859", decimalLatitude: 37.1, decimalLongitude: -8.2, eventDate: "2021-05-01", locality: "Algarve" }] }));
  assert.equal(s.format, "gbif");
  const sm = suggestMapping(s);
  const sr = reviewRows(s, sm);
  assert.equal(sr[0].species, "Gambusia holbrooki Girard, 1859");
  assert.equal(sr[0].date, "2021-05-01");
  near(sr[0].lon, -8.2);
});

test("problems: swaps are flagged, never fixed silently; placeholders, ranges, precision, duplicates", () => {
  const t = readTable("species,lat,lon\nA a,120.55,45.12\nB b,10,20\nC c,0,0\nD d,45.12,200\nE e,\nF f,10.12345,20.54321\nF f,10.12345,20.54321\nG g,10.1,20.2\nH h,10°30'N,20°15'E\n");
  const rows = reviewRows(t, suggestMapping(t));
  assert.equal(rows[0].status, "rejected");
  assert.equal(rows[0].swap, true);
  assert.match(rows[0].problems[0], /swapped/);
  assert.equal(rows[0].lat, null, "not fixed silently");
  assert.equal(rows[1].status, "warn");
  assert.match(rows[1].problems[0], /Whole degrees/);
  assert.match(rows[2].problems[0], /placeholder/);
  assert.match(rows[3].problems[0], /beyond 180/);
  assert.match(rows[4].problems[0], /latitude missing|no coordinates|latitude empty/);
  assert.equal(rows[5].status, "ok");
  assert.match(rows[6].problems[0], /Same species and place as row 6/);
  assert.match(rows[7].problems[0], /One decimal/);
  assert.match(rows[8].problems[0], /Whole minutes/);
  const fixed = swapRow(rows[0], "120.55", "45.12");
  assert.equal(fixed.status, "ok");
  near(fixed.lat, 45.12);
  near(fixed.lon, 120.55);
  assert.ok(fixed.swapped);
  const e = editRow(rows[2], "0.52", "9.43");
  assert.equal(e.status, "ok");
  assert.ok(e.edited);
  const s = summarize(rows);
  assert.equal(s.total, 9);
  assert.equal(s.swaps, 1);
  assert.equal(acceptedRows(rows).length, 5);
});

test("letters on the wrong axis are flagged as a swap", () => {
  const t = readTable("species\tlat\tlon\nA a\t9.35E\t0.62N\n");
  const r = reviewRows(t, suggestMapping(t))[0];
  assert.equal(r.status, "rejected");
  assert.equal(r.swap, true);
  assert.equal(swapRow(r, "9.35E", "0.62N").status, "ok");
});

test("pasted web page: the table that holds coordinates wins", () => {
  const nav = [["Home", "About"], ["Contact", "Links"]];
  const data = [["Species", "Lat", "Lon"], ["A a", "1.55", "2.55"], ["B b", "3.55", "4.55"]];
  assert.equal(pickTable([nav, data]), 1);
  assert.equal(pickTable([nav]), -1);
  const t = readTable(tableToText(data));
  assert.equal(summarize(reviewRows(t, suggestMapping(t))).ok, 2);
});

test("CSV export of the checked rows", () => {
  const t = readTable('species,lat,lon,notes\nA a,1.25,2.25,"has, comma"\nB b,95,3\n');
  const csv = rowsToCsv(reviewRows(t, suggestMapping(t)));
  const lines = csv.trim().split("\n");
  assert.equal(lines.length, 2, "rejected rows are left out");
  assert.equal(lines[1], 'A a,1.25,2.25'.replace("A a", "1,A a") + ',,,,"has, comma",');
});

import { cleanName, matchName, speciesGroups } from "../src/frontend/localities.ts";
import { buildTaxonEntries, searchTaxa } from "../src/frontend/explore.ts";

test("cleaned names for matching", () => {
  assert.equal(cleanName("Gambusia holbrooki Girard, 1859"), "Gambusia holbrooki");
  assert.equal(cleanName("Aphyosemion (Chromaphyosemion) bitaeniatum"), "Aphyosemion bitaeniatum");
  assert.equal(cleanName("Nothobranchius cf. guentheri"), "Nothobranchius guentheri");
  assert.equal(cleanName("Rivulus sp. 'Rio Negro'"), "Rivulus");
  assert.equal(cleanName("Xiphophorus maculatus maculatus"), "Xiphophorus maculatus maculatus");
  assert.equal(cleanName("aphyosemion australe"), "");
  assert.equal(cleanName(""), "");
});

test("names matched against the map's species list", () => {
  const entries = buildTaxonEntries({ key_type: "col", species: [
    { key: "G1", name: "Gambusia holbrooki", family: "Poeciliidae", genus: "Gambusia", occurrence_count: 50, vernacular: ["Eastern mosquitofish"] },
    { key: "A1", name: "Aphyosemion australe", family: "Nothobranchiidae", genus: "Aphyosemion", occurrence_count: 9 },
  ] }, { aliases: { "heterandria holbrooki": "G1", "eastern mosquitofish": "G1" } });
  assert.equal(matchName("Gambusia holbrooki Girard, 1859", entries, searchTaxa).status, "exact");
  const syn = matchName("Heterandria holbrooki", entries, searchTaxa);
  assert.equal(syn.status, "synonym");
  assert.match(syn.note, /Gambusia holbrooki/);
  const typo = matchName("Aphyosemion australle", entries, searchTaxa);
  assert.equal(typo.status, "spelling");
  assert.equal(typo.label, "Aphyosemion australe");
  assert.equal(matchName("Gambusia affinis", entries, searchTaxa).status, "genus");
  const cut = matchName("Gambusia holbro", entries, searchTaxa);
  assert.deepEqual([cut.status, cut.label], ["spelling", "Gambusia holbrooki"]);
  assert.equal(matchName("Danio rerio", entries, searchTaxa).status, "none");
  assert.equal(matchName("", entries, searchTaxa).status, "blank");
  assert.equal(matchName("Danio rerio", [], searchTaxa).status, "nolist");
});

test("species numbered by points, unnamed rows last", () => {
  const t = readTable("species,lat,lon\nBeta bb,1.11,2.22\nAlpha aa Smith,1.12,2.23\nAlpha aa,1.13,2.24\n,1.14,2.25\nGamma cc,95,1\n");
  const g = speciesGroups(reviewRows(t, suggestMapping(t)), ["#111", "#222", "#333"]);
  assert.deepEqual(g.map((x) => [x.num, x.name, x.rows]), [[1, "Alpha aa", [2, 3]], [2, "Beta bb", [1]], [3, "", [4]]]);
  assert.equal(g[2].color, "#6b7280");
});

test("a column headed 'name' is the species only when its values look like scientific names", () => {
  const places = readTable("name,latitude,longitude\nMonkey Bay,-14.08,34.92\nKigoma,-4.88,29.63\nlake shore 3,-13.5,34.5");
  const m1 = suggestMapping(places);
  assert.equal(m1.species, -1);
  assert.equal(m1.locality, 0);
  assert.equal(m1.lat, 1);
  const species = readTable("name,latitude,longitude\nMaylandia zebra,-14.08,34.92\nTropheus moorii,-4.88,29.63");
  const m2 = suggestMapping(species);
  assert.equal(m2.species, 0);
  assert.equal(m2.locality, -1);
  const both = readTable("name,site,lat,lon\nMonkey Bay,Cape Maclear,-14.08,34.92");
  const m3 = suggestMapping(both);
  assert.equal(m3.species, -1);
  assert.equal(m3.locality, 1, "an explicit locality column keeps its place");
});

test("uncertainty, source and method columns (2026-12-12)", async () => {
  const L = await import("../src/frontend/localities.ts");
  assert.equal(L.parseUncertainty("±2.5 km"), 2500);
  assert.equal(L.parseUncertainty("750"), 750);
  assert.equal(L.parseUncertainty("about"), null);
  const t = L.readTable("species\tdecimalLatitude\tdecimalLongitude\tcoordinateUncertaintyInMeters\tassociatedReferences\tgeoreferenceProtocol\tnotes\n" +
    "Aa bb\t7.5\t-9\t6000\tSmith (2011) Fig. 1\tPlaced from a published map\tmark 1\n");
  const m = L.suggestMapping(t);
  assert.deepEqual([m.uncertainty, m.reference, m.georef, m.notes], [3, 4, 5, 6]);
  const rows = L.reviewRows(t, m);
  assert.deepEqual([rows[0].uncertainty, rows[0].reference, rows[0].georef], [6000, "Smith (2011) Fig. 1", "Placed from a published map"]);
  const csv = L.rowsToCsv(rows).split("\n");
  assert.match(csv[0], /,coordinateUncertaintyInMeters,associatedReferences,georeferenceProtocol$/);
  assert.match(csv[1], /,6000,Smith \(2011\) Fig\. 1,Placed from a published map$/);
  const plain = L.readTable("species,lat,lon\nAa bb,7.5,-9\n");
  assert.doesNotMatch(L.rowsToCsv(L.reviewRows(plain, L.suggestMapping(plain))), /associatedReferences/, "lists without them keep the old columns");
});

test("a list as a table, to add figure points to it (2026-12-12)", async () => {
  const L = await import("../src/frontend/localities.ts");
  const t = L.readTable("species,lat,lon,locality,date\nAa bb,7.5,-9,Kenema,2001\nCc dd,95,10,Bad,\nEe ff,3.25,11.5,Left out,\n");
  const rows = L.reviewRows(t, L.suggestMapping(t));
  rows[2].status = "excluded";
  const out = L.rowsAsTable(rows);
  const back = L.readTable(out);
  const again = L.reviewRows(back, L.suggestMapping(back));
  assert.equal(again.length, 1, "rejected and left-out rows are dropped");
  assert.deepEqual([again[0].species, again[0].lat, again[0].lon, again[0].locality, again[0].date], ["Aa bb", 7.5, -9, "Kenema", "2001"]);
});

test("USGS NAS search results (the How do I…? sample): whole names, not the species column's second word (2026-12-14)", async () => {
  const { readFileSync } = await import("node:fs");
  const { readTable, suggestMapping, reviewRows } = await import("../src/frontend/localities.ts");
  const t = readTable(readFileSync(new URL("../src/frontend/samples/nas-lucania-goodei-tx.json", import.meta.url), "utf8"));
  const m = suggestMapping(t);
  assert.equal(t.headers[m.lat], "decimalLatitude");
  assert.equal(t.headers[m.lon], "decimalLongitude");
  assert.equal(t.headers[m.species], "scientificName", "genus and species are separate columns in NAS");
  const rows = reviewRows(t, m);
  assert.equal(rows.length, 21);
  assert.equal(rows.filter((r) => r.status === "rejected").length, 0);
});

// 2026-12-14: killifish collection lists (killifishcollections.net expedition pages): a latitude above its longitude
// in one table cell, with ′ or ’ for minutes, º or ° for degrees, and sometimes no minute mark at all.
const AD25_PLAIN = [
  "Code", "Population", "Coordinates", "Original species name", "Valid species name",
  "AD-25-625", "Route de Déhané", "N 03º 27.9077′", "", "E 10º 07.5646′", "Chromaphyosemion sp.", "", "Epiplatys infrafasciatus",
  "Aphyosemion sp.", "", "Epiplatys infrafasciatus",
  "AD-25-628", "…", "N 03º 38.0091′", "", "E 10º 06.9443′", "Chromaphyosemion sp.", "Aphyosemion sp.",
  "AD-25-640", "Olem", "N 02° 44.8727’", "", "E 10° 14.82222’", "Chromaphyosemion melanogaster (?)", "Aphyosemion melanogaster (?)",
  "AD-25-644", "…", "N 04° 21.7637", "", "E 09° 37.6271", "Epiplatys infrafasciatus", "", "Chromaphyosemion sp. Kompina",
  "Epiplatys infrafasciatus", "", "Aphyosemion sp. Kompina",
].join("\n");

test("a web table pasted as plain text, one cell per line: rows rebuilt, each latitude joined to its longitude", () => {
  const t = readTable(AD25_PLAIN);
  assert.deepEqual(t.headers, ["Code", "Population", "Coordinates", "Original species name / Valid species name"]);
  assert.equal(t.rows.length, 4);
  const m = suggestMapping(t);
  assert.equal(t.headers[m.coords], "Coordinates");
  assert.equal(t.headers[m.id], "Code");
  assert.equal(t.headers[m.locality], "Population", "not taken for latitude ('Popu-lat-ion')");
  const rows = reviewRows(t, m);
  assert.deepEqual(rows.map((r) => r.status), ["ok", "ok", "ok", "ok"]);
  assert.ok(Math.abs(rows[0].lat! - (3 + 27.9077 / 60)) < 1e-6 && Math.abs(rows[0].lon! - (10 + 7.5646 / 60)) < 1e-6);
  assert.ok(Math.abs(rows[3].lat! - (4 + 21.7637 / 60)) < 1e-6, "no minute mark");
  assert.equal(t.rows[2][1], "Olem");
  assert.match(t.rows[3][3], /Kompina/);
});

test("a latitude and longitude run together (a two-line cell copied without its line break)", () => {
  const p = parsePair("N 03º 27.9077′E 10º 07.5646′");
  assert.ok(p.ok);
  assert.ok(Math.abs(p.lat.value! - 3.4651283) < 1e-6 && Math.abs(p.lon.value! - 10.1260767) < 1e-6);
  assert.ok(parsePair("N 03° 48.8533′; E 10° 12.8876’").ok, "the paste handler's '; ' between a cell's lines");
});

test("the same table copied from the page (HTML): cells with their lines kept apart read as rows", () => {
  const tables = [[["Code", "Population", "Coordinates", "Original species name", "Valid species name"],
    ["AD-25-625", "Route de Déhané", "N 03º 27.9077′; E 10º 07.5646′", "Chromaphyosemion sp.; Epiplatys infrafasciatus", "Aphyosemion sp.; Epiplatys infrafasciatus"],
    ["AD-25-644", "…", "N 04° 21.7637; E 09° 37.6271", "Epiplatys infrafasciatus; Chromaphyosemion sp. Kompina", "Epiplatys infrafasciatus; Aphyosemion sp. Kompina"]]];
  const t = readTable(tableToText(tables[pickTable(tables)]));
  const rows = reviewRows(t, suggestMapping(t));
  assert.deepEqual(rows.map((r) => r.status), ["ok", "ok"]);
});

// 2026-12-14: columns found in lists laid out in other ways: headings in other languages or with extra words, no
// headings at all, numbers that are not coordinates, and two species columns.
test("auto-mapping: a German ledger (semicolons, decimal commas, Fundort, Breite, Länge, Datum)", () => {
  const t = readTable("Nr.;Art;Fundort;Breite;Länge;Datum\n12;Aphyosemion australe;Bach bei Rabi;-1,897;9,853;11.07.2002\n13;Epiplatys sexfasciatus;Echira;-1,941;9,988;12.07.2002");
  const m = suggestMapping(t);
  const at = (f: string) => t.headers[(m as any)[f]];
  assert.deepEqual([at("lat"), at("lon"), at("species"), at("locality"), at("date"), at("id")], ["Breite", "Länge", "Art", "Fundort", "Datum", "Nr."]);
  assert.deepEqual(reviewRows(t, m).map((r) => r.status), ["ok", "ok"]);
});

test("auto-mapping: Spanish headings with extra words", () => {
  const t = readTable("Código,Especie,Localidad (río),Latitud (S),Longitud (W),Fecha de colecta\nP-1,Hyphessobrycon eques,Río Negro cerca de Barcelos,-0.97,-62.93,2019-03-01\nP-2,Paracheirodon axelrodi,Igarapé Daraquá,-0.95,-62.90,2019-03-02");
  const m = suggestMapping(t);
  const at = (f: string) => t.headers[(m as any)[f]];
  assert.deepEqual([at("lat"), at("lon"), at("species"), at("locality"), at("date"), at("id")],
    ["Latitud (S)", "Longitud (W)", "Especie", "Localidad (río)", "Fecha de colecta", "Código"]);
});

test("auto-mapping: of two species columns, the valid name; ids and altitudes are not coordinates", () => {
  const t = readTable("Field no\tCollecting site\tAlt (m)\tS\tE\tOriginal species name\tValid species name\n"
    + "1\tStream near Olem\t45\t-2.7479\t10.2470\tChromaphyosemion melanogaster\tAphyosemion melanogaster\n"
    + "2\tRoute de Déhané\t30\t-3.4651\t10.1261\tChromaphyosemion sp.\tAphyosemion sp.\n"
    + "3\tKompina\t12\t-4.3627\t9.6271\tChromaphyosemion loennbergii\tAphyosemion loennbergii");
  const { mapping: m, how } = suggestMappingDetailed(t);
  const at = (f: string) => t.headers[(m as any)[f]];
  assert.equal(at("lat"), "S");
  assert.equal(at("lon"), "E");
  assert.equal(at("species"), "Valid species name");
  assert.equal(at("locality"), "Collecting site");
  assert.equal(at("id"), "Field no");
  assert.equal(how.lat, "content", "found from its values: marked as a guess to check");
});

test("auto-mapping: no heading row at all, every column found from its values", () => {
  const t = readTable("AD-1\tLake Barombi Mbo, west shore\t2019-03-01\t4.6612\t9.3980\t250 m\nAD-2\tKumba road, small stream\t2019-03-02\t4.6401\t9.4410\t1 km");
  const m = suggestMapping(t);
  assert.deepEqual([m.id, m.locality, m.date, m.lat, m.lon, m.uncertainty], [0, 1, 2, 3, 4, 5]);
});

test("auto-mapping: a visitor's own column choices come back for a list with the same headings", () => {
  const t = readTable("Station\tA\tB\tNote\nRabi\t-1.9\t9.85\tx\nEchira\t-1.94\t9.99\ty");
  const mine = { ...suggestMapping(t), lat: 1, lon: 2, locality: 0, notes: 3 };
  const again = suggestMappingDetailed(readTable("Station\tA\tB\tNote\nOlem\t-2.7\t10.2\tz"), mine);
  assert.equal(again.mapping.locality, 0);
  assert.equal(again.how.lat, "remembered");
  assert.equal(headingsKey(t), "station|a|b|note");
  assert.equal(headingsKey(readTable("1.5 2.5\n3.5 4.5")), "", "no headings: nothing to remember by");
});
