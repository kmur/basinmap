// 2026-12-13: the autoplay demo's steps (src/frontend/demo.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { busiestGenus, demoIsStory, demoSteps, scriptStepMs, dotFitsStory, genusFitsPlace, parseDemo, pickTourDot, pickTourGenus, taxonFitsPlace } from "../src/frontend/demo.ts";

test("which demo a link asks for", () => {
  assert.equal(parseDemo("?dataset=x"), null);
  assert.deepEqual(parseDemo("?demo=1"), { taxon: null });
  assert.deepEqual(parseDemo("?demo="), { taxon: null });
  assert.deepEqual(parseDemo("?demo=genus:Apistogramma"), { taxon: { kind: "genus", label: "Apistogramma" } });
  assert.deepEqual(parseDemo("?demo=species:Aphyosemion%20australe"), { taxon: { kind: "species", label: "Aphyosemion australe" } });
  assert.deepEqual(parseDemo("?demo=genus:<b>x"), { taxon: null }, "odd names are ignored");
  assert.deepEqual(parseDemo("?demo=order:Perciformes"), { taxon: null });
});

test("the group shown when none is named: the genus with most records", () => {
  assert.equal(busiestGenus([{ genus: "A", occurrence_count: 5 }, { genus: "B", occurrence_count: 3 }, { name: "B x", occurrence_count: 4 }]), "B");
  assert.equal(busiestGenus([]), "");
});

test("a tour of the map as it is (2026-12-13)", () => {
  const base = { mapTitle: "Cichlids", caption: "", layerLabel: "", layerMonthly: false, monthName: "", rainfall: "none" as const,
    taxonLabel: "", taxonKind: "", taxonFromMap: false, firstGenus: "", overlays: [] as string[] };
  // a monthly colouring with a group and overlays: Play, one genus alone, the overlaid maps, and back
  const fl = demoSteps({ ...base, mapTitle: "Catfishes", caption: "Never release", layerLabel: "Air temperature, January (°C)", layerMonthly: true,
    monthName: "January", taxonLabel: "Loricariidae", taxonKind: "family", taxonFromMap: true, firstGenus: "Pterygoplichthys", overlays: ["Cichlids", "Characins"] });
  assert.deepEqual(fl.map((s) => s.id), ["intro", "layer", "play", "taxon", "isolate", "overlays", "records", "basin", "back", "end"]);
  assert.match(fl[0].caption, /^Never release: every dot/);
  assert.match(fl[1].caption, /coloured by air temperature, January/);
  assert.match(fl[3].caption, /^The dots are Loricariidae \(family\)/);
  assert.match(fl[5].caption, /Cichlids, Characins/);
  // no colouring: rainfall, then rainfall by month with Play
  const bare = demoSteps({ ...base, rainfall: "monthly" });
  assert.deepEqual(bare.map((s) => s.id), ["intro", "rain", "rainmonth", "records", "basin", "back", "end"]);
  assert.deepEqual(demoSteps({ ...base }).map((s) => s.id), ["intro", "records", "basin", "back", "end"]);
  assert.match(demoSteps({ ...base, taxonLabel: "Apistogramma", taxonKind: "genus" })[1].caption, /Pick a species, genus or family: here Apistogramma \(genus\)/);
  assert.equal(fl[fl.length - 1].ms, 0);
  // 2026-12-14: a story tour (demo=story) keeps the story's own steps and leaves out the general how-to ones
  const st = demoSteps({ ...base, mapTitle: "Catfishes", layerLabel: "Air temperature, January (°C)", layerMonthly: true, monthName: "January",
    taxonLabel: "Loricariidae", taxonKind: "family", taxonFromMap: true, firstGenus: "Pterygoplichthys", overlays: ["Cichlids"], story: true });
  assert.deepEqual(st.map((s) => s.id), ["intro", "layer", "play", "taxon", "overlays", "records", "back", "end"]);
  assert.deepEqual(demoSteps({ ...base, rainfall: "monthly", taxonLabel: "Apistogramma", taxonKind: "genus", story: true }).map((s) => s.id),
    ["intro", "records", "back", "end"]);
  const placed = demoSteps({ ...base, placeNote: "Here.", story: true }).map((s) => s.id);
  assert.deepEqual(placed, ["intro", "records", "basin", "back", "end"]);
  assert.equal(demoIsStory("?embed=1&demo=story"), true);
  assert.equal(demoIsStory("?embed=1&demo=1"), false);
  assert.deepEqual(parseDemo("?demo=story"), { taxon: null });
});

