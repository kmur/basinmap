// Stage 13 unit tests for src/frontend/viewstate.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeView, forOtherMap, hasView, opacityDiff, parseView, pointsFileUrl } from "../src/frontend/viewstate.ts";

const TODAY = "2026-12-09";

test("a full view survives the round trip", () => {
  const v = {
    dataset: "killifish",
    report: { report: "basin", level: "06", basin: "7060073990", shard: "basins/7060073990.json" },
    taxon: { kind: "genus", label: "Nothobranchius" },
    hide: ["approved"],
    level: "08",
    metric: "month_precip",
    month: 2,
    lockScale: true,
    background: "gibs",
    date: "2026-12-01",
    compare: true,
    date2: "2026-06-02",
    comparePos: 30,
    hillshade: true,
    elevation: true,
    terrain: 1.5,
    opacity: { basins: 0.3, records: 0.8 },
    years: [1950, 2020],
    pin: { level: "06", id: "7060041230", shard: "basins/7060041230.json" },
    camera: { lng: -121.123456, lat: 44.98765, zoom: 6.789, bearing: 12.34, pitch: 45.6 },
  };
  const q = encodeView(v);
  assert.match(q, /^dataset=killifish&report=basin&level=06&basin=7060073990&shard=basins\/7060073990.json&taxon=genus:Nothobranchius/);
  assert.match(q, /&v=-121.1235,44.9877,6.79,12.3,45.6$/);
  assert.ok(!q.includes(" "), q);
  const back = parseView(`?${q}`, TODAY);
  assert.deepEqual(back.taxon, v.taxon);
  assert.deepEqual(back.report, v.report);
  assert.deepEqual(back.hide, ["approved"]);
  assert.equal(back.level, "08");
  assert.equal(back.metric, "month_precip");
  assert.equal(back.month, 2);
  assert.equal(back.lockScale, true);
  assert.equal(back.background, "gibs");
  assert.equal(back.date, "2026-12-01");
  assert.equal(back.compare, true);
  assert.equal(back.date2, "2026-06-02");
  assert.equal(back.comparePos, 30);
  assert.equal(back.hillshade, true);
  assert.equal(back.elevation, true);
  assert.equal(back.terrain, 1.5);
  assert.deepEqual(back.opacity, { basins: 0.3, records: 0.8 });
  assert.deepEqual(back.years, [1950, 2020]);
  assert.deepEqual(back.pin, v.pin);
  assert.deepEqual(back.camera, { lng: -121.1235, lat: 44.9877, zoom: 6.79, bearing: 12.3, pitch: 45.6 });
  assert.ok(hasView(back));
});

test("defaults stay out of the link; a flat camera has three numbers", () => {
  assert.equal(encodeView({ dataset: "killifish" }), "dataset=killifish");
  assert.equal(encodeView({ level: "auto", hide: [], camera: { lng: 1, lat: 2, zoom: 3, bearing: 0, pitch: 0 } }), "v=1,2,3");
  assert.equal(encodeView({ compare: false, date2: "2026-01-01", comparePos: 50 }), "");
  assert.equal(opacityDiff({ basins: 0.65, outlines: 1, background: 1, hillshade: 0.55, elevation: 0.6, records: 1, approved: 1 }), undefined);
  assert.deepEqual(opacityDiff({ basins: 0.2, outlines: 1 }), { basins: 0.2 });
  assert.ok(!hasView(parseView("?dataset=killifish", TODAY)));
  assert.equal(encodeView({ taxon: { kind: "species", label: "Aphanius iberus" } }), "taxon=species:Aphanius%20iberus");
  assert.deepEqual(parseView("?taxon=species:Aphanius%20iberus", TODAY).taxon, { kind: "species", label: "Aphanius iberus" });
});

