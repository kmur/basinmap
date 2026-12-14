// 2026-12-13: the autoplay demo's steps (src/frontend/demo.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { busiestGenus, demoSteps, parseDemo } from "../src/frontend/demo.ts";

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
