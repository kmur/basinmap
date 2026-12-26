import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { groupList, groupsOf, matching, peopleOf, placesOf, riversOf, speciesOf, sumOf, viewOf, whoFound, yearsOf, type Doc, type Person, type Rec } from "../src/frontend/collectors.ts";

const rec = (s: string, more: Partial<Rec> = {}): Rec => ({ s, c: "CM", m: "RMCA", ...more });
const person = (records: Rec[]): Person => ({ id: "x", name: "X", short: "X", years: "", bio: "", sources: [], after: [], named: [], records });
const P = person([rec("Aphyosemion celiae", { k: "A", y: 1969, t: "Holotype", p: "Mambanda, near Kumba", xy: [9.4, 4.6] }), rec("Aphyosemion celiae", { k: "A", y: 1971 }),
  rec("Epiplatys", { p: "Lambaréné", c: "GA" }), rec("Epiplatys grahami", { a: 1, c: "NG", w: ["Clausen"] })]);

test("the numbers: a genus is no species, an aquarium is no country", () => {
  const s = sumOf(P);
  assert.deepEqual([s.records, s.species, s.types, s.from, s.to, s.undated, s.aquarium, s.dots], [4, 2, 1, 1969, 1971, 2, 1, 1]);
  assert.deepEqual(s.countries, [["CM", 2], ["GA", 1]]);
  assert.deepEqual(s.beside, [["Clausen", 1]]);
  assert.deepEqual(speciesOf(P)[0], { s: "Aphyosemion celiae", k: "A", n: 2, types: 1 });
  assert.deepEqual(yearsOf(P).map((y) => y.n), [1, 0, 1], "a year without records is shown as empty");
});

test("finding: every word, without accents, also by country", () => {
  const name = (c: string) => ({ CM: "Cameroon", GA: "Gabon", NG: "Nigeria" } as any)[c] || "";
  assert.equal(matching(P.records, "lambarene gabon", name).length, 1);
  assert.equal(matching(P.records, "celiae 1969", name).length, 1);
  assert.equal(matching(P.records, "", name).length, 4);
  assert.equal(matching(P.records, "celiae gabon", name).length, 0);
});

test("the map opens on the dots, and not for a handful", () => {
  assert.equal(viewOf(P.records, 560, 384), null);
  assert.deepEqual(placesOf(P).map((d) => [d.lon, d.lat, d.records.length]), [[9.4, 4.6, 1]]);
  const many = person(Array.from({ length: 40 }, (_v, i) => rec("A b", { xy: [9 + (i % 8) * 0.2, 4 + (i % 5) * 0.2] })).concat(rec("A b", { xy: [-70, 18] })));
  const v = viewOf(many.records, 560, 384)!;
  assert.ok(v.lon > 9 && v.lon < 11 && v.zoom > 5, "one far record does not stretch the map");
});

test("who found a fish: also by its old name, and by place", () => {
  const read = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf-8"));
  const doc: Doc = read("collectors"), names = read("killi-names").species, land = (c: string) => (c === "SL" ? "Sierra Leone" : c);
  assert.ok(whoFound(doc.people, "bertholdi", land).some((h) => h.p.id === "roloff"));
  const old = whoFound(doc.people, "Roloffia bertholdi", land, names);
  assert.ok(old.length && old.every((h) => h.q === "Scriptaphyosemion bertholdi" && h.n > 0));
  assert.equal(whoFound(doc.people, "Sierra Leone", land)[0].n >= 20, true);
  assert.deepEqual([whoFound(doc.people, "ab", land), whoFound(doc.people, "zzzz", land, names)], [[], []]);
  assert.ok(!doc.people.find((p) => p.id === "radda")!.named.some((n) => n.s === "Aphyosemion omega")); // Sonnenberg's
});