test("anything malformed or unsafe is dropped", () => {
  const v = parseView("?dataset=../x&taxon=evil:x&hide=basins,nope&lvl=99x&m=<script>&mo=13&th=-5&bg=http://x&d=2027-01-01&cmp=1&d2=nope&cp=500"
    + "&relief=zz&t3=9&op=basins:150,unknown:20,records:abc&y=2020-1990&pin=06:123:../../x.json&v=200,95,3", TODAY);
  assert.equal(v.dataset, undefined);
  assert.equal(v.taxon, undefined);
  assert.deepEqual(v.hide, ["basins"]);
  assert.equal(v.level, undefined);
  assert.equal(v.metric, undefined);
  assert.equal(v.month, undefined);
  assert.equal(v.threshold, undefined);
  assert.equal(v.background, undefined);
  assert.equal(v.date, undefined, "future imagery date");
  assert.equal(v.compare, true);
  assert.equal(v.date2, undefined);
  assert.equal(v.comparePos, undefined);
  assert.equal(v.hillshade, undefined);
  assert.equal(v.terrain, undefined);
  assert.equal(v.opacity, undefined);
  assert.equal(v.years, undefined);
  assert.equal(v.pin, undefined);
  assert.equal(v.camera, undefined, "latitude beyond Web Mercator");
});

test("spread over time travels in links", async () => {
  const { encodeView, parseView } = await import("../src/frontend/viewstate.ts");
  assert.equal(encodeView({ spread: 0 }).includes("sp=all"), true);
  assert.equal(parseView("?sp=1930").spread, 1930);
  assert.equal(parseView("?sp=all").spread, 0);
  assert.equal(parseView("?sp=19x0").spread, undefined);
  assert.equal(parseView("?sp=1200").spread, undefined);
});

test("dot colours: dc and dg round-trip; bad values dropped", () => {
  const v = parseView("?dc=genus&dg=Fundulopanchax", "2026-12-11");
  assert.equal(v.dots, "genus");
  assert.equal(v.dotsOnly, "Fundulopanchax");
  assert.equal(encodeView(v), "dc=genus&dg=Fundulopanchax");
  const bad = parseView("?dc=rainbow&dg=%3Cscript%3E", "2026-12-11");
  assert.equal(bad.dots, undefined);
  assert.equal(bad.dotsOnly, undefined);
});

test("species page in the address (2026-12-11)", () => {
  const v = parseView("?report=species&species=5000051&taxon=species:Aphyosemion%20australe", "2026-12-11");
  assert.deepEqual(v.report, { report: "species", species: "5000051" });
  assert.match(encodeView(v), /^report=species&species=5000051&taxon=species:Aphyosemion%20australe$/);
});

test("2026-12-12: a combined countries report survives the address", () => {
  const v = parseView("?report=countries&countries=PA%2CCR%2CCO", "2026-12-12");
  assert.deepEqual(v.report, { report: "countries", countries: "PA,CR,CO" });
  assert.equal(encodeView(v), "report=countries&countries=PA,CR,CO");
});

test("multi-species ?species=K1,K2 round-trips and single species does not populate v.species", () => {
  const single = parseView("?species=FL4M", "2026-12-12");
  assert.equal(single.species, undefined);

  const multi = parseView("?species=FL4M,D559C,bad!,FL4M,33HRJ", "2026-12-12");
  assert.deepEqual(multi.species, ["FL4M", "D559C", "33HRJ"]);
  assert.equal(encodeView(multi), "species=FL4M,D559C,33HRJ");
  assert.equal(hasView(multi), true);

  const reportSame = parseView("?report=species&species=FL4M,D559C", "2026-12-12");
  assert.equal(reportSame.species, undefined);
});

test("2026-12-19: label= names a species list and survives the round trip", () => {
  const v = parseView("?species=72PBS,4QXYZ,ABC12&label=Rivulus%20(AKA%20catalogue)%3Cb%3E", "2026-12-19");
  assert.equal(v.groupLabel, "Rivulus (AKA catalogue) b");
  assert.equal(parseView(`?${encodeView(v)}`, "2026-12-19").groupLabel, "Rivulus (AKA catalogue) b");
  const several = parseView("?taxon=genus:Etheostoma,genus:Percina&label=Darters", "2026-12-25"); // 2026-12-25: several groups together
  assert.equal(several.groupLabel, "Darters");
  assert.equal(parseView(`?${encodeView(several)}`, "2026-12-25").groupLabel, "Darters");
  assert.equal(parseView("?taxon=genus:Percina&label=Darters", "2026-12-25").groupLabel, undefined);
  assert.equal(parseView("?label=Rivulus", "2026-12-19").groupLabel, undefined); // only with a species list
  assert.equal(parseView(`?species=A1,B2&label=${"x".repeat(90)}`, "2026-12-19").groupLabel?.length, 60);
});

