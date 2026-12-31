import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formerHtml } from "../src/frontend/formernames.ts";
import { addHucNames, addWorldNames, formerNames, partOf, hucBasinName, basinItems, basinPlaces, isCodeName, nameBasinInfo, nameOfBasin, nearNames, parseBasinNames, withBasinName } from "../src/frontend/basinnames.ts";

const raw = JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names.json", import.meta.url), "utf-8"));
const names = parseBasinNames(raw);

test("the shipped names file: every row is read, and no two named basins share a name", () => {
  assert.ok(raw.basins.length > 400);
  assert.equal(names.byId.size, raw.basins.length);
  assert.equal(names.byPfaf.size, raw.basins.length);
  const own = raw.basins.filter((b: any) => b.match !== "unmatched").map((b: any) => b.name);
  assert.equal(new Set(own).size, own.length);
  for (const b of raw.basins) assert.ok(["matched", "hand", "unmatched"].includes(b.match) && b.context, b.pfaf_id);
});

test("bad rows and other files are left out", () => {
  assert.equal(parseBasinNames(null).byId.size, 0);
  assert.equal(parseBasinNames({ schema: "x", basins: raw.basins }).byId.size, 0);
  assert.equal(parseBasinNames({ schema: raw.schema, basins: [{ hybas_id: "1", pfaf_id: "2", name: "A" }, { hybas_id: "7060557800", pfaf_id: "731804" }] }).byId.size, 0);
});

test("a basin's own name, a finer basin inside it, and basins without a name", () => {
  assert.deepEqual(nameOfBasin(names, { hybas_id: 7060557800, pfaf_id: 731804 }), { name: "Shenandoah", context: "Flows to the Potomac", source: "river" });
  assert.equal(nameOfBasin(names, { hybas_id: "7080557800", pfaf_id: "73180412" })?.name, "Part of Shenandoah");
  assert.equal(nameOfBasin(names, { hybas_id: "7030000000", pfaf_id: "731" }), null, "a larger basin does not take the name of one inside it");
  assert.equal(nameOfBasin(names, { hybas_id: "4060000010", pfaf_id: "411111" }), null);
  assert.equal(nameOfBasin(null, { hybas_id: "7060557800" }), null);
});

test("only code names are replaced", () => {
  assert.ok(isCodeName("HydroBASINS 731804") && isCodeName("") && isCodeName("Basin 7060557800") && !isCodeName("McKenzie River"));
  assert.equal(withBasinName(names, { hybas_id: "7060557800", pfaf_id: "731804", basin_name: "HydroBASINS 731804" }).basin_name, "Shenandoah");
  assert.equal(withBasinName(names, { hybas_id: "7060557800", pfaf_id: "731804", basin_name: "Island 2 (US)" }).basin_name, "Island 2 (US)");
  const info: any = { "7060557800": ["HydroBASINS 731804", "US"], "1": ["HydroBASINS 5", "FR"] };
  nameBasinInfo(names, info);
  assert.deepEqual(info, { "7060557800": ["Shenandoah", "US"], "1": ["HydroBASINS 5", "FR"] });
});

test("search finds basins by name, other names and accents, never the nameless tributaries", () => {
  assert.equal(basinItems(names, "potomac river", "06", 5)[0].label.includes("Potomac"), true);
  assert.equal(basinItems(names, "thames", "06", 5)[0].label, "Thames");
  assert.equal(basinItems(names, "oubangui", "06", 3)[0].label.startsWith("Ubangi") || basinItems(names, "oubangui", "06", 3)[0].label.includes("Ubangi"), true);
  assert.ok(basinItems(names, "djerem", "06", 5).length > 0);
  assert.deepEqual(basinItems(names, "tributary", "06", 5), []);
  assert.deepEqual(basinItems(names, "thames", "08", 5), []);
  assert.deepEqual(basinItems(names, "th", "06", 5), []);
});

test("the countries on the second line", () => {
  assert.equal(basinPlaces(["Gabon"]), "Gabon");
  assert.equal(basinPlaces(["A", "B", "C", "D"]), "A, B and 2 more");
  assert.equal(basinPlaces([]), "");
});