test("the tour setting in embed links (2026-12-13)", async () => {
  const D = await import("../src/frontend/demo.ts");
  assert.equal(D.parseDemo("?demo=0"), null, "off: no tour");
  assert.equal(D.demoButtonOff("?embed=1&demo=0"), true);
  assert.equal(D.demoButtonOff("?embed=1"), false);
  assert.equal(D.withDemo("https://basinmap.org/?d=x#species=a", "genus:Apistogramma"), "https://basinmap.org/?d=x&demo=genus:Apistogramma#species=a");
  assert.equal(D.withDemo("https://basinmap.org/?d=x&demo=1", ""), "https://basinmap.org/?d=x", "button: no parameter");
  assert.equal(D.withDemo("https://basinmap.org/?d=x", "0"), "https://basinmap.org/?d=x&demo=0");
});

test("conservation and science maps: the tour says how to read the colours (2026-12-13)", async () => {
  const D = await import("../src/frontend/demo.ts");
  const base = { mapTitle: "Killifish", caption: "", layerMonthly: false, monthName: "", rainfall: "monthly" as const,
    taxonLabel: "", taxonKind: "", taxonFromMap: false, firstGenus: "", overlays: [] as string[] };
  const t = D.demoSteps({ ...base, layerLabel: "Threatened-species records (CR/EN/VU)", layerId: "threatened_count" });
  assert.match(t[1].caption, /records GBIF already publishes/);
  assert.equal(t[1].ms, 8000);
  assert.ok(!t.some((s: any) => s.id === "rain"), "the map's own colouring, not rainfall");
  const g = D.demoSteps({ ...base, layerLabel: "Few GBIF records", layerId: "sparse_records" });
  assert.match(g[1].caption, /not sampled, not that the fish is absent/);
  const sp = D.demoSteps({ ...base, layerLabel: "the year it was first recorded in each basin", layerId: "spread", taxonLabel: "Channa argus", taxonKind: "species", taxonFromMap: true });
  assert.match(sp[1].caption, /coloured by the year it was first recorded/);
  assert.match(sp[2].caption, /^The dots are Channa argus;/);
});

test("the tour zooms to a dot that fits the story, not just the busiest (2026-12-14)", () => {
  // a busy introduced guppy dot on an island against a threatened killifish in a red basin
  const guppy = { count: 494, basinValue: 0, fits: dotFitsStory("threatened_count", "LC", true) };
  const killi = { count: 12, basinValue: 40, fits: dotFitsStory("threatened_count", "EN", false) };
  assert.equal(pickTourDot([guppy, killi]), 1);
  // with nothing fitting, the basin the colouring marks highest, then most records
  assert.equal(pickTourDot([{ count: 50, basinValue: 1, fits: false }, { count: 5, basinValue: 9, fits: false }]), 1);
  assert.equal(pickTourDot([{ count: 5, basinValue: 0, fits: true }, { count: 50, basinValue: 0, fits: true }]), 1);
  assert.equal(pickTourDot([]), -1);
  // native records fit other colourings; introduced ones fit the introduced, spread and downstream layers
  assert.equal(dotFitsStory("env_air_temp_c", "", true), false);
  assert.equal(dotFitsStory("", "", false), true);
  assert.equal(dotFitsStory("introduced_species", "", true), true);
});

test("the threatened killifish example leaves livebearers out (2026-12-14)", async () => {
  const S = await import("../src/frontend/storydata.ts");
  const ex = S.CONS_EXAMPLES.find((e) => e.id === "cons-threatened")!;
  assert.match(ex.view, /taxon=family:Nothobranchiidae,genus:Pachypanchax&m=threatened_count/);
});

test("the fixed 16 °C temperature scale is kept in links (2026-12-14)", async () => {
  const V = await import("../src/frontend/viewstate.ts");
  const C = await import("../src/frontend/climate.ts");
  const v: any = V.parseView("?m=month_air_temp&mo=1&ms=tropical", "2026-12-14");
  assert.equal(v.monthScale, "tropical");
  assert.match(V.encodeView(v), /ms=tropical/);
  assert.equal(C.TROPICAL_BANDS.edges.indexOf(C.TROPICAL_SPLIT_C), 3);
  assert.equal(C.TROPICAL_BANDS.colors.length, C.TROPICAL_BANDS.edges.length);
});

