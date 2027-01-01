import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { inItalics, inProse, parseNames } from "../src/frontend/genuslinks.ts";
import { countriesHtml, findGenera, leadOf, pageHtml, partOf } from "../src/frontend/genus.ts";
import type { Genus } from "../src/frontend/genus.ts";

const names = parseNames({ now: "Argentina Betta Metynnis Rivulus", old: "Columbia Haplochilus" });
const genera = (p: any) => (p || []).filter((x: any) => x.genus).map((x: any) => x.genus);

test("in italics a genus is linked alone or before its species, in use or old", () => {
  assert.deepEqual(inItalics("Metynnis", names), [{ text: "Metynnis", genus: "Metynnis" }]);
  assert.deepEqual(inItalics("Haplochilus hartii", names), [{ text: "Haplochilus", genus: "Haplochilus" }, { text: " hartii" }]);
  for (const s of ["Rivulus sp.", "Rivulus cf. hartii"]) assert.deepEqual(genera(inItalics(s, names)), ["Rivulus"]);
  for (const s of ["metynnis", "Nosuchus", "Betta, a journal", "Rivulus Press", "", "R. hartii"]) assert.equal(inItalics(s, names), null, s);
});
test("in running text only genera in use, once, and never a country", () => {
  const had = new Set<string>();
  const p = inProse("Betta in Argentina, Columbia; Betta and Rivulus.", names, had)!;
  assert.deepEqual(genera(p), ["Betta", "Rivulus"]);
  assert.equal(p.map((x) => x.text).join(""), "Betta in Argentina, Columbia; Betta and Rivulus.");
  assert.equal(inProse("Betta again", names, had), null);
});
test("a genus is found by its beginning, those in use first", () => {
  assert.deepEqual(findGenera(names, "riv"), ["Rivulus"]);
  assert.deepEqual(findGenera(names, "Haplochilus hartii"), ["Haplochilus"]);
  assert.deepEqual(findGenera(names, "r"), []);
});
test("names that are not settled are listed apart and not counted", () => {
  const g: Genus = { f: ["Xidae"], s: [["K1", "Aus bus", "Bus", 3, "EN", "m1", 0], ["K2", "Aus cus", "", 0, "", "m1", 1]], m: [["m1", 1]], x: [["K3", "Aus dus", 1]], o: [["K4", "Eus fus", ["Aus fus"]]], d: [["burkhardt", "J. B.", 2]] };
  assert.equal(leadOf("Aus", g), "A genus, family Xidae. 1 species with records on our maps, 1 more has none. 1 other species was once placed here.");
  const html = pageHtml("Aus", g, { m1: "Carps: all of them" });
  for (const s of ["dataset=m1&amp;taxon=genus:Aus", "See the 1 with records on the map: Carps<", "Names not settled", "extinct", "who=burkhardt&amp;q=Aus", "2 drawings", "report=species&amp;species=K4"]) assert.ok(html.includes(s), s);
  assert.match(leadOf("Aus", { o: g.o }), /^No species is called Aus today\. 1 species that once carried this name, or a spelling of it, has another one now\.$/);
});
test("the published genera", () => {
  const { genera: all, maps } = JSON.parse(readFileSync(new URL("../src/frontend/data/genera.json", import.meta.url), "utf8"));
  assert.ok(all.Metynnis.s.length >= 14);
  assert.equal(all.Metynnis.m[0][0], "characiformes");
  assert.ok(!all.Haplochilus.s && all.Haplochilus.o.length > 50);
  for (const word of ["Lake", "Rio", "Great", "Sri", "Peru"]) assert.ok(!all[word], word);
  for (const [name, g] of Object.entries<any>(all)) {
    assert.equal(partOf(name).length, 2);
    for (const s of g.s || []) assert.ok(s[1].startsWith(`${name} `) && maps[s[5]], s[1]);
    for (const o of g.o || []) assert.ok(!o[1].startsWith(`${name} `), o[1]);
  }
});

test("the countries of a genus lead to the map's report of it there", () => {
  const html = countriesHtml("Aus", { m: [["m1", 2]], c: [["VN", 2, 1200], ["US", 1, 1, "m2"]] });
  for (const s of ["(2)", "dataset=m1&amp;taxon=genus:Aus&amp;report=country&amp;country=VN", ">Vietnam <span>2 species, 1,200 records<", "dataset=m2&amp;", ">United States <span>1 species, 1 record<"]) assert.ok(html.includes(s), s);
  assert.equal(countriesHtml("Aus", {}), "");
  const many = countriesHtml("Aus", { m: [["m1", 1]], c: ["MX", "PA", "CR", "NI", "HN", "SV", "GT", "BZ", "CO", "VE", "PE", "EC", "BO", "BR", "PY", "UY", "CL", "AR"].map((c) => [c, 1, 1]) as any });
  assert.match(many, /2 more countries, by name/);
  assert.ok(many.indexOf("Argentina") < many.indexOf("Chile"));
});
test("the published countries are those of today's maps", () => {
  const read = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf8"));
  const file = read("genus-countries"), { genera: all } = read("genera"), now = new Map(read("place-counts").maps as [string, string][]);
  for (const [id, version] of file.maps) if (now.has(id)) assert.equal(version, now.get(id), `${id}: run genus_countries.mts again`);
  assert.ok(file.genera.Periophthalmus.some((c: any) => c[0] === "VN") && file.genera.Periophthalmus.some((c: any) => c[0] === "MY"));
  for (const [g, rows] of Object.entries<any[]>(file.genera)) for (const [code, n] of rows) assert.ok(/^[A-Z]{2}$/.test(code) && n > 0 && n <= all[g].s.length, `${g} ${code}`);
});