test("US basins take their names from HUC-8 watersheds", () => {
  const e = (name: string, pct: number, states = "LA") => ({ name, pct, states });
  assert.equal(hucBasinName([e("Bayou Teche", 42), e("Atchafalaya", 32), e("Lower Grand", 12)]), "Bayou Teche and Atchafalaya");
  assert.equal(hucBasinName([e("Upper Coosa", 45), e("Lower Coosa", 40)]), "Coosa");
  assert.equal(hucBasinName([e("Etowah", 62), e("Upper Coosa", 30)]), "Etowah");
  assert.equal(hucBasinName([e("St. Croix", 30)]), "", "mostly outside the HUC-8s");
  assert.equal(hucBasinName([]), "");
  const n = parseBasinNames(raw);
  const rows: any = { "7060000001": [e("Bayou Teche", 42), e("Atchafalaya", 32)], "7080000001": [e("Bayou Teche", 97)], "7080000002": [e("South Fork Shenandoah", 90, "VA")], "7060557800": [e("South Fork Shenandoah", 55, "VA")] };
  addHucNames(n, "06", ["7060000001", "7060557800"], (id) => rows[id]);
  addHucNames(n, "08", ["7080000001", "7080000002"], (id) => rows[id]);
  assert.deepEqual(nameOfBasin(n, { hybas_id: "7060000001", pfaf_id: "742999" }), { name: "Bayou Teche and Atchafalaya", context: "LA", source: "huc" });
  assert.equal(nameOfBasin(n, { hybas_id: "7080000001", pfaf_id: "74299901" })?.name, "Part of Bayou Teche");
  assert.deepEqual(nameOfBasin(n, { hybas_id: "7080000002", pfaf_id: "73180401" }), { name: "Part of South Fork Shenandoah", context: "Within Shenandoah", source: "huc" });
  assert.equal(nameOfBasin(n, { hybas_id: "7060557800", pfaf_id: "731804" })?.name, "Shenandoah", "a river name wins");
  assert.equal(basinItems(n, "atchafalaya", "06", 5)[0].label, "Bayou Teche and Atchafalaya");
});

// --- 2026-12-24: names for every basin (basin-names-world.json) ---------------------------------------------------

const world = JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names-world.json", import.meta.url), "utf-8"));
const all = parseBasinNames(raw);
addWorldNames(all, world);

test("the worldwide file: every level 6 and level 3 basin once, each with a name and a second line", () => {
  assert.equal(world.basins.length, 16689);
  assert.equal(new Set(world.basins.map((r: any) => r[0])).size, 16689);
  assert.equal(all.world.size, 16689);
  for (const r of world.basins) {
    assert.ok(typeof r[2] === "string" && r[2] && !isCodeName(r[2]), String(r[0]));
    assert.ok(world.contexts[r[3]] !== undefined && ["a", "b", "c", "d", "h", "m"].includes(r[5]), String(r[0]));
  }
});

test("a hand-checked name, then a watershed name, then the made one", () => {
  const some = parseBasinNames(raw);
  addWorldNames(some, world);
  assert.equal(nameOfBasin(some, { hybas_id: "7060557800", pfaf_id: "731804" })?.source, "river");
  const seine = world.basins.find((r: any) => r[2] === "Lower Seine");
  const props = { hybas_id: String(seine[0]), pfaf_id: String(seine[1]) };
  assert.deepEqual(nameOfBasin(some, props), { name: "Lower Seine", context: "Flows to the English Channel", source: "matched" });
  assert.equal(nameOfBasin(some, { hybas_id: "2080000010", pfaf_id: `${seine[1]}12` })?.name, "Part of Lower Seine");
  addHucNames(some, "06", [props.hybas_id], () => [{ name: "Test Watershed", pct: 90, states: "XX" }]);
  assert.equal(nameOfBasin(some, props)?.name, "Test Watershed");
  assert.equal(nameOfBasin(some, props)?.source, "huc");
});

test("a basin without a known river is described by place, and says so", () => {
  const d = world.basins.find((r: any) => r[5] === "d" && String(r[1]).length === 6 && !all.byId.has(String(r[0])));
  assert.equal(nameOfBasin(all, { hybas_id: d[0], pfaf_id: d[1] })?.source, "place");
  assert.equal(partOf({ name: "Tributary of the Danube near Comrat", how: "d" }), "Part of a tributary of the Danube near Comrat");
  assert.equal(partOf({ name: "Rhône", how: "a" }), "Part of Rhône");
});

