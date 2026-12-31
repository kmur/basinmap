import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { namedAfterHtml, namedHereHtml, namedInHtml, type NamedAfter } from "../src/frontend/namedafter.ts";

const data = (name: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${name}`, import.meta.url), "utf8"));
const doc: NamedAfter = data("named-after.json");
const world: any[] = data("basin-names-world.json").basins;
const esc = (s: any) => String(s), country = (c: string) => c;
const key = (name: string) => doc.fish.find((f) => f[0] === name)![1];

test("every fish is on our maps under its key, every place has a page and every row a source", () => {
  const genera = data("genera.json").genera, basins = new Set(world.map((b) => String(b[0])));
  for (const [name, k, map, place, source] of doc.fish) {
    if (k) assert.deepEqual(genera[name.split(" ")[0]].s.filter((s: any[]) => s[0] === k).map((s: any[]) => [s[1], s[5]]), [[name, map]]);
    else assert.ok(genera[name], name);
    assert.match(doc.sources[source], /^https:/);
    const p = doc.places[place];
    assert.ok(p[4].length && p[4].every((c) => /^[A-Z]{2}(-[A-Z0-9]+)?$/.test(c)), name);
    if (p[5]) assert.ok(basins.has(p[5]) && p[3].startsWith(`/river?basin=${p[5]}`), name);
    else assert.match(p[3], /^\/place\?in=/);
  }
  assert.equal(new Set(doc.fish.map((f) => f[0])).size, doc.fish.length);
});

test("from the fish to the place, under its old name too", () => {
  assert.match(namedAfterHtml(doc, key("Aphyosemion louessense"), country, esc), /Named after <a href="\/river\?basin=\d+">the Louessé River<\/a> in <a href="\/place\?in=CG">CG<\/a>\./);
  assert.match(namedAfterHtml(doc, "Benitochromis", country, esc), />the Benito<\/a>\. The Mbini is also called the Benito/);
  assert.equal(namedAfterHtml(doc, "Nothobranchius", country, esc), "");
  assert.equal(namedAfterHtml(null, "Benitochromis", country, esc), "");
});

test("from the river back to the fish, on all its parts and on no other river", () => {
  const at = (name: RegExp, pfaf = "") => { const b = world.find((x) => name.test(x[2]) && String(x[1]).startsWith(pfaf)); return namedHereHtml(doc, String(b[0]), String(b[1]), b[2], esc); };
  assert.match(at(/^Xingu at Altamira$/), /after the Xingu River: .*Corydoras xinguensis/);
  assert.match(at(/^Potaro$/), /after the village of Mahdia: .*Laimosemion mahdiaensis/);
  assert.doesNotMatch(at(/^Lower Paranã$/), /Paraná/);
  assert.doesNotMatch(at(/^Mbini$/), /Benitochromis<\/em>/); // told by the former names there
  assert.equal(namedHereHtml(doc, "1", "999999", "Xingu", esc), "");
});

test("on a country's and a state's page", () => {
  const cm = namedInHtml(doc, ["CM"], "Cameroon", esc);
  assert.match(cm, /<p>After Cameroon: .*Aphyosemion cameronense/);
  assert.match(cm, /Pelvicachromis kribensis/);
  assert.match(namedInHtml(doc, ["US-TX"], "Texas", esc), /<p>After Texas: .*Dionda texensis/);
  const yn = namedInHtml(doc, ["CN-YN"], "Yunnan, China", esc); // the province by its own name, its counties and hills in the list
  assert.match(yn, /<p>After Yunnan: .*Xenocypris yunnanensis/);
  assert.match(yn, /<li>after <a [^>]*>the Wumeng Mountains<\/a>/);
  assert.equal(namedInHtml(doc, ["AQ"], "Antarctica", esc), "");
});
