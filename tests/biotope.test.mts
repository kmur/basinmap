import { test } from "node:test";
import assert from "node:assert/strict";
import { caughtWords, findOf, floodWords, habitatNote, inShape, landRows, monthsCaught, placesOf, rainWords, runsText, seasonDates, sheetText, warmthWords, withIt } from "../src/frontend/biotope.ts";
import { frameAt, frameOfBasin, satHtml, scaleOf } from "../src/frontend/satpicture.ts";

const C = "7ddf754f-d193-4cc9-b351-99906754a03b";

test("the rain of a year in words, round the turn of the year", () => {
  assert.equal(runsText(0b100000000111), "December to March");
  assert.equal(runsText(0b010000011100), "March to May and November");
  assert.match(rainWords([200, 200, 150, 60, 20, 5, 2, 5, 20, 60, 120, 180]), /^Dry season: May to September \(5 months .*Rainy season: November to March \(5 months .*wettest in January\.$/);
  assert.match(rainWords(Array(12).fill(180).with(4, 300)), /^Rain all year: .*most in May/);
  assert.match(rainWords([60, 60, 70, 80, 110, 90, 80, 70, 70, 60, 60, 55]), /^No dry season: .*most in May, least in December\.$/);
  assert.match(rainWords(Array(12).fill(3)), /^Little rain or snow all year/);
  assert.equal(rainWords([1, 2]), "");
  assert.equal(rainWords([...Array(11).fill(80), null]), "");
});

test("warmth and floods claim no more than the averages", () => {
  assert.match(warmthWords(Array(12).fill(26)), /about as warm all year/);
  assert.match(warmthWords([-3, 0, 5, 10, 15, 20, 23, 22, 18, 12, 5, -1]), /-3 °C in January and 23 °C in July, so still water can freeze/);
  assert.match(floodWords(2, 14, 20), /about 2% .* 14% .*; 20% has been under water/);
  assert.match(floodWords(0, 0, 0), /^Hardly any/);
  assert.equal(floodWords(null, 3, 4), "");
});

test("the pictures of the wettest and driest month are of the past", () => {
  const p = [10, 10, 200, 90, 90, 90, 90, 90, 90, 90, 90, 5];
  assert.deepEqual(seasonDates(p, "2026-12-16"), { wet: "2026-03-15", dry: "2025-12-15" });
  assert.equal(seasonDates(Array(12).fill(100), "2026-12-16"), null);
});

test("land and water: missing values stay out, rock says no measurement", () => {
  const v: Record<string, number> = { forest_pc: 98, wetland_pc: 0.4, elevation_m: 172, slope_deg: 3.3, regulation_pc: 0 };
  const rows = landRows((k) => v[k] ?? null, { name: "Rio Negro", about: "Neotropic" }, 9);
  assert.deepEqual(rows.map((r) => r.label), ["Freshwater ecoregion", "Main rock or ground", "Height above the sea", "Forest", "Wetland", "Dams upstream"]);
  assert.match(rows[1].note, /not a measurement/);
  assert.equal(rows[4].value, "under 1%");
});

test("habitat notes that say nothing are not shown", () => {
  for (const t of ["", "76812", "unknown", "[SALINITY: F]", "Freshwater", "n/a", null]) assert.equal(habitatNote(t), "", String(t));
  assert.equal(habitatNote("mud bottom,  moderately flowing"), "mud bottom, moderately flowing");
  assert.equal(habitatNote("Caño"), "Caño");
});

const rec = (o: any) => ({ key: 1, decimalLatitude: -0.4, decimalLongitude: -65.033, eventDate: "1972-10-24", year: 1972, month: 10, locality: "Canal", basisOfRecord: "PRESERVED_SPECIMEN", ...o });

test("records become places; a jar more is not a day more", () => {
  const finds = [rec({}), rec({ key: 2 }), rec({ key: 3, decimalLatitude: -0.6, habitat: "leaf litter", eventDate: "1999-07-07", year: 1999, month: 7 }), rec({ key: 4, eventDate: "1972-10-01/1972-11-30" }), rec({ basisOfRecord: "LIVING_SPECIMEN" }), rec({ decimalLatitude: null })].map(findOf).filter(Boolean) as any[];
  assert.equal(finds.length, 4);
  assert.equal(finds[3].date, "1972-10");
  const places = placesOf(finds);
  assert.deepEqual(places.map((p) => [p.habitats.length, p.finds.length, p.dates.length]), [[1, 1, 1], [0, 3, 1]]);
  const months = monthsCaught(finds);
  assert.equal(months[9], 2);
  assert.equal(months[6], 1);
  assert.match(caughtWords(months), /^3 dated collections here, in 2 months of the year, most often in October\. That shows when people collected/);
});

test("found with it: fishes only, not itself, the same place name first", () => {
  const one = (key: string, name: string, up: string[], locality = "") => ({ locality, classifications: { [C]: { classification: [...up.map((n) => ({ name: n, rank: "CLASS", key: n })), { key, name, rank: "SPECIES" }] } } });
  const list = withIt([one("A", "Axelrodia riesei", ["Chordata", "Teleostei"], "Rio Tea"), one("B", "Crenuchus spilurus", ["Chordata", "Teleostei"], "Igarapé em São João."), one("B", "Crenuchus spilurus", ["Chordata", "Teleostei"]),
    one("ME", "Paracheirodon axelrodi", ["Chordata"]), one("F", "Rana x", ["Chordata", "Amphibia"]), one("G", "Planta x", ["Tracheophyta"]), {}], "ME", C, ["Igarape em Sao Joao"]);
  assert.deepEqual(list.map((x) => [x.key, x.n, x.same]), [["B", 2, true], ["A", 1, false]]);
});

const square: any = [[[-66, -1], [-64, -1], [-64, 1], [-66, 1], [-66, -1]]];

test("inside a basin's simplified outline, with a little room", () => {
  assert.ok(inShape(square, -65, 0));
  assert.ok(inShape(square, -66.02, 0));
  assert.ok(!inShape(square, -66.2, 0));
});

test("satellite pictures: the place in the middle, water only when asked, a scale", () => {
  const f = frameAt(-65, 0, 13);
  const html = satHtml({ frame: f, rings: square, spot: true, water: true, label: "A \"place\"" });
  assert.ok(html.includes("s2cloudless_3857/default/g/13/") && html.includes("tiles2021/seasonality/13/"));
  assert.ok(html.includes("&quot;place&quot;") && html.includes("sat-ring"));
  assert.ok(!satHtml({ frame: f, rings: [], water: false, label: "" }).includes("seasonality"));
  const closer = satHtml({ frame: frameAt(-65, 0, 14), rings: [], water: true, label: "" });
  assert.ok(closer.includes("g/14/") && closer.includes("seasonality/13/") && !closer.includes("seasonality/14/"));
  assert.match(scaleOf(f).text, /^[125]0* k?m$/);
  assert.ok(frameOfBasin(square).z >= 7);
});

test("the sheet names its sources and its limits", () => {
  const t = sheetText({ fish: "Paracheirodon axelrodi", basin: "Rio Negro", url: "https://basinmap.org/habitat?species=4CPDX", date: "2026-12-26", range: [], year: ["Rain all year."], months: null, land: [], water: "", fishes: [{ name: "Copella nattereri", common: "", note: "" }], total: 2, place: null, downloads: ["10.15468/dl.x"] });
  assert.match(t, /https:\/\/doi\.org\/10\.15468\/dl\.x/);
  assert.match(t, /no expert has reviewed it/);
  assert.match(t, /FishBase/);
  assert.ok(!/One collecting place|Whole range/.test(t));
});
