// The kind of fish beside a species name (src/frontend/fishkinds.ts).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { FAMILY_KIND, GENUS_KIND, ORDER_KIND, genusKinds, kindAndFamily, kindHtml, kindOf, kindsOn } from "../src/frontend/fishkinds.ts";

const DATA = new URL("../src/frontend/data/", import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name, DATA), "utf8"));
const genera = read("genera.json").genera;

test("a kind comes from the family, or from the genus where a family is too wide", () => {
  assert.equal(kindOf("Acestridium discus", "Loricariidae"), "armored catfish");
  assert.equal(kindOf("Aequidens pallidus", "Cichlidae"), "cichlid");
  assert.equal(kindOf("Danio rerio", "Cyprinidae"), "danio");
  assert.equal(kindOf("Gymnocypris eckloni", "Cyprinidae"), "snow trout");
  assert.equal(kindOf("Labeo rohita", "Cyprinidae"), "carp relative");
  assert.equal(kindOf("Marcusenius ussheri", "Mormyridae"), "elephantfish");
  assert.equal(kindOf("Mystus vittatus", "Cyprinidae"), "bagrid catfish");
  assert.equal(kindOf("Nobody knows", "Nonsenseidae"), "");
  assert.equal(kindAndFamily("Marcusenius ussheri", "Mormyridae"), "elephantfish · Mormyridae");
  assert.equal(kindAndFamily("Nobody knows", ""), "");
});

test("beside an everyday name, and on a page of one kind, nothing is added", () => {
  const esc = (s: any) => String(s);
  assert.equal(kindHtml({ name: "Aphyocharax nattereri", common: "Dawn tetra", family: "Characidae" }, esc), "");
  assert.match(kindHtml({ name: "Aphyocharax nattereri", common: "", family: "Characidae" }, esc), />\(tetra\)</);
  assert.match(kindHtml({ name: "Unio alleni", common: "", family: "", group: "mussel" }, esc), />\(freshwater mussel\)</);
  const families = { Rivulus: "Rivulidae", Fundulus: "Fundulidae", Cichla: "Cichlidae" };
  assert.equal(kindsOn(["Rivulus hartii", "Fundulus chrysotus"], families)("Rivulus hartii"), "");
  assert.equal(kindsOn(["Rivulus hartii", "Cichla ocellaris"], families)("Rivulus hartii"), "killifish");
});

test("a map's key says the kinds of its genera only where they differ", () => {
  const rows = [{ name: "Brycon falcatus", family: "Bryconidae" }, { name: "Cichla ocellaris", family: "Cichlidae" }, { name: "Crenicichla lepidota", family: "Cichlidae" }];
  assert.deepEqual([...genusKinds(["Brycon", "Cichla", "Cichla ocellaris"], rows)], [["Brycon", "characin"], ["Cichla", "cichlid"]]);
  assert.equal(genusKinds(["Cichla", "Crenicichla"], rows).size, 0);
});

test("the words are short, singular and given once for a name", () => {
  for (const [name, kind] of [...FAMILY_KIND, ...GENUS_KIND]) {
    assert.ok(kind.split(" ").length <= 4, `${name}: ${kind}`);
    assert.ok(!/(fishes|eels|carps|tetras)$/.test(kind), `${name}: ${kind}`);
  }
  const src = readFileSync(new URL("../src/frontend/fishkinds.ts", import.meta.url), "utf8");
  for (const list of ["FAMILY_WORDS", "GENUS_WORDS"]) {
    const names = src.split(`const ${list} = \``)[1].split("`")[0].split(/[|\n]/).filter((x) => x.includes(":")).flatMap((x) => x.split(":")[1].trim().split(/\s+/));
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], list);
  }
});

test("every family with an everyday name of ours, and every genus listed, is known", () => {
  const ours = readFileSync(new URL("../data-pipeline/descriptions/families.txt", import.meta.url), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split("|")[0].trim());
  assert.deepEqual(ours.filter((f) => !FAMILY_KIND.has(f)), []);
  assert.deepEqual([...GENUS_KIND.keys()].filter((g) => !genera[g]), []);
  const families = new Set(Object.values<any>(genera).flatMap((g) => g.f || []));
  assert.deepEqual([...FAMILY_KIND.keys()].filter((f) => !families.has(f) && !ours.includes(f)), []);
});

test("the family tree: every order that holds a family with a word has one", () => {
  const orders: Record<string, string> = read("family-orders.json").families;
  assert.deepEqual([...FAMILY_KIND.keys()].filter((f) => orders[f] && !ORDER_KIND.has(orders[f])), []);
  assert.deepEqual([...ORDER_KIND.keys()].filter((o) => !Object.values(orders).includes(o)), []);
});

// Fossils, and families too odd for a word that says anything.
const SILENT = new Set(["Alepocephalidae", "Caturidae", "Ceratodontidae", "Lepidotidae", "Perciliidae", "Steindachneriidae", "Sudidae"]);
test("the families on collectors' and authors' pages have a word", () => {
  const missing = new Set<string>();
  const look = (x: any): void => {
    if (Array.isArray(x)) x.forEach(look);
    else if (x && typeof x === "object") {
      const f = typeof x.s === "string" && x.s.includes(" ") ? genera[x.s.split(" ")[0]]?.f?.[0] : "";
      if (f && !SILENT.has(f) && !FAMILY_KIND.has(f)) missing.add(f);
      Object.values(x).forEach(look);
    }
  };
  for (const f of readdirSync(DATA)) if (/^(collectors|ichthyologist-.*|expedition-.*)\.json$/.test(f)) look(read(f));
  assert.deepEqual([...missing], []);
});
