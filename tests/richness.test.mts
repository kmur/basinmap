// 2026-12-24: basins by fish species over all maps (src/frontend/richness.ts) and its data file
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bandOf, opensOnAllFishes, parseRichness, richnessExpression, ALL_FISHES, overEveryMap, parseStudy, priorityOf } from "../src/frontend/richness.ts";
import { DEFAULT_METRIC, METRICS, metricById } from "../src/frontend/report.ts";
import { parseView } from "../src/frontend/viewstate.ts";

const bands = { edges: [0, 1, 10], colors: ["none", "few", "many"] };
const r = { fine: { "731801": 118, "731802": 4 }, wide: { "731": 200 } };

test("bands and fills", () => {
  assert.deepEqual([0, 1, 9, 10, 500].map((n) => bandOf(bands.edges, n)), [0, 1, 1, 2, 2]);
  assert.deepEqual(richnessExpression(r, "06", bands)[2].slice(2), [[731802], "few", [731801], "many", "none"]);
  assert.deepEqual(richnessExpression(r, "03", bands)[2].slice(2), [[731], "many", "none"]);
  assert.equal(richnessExpression(r, "08", bands)[2][1][0], "floor", "a small catchment takes the basin it lies in");
  assert.equal(richnessExpression(null, "06", bands), "rgba(0,0,0,0)");
});

test("only the bare address opens on it; every link keeps its own view", () => {
  assert.ok(opensOnAllFishes("", "", false));
  assert.ok(opensOnAllFishes("?map=1", "", false));
  for (const s of ["?dataset=percidae", "?v=1,2,3", "?embed=1", "?map=1&river=7060041400", "?hide=records", "?taxon=species:Salmo trutta", "?utm=x"]) assert.ok(!opensOnAllFishes(s, "", false), s);
  assert.ok(!opensOnAllFishes("", "#5/1/2", false));
  assert.ok(!opensOnAllFishes("", "", true), "a bare map in a page's frame stays as it was");
  assert.equal(DEFAULT_METRIC, "none", "a link that names no colouring means outlines, as before");
  assert.equal(parseView("?m=all_fishes&hide=records", "2026-12-24").metric, ALL_FISHES);
});

test("the data file matches the colouring", () => {
  const doc = JSON.parse(fs.readFileSync(new URL("../src/frontend/data/basin-richness.json", import.meta.url), "utf8"));
  const got = parseRichness(doc)!;
  assert.ok(Object.keys(got.fine).length > 9000 && Object.keys(got.wide).length > 250);
  assert.ok(Object.entries(got.fine).every(([c, n]) => /^\d{6}$/.test(c) && n > 0 && n <= got.wide[c.slice(0, 3)]), "a basin has no more species than the river system it is part of");
  const m = metricById(ALL_FISHES);
  assert.equal(m.id, ALL_FISHES);
  assert.equal(m.bands!.edges.length, m.bands!.labels.length);
  assert.equal(parseRichness({}), null);
});

test("the study colours: the real file, and one band per class", () => {
  const doc = JSON.parse(fs.readFileSync(new URL("../src/frontend/data/basin-study.json", import.meta.url), "utf8"));
  const s = parseStudy(doc)!;
  assert.ok(Object.values(s.fish_studied.fine).every((x) => x >= 1 && x <= 4));
  assert.ok(Object.keys(s.fish_narrow.fine).length > 1000);
  assert.equal(parseStudy({ schema: "x" }), null);
  for (const id of ["fish_studied", "fish_narrow", "fish_urgent", "fish_priority"]) {
    const m = METRICS.find((x) => x.id === id)!;
    assert.equal(m.bands!.edges.length, m.bands!.labels!.length);
    assert.equal(m.bands!.edges.length, m.bands!.colors.length);
    assert.ok(overEveryMap(id));
  }
});

test("where to protect, where to look first: classes from range, threat and sampling (2026-12-25)", () => {
  assert.deepEqual(priorityOf({ a: 4, b: 1, c: 3, d: 2, e: 1 }, { a: 2, b: 1, c: 5, d: 3, e: 0 }, { c: 1, d: 2, e: 4 }), { a: 1, b: 2, c: 3, d: 4 });
});
