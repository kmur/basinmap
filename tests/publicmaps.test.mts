// Test copies of a map stay out of every menu, count and list; the numbers of maps come from the public catalog.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { INTERNAL_MAPS, isPublicMap, publicMaps } from "../src/frontend/publicmaps.ts";
import { normalizeCatalog } from "../src/frontend/explore.ts";
import { ATLAS } from "../src/frontend/atlasnumbers.ts";

const root = new URL("../", import.meta.url), read = (f: string) => readFileSync(new URL(f, root), "utf8");
const defined = readdirSync(new URL("data-pipeline/datasets/", root)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

test("an internal map is left out, by its mark or by its name in older catalogs", () => {
  const doc = { datasets: [{ id: "default" }, { id: "siluriformes-base" }, { id: "gobies", visibility: "public" }, { id: "copy", visibility: "internal" }, null, {}] };
  assert.deepEqual(publicMaps(doc).map((d) => d.id), ["default", "gobies"]);
  assert.deepEqual(publicMaps(null), []);
  const e = normalizeCatalog({ datasets: [{ id: "copy", visibility: "internal", manifest_path: "/releases/datasets/copy/manifest.json" }] }).find((d) => d.id === "copy")!;
  assert.equal(isPublicMap(e), false);
});

test("the number of maps, and every generated list of maps, hold the published ones only", () => {
  const maps = JSON.parse(read("src/frontend/data/basin-maps.json")).maps.map((m: string[]) => m[0]), views = JSON.parse(read("src/frontend/data/map-views.json"));
  assert.equal(ATLAS.maps, maps.length); assert.deepEqual(Object.keys(views.basins).sort(), [...maps].sort());
  for (const id of maps) { assert.ok(!INTERNAL_MAPS.has(id), id); if (id !== "default") assert.ok(defined.includes(id), `${id} has no file in data-pipeline/datasets/`); }
  for (const id of INTERNAL_MAPS) assert.ok(!existsSync(new URL(`data-pipeline/datasets/${id}.json`, root)), id);
});

test("every page that reads the catalog leaves internal maps out", () => {
  for (const f of ["pagedata", "pagesearch", "speciesdata", "river", "place", "app"]) assert.match(read(`src/frontend/${f}.ts`), /publicMaps\(|isPublicMap\(/, f);
  assert.match(read("src/frontend/embed.html"), /x\.visibility !== "internal"/);
});

test("the text about a map names no number of species, which changes with each build", () => {
  for (const id of defined) assert.doesNotMatch(String(JSON.parse(read(`data-pipeline/datasets/${id}.json`)).description || ""), /^(\d+|twenty|thirty|forty|fifty)[- ]/i, id);
});