test("a person with every fish: groups, rivers and the year a museum entered them (2026-12-26)", () => {
  const rows = [rec("Synodontis batesii", { o: "Catfishes", b: "Ja", e: 1907, p: "Ja River at Bitye" }), rec("Clarias jaensis", { o: "Catfishes", b: "Ja", e: 1909 }),
    rec("Clarias", { o: "Catfishes", b: "Nyong" }), rec("Elops lacerta", { o: "Other fishes" }), rec("Pomadasys jubelini", { o: "Other fishes" }), rec("Labeo batesii", { o: "Barbs and other carps", b: "Kribi" })];
  const p: Person = { ...person(rows), all: 1, rivers: [["Kribi", "the Kienké", "2"], ["Ja", "the Dja", "1"], ["Libi", "", "3"]] };
  assert.deepEqual(groupsOf(p), [{ name: "Catfishes", n: 3, species: 2 }, { name: "Barbs and other carps", n: 1, species: 1 }, { name: "Other fishes", n: 2, species: 2 }]);
  assert.deepEqual(riversOf(p).map((r) => [r.name, r.basin, r.n]), [["Ja", "1", 2], ["Kribi", "2", 1]]);
  assert.deepEqual(yearsOf(p, "e").map((y) => y.n), [1, 0, 1]);
  assert.deepEqual(yearsOf(p), []);
});

test("George Latimer Bates: all kinds of fishes, and no place of a threatened one", () => {
  const p: Person = JSON.parse(readFileSync(new URL("../src/frontend/data/collectors.json", import.meta.url), "utf-8")).people.find((x: Person) => x.id === "bates");
  assert.ok(p.all && p.records.length > 400 && groupsOf(p).length >= 10);
  for (const r of p.records) if (r.x) assert.ok(!r.p && !r.xy && !r.g && !r.n && !r.b, r.s);
  assert.ok(p.records.every((r) => !r.y || r.y < 1940), "no namesake of our time");
  const world = JSON.parse(readFileSync(new URL("../src/frontend/data/basin-names-world.json", import.meta.url), "utf-8")).basins.map((b: any) => String(b[0]));
  for (const [name, , basin] of p.rivers!) assert.ok(world.includes(basin), name);
});

test("people by group of fishes: a person stands under each group they caught or named", () => {
  const caught = [{ id: "bates", name: "B", short: "B", years: "", records: 9, species: 5, types: 1, countries: ["CM"], by: [["Cichlids", 5, 2], ["Killifishes", 4, 3]] }, { id: "scheel", name: "S", short: "S", years: "", records: 20, species: 8, types: 0, countries: [], by: [["Killifishes", 20, 8]] }] as any;
  const named = [{ id: "trewavas", name: "T", short: "T", years: "", species: 12, by: [["Cichlids", 10], ["Loaches", 1], ["Carps and minnows", 1]] }, { id: "deckert", name: "D", short: "D", years: "", species: 0, by: [] }] as any;
  assert.deepEqual(peopleOf(caught, named, "killifishes").map((p) => [p.id, p.caught]), [["scheel", 20], ["bates", 4]], "most first");
  assert.deepEqual(peopleOf(caught, named, "cichlids").map((p) => p.url), ["/collector?who=bates", "/ichthyologists?who=trewavas"]);
  assert.equal(peopleOf(caught, named, "carps")[0].named, 2, "loaches are with the carps");
  assert.equal(peopleOf(caught, named).length, 4);
  assert.deepEqual(groupList(caught, named).map((g) => [g.id, g.n]), [["killifishes", 2], ["cichlids", 2], ["carps", 1]]);
});

test("the row above a page: this person, the ones beside them, and the way to everybody", async () => {
  const { neighbours } = await import("../src/frontend/neighbours.ts");
  const people = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id, short: id.toUpperCase() }));
  const ids = (i: number) => [...neighbours(people, people[i], "/collector").matchAll(/who=(\w)/g)].map((m) => m[1]).join("");
  assert.deepEqual([ids(0), ids(3), ids(6)], ["abcde", "bcdef", "cdefg"]);
  assert.match(neighbours(people, people[3], "/collector"), /life-chip on" href="\/collector\?who=d" aria-current="page"/);
});
