// What "basins" means in "About the data": maps that draw the whole world, maps that draw only their own basins, fishes
// and other animals. map-views.json must agree with the table of basins and maps it was made with.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basinNumbers, basinNumbersHtml } from "../src/frontend/basinnumbers.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf8"));
const views = read("map-views.json"), table = read("basin-maps.json");
const manifest = (id: string, basins: number, more = {}) => ({ current_version: views.basins[id][0], counts: { basins, ...more } });

test("a map of the whole world says how many basins hold records, and that it draws the others", () => {
  for (const [id, drawn] of [["siluriformes", 16422], ["dendrobatidae", 16401], ["melanotaeniidae", 16397]] as [string, number][]) {
    const [, records, named] = views.basins[id], html = basinNumbersHtml(manifest(id, drawn), views.basins[id]);
    assert.ok(records < drawn / 2, id);
    assert.match(html, new RegExp(`with records:</strong> ${records.toLocaleString("en-US")}, ${named.toLocaleString("en-US")} of them with a record named to species`));
    assert.match(html, new RegExp(`drawn:</strong> ${drawn.toLocaleString("en-US")}, also where`));
  }
});

test("a map that draws only basins with records says one thing", () => {
  const html = basinNumbersHtml(manifest("crocodilians", views.basins.crocodilians[1]), views.basins.crocodilians);
  assert.match(html, /with records:/); assert.doesNotMatch(html, /drawn/);
});

test("the manifest's own numbers win; another release's are not used", () => {
  assert.deepEqual(basinNumbers(manifest("gobies", 16400, { basins_with_records: 3000, basins_with_species: 2900 }), views.basins.gobies), { drawn: 16400, records: 3000, named: 2900 });
  assert.deepEqual(basinNumbers({ current_version: "v9", counts: { basins: 16400 } }, views.basins.gobies), { drawn: 16400, records: null, named: null });
  assert.deepEqual(basinNumbers({ current_version: "v9", counts: { basins: 500 } }, null), { drawn: 500, records: 500, named: null });
  assert.doesNotMatch(basinNumbersHtml({ current_version: "v9", counts: { basins: 16400 } }, null), /with records:/);
});

test("the numbers are those of the table of basins and maps", () => {
  const n: number[] = table.maps.map(() => 0);
  for (const t of Object.values(table.basins) as string[]) t.split(".").forEach((p, part) => { const v = parseInt(p || "0", 36); for (let b = 0; b < 26; b++) if (Math.floor(v / 2 ** b) % 2) n[part * 26 + b]++; });
  table.maps.forEach(([id, version]: string[], i: number) => {
    assert.equal(views.basins[id][0], version, id); assert.equal(views.basins[id][1], n[i], id);
    assert.ok(views.basins[id][2] <= n[i], id);
  });
});
