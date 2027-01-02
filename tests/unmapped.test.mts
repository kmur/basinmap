// 2027-01-01: records without coordinates as areas (src/frontend/unmapped.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { addWorldNames, addSmallRivers, parseBasinNames } from "../src/frontend/basinnames.ts";
import { usePlaces } from "../src/frontend/labelplaces.ts";
import { basinRecords, heartOf, largestRing, WITHHELD, agreed, areaOf, areasHtml, countriesIn, foldState, groupAreas, leftOutLine, meet, noPoint, otherFish, placesOf, riversNamed, riversOf, statesOf, shadeOf, strayCountries, townKey, townsIn, townsOf, twoPlaces, withoutPoint, writtenPoint, type Lookups } from "../src/frontend/unmapped.ts";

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
  assert.equal(leftOutLine([rec({ locality: "aquarium" })], 2), "Not shown: 1 from an aquarium, a hatchery, a dealer or a collection (“aquarium”), 2 without a country.");
});

test("a place counts where other records of its name agree", () => {
  const p = rec({ countryCode: "MG", locality: "vilanandro" });
  const near = [hit(-16.38, 45.33, "Vilanandro"), hit(-16.47, 45.35, "Village Vilanandro, Soalala")];
  assert.equal(agreed(p, near)?.records, 2);
  assert.equal(agreed(p, [...near, hit(-24.3, 46.5, "Vilanandro")]), null, "two places of one name");
  assert.equal(agreed(p, [hit(-16.4, 45.3, "Vilanandro", { coordinateUncertaintyInMeters: 342800 })]), null, "a vague point");
  assert.equal(agreed(p, [hit(-16.4, 45.3, "Vilanandrona")]), null, "another word");
  const town = rec({ countryCode: "GA", locality: "Lambarene" }), at = (lat: number, l: string) => hit(lat, 10.2, l, { countryCode: "GA" });
  const around = [at(0.57, "small creek ~12 km north of Lambarene; Ogooué R."), at(-1.3, "between Lambarene and Fougamou")];
  assert.equal(agreed(town, [...around, at(-0.7, "Lambarene"), at(-0.69, "Lambarene,Ogowe River"), at(-0.7, "Ogooué River; Lambarene")])?.records, 3, "the records in the town itself decide");
  assert.equal(agreed(town, [...around, at(-0.7, "Lambarene")]), null, "one is too few");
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
const o = { careful: "", country: (c: string) => c };

test("between two places, and a border", async () => {
  const label = "Grenzgebiet Ost Nigeria-West Kamerun, vermutlich aus Gebiet zwischen Calabar und Mamfé";
  assert.deepEqual(twoPlaces(label), ["Calabar", "Mamfé"]);
  assert.equal(twoPlaces("between the two rivers"), null);
  assert.deepEqual(countriesIn(label).sort(), ["CM", "NG"]);
  const ask = async (q: [string, string][]) => { const m = new Map(q), ok = m.get("q") === '"Calabar"' && m.get("country") === "NG"; return { count: 3, results: ok ? [hit(4.97, 8.34, "Calabar", { countryCode: "NG" })] : [] }; };
  const basins = async (ps: [number, number][]) => ps.map((p) => (p[0] < 8.8 ? { id: "1", name: "Calabar" } : { id: "2", name: "Cross" }));
  const a = await areaOf(rec({ countryCode: "CM", locality: label }), look({ ask, basins }), o);
  assert.deepEqual([a?.tier, a?.ids, a?.label], ["basin", ["1", "2"], "Between Calabar and Mamfé"]);
  assert.match(a!.how, /presumably/);
  const b = await areaOf(rec({ locality: 'no exact location available; "border Cameroon to Nigeria"' }), look(), o);
  assert.deepEqual([b?.tier, b?.ids], ["country", ["CM", "NG"]]);
  const held = await areaOf(rec({ countryCode: "CM", locality: label }), look({ ask, basins }), { ...o, careful: "country" });
  assert.deepEqual([held?.tier, held?.ids], ["country", ["CM"]], "a withheld species stays at its country");
});

test("a country that is most likely a slip is told, not shaded", async () => {
  const g = (code: string, records: number, quotes: string[] = []) => ({ area: { tier: "country" as const, ids: [code], code, label: code, how: "" }, records, keys: ["1"], quotes, placed: quotes.length > 0 });
  const far = async (a: string[]) => (a[0] === "BR" ? 4000 : 0), ids = async (...x: any[]) => (await strayCountries(x, {}, far)).map((s) => s.area.code);
  assert.deepEqual(await ids(g("CM", 9), g("NG", 1), g("BR", 1)), ["BR"]);
  assert.deepEqual(await ids(g("CM", 9), g("BR", 1, ["Manaus"])), [], "a place on the label speaks for it");
  assert.deepEqual(await ids(g("CM", 2), g("BR", 1)), [], "too few to say which is wrong");
  assert.deepEqual((await strayCountries([g("BR", 1)], { BR: 3, CM: 9 }, far)).length, 0, "mapped there too");
});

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

test("a species whose authors keep its site back stops at the country, and nobody is asked", async () => {
  const never = () => { throw new Error("asked"); };
  const a = await areaOf(rec({ countryCode: "MG", stateProvince: "Sofia", locality: "vilanandro, 16°22'S, 45°19'E" }), look({ ask: never, basins: never, rivers: never, names: never, within: never }), { ...o, careful: "country" });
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

test("towns inside a longer label", async () => {
  const name = (x: string) => townsIn(x).map((q) => q.name);
  assert.deepEqual(townsIn("Nigeria, 6 miles west of Ughelli, Delta Province"), [{ name: "Ughelli", km: 9.654, way: [-1, 0] }]);
  assert.deepEqual(name("Warri, Niger Delta, Nigeria"), ["Warri"]);
  assert.deepEqual(name("Umgebung von Lagos, Nigeria"), ["Lagos"]);
  assert.deepEqual(name("Lebamba, riv. Louetsi"), ["Lebamba"]);
  assert.deepEqual(name("ASIEN, BURMA, Crique Wawapsi, Little River"), []);
  const town = async (n: string, c: string) => (townKey(n, c) === "NG warri" ? { id: "9", basin: "Warri River" } : null);
  const p = rec({ countryCode: "NG", locality: "Nigeria, near Warri, in a swamp" }), a = await areaOf(p, look({ town }), { ...o, far: false });
  assert.deepEqual([a?.tier, a?.ids, a?.label, a?.quote], ["basin", ["9"], "Warri River", p.locality]);
  const quiet = await areaOf(p, look({ town }), { ...o, careful: "basin" });
  assert.deepEqual([quiet?.label, quiet?.quote], ["Warri River", ""]);
  assert.ok(!/Warri/.test(quiet!.how), "no village or town for a threatened species");
  assert.equal(townsOf({ towns: [["A", "B", "NG", 1], ["B", "", "NG", 2]] }).get("NG b"), "");
});

test("a side of a country is no place, and a town of our own table comes before GBIF", async () => {
  const ask = async () => ({ count: 1, results: [hit(5.41, 9.38, "27 miles W of Mamfé, South West Nigeria", { countryCode: "CM" })] }), at: any[] = [];
  const basins = async (ps: [number, number][]) => { at.push(...ps); return ps.map(() => ({ id: "3", name: "Cross" })); };
  assert.equal((await areaOf(rec({ countryCode: "NG", locality: "South West Nigeria" }), look({ ask: async () => ({ count: 1, results: [hit(7, 4, "South West Nigeria", { countryCode: "NG" })] }) }), o))?.tier, "country");
  const a = await areaOf(rec({ countryCode: "CM", locality: "Cameroun;27 miles W of Mamfé, Cross river" }), look({ ask, basins }), o);
  assert.equal(a?.label, "Cross");
  assert.ok(Math.abs(at[0][0] - 8.92) < 0.02 && Math.abs(at[0][1] - 5.75) < 0.01, "moved 27 miles to the west");
  assert.equal(rec({ institutionCode: "UFRGS", recordedBy: "Fukakusa, C.", eventDate: "2019-07", countryCode: "BR" }).skip, "kept");
});

test("German distances, and a way that goes on behind the town", () => {
  const one = (t: string) => townsIn(t).filter((q) => q.km).map((q) => [q.name, q.km, q.way]);
  assert.deepEqual(one("Überschwemmungsbereich, 78 km nordwestlich Kahama bei Bukombe"), [["Kahama", 78, [-0.7, 0.7]]]);
  assert.deepEqual(one("Resttümpel 31km südl. Ipole am weg Kitunda-Tabora"), [["Ipole", 31, [0, -1]]]);
  assert.deepEqual(one("Ipati River, 23 km SO Inyonga am Weg von Kitunda nach Inyonga"), [["Inyonga", 23, [0.7, -0.7]]]);
  assert.deepEqual(one("22 km SE of Inyonga on the track from Kitunda"), [["Inyonga", 22, [0.7, -0.7]]]);
  assert.deepEqual(one("5 km östlich Akure"), [["Akure", 5, [1, 0]]]);
  assert.deepEqual(one("64km N Kitunda"), [["Kitunda", 64, [0, 1]]]);
  assert.deepEqual(one("10 km west of Akure"), [["Akure", 10, [-1, 0]]]);
});

test("a town's basin outside the river system of its label is not taken", async () => {
  const rivers = async () => ({ on: new Map([["malagarasi", ["7"]]]), small: new Map(), to: new Map(), pfaf: new Map([["7", "111222"], ["8", "333444"], ["9", "111555"]]), name: new Map([["7", "Malagarasi"]]) });
  const ask = async () => ({ count: 3, results: [1, 2, 3].map(() => hit(-3.2, 32.5, "Kahama", { countryCode: "TZ" })) });
  const p = () => rec({ countryCode: "TZ", locality: "78 km nordwestlich Kahama bei Bukombe, Malagarasi-System" }), at = (id: string) => async (ps: any[]) => ps.map(() => ({ id, name: id }));
  assert.deepEqual((await areaOf(p(), look({ ask, rivers, basins: at("8") }), o))?.ids, ["7"]);
  assert.deepEqual((await areaOf(p(), look({ ask, rivers, basins: at("9") }), o))?.ids, ["9"]);
});

test("the name of a state stands inside its largest part", () => {
  const bent: any = [[0, 0], [10, 0], [10, 10], [8, 10], [8, 2], [0, 2]], isle: any = [[20, 20], [21, 20], [21, 21], [20, 21]];
  assert.equal(largestRing([isle, bent]), bent);
  const [x, y] = heartOf(bent);
  assert.ok((y > 0 && y < 2) || (x > 8 && x < 10), "not in the hollow");
  assert.equal(largestRing([]), null);
});

test("one shade for a basin with dots that a label names too", () => {
  const g = (id: string, n: number, tier = "basin") => ({ area: { tier, ids: [id], label: id, how: "" }, records: n } as any);
  const a = g("1", 3), b = g("2", 2), c = g("1", 7, "country"), r = basinRecords([["1", 1950, 4], ["3", 1960, 1], ["4", 1960, 0]], [a, b, c]);
  assert.deepEqual([...r.records], [["1", 7], ["3", 1]]);
  assert.deepEqual([...r.within], [a]);
});

test("records of another fish under this name, and the shades", () => {
  assert.equal(otherFish("6JS56", rec({ countryCode: "SL", locality: "Bonthe" })), 0);
  assert.equal(otherFish("6JS56", rec({ countryCode: "CM", locality: "Akonolinga, Nyong River" })), 1);
  assert.equal(otherFish("6JS56", rec({ countryCode: "CM", locality: "Bonge" })), -1);
  assert.deepEqual([1, 2, 4, 5, 20, 900].map(shadeOf), [0, 1, 1, 2, 3, 4]);
  const kept = read("careful-species.json").withheld;
  assert.deepEqual([...WITHHELD].sort(), Object.keys(kept).sort());
});
