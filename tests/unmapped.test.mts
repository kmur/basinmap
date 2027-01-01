// 2027-01-01: records without coordinates as areas (src/frontend/unmapped.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { addWorldNames, addSmallRivers, parseBasinNames } from "../src/frontend/basinnames.ts";
import { usePlaces } from "../src/frontend/labelplaces.ts";
import { agreed, areaOf, areasHtml, foldState, groupAreas, leftOutLine, meet, noPoint, placesOf, riversNamed, riversOf, statesOf, withoutPoint, writtenPoint, type Lookups } from "../src/frontend/unmapped.ts";

const read = (f: string) => JSON.parse(fs.readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf8"));
const states = read("state-names.json"), names = parseBasinNames(read("basin-names.json"));
addWorldNames(names, read("basin-names-world.json"));
usePlaces(read("label-places.json").places);
const hit = (lat: number, lon: number, locality: string, more = {}) => ({ key: Math.random(), countryCode: "MG", decimalLatitude: lat, decimalLongitude: lon, locality, ...more });
const rec = (more: any) => noPoint({ key: 1, basisOfRecord: "PRESERVED_SPECIMEN", ...more });

test("state names: kinds of unit, former provinces, old spellings, no country as its own state", () => {
  assert.equal(foldState("Shizuoka Prefecture"), "shizuoka");
  assert.equal(foldState("Estado de São Paulo"), "sao paulo");
  assert.deepEqual(statesOf(states.US, "TX"), ["US-TX"]);
  assert.deepEqual(statesOf(states.CN, "kiangsi"), statesOf(states.CN, "Jiangxi Province"));
  assert.ok(statesOf(states.MG, "Majunga").length > 2, "a former province is its regions");
  assert.deepEqual(statesOf(states.CN, "China"), []);
  const drawn = new Set(fs.readFileSync(new URL("../src/frontend/data/country-shapes.txt", import.meta.url), "utf8").split("\n").map((l) => l.split("\t")[0]));
  for (const list of Object.values(states) as any[]) for (const keys of Object.values(list) as string[]) for (const k of keys.split(" ")) assert.ok(drawn.has(k), k);
});

test("what counts as no coordinates, and what is left out", () => {
  assert.ok(withoutPoint({}));
  assert.ok(withoutPoint({ decimalLatitude: 0, decimalLongitude: 0, issues: ["ZERO_COORDINATE"] }));
  assert.ok(!withoutPoint({ decimalLatitude: 1, decimalLongitude: 2, issues: [] }));
  assert.ok(withoutPoint({ decimalLatitude: 1, decimalLongitude: 2, institutionCode: "X" }, "X"));
  assert.equal(rec({ locality: "Aquarium specimen" }).skip, "captive");
  assert.equal(rec({ basisOfRecord: "FOSSIL_SPECIMEN" }).skip, "fossil");
  assert.equal(rec({ locality: "Sem informação" }).words, "");
  assert.equal(rec({ locality: "Congo, Democratic Republic of the;;Congo Belge;env. de Léopoldville" }).locality, "Léopoldville");
  assert.equal(leftOutLine([rec({ locality: "aquarium" })], 2), "Not shown: 1 from an aquarium or a hatchery, 2 without a country.");
});

test("a place counts where other records of its name agree", () => {
  const p = rec({ countryCode: "MG", locality: "vilanandro" });
  const near = [hit(-16.38, 45.33, "Vilanandro"), hit(-16.47, 45.35, "Village Vilanandro, Soalala")];
  assert.equal(agreed(p, near)?.records, 2);
  assert.equal(agreed(p, [...near, hit(-24.3, 46.5, "Vilanandro")]), null, "two places of one name");
  assert.equal(agreed(p, [hit(-16.4, 45.3, "Vilanandro", { coordinateUncertaintyInMeters: 342800 })]), null, "a vague point");
  assert.equal(agreed(p, [hit(-16.4, 45.3, "Vilanandrona")]), null, "another word");
  const kansas = rec({ countryCode: "US", stateProvince: "Kansas", locality: "Lawrence" });
  assert.equal(agreed(kansas, [hit(42.7, -71.2, "Lawrence", { countryCode: "US", stateProvince: "Massachusetts" })], states.US), null);
});

test("coordinates written on a label", () => {
  const at = writtenPoint("near Benguié, lower Ogooué basin, 0°47'S, 10°32'E")!;
  assert.ok(Math.abs(at[0] - 10.533) < 0.01 && Math.abs(at[1] + 0.783) < 0.01);
  assert.equal(writtenPoint("km 47, 10 m"), null);
});

test("rivers on labels, by our own basin names", () => {
  const ga = riversOf(names, "GA");
  assert.equal(riversNamed("à cet endroit le fleuve Ogooué s'écoule", ga)[0].river, "ogooue");
  const on = riversNamed("le fleuve Ogooué", ga)[0].ids.length;
  assert.ok(riversNamed("bas bassin de l'Ogooué", ga)[0].ids.length > on, "the whole basin with its side rivers");
  assert.deepEqual(riversNamed("Ogooué, village", ga), [], "a name alone is no river");
  assert.ok(meet([[[0, 0], [2, 0], [2, 2], [0, 2]]], [[[1, 1], [3, 1], [3, 3], [1, 3]]]));
  assert.ok(!meet([[[0, 0], [1, 0], [1, 1]]], [[[5, 5], [6, 5], [6, 6]]]));
});

test("a smaller river inside a basin of another name", async () => {
  const some = parseBasinNames(null);
  addSmallRivers(some, { schema: "basinmap-small-rivers/1", rivers: [["Mbiné", 1061157490, "GA", 0], ["Twin", 1061157490, "GA", 0], ["Twin", 1061157500, "GA", 0], ["Long", 1061157490, "GA", 900], ["Mill Creek", 1061157490, "GA", 0]] });
  const at = async (locality: string) => areaOf(rec({ countryCode: "GA", locality }), look({ rivers: async (c) => riversOf(some, c) }), o);
  const found = await at("la rivière Mbiné");
  assert.deepEqual([found?.tier, found?.ids, found?.label], ["river", ["1061157490"], "Mbiné, GA"]);
  assert.match(found!.how, /smaller river/);
  for (const t of ["Twin River", "Long River", "Mill Creek", "Mbiné creek", "stream, Mbiné village"]) assert.equal((await at(t))?.tier, "country", t);
});

const look = (more: Partial<Lookups> = {}): Lookups => ({ names: async (c) => states[c] || null, ask: async () => ({ count: 0, results: [] }), basins: async (ps) => ps.map(() => ({ id: "1", name: "Coast near Soalala" })),
  rivers: async (c) => riversOf(names, c), within: async (b) => b, ...more });
const o = { careful: false, country: (c: string) => c };

test("the smallest area that the words bear out", async () => {
  const hits = { count: 2, results: [hit(-16.38, 45.33, "Vilanandro"), hit(-16.47, 45.35, "Vilanandro")] };
  const p = rec({ countryCode: "MG", locality: "vilanandro" });
  assert.equal((await areaOf(p, look({ ask: async () => hits }), o))?.tier, "basin");
  assert.equal((await areaOf(p, look(), o))?.tier, "country");
  assert.match((await areaOf(p, look({ ask: async () => { throw new Error("429"); } }), o))!.how, /did not answer/);
  const river = await areaOf(rec({ countryCode: "GA", locality: "la rivière Ogooué" }), look(), o);
  assert.equal(river?.tier, "river");
  assert.match(river!.label, /^Ogooué, GA/);
  assert.equal((await areaOf(rec({ countryCode: "CN", stateProvince: "Gansu" }), look(), o))?.tier, "state");
  assert.equal(await areaOf(rec({ locality: "somewhere" }), look(), o), null);
  assert.equal((await areaOf(rec({ countryCode: "CD", locality: "stanley pool" }), look(), o))?.how, "Today Pool Malebo.");
});

test("a threatened or traded species stops at the country, and nobody is asked", async () => {
  const never = () => { throw new Error("asked"); };
  const a = await areaOf(rec({ countryCode: "MG", stateProvince: "Sofia", locality: "vilanandro, 16°22'S, 45°19'E" }), look({ ask: never, basins: never, rivers: never, names: never, within: never }), { ...o, careful: true });
  assert.deepEqual([a!.tier, a!.ids, a!.quote], ["country", ["MG"], undefined]);
});

test("records are grouped by area, the most exact first, and told without markup of their own", async () => {
  const list = [rec({ countryCode: "CN", stateProvince: "Gansu" }), rec({ countryCode: "CN", stateProvince: "Gansu Province" }), rec({ countryCode: "CN", locality: "<b>x</b> place" })];
  const places = placesOf(list);
  assert.equal(places.length, 2);
  const groups = groupAreas(await Promise.all(places.map(async (l) => ({ list: l, area: await areaOf(l[0], look(), o) }))));
  assert.deepEqual(groups.map((g) => [g.area.tier, g.records]), [["state", 2], ["country", 1]]);
  const html = areasHtml(groups, (v) => String(v).replace(/</g, "&lt;"));
  assert.ok(!html.includes("<b>x") && html.includes("State or province"));
});
