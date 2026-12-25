import test from "node:test";
import assert from "node:assert/strict";
import { bagIndex, codeText, findBag, leftOut, placeQueries, readBag, readCode, shortFor, sortPlaces, villageFile, villagesOf } from "../src/frontend/bagname.ts";
import { locWords, toPlace } from "../src/frontend/locsearch.ts";

const row = (key: string, name: string, n: number, bbox: number[], vernacular: string[] = []) => ({ key, name, genus: name.split(" ")[0], occurrence_count: n, bbox, vernacular, first_year: 1960, last_year: 2020 });
const idx = bagIndex({ species: [
  row("G", "Fundulopanchax gardneri", 45, [5, 4, 12, 10], ["Steel-blue Aphyosemion"]),
  row("H", "Hypsolebias gardneri", 3, [-45, -16, -44, -15]),
  row("A", "Aphyosemion australe", 38, [9, -5, 12, 1], ["lyretail"]),
  row("B", "Aphyosemion bivittatum", 20, [8, 4, 10, 6]),
  row("N", "Austrolebias nigripinnis", 20, [-60, -35, -57, -30]),
] }, { aliases: { "aphyosemion gardneri": "G", "chromaphyosemion bivittatum": "B", "steel-blue aphyosemion": "G" } });

test("abbreviated genera: the first letter, then letters in order", () => {
  assert.ok(shortFor("fp", "fundulopanchax") && shortFor("aph", "aphyosemion") && shortFor("nb", "nothobranchius"));
  assert.ok(!shortFor("fp", "aphyosemion") && !shortFor("", "aphyosemion") && !shortFor("ax", "aphyosemion"));
});

test("a label is read as fish, place and code", () => {
  const b = readBag('Fp. gardneri "Makurdi" F1 pair', idx);
  assert.deepEqual([b.species?.key, b.place, b.codes, b.others.length], ["G", "Makurdi", [], 0]);
  const c = readBag("Aph. australe Cape Esterias BSWG 97/24", idx);
  assert.deepEqual([c.species?.key, c.place, c.codes], ["A", "Cape Esterias", ["BSWG 97/24"]]);
  assert.deepEqual(readBag("Aph. australe LEC 93/29", idx).words, []);
  assert.equal(readBag("Chr. bivittatum Funge", idx).species?.key, "B", "the genus it was sold under");
});

test("doubt is said, not settled", () => {
  const two = readBag("gardneri Makurdi", idx);
  assert.deepEqual([two.species?.key, two.others.map((o) => o.key)], ["G", ["H"]]);
  const near = readBag("Fundulopanchax gardnerii Makurdi", idx);
  assert.deepEqual([near.species, near.maybe.map((m) => m.key), near.place], [null, ["G"], "Makurdi"]);
  const sp = readBag("Aphyosemion sp. Lope", idx);
  assert.deepEqual([sp.species, sp.genus, sp.place], [null, "Aphyosemion", "Lope"]);
  const none = readBag("hello world", idx);
  assert.deepEqual([none.species, none.genus], [null, ""]);
});

test("searches: all words, then without river or island, then word by word", () => {
  assert.deepEqual(placeQueries(["mafia", "island"]), [["mafia", "island"], ["mafia"]]);
  assert.deepEqual(placeQueries(["nigerianus", "makurdi"]), [["nigerianus", "makurdi"], ["nigerianus"], ["makurdi"]]);
  assert.deepEqual(placeQueries([]), []);
});

const shard = (rows: any[]) => async () => [{ places: rows }];

test("the fish itself before its relatives, those before other killifishes", async () => {
  const at = (sp: string[], text = "Makurdi road") => [text, 8.5, 7.9, 1, sp, "NG", 1, "1060908430"];
  const bag = readBag("Fp. gardneri Makurdi", idx);
  assert.equal((await findBag(bag, idx, shard([at(["A"]), at(["G"], "mile 20 Makurdi")]))).level, "fish");
  assert.equal((await findBag(bag, idx, shard([at(["A"])]))).level, "place");
  assert.equal((await findBag(bag, idx, shard([]))).level, "");
  const far = sortPlaces([toPlace(["Makurdi", -90, 15, 1, ["A"], "MX", 1, "7"])], bag, idx);
  assert.deepEqual([far.level, far.far], ["", 1], "a namesake on another continent");
});