test("points= takes an https file and its label, and stays in the address", () => {
  const v = parseView("?dataset=killifish&points=https%3A%2F%2Fclub.example.org%2Fkmi.geojson&pointsLabel=Club%20%3Cb%3Elocalities%3C%2Fb%3E");
  assert.equal(v.pointsUrl, "https://club.example.org/kmi.geojson");
  assert.equal(v.pointsLabel, "Club b localities /b");
  const again = parseView(`?${encodeView(v)}`);
  assert.equal(again.pointsUrl, v.pointsUrl);
  assert.equal(again.pointsLabel, v.pointsLabel);
  for (const bad of ["http://club.example.org/a.json", "https://user:pw@club.example.org/a.json", "javascript:alert(1)", "https://localhost/a.json", "x".repeat(1001)]) {
    assert.equal(pointsFileUrl(bad), null, bad);
  }
  assert.equal(parseView("?pointsLabel=Only").pointsLabel, undefined);
});

test("fading the other dots travels in the address", () => {
  assert.equal(parseView("?m=threatened_count&fd=1").fadeOthers, true);
  assert.equal(parseView("?m=threatened_count&fd=yes").fadeOthers, undefined);
});

test("the open basin is in the address, but not beside a report or in an embedded map", () => {
  assert.equal(encodeView({ dataset: "cyprinidae", river: "7060041400" }), "dataset=cyprinidae&river=7060041400");
  assert.doesNotMatch(encodeView({ river: "7060041400", report: { report: "maps" } }), /river/);
  assert.doesNotMatch(encodeView({ river: "7060041400", embed: true }), /river/);
});

test("2027-01-01: rivers, lakes and a picked lake travel in the address; anything else is dropped", () => {
  const v = parseView("?show=lakes,rivers,moon,lakes&lake=bl-0002");
  assert.deepEqual([v.show, v.lake], [["lakes", "rivers"], "bl-0002"]);
  assert.match(encodeView(v), /show=lakes,rivers&lake=bl-0002/);
  assert.equal(parseView("?lake=javascript:1&show=x").lake, undefined);
  assert.equal(parseView("?show=x").show, undefined);
});

test("2027-01-01: another map keeps the view and drops the species of the map left behind", () => {
  const next = (q: string) => forOtherMap(new URLSearchParams(q)).toString();
  assert.equal(next("dataset=percidae&species=323XG,323XH&label=Darters&v=1,2,3&pl=US"), "dataset=percidae&v=1%2C2%2C3&pl=US");
  assert.equal(next("report=species&species=323XG&bg=none"), "bg=none");
  assert.equal(next("report=basin&level=06&basin=7060073990&shard=basins/7060073990.json"), "report=basin&level=06&basin=7060073990&shard=basins%2F7060073990.json");
  assert.equal(next("hl=1&dg=Nothobranchius&ov=cichlidae&rk=intro&taxon=family:Percidae&y=1900-1950"), "taxon=family%3APercidae&y=1900-1950");
});

test("2027-01-01: a country written in full in the address is the same as pl, once", () => {
  for (const q of ["country=MY", "countries=MY,US-FL", "pl=MY&country=TH"]) assert.ok(parseView(`?dataset=gobies&taxon=genus:Periophthalmus&${q}`, "2027-01-01").place, q);
  assert.equal(encodeView(parseView("?taxon=genus:Periophthalmus&country=MY", "2027-01-01")), "taxon=genus:Periophthalmus&pl=MY");
  assert.deepEqual(parseView("?pl=MY&country=TH", "2027-01-01").place, ["MY"]);
  assert.equal(parseView("?report=country&country=MY", "2027-01-01").place, undefined);
  assert.equal(parseView("?country=Malaysia", "2027-01-01").place, undefined);
});
