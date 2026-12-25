import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { firstBefore, givenText, lookUp, todayOf, type Doc } from "../src/frontend/killinames.ts";

const doc: Doc = JSON.parse(readFileSync(new URL("../src/frontend/data/killi-names.json", import.meta.url), "utf-8"));
const now = (typed: string) => lookUp(doc.species, typed).map((x) => x.row.s);

test("an old name leads to today's, whatever its ending or genus", () => {
  assert.deepEqual(now("Fundulus gardneri"), ["Fundulopanchax gardneri"]);
  assert.deepEqual(now("Aph. gardneri"), ["Fundulopanchax gardneri"]);
  assert.deepEqual(now("Roloffia bertholdi"), ["Scriptaphyosemion bertholdi"]);
  assert.deepEqual(now("Roloffia occidentalis"), ["Callopanchax occidentalis"]);
  assert.deepEqual(now("Aphyosemion guineense"), ["Archiaphyosemion guineense"]);
  assert.deepEqual(now("Cynolebias bellottii"), ["Austrolebias bellottii"]);
  assert.deepEqual(now("Rivulus hartii"), ["Anablepsoides hartii"]);
  assert.ok(now("gularis").includes("Fundulopanchax gularis"));
  assert.ok(now("Roloffia").length > 15);
  assert.deepEqual([now("xy"), now("Salmo trutta")], [[], []]);
});

test("Aphanius and its parts are covered", () => {
  assert.deepEqual(now("Aphanius iberus"), ["Apricaphanius iberus"]);
  assert.deepEqual(now("Lebias dispar"), ["Aphaniops dispar"]);
  assert.ok(todayOf(doc.species, "Aphanius").length === 8);
});

test("authors stand in brackets when the genus has changed, and no broken first names are left", () => {
  const of = (s: string) => doc.species.find((r) => r.s === s)!;
  assert.deepEqual([of("Fundulopanchax gardneri").a, of("Anablepsoides amanan").a, of("Epiplatys sexfasciatus").a], ["(Boulenger, 1911)", "(Costa & Lazzarotto, 2008)", "Gill, 1862"]);
  for (const r of doc.species) if (r.f) assert.equal(r.a.startsWith("("), r.f.split(" ")[0] !== r.s.split(" ")[0], r.s);
  assert.equal(of("Aphyosemion ferranti").f, "Haplochilus ferranti");
  assert.equal(of("Aphyosemion australe").f, "Haplochilus calliurus var. australis");
  assert.ok(!doc.species.some((r) => / andamanicus |var$/.test(r.f)));
});

test("an older name that is not used comes with a reason, or says that none is known", () => {
  const row = doc.species.find((r) => r.s === "Fundulopanchax filamentosus")!;
  assert.ok(!row.o.some((o) => o[0] === "Nothobranchius amsinghi") && now("Nothobranchius amsinghi").includes(row.s));
  assert.match(givenText(doc, row, row.o.find((o) => o[0] === "Nothobranchius amsingki")!), /doubtful/);
  assert.match(givenText(doc, row, ["Aus bus", "Ahl, 1900"]), /do not say why/);
  assert.ok(!/older/.test(givenText(doc, row, ["Aus bus", "Ahl, 1950"])));
  for (const n of Object.keys(doc.notes)) assert.ok(doc.species.some((r) => r.o.some((o) => o[0] === n)), n);
});

test("where the species of an old genus are today", () => {
  const r = todayOf(doc.species, "Roloffia");
  assert.equal(r[0].genus, "Scriptaphyosemion");
  assert.ok(["Callopanchax", "Nimbapanchax", "Archiaphyosemion"].every((g) => r.some((x) => x.genus === g)));
  assert.ok(todayOf(doc.species, "Aphyosemion").some((x) => x.genus === "Fundulopanchax" && x.species.length > 20));
});

test("before 1924 most were described as Haplochilus", () => {
  const b = firstBefore(doc.species, 1924);
  assert.equal(b.genera[0][0], "Haplochilus");
  assert.ok(b.known > 160 && b.known < 200);
});

test("every row and chapter is whole", () => {
  for (const s of doc.species) {
    assert.equal(s.g[s.g.length - 1], s.s.split(" ")[0], s.s);
    if (s.f) assert.ok(s.f.split(" ").length >= 2 && doc.genera[s.f.split(" ")[0]] <= s.y, `${s.s}: ${s.f}`);
  }
  const has = (g: string) => doc.species.filter((s) => s.s.startsWith(`${g} `)).length;
  assert.ok(has("Fundulus") > 35 && has("Cyprinodon") > 40 && doc.species.length > 1100);
  assert.deepEqual(["Goodea", "Poecilia", "Gambusia", "Crenichthys", "Xiphophorus", "Anableps"].map(has), [0, 0, 0, 0, 0, 0]);
  for (const c of doc.chapters) assert.ok(c.sources.length && c.genera.every((g) => todayOf(doc.species, g).length > 3), c.id);
  assert.ok(!/aka\.org|American Killifish/i.test(JSON.stringify(doc)));
});
