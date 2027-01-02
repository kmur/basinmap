import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asIllustrator, choices, decadesText, groupsOf, matching, peopleOf, periods, placesOf, riversOf, shareText, sorted, speciesOf, sumOf, viewOf, whoFound, yearsOf, type Doc, type Person, type Rec } from "../src/frontend/collectors.ts";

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

test("people by group of fishes, decade and nationality: under each that fits, and all three together", () => {
  const P = (id: string, nation: string[], decades: number[], more: any) => ({ id, name: id, short: id, years: "", nation, decades, ...more });
  const caught = [P("bates", ["US"], [1890, 1900], { records: 9, species: 5, types: 1, countries: ["CM"], by: [["Cichlids", 5, 2], ["Killifishes", 4, 3]] }), P("scheel", ["DK"], [1960], { records: 20, species: 8, types: 0, countries: [], by: [["Killifishes", 20, 8]] })] as any;
  const named = [P("trewavas", ["GB"], [1930, 1960], { species: 12, by: [["Cichlids", 10], ["Loaches", 1], ["Carps and minnows", 1]] }), P("agassiz", ["CH", "US"], [1850], { species: 0, by: [] }), P("eberl", [], [], { species: 0, by: [] })] as any;
  const ids = (pick: any) => peopleOf(caught, named, pick).map((p) => p.id);
  assert.deepEqual(peopleOf(caught, named, { group: "killifishes" }).map((p) => [p.id, p.caught]), [["bates", 4], ["scheel", 20]]);
  assert.deepEqual(peopleOf(caught, named, { group: "cichlids" }).map((p) => p.url), ["/collector?who=bates", "/ichthyologists?who=trewavas"]);
  assert.equal(peopleOf(caught, named, { group: "carps" })[0].named, 2, "loaches are with the carps");
  assert.deepEqual([ids({}).length, ids({ decade: "1960" }), ids({ nation: "US" }), ids({ nation: "CH" })], [5, ["scheel", "trewavas"], ["bates", "agassiz"], ["agassiz"]]);
  assert.deepEqual([ids({ group: "cichlids", decade: "1900", nation: "US" }), ids({ group: "cichlids", decade: "1900", nation: "GB" })], [["bates"], []]);
  const offer = choices(caught, named, { group: "cichlids" }), list = (k: "group" | "decade" | "nation") => offer[k].map((o) => [o.title, o.n]);
  assert.deepEqual(list("nation"), [["American", 1], ["British", 1]], "only what still finds somebody");
  assert.deepEqual(list("decade"), [["1890s", 1], ["1900s", 1], ["1930s", 1], ["1960s", 1]]);
  assert.deepEqual(list("group"), [["Barbs, danios, carps and loaches", 1], ["Cichlids", 2], ["Killifishes and livebearers", 2]], "its own list stays whole");
  const drew = [P("artist", ["CH"], [1860], { drawings: 7, did: "Drew.", groups: ["Cichlids"] })].map((p: any) => asIllustrator(p)), all = [...named, ...drew];
  assert.deepEqual(["illustrators", "collectors", "authors", "expeditions"].map((role) => peopleOf(caught, all, { role }).map((p) => p.id)), [["artist"], ["bates", "scheel"], ["trewavas"], []], "one button for each role");
  const other = { ...named[0], id: "keeper", by: [], own: 0 }, everyone = [...all, other];
  assert.equal(["illustrators", "collectors", "authors", "others", "expeditions"].reduce((n, role) => n + peopleOf(caught, everyone, { role }).length, 0), peopleOf(caught, everyone).length, "the buttons add up to everybody");
  assert.deepEqual(choices(caught, all, { group: "cichlids" }).role.map((o) => [o.id, o.n]), [["illustrators", 1], ["collectors", 1], ["authors", 1]]);
});

test("decades in a row are drawn together", () => {
  assert.equal(decadesText([1930, 1950, 1960, 1970]), "1930s, 1950s to 1970s");
  assert.equal(decadesText([]), "");
});

test("every nationality has its word", async () => {
  const { nationality } = await import("../src/frontend/neighbours.ts");
  for (const file of ["killi_collectors", "ichthyologists"]) for (const p of JSON.parse(readFileSync(new URL(`../data-pipeline/${file}.json`, import.meta.url), "utf8")).people) for (const c of p.nation || []) assert.notEqual(nationality(c), c, p.id);
});

