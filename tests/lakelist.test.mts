import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collections, FILTERS, KIND_WORDS, optionsOf, pick } from "../src/frontend/lakekinds.ts";
import { cardHtml, selectHtml } from "../src/frontend/lakelist.ts";
import { LAKE_GROUPS, lakePageHits } from "../src/frontend/lakenames.ts";
import type { LakeList } from "../src/frontend/lakedata.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8")), text = readFileSync(new URL("../src/frontend/data/lake-pages.json", import.meta.url), "utf8");
const list: LakeList = JSON.parse(text), registry = read("../data-pipeline/lake_registry.json");
const found = (q: string) => pick(list, new URLSearchParams(q)).map((l) => l.name);

test("every kind has a word and a source, and the list stays light", () => {
  for (const l of registry.lakes) {
    assert.ok(l.region.length && l.class.origin, l.name);
    for (const [k, c] of Object.entries<any>(l.class)) { assert.ok(registry.sources[c.s], `${l.name}: ${k}`); for (const v of c.v) assert.ok((KIND_WORDS as any)[k].values[v], `${k}: ${v}`); }
  }
  assert.ok(text.length < 1500 * list.lakes.length, "what only a lake's own page needs belongs in its file");
});

test("filters, collections and names find lakes", () => {
  assert.deepEqual(found("kind=reservoir"), ["Brokopondo Reservoir", "Cahora Bassa", "Gatún Lake", "Itaipu Reservoir", "Lake Kariba", "Lake Mead", "Lake Nasser and Lake Nubia", "Lake Powell", "Tucuruí Reservoir", "Lake Volta"]);
  assert.deepEqual(found("group=nicaragua"), ["Lake Apoyo", "Lake Managua", "Lake Nicaragua", "Lake Xiloá"]);
  assert.deepEqual(found("group=nicaragua&formed=crater"), ["Lake Apoyo", "Lake Xiloá"]);
  assert.deepEqual(found("q=malili"), ["Lake Mahalona", "Lake Matano", "Lake Towuti"]);
  assert.ok(found("water=soda").includes("Lake Turkana") && found("region=Europe").length === 5 && found("only=1").includes("Lake Apoyo"));
  assert.equal(found("").length, list.lakes.length);
  assert.equal(found("group=nothing&region=").length, list.lakes.length);
  for (const f of FILTERS) { const o = optionsOf(f, list.lakes); assert.ok(o.length, f.id); for (const [v, , n] of o) assert.equal(found(`${f.id}=${encodeURIComponent(v)}`).length, n, `${f.id} ${v}`); }
  for (const c of collections(list)) assert.ok(found(`group=${c.slug}`).length, c.slug);
});

test("groups are in the search under the same names", () => {
  assert.deepEqual(LAKE_GROUPS, registry.groups.map((g: any) => [g.slug, g.name, g.names]));
  assert.ok(lakePageHits("Malili lakes").some((h) => h.url === "/lakes?group=malili"));
});

test("what it writes is safe", () => {
  assert.ok(!cardHtml({ ...list.lakes[0], name: "<b>x" }).includes("<b>x"));
  assert.ok(!selectHtml(FILTERS[0], [{ ...list.lakes[0], region: ["<i>"] }], "").includes("<i>"));
});
