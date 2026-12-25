import { test } from "node:test";
import assert from "node:assert/strict";
import { usgsTempText, basinSprings, basinSpringsLine, nearSpringNote, nearestSpring, springPopupHtml, springLabel, springRank, springsGeojson, validSprings } from "../src/frontend/springs.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const doc: any = {
  schema: "basinmap-springs/1",
  sources: { noaa: { title: "NOAA", url: "u", licence: "CC BY 4.0" }, osm: { title: "OSM", url: "u", licence: "ODbL" } },
  springs: [
    [-105.315, 30.823, "noaa", "Indian Hot Springs, TX", 47, "noaa:77"],
    [-105.34, 30.861, "noaa", "Red Bull Spring, TX", 37, "noaa:78"],
    [-21, 64, "osm", "<b>Hver</b>", null, "osm:node/1"],
  ],
  basins: { "06": { "7060": [0, 1] } },
};

test("validSprings checks the schema", () => {
  assert.ok(validSprings(doc));
  assert.equal(validSprings({ schema: "x", springs: [] }), null);
});

test("geojson carries source, name and temperature", () => {
  const g = springsGeojson(doc);
  assert.equal(g.features.length, 3);
  assert.deepEqual(g.features[2].properties, { src: "osm", name: "<b>Hver</b>", label: "<b>Hver</b>", rank: springRank(doc.springs[2]), t: -999, i: 2 });
});

test("popup is escaped and says the 1980 date", () => {
  assert.match(springPopupHtml(doc.springs[0], esc), /47 °C, as listed in 1980/);
  const h = springPopupHtml(doc.springs[2], esc);
  assert.match(h, /&lt;b>Hver/);
  assert.match(h, /openstreetmap.org\/node\/1/);
  assert.match(h, /no temperature given/);
});

test("basin line: count and warmest", () => {
  const s = basinSprings(doc, "6", "7060");
  assert.equal(s.count, 2);
  assert.equal(s.warmest?.[3], "Indian Hot Springs, TX");
  assert.match(basinSpringsLine(s, esc), /2 listed, measured or mapped.*47 °C/);
  assert.equal(basinSpringsLine(basinSprings(doc, "08", "7060"), esc), "");
});

test("nearest spring within 5 km", () => {
  const hit = nearestSpring(doc, -105.33, 30.84);
  assert.equal(hit?.row[3], "Indian Hot Springs, TX");
  assert.ok(hit && hit.km < 5);
  assert.equal(nearestSpring(doc, -100, 30.8), null);
  assert.match(nearSpringNote(hit, esc), /Nearest listed spring:.*km away \(47 °C\), from NOAA/);
  assert.equal(nearSpringNote(null, esc), "");
});

test("USGS measured springs: how the temperature was measured, and a link to the site", () => {
  const row: any = [-97.77, 30.26, "usgs", "Barton Springs at Austin, TX", 21.9, "usgs:USGS-08155500", { cold: 20.6, cold_month: 1, n: 3640, from: 2016, to: 2026, how: "daily" }];
  assert.equal(usgsTempText(row), "median 21.9 °C over 3,640 daily means, 2016–2026; coldest month January, 20.6 °C");
  const h = springPopupHtml(row, esc);
  assert.match(h, /waterdata\.usgs\.gov\/monitoring-location\/USGS-08155500\//);
  assert.match(h, /USGS water data, measured/);
  const one: any = [-81, 28, "usgs", "X", 22, "usgs:USGS-1", { n: 1, from: 1990, to: 1990, how: "samples" }];
  assert.equal(usgsTempText(one), "median 22.0 °C over 1 field measurement, 1990");
});

test("state-list springs: Florida's flow class and county, Texas's USGS site link, no temperature", () => {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const fl = springPopupHtml([-81.3394, 28.9473, "fl", "Volusia Blue Spring", null, "fl:1", { county: "Volusia", magnitude: "1" }] as any, esc);
  assert.match(fl, /no temperature given/);
  assert.match(fl, /magnitude 1 spring \(flow over 2\.8 m³\/s\), Volusia County/);
  assert.match(fl, /Florida Geological Survey springs list/);
  const tx = springPopupHtml([-97.7742, 30.2637, "tx", "Upper Barton Springs", null, "tx:08155395", { site: "08155395" }] as any, esc);
  assert.match(tx, /monitoring-location\/USGS-08155395\//);
  assert.match(tx, /Springs of Texas \(USGS and Texas Water Development Board\)/);
  const bad = springPopupHtml([-97, 30, "tx", "X", null, "tx:1", { site: "javascript:x" }] as any, esc);
  assert.doesNotMatch(bad, /href/);
});

test("Water Quality Portal: a listed spring's measured temperature names the agency and links the station", () => {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const fl = springPopupHtml([-82.5933, 29.8503, "fl", "Hornsby Spring", 22.4, "fl:9", { county: "Alachua", magnitude: "1",
    t: { n: 12, from: 1998, to: 1999, org: "Alachua County Environmental Protection Department (Florida)", station: "Hornsby Spring", id: "21FLACEP-HORNSBY", m: 40 } }] as any, esc);
  assert.match(fl, /median 22\.4 °C over 12 field measurements, 1998–1999/);
  assert.match(fl, /Temperature measured by Alachua County Environmental Protection Department \(Florida\) at Hornsby Spring, 40 m away/);
  assert.match(fl, /waterqualitydata\.us\/provider\/STORET\/21FLACEP\/21FLACEP-HORNSBY\//);
  assert.match(fl, /Alachua County/);
  const own = springPopupHtml([-84.3, 30.2, "wqp", "Wakulla Springs boil", 20.8, "wqp:21FLBRA-3", { n: 2, from: 2015, to: 2016, how: "samples", org: "FL DEP" }] as any, esc);
  assert.match(own, /Measured by FL DEP/);
  assert.match(own, /Water Quality Portal, measured/);
  const bad = springPopupHtml([-84.3, 30.2, "wqp", "X", 20, "wqp:a\"b", { n: 1 }] as any, esc);
  assert.doesNotMatch(bad, /href/);
});

test("short labels on the map, the largest springs first (2026-12-25)", () => {
  assert.equal(springLabel("RAINBOW NUMBER 4 SPRING NEAR DUNNELLON, FL."), "Rainbow Number 4 Spring");
  assert.equal(springLabel("Ichetucknee Blue Hole"), "Ichetucknee Blue Hole");
  assert.equal(springLabel("SPRING OF THE LAKE"), "Spring of the Lake");
  assert.ok(springRank([0, 0, "usgs", "Big", 22, null, { magnitude: 1 }] as any) < springRank([0, 0, "usgs", "Small", 22, null, { magnitude: 5 }] as any));
  assert.ok(springRank([0, 0, "usgs", "Named", 22, null, {}] as any) < springRank([0, 0, "usgs", "", 22, null, {}] as any));
});

test("one spring from two lists is named once on the map (2026-12-25)", () => {
  const row = (x: number, y: number, name: string, t: number | null = null): any => [x, y, "fl", name, t, "", {}];
  const f = springsGeojson({ springs: [row(-82.7, 29.3, "Wekiva Springs"), row(-82.701, 29.301, "WEKIVA SPRINGS", 22), row(-81.4, 28.7, "Wekiva Springs")] } as any).features;
  assert.deepEqual(f.map((x: any) => x.properties.label), ["", "Wekiva Springs", "Wekiva Springs"]);
});