test("everyday names for genera (2026-12-14)", async () => {
  const C = await import("../src/frontend/commonnames.ts");
  assert.equal(C.genusCommonName("Oreochromis"), "tilapias");
  assert.equal(C.genusCommonName("Oreochromis niloticus"), "");
  assert.equal(C.genusCommonName("Aphyosemion"), "");
});

test("the tour opens a basin with the map's records, not a sliver or a lake (2026-12-14)", async () => {
  const D = await import("../src/frontend/demo.ts");
  assert.equal(D.pickTourBasin([{ id: "sliver", records: 30, areaKm2: 4.1 }, { id: "creek", records: 12, areaKm2: 340 }]), "creek");
  assert.equal(D.pickTourBasin([{ id: "sea", records: 40, areaKm2: 900, lakePc: 85 }, { id: "drain", records: 9, areaKm2: 120 }]), "drain");
  assert.equal(D.pickTourBasin([{ id: "only", records: 3, areaKm2: 4 }]), "only");
  assert.equal(D.pickTourBasin([]), "");
  // a threatened species in the map leads the tour
  assert.equal(D.dotFitsStory("env_air_temp_c", "VU", false, true), true);
  assert.equal(D.dotFitsStory("env_air_temp_c", "", false, true), false);
});

test("a season colouring: the tour shows rainfall by month with Play (2026-12-14)", () => {
  const base = { mapTitle: "M", caption: "", layerLabel: "Dry season", layerMonthly: false, layerSeason: true, monthName: "January",
    rainfall: "monthly" as const, taxonLabel: "", taxonKind: "", taxonFromMap: false, firstGenus: "", overlays: [] };
  const ids = demoSteps(base).map((s) => s.id);
  assert.ok(ids.indexOf("rainmonth") > ids.indexOf("layer"));
  assert.ok(!demoSteps({ ...base, layerSeason: false }).some((s) => s.id === "rainmonth"));
});

test("a tour place and text from the link (tb=, tt=) (2026-12-14)", async () => {
  const V = await import("../src/frontend/viewstate.ts");
  const v: any = V.parseView("?embed=1&tb=-115.83,33.5&tt=Salt%20Creek%3A%20pupfish%20<b>", "2026-12-14");
  assert.deepEqual(v.tourAt, [-115.83, 33.5]);
  assert.equal(v.tourText, "Salt Creek: pupfish b");
  assert.match(V.encodeView(v), /tb=-115\.83,33\.5/);
  assert.equal((V.parseView("?tb=-115.83,33.5", "2026-12-14") as any).tourAt, undefined); // embeds only
  assert.equal((V.parseView("?embed=1&tb=500,10", "2026-12-14") as any).tourAt, undefined);
  const steps = demoSteps({ mapTitle: "M", caption: "", layerLabel: "", layerMonthly: false, monthName: "", rainfall: "none",
    taxonLabel: "", taxonKind: "", taxonFromMap: false, firstGenus: "", overlays: [], placeNote: "Salt Creek: pupfish." });
  assert.match(steps.find((s) => s.id === "records")!.caption, /^Salt Creek: pupfish\./);
});

test("2026-12-14: tilapias are never the tour's group outside Africa and the Middle East", () => {
  assert.equal(genusFitsPlace("Oreochromis", -62.93, -0.97), false); // Rio Negro
  assert.equal(genusFitsPlace("Oreochromis", 78, 20), false); // India
  assert.equal(genusFitsPlace("Oreochromis", 47, -19), false); // Madagascar: introduced
  assert.equal(genusFitsPlace("Oreochromis", 33, -1), true); // Lake Victoria
  assert.equal(genusFitsPlace("Coptodon", 35.5, 32.8), true); // Sea of Galilee
  assert.equal(genusFitsPlace("Apistogramma", -62.93, -0.97), true);
  const counts = new Map([["Oreochromis", 900], ["Apistogramma", 120], ["Geophagus", 80]]);
  assert.equal(pickTourGenus(counts, -62.93, -0.97), "Apistogramma");
  assert.equal(pickTourGenus(new Map([["Oreochromis", 900], ["Haplochromis", 50]]), 33, -1), "Oreochromis");
  assert.equal(pickTourGenus(new Map([["Oreochromis", 9]]), 78, 20), "");
});