test("the row above a page: this person, the ones beside them, and the way to everybody", async () => {
  const { neighbours } = await import("../src/frontend/neighbours.ts");
  const people = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id, short: id.toUpperCase() }));
  const ids = (i: number) => [...neighbours(people, people[i], "/collector").matchAll(/who=(\w)/g)].map((m) => m[1]).join("");
  assert.deepEqual([ids(0), ids(3), ids(6)], ["abcde", "bcdef", "cdefg"]);
  assert.match(neighbours(people, people[3], "/collector"), /life-chip on" href="\/collector\?who=d" aria-current="page"/);
});

test("a share of a river in words", () => {
  assert.deepEqual([[31, 31], [4439, 8310], [27, 31], [31, 90], [43, 179], [253, 1233], [96, 711]].map(([a, b]) => shareText(a, b)), ["nearly all", "about half", "more than half", "about a third", "about a quarter", "about a fifth", "about 14%"]);
});

test("the order of the cards", () => {
  const p = (short: string, first: number | null, caught: number, caughtSpecies: number, named = 0, own = 0) => ({ short, first, caught, caughtSpecies, named, own });
  const people = [p("Scheel", 1953, 693, 130), p("de Rham", 1963, 3657, 600), p("Nobody", null, 0, 0), p("Günther", 1858, 0, 0, 900), p("Bates", 1900, 519, 700), p("C. L. Hubbs", 1919, 0, 0, 200, 26981), p("the Thayer Expedition", 1865, 6200, 300)];
  const by = (how: string) => sorted(people, how).map((x) => x.short.split(" ").pop());
  const surnames = ["Bates", "Günther", "Hubbs", "Nobody", "Rham", "Scheel", "Expedition"];
  assert.deepEqual([by(""), by("surname"), by("toString")], [surnames, surnames, surnames], "never the order in which the pages were made");
  assert.deepEqual(by("dates"), ["Günther", "Expedition", "Bates", "Hubbs", "Scheel", "Rham", "Nobody"], "without a year: last");
  assert.deepEqual(by("records"), ["Hubbs", "Expedition", "Rham", "Scheel", "Bates", "Günther", "Nobody"]);
  assert.deepEqual(by("species"), ["Günther", "Bates", "Rham", "Expedition", "Hubbs", "Scheel", "Nobody"]);
  assert.deepEqual(periods(sorted(people, "dates")).map(([when, rows]) => [when, rows.length]), [["1850 to 1899", 2], ["1900 to 1949", 2], ["1950 to 1999", 2], ["Dates not known", 1]]);
});

test("a clear way to a person's specimens on Bionomia, only where there is a page", async () => {
  const { bionomiaLink, elsewhere } = await import("../src/frontend/neighbours.ts");
  const esc = (text: string) => text.replace(/&/g, "&amp;");
  assert.match(bionomiaLink({ wikidata: "Q1035", bionomia: 1, short: "Darwin" }, esc), /class="btn" href="https:\/\/bionomia\.net\/Q1035"[^>]*>Specimens on Bionomia</);
  assert.equal(bionomiaLink({ wikidata: "Q1035", short: "Darwin" }, esc), "");
  assert.equal(bionomiaLink({ bionomia: 1, short: "Darwin" }, esc), "");
  assert.doesNotMatch(elsewhere({ wikidata: "Q1035" }), /Bionomia/);
  const two = bionomiaLink({ bionomia_of: ["Charles W. Myers", "Q2960449"], short: "Myers and Daly" }, esc);
  assert.match(two, /bionomia\.net\/Q2960449"/); assert.match(two, /its page for Charles W\. Myers\./);
});

test("the foot of a person's page keeps the sources apart, and does not credit Bionomia with ours", async () => {
  const { origins } = await import("../src/frontend/origins.ts");
  for (const kind of ["collector", "ichthyologist", "illustrator"] as const) {
    const html = origins(kind);
    for (const name of ["Catalogue of Life", "Wikidata", "only a link", "according to Bionomia", "CC0", "zenodo.24706004"]) assert.ok(html.includes(name), `${kind}: ${name}`);
    assert.equal(html.includes("GBIF</a>. Who collected"), kind !== "illustrator");
  }
});