test("part of a place name counts only where the fish itself was recorded, and the rest is named", async () => {
  const villa = ["Villa Elisa, near Buenos Aires", -58, -34, 1, ["X"], "AR", 1, "6"];
  const b = readBag("Austrolebias nigripinnis Villa Soriano", idx);
  assert.equal((await findBag(b, idx, shard([villa]))).level, "");
  const f = await findBag(readBag("Fp. gardneri nigerianus Makurdi", idx), idx, shard([["Makurdi", 8.5, 7.9, 1, ["G"], "NG", 1, "1"]]));
  assert.deepEqual([f.level, f.used], ["fish", ["makurdi"]]);
  assert.deepEqual(leftOut(readBag("Fp. gardneri nigerianus Makurdi", idx), f.used), ["nigerianus"]);
});

test("Cape is also Cap", async () => {
  const asked: string[] = [];
  const f = await findBag(readBag("Aph. australe Cape Esterias", idx), idx, async (q) => { asked.push(q); return [{ places: [["Cap Estérias, forest creek", 9.3, 0.6, 2, ["A"], "GA", 1, "1"]] }]; });
  assert.equal(f.level, "fish");
  assert.ok(asked.includes("cap esterias") && locWords("Cap Estérias").includes("esterias"));
});

test("a village no record names is found near the range, however it is spelt", () => {
  const text = "Missaje\t6.58\t10.55\tCM\tMaisaji\nMissaje\t-20.00\t30.00\tZW\nMissaje Town Two\t6.60\t10.50\tCM\nAmbohitra\t-12.48\t49.20\tMG\tJoffreville\n";
  const box = [5, 4, 12, 10];
  assert.deepEqual(villagesOf(text, ["misaje"], box).map((v) => [v.name, v.country, v.also]), [["Missaje", "CM", []]]);
  assert.deepEqual(villagesOf(text, ["maisaji"], box)[0].also, ["Maisaji"]);
  assert.equal(villagesOf(text, ["joffreville"], [44, -20, 50, -12])[0].name, "Ambohitra");
  assert.deepEqual([villagesOf(text, ["misaje"], null), villagesOf(text, ["village"], box)], [[], []]);
  assert.deepEqual([villageFile(["village", "misaje"]), villageFile(["village"]), villageFile([])], ["mi", "", ""]);
});

test("a code is read as a trip only where it can be one", () => {
  assert.match(codeText("LEC 93/29"), /stop 29 of a trip in 1993/);
  assert.match(codeText("TZ 2013-12"), /stop 12 of a trip in 2013/);
  assert.deepEqual([codeText("MZCS 222"), codeText("AB 40/3")], ["", ""]);
});

test("a code is looked up by its letters and year", () => {
  const text = "LEC 93|1993|Gabon|A; B; C\nK 96|1996|Kenya|D\nK 96|1996|Kenya|E\nMZCS 08|2008|Mozambique|F\nJH 78|1978|Congo|G\nCFE 2004|2004|Cameroon|H\n";
  const got = (code: string) => { const r = readCode(text, code); return [r.trips.map((t) => t.people[0]).join(), r.sure, r.stop]; };
  assert.deepEqual(got("LEC 93/29"), ["A", true, "29"]);
  assert.deepEqual(got("K 96/3"), ["D,E", true, "3"]);
  assert.deepEqual(got("MZCS 222"), ["F", false, ""]);
  assert.deepEqual(got("CFE 04/7"), ["H", true, "7"]);
  assert.deepEqual([got("JH 98/2"), got("LE 93/29"), got("XYZ 12")], [["", false, ""], ["", false, ""], ["", false, ""]]);
  assert.deepEqual(readBag("N. palmqvisti K 86/13", idx).codes, ["K 86/13"]);
});

test("every line of the code list is whole", async () => {
  const { readFileSync } = await import("node:fs");
  const lines = readFileSync(new URL("../src/frontend/data/killi-codes.txt", import.meta.url), "utf8").trim().split("\n");
  for (const l of lines) {
    const [code, year, country, people, more] = l.split("|");
    assert.ok(/^[A-Za-z]{1,10}( \d{2}| \d{4})?$/.test(code) && /^(19|20)\d\d$/.test(year) && country && people && more === undefined, l);
  }
});