test("rivers of the world are found by name, with or without the word river, the river itself before its tributaries", () => {
  for (const [q, want] of [["danube", "Danube"], ["danube river", "Danube"], ["mekong", "Mekong"], ["zambezi", "Zambezi"], ["sao francisco", "São Francisco"], ["seine", "Seine"], ["murray river", "Murray"]]) {
    const hits = basinItems(all, q, "06", 5, () => "Somewhere");
    assert.ok(hits.length > 2, q);
    assert.ok(hits[0].label.includes(want) && !hits[0].label.startsWith("Tributary"), `${q}: ${hits[0].label}`);
    assert.ok(hits[0].detail.includes("Somewhere"), hits[0].detail);
  }
  assert.equal(basinItems(all, "amazon", "03", 3)[0].label, "Amazon");
});

test("two rivers of one name: both are among the results, the larger first", () => {
  const hits = basinItems(all, "rio negro", "06", 6);
  assert.equal(hits[0].label, "Rio Negro at Manaus");
  assert.ok(hits.some((h) => h.label === "Río Negro"), hits.map((h) => h.label).join("; "));
});

test("rivers in other languages, and two-letter rivers", () => {
  for (const [q, want] of [["Donau", "Danube"], ["Дунай", "Danube"], ["Rhein", "Rhine"], ["Tejo", "Tagus"], ["Chang Jiang", "Yangtze"], ["ganga", "Ganges"], ["Labe", "Elbe"], ["ob", "Ob"], ["po", "Po"], ["ayeyarwady", "Irrawaddy"]])
    assert.ok(basinItems(all, q, "06", 5)[0]?.label.includes(want), `${q}: ${basinItems(all, q, "06", 5)[0]?.label}`);
  assert.match(basinItems(all, "rio grande", "06", 5)[0].label, /^Rio Grande at/);
  assert.match(basinItems(all, "colorado", "06", 5, (cc) => cc)[0].detail, /Gulf of California/);
  assert.deepEqual(basinItems(all, "da", "06", 5), []);
});

test("no reach flows into its own river, and rivers end where they do", () => {
  const ctx = (id: number) => { const r = world.basins.find((b: any) => b[0] === id); return `${r[2]}: ${world.contexts[r[3]]}`; };
  assert.equal(ctx(4060960480), "Ganges near Rajshahi: Flows to the Padma · Ganges and Brahmaputra basin");
  assert.equal(called(452100), "Meghna | Flows to the Bay of Bengal"); // where Ganges, Brahmaputra and Meghna are one
  assert.match(ctx(4061077930), /^Mekong/); // not the Bassac
  assert.doesNotMatch(ctx(8060193730), /^Coppermine/);
  for (const r of world.basins) assert.ok(!/ {2}/.test(r[2]), r[2]);
});

