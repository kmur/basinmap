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

test("steps for a map, leaving out what it cannot show", () => {
  const full = demoSteps({ mapTitle: "Cichlids", climate: "monthly", taxonLabel: "Apistogramma", taxonKind: "genus", satellite: true });
  assert.deepEqual(full.map((s) => s.id), ["intro", "climate", "taxon", "records", "basin", "background", "end"]);
  assert.match(full[1].caption, /January air temperature/);
  assert.match(full[2].caption, /Apistogramma \(genus\)/);
  assert.equal(full[full.length - 1].ms, 0);
  const bare = demoSteps({ mapTitle: "Demo", climate: "none", taxonLabel: "", taxonKind: "", satellite: false });
  assert.deepEqual(bare.map((s) => s.id), ["intro", "records", "basin", "end"]);
  assert.match(demoSteps({ mapTitle: "X", climate: "annual", taxonLabel: "Aphyosemion australe", taxonKind: "species", satellite: false })[2].caption, /: Aphyosemion australe\./);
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
