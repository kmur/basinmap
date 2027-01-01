// 2027-01-01: rivers inside a basin that bears another river's name (small-rivers.json): found by search, listed on the river's page.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addSmallRivers, addWorldNames, basinItems, parseBasinNames, smallRivers } from "../src/frontend/basinnames.ts";
import { smallHereHtml } from "../src/frontend/formernames.ts";
import { markBest } from "../src/frontend/globalsearch.ts";
import { askHits, pageOfHit } from "../src/frontend/riverask.ts";
import { reachesNamed, riverAtTown } from "../src/frontend/searchhelp.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf8"));
const doc = read("small-rivers.json"), towns = read("river-towns.json");
const names = parseBasinNames(read("basin-names.json"));
addWorldNames(names, read("basin-names-world.json"));
const cc = (c: string) => c;
const before = (q: string) => basinItems(names, q, "06", 8, cc).map((h) => h.label);
const danube = before("Danube");
addSmallRivers(names, doc);

test("the Mbiné of Gabon is found in a basin of the Ogooué, apart from the Mbini", () => {
  for (const q of ["Mbiné", "mbine", "Mbine River", "rivière Mbiné"]) {
    const [h] = askHits(names, q, cc, towns);
    assert.deepEqual([h.label, h.id, h.detail], ["Mbiné", "1061157490", "River in the basin “Ogooué at Oyam” · GA"], q);
    assert.equal(pageOfHit(h), "/river?basin=1061157490&small=Mbin%C3%A9");
  }
  assert.equal(askHits(names, "Mbini", cc, towns)[0].detail, "Flows to the Gulf of Guinea · GQ");
});

test("a small river does not push aside a great one or a town", () => {
  assert.deepEqual(before("Danube"), danube);
  assert.match(askHits(names, "Vienna", cc, towns)[0].detail, /^River basin: Danube/);
  assert.ok(!reachesNamed(names, "Mbiné", cc, []).length && !riverAtTown(names, "Mill Creek at Lima", cc).some((h) => h.small));
});

test("of the name typed it stands above fishes that only resemble it", () => {
  const list = markBest([{ group: "species", label: "Ophiocara ambinensis", detail: "", act: {} }, ...basinItems(names, "Mbine River", "06", 4, cc)], "Mbine River");
  assert.deepEqual(list.map((h) => h.best), [undefined, 3]);
});

test("every row has a name, a basin we know and a country code", () => {
  const all = smallRivers(doc);
  assert.ok(all.length > 30000 && all.length === doc.rivers.length);
  assert.ok(all.every((r) => names.world.has(r.id) && /^[A-Z]{0,2}$/.test(r.cc)));
  assert.deepEqual(smallRivers(null), []);
});

test("on the river's page", () => {
  const html = smallHereHtml(["Mbiné", "Abanga", "Mbiné"], "Mbiné", "Ogooué at Oyam", (v) => String(v));
  assert.match(html, /<strong>Mbiné<\/strong> is a river in this basin/);
  assert.match(html, /Other rivers in this basin: Abanga, <strong>Mbiné<\/strong>/);
  assert.doesNotMatch(smallHereHtml(["Abanga"], "<b>x", "y", (v) => String(v)), /<b>x/);
  assert.equal(smallHereHtml([], "Mbiné", "y", (v) => String(v)), "");
});