test("a misspelled river finds the nearest name; nonsense finds none", () => {
  const all = parseBasinNames(raw);
  addWorldNames(all, JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names-world.json", import.meta.url), "utf-8")));
  assert.equal(nearNames(all, "colombia river")[0], "Columbia");
  assert.equal(nearNames(all, "Missisippi")[0], "Mississippi");
  assert.equal(nearNames(all, "Rhien")[0], "Rhine");
  assert.deepEqual(nearNames(all, "xqzwv"), []);
});

// --- 2026-12-25: the great rivers down to their mouths, and the large basins by hand (basin_names_check.py) -------
const called = (code: number) => { const r = world.basins.find((b: any) => b[1] === code); return r ? `${r[2]} | ${world.contexts[r[3]]}` : ""; };

test("the large basins carry the names people know", () => {
  for (const [code, want] of [[615, /^Orinoco \| Flows to the Atlantic Ocean/], [436, /^Pearl and Red River/], [622, /^Amazon/], [434, /^Yangtze/], [432, /^Yellow River/], [132, /^Congo/], [172, /^Nile/], [342, /^Lena/], [442, /^Mekong/]] as [number, RegExp][])
    assert.match(called(code), want, String(code));
  const large = world.basins.filter((r: any) => String(r[1]).length === 3);
  assert.ok(large.every((r: any) => !/^(River|Tributary) /.test(r[2])), large.filter((r: any) => /^(River|Tributary) /.test(r[2])).map((r: any) => r[2]).join("; "));
  assert.equal(basinItems(all, "pearl river", "03", 3)[0].label, "Pearl and Red River, with nearby coast");
  assert.equal(basinItems(all, "orinoco", "03", 3)[0].label, "Orinoco");
});

test("a great river has its name at its mouth, and one name along its course", () => {
  for (const [code, want] of [[615100, "Orinoco"], [622100, "Amazon"], [622931, "Amazon"], [434917, "Yangtze"], [642471, "Paraguay"], [452413, "Ganges"], [452595, "Brahmaputra"], [144410, "White Volta"], [172471, "Blue Nile"], [122915, "Zambezi"], [624101, "Tocantins"], [725301, "Saint Lawrence"], [725603, "Lake Huron"], [831810, "Back"], [312419, "Ob"]] as [number, string][])
    assert.ok(called(code).startsWith(want), `${code}: ${called(code)}`);
  for (const r of world.basins) assert.ok(!/Rampart|Robert-Bourassa Dam|Three Gorges|\?|the Lake |, part \d/.test(`${r[2]} ${world.contexts[r[3]]}`), `${r[1]} ${r[2]} ${world.contexts[r[3]]}`);
});

test("a large basin's hand name wins over the watersheds inside it", () => {
  const some = parseBasinNames(raw);
  addWorldNames(some, world);
  const row = world.basins.find((r: any) => r[1] === 742);
  addHucNames(some, "03", [String(row[0])], () => [{ name: "Lower Platte", pct: 90, states: "NE" }]);
  assert.equal(nameOfBasin(some, { hybas_id: row[0], pfaf_id: 742 })?.name, row[2]);
  assert.equal(nameOfBasin(some, { hybas_id: row[0], pfaf_id: 742 })?.source, "river");
});

test("2026-12-31: former names: found by search, only on their own river, and every fish is on our maps", () => {
  const n = parseBasinNames(raw);
  addWorldNames(n, JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names-world.json", import.meta.url), "utf-8")));
  const genera = JSON.parse(readFileSync(new URL("../src/frontend/data/genera.json", import.meta.url), "utf-8")).genera;
  const basins = [...n.world.values()].map((b) => ({ ...b, name: n.byId.get(b.id)?.name || b.name }));
  assert.equal(n.former!.length, raw.former.length);
  for (const f of n.former!) {
    assert.ok(basins.some((b) => formerNames(n, b.pfaf, b.name).includes(f)), `no basin: ${f.said}`);
    for (const [name, key, map, text, source] of f.fish) {
      assert.ok(text && /^https:/.test(source[1]), name);
      const rows = genera[name.split(" ")[0]].s;
      assert.ok(key ? rows.some((s: any) => s[0] === key && s[1] === name && s[5] === map) : rows.length, name);
    }
  }
  assert.deepEqual(formerNames(n, "133540", "Mbini").flatMap((f) => f.names), ["Benito", "Uoro"]);
  assert.equal(formerNames(n, "223502", "Tributary of the Don near Chernyshkovskiy").length, 0);
  assert.equal(formerNames(n, "214068", "Tanaro").length, 0);
  const first = (q: string) => basinItems(n, q, "06", 3)[0]?.label;
  assert.deepEqual(["Benito", "Tsana", "Analostan", "Axios", "Cricaré"].map(first), ["Mbini", "Lake Tana near Bahir Dar", "Potomac at Washington", "Vardar", "São Mateus"]);
  const html = formerHtml(formerNames(n, "133540", "Mbini"), [{ name: "Benitochromis batesii", url: "/x" }], true, (s) => String(s));
  assert.match(formerHtml(formerNames(n, "133540", "Mbini"), [], true, (s) => String(s)), /No record here on our maps/);
  assert.match(html, /name=Benitochromis"/);
  assert.match(html, /Recorded here: <a href="\/x"><em>Benitochromis batesii/);
});