test("2026-12-14: livebearers, cyprinids and farmed carps only in their native ranges", () => {
  // Poecilia and Gambusia: the Americas, not Hawaii or Asia
  assert.equal(taxonFitsPlace({ name: "Poecilia reticulata", genus: "Poecilia", family: "Poeciliidae" }, -66, 10), true); // Venezuela
  assert.equal(taxonFitsPlace({ name: "Poecilia reticulata", genus: "Poecilia" }, 55.5, -21), false); // Réunion
  assert.equal(taxonFitsPlace({ name: "Gambusia affinis", genus: "Gambusia" }, -157.9, 21.4), false); // Oʻahu
  assert.equal(taxonFitsPlace({ name: "Gambusia holbrooki", genus: "Gambusia" }, -2, 40), false); // Spain
  // cyprinids: North America, Africa and Eurasia only
  const barb = { name: "Enteromius paludinosus", genus: "Enteromius", family: "Cyprinidae" };
  assert.equal(taxonFitsPlace(barb, 33, -1), true);
  assert.equal(taxonFitsPlace(barb, -60, -3), false); // South America
  assert.equal(taxonFitsPlace(barb, 145, -35), false); // Australia
  assert.equal(taxonFitsPlace({ name: "Notropis atherinoides", genus: "Notropis", family: "Leuciscidae" }, -90, 40), true);
  assert.equal(taxonFitsPlace({ name: "Rasbora sp", genus: "Rasbora", family: "Danionidae" }, 47, -19), false); // Madagascar
  // Asian carps and farmed carps: never in North America
  for (const n of ["Hypophthalmichthys molitrix", "Hypophthalmichthys nobilis", "Ctenopharyngodon idella", "Mylopharyngodon piceus",
    "Cyprinus carpio", "Carassius auratus", "Carassius carassius"]) {
    assert.equal(taxonFitsPlace({ name: n, family: "Cyprinidae" }, -90, 38), false, n); // Mississippi
  }
  assert.equal(taxonFitsPlace({ name: "Hypophthalmichthys molitrix", family: "Xenocyprididae" }, 114, 30), true); // Yangtze
  assert.equal(taxonFitsPlace({ name: "Carassius auratus", family: "Cyprinidae" }, 10, 50), false); // goldfish in Germany
  assert.equal(taxonFitsPlace({ name: "Carassius carassius", family: "Cyprinidae" }, 10, 50), true); // crucian carp in Germany
  assert.equal(taxonFitsPlace({ name: "Cyprinus carpio", family: "Cyprinidae" }, 30, 46), true); // Danube delta
  assert.equal(taxonFitsPlace({ name: "Apistogramma agassizii", genus: "Apistogramma", family: "Cichlidae" }, -62.9, -1), true);
});

test("2026-12-14: the whole family Poeciliidae is native only to the Americas", () => {
  assert.equal(taxonFitsPlace({ name: "Xiphophorus hellerii", genus: "Xiphophorus", family: "Poeciliidae" }, -96, 18), true); // Mexico
  assert.equal(taxonFitsPlace({ name: "Xiphophorus hellerii", genus: "Xiphophorus", family: "Poeciliidae" }, 28, -26), false); // South Africa
  assert.equal(taxonFitsPlace({ name: "Xiphophorus maculatus", genus: "Xiphophorus", family: "Poeciliidae" }, 103, 1.3), false); // Singapore
  // African lampeyes are Procatopodidae now: untouched
  assert.equal(taxonFitsPlace({ name: "Lacustricola johnstoni", genus: "Lacustricola", family: "Procatopodidae" }, 34, -12), true);
});

test("a scripted step stays long enough to read (2026-12-14)", () => {
  assert.equal(scriptStepMs("short", undefined, false), 6000);
  assert.equal(scriptStepMs("x".repeat(400)), 12000);
  assert.equal(scriptStepMs("x".repeat(140)), 10000);
  assert.equal(scriptStepMs("anything", 5000), 5000);
  assert.equal(scriptStepMs("anything", undefined, true), 14000);
});
