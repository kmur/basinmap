import { test } from "node:test";
import assert from "node:assert/strict";
import { boxOf, findOnPage } from "../src/frontend/pageview.ts";

const words = (items: any[], spans: any[]) => spans.map((s) => items[s.item].str.slice(s.from, s.to)).join("|");

test("a name is found over pieces, lines and hyphens", () => {
  const items = [{ str: "Fishes such as Hyphesso-" }, { str: "brycon innesi and " }, { str: "H. innesi" }];
  const found = findOnPage(items, "Hyphessobrycon innesi");
  assert.equal(found.length, 1);
  assert.equal(words(items, found[0]), "Hyphesso|brycon innesi");
});

test("of several, the one in the words around it comes first", () => {
  const items = [{ str: "Solea solea in the north. Then a long text about nets. " }, { str: "In the south Solea solea was rare." }];
  const found = findOnPage(items, "Solea solea", "…In the south Solea solea was rare.");
  assert.equal(found.length, 2);
  assert.equal(found[0][0].item, 1);
  assert.equal(words(items, found[1]), "Solea solea");
});

test("a name cut by the end of the page is found by its first part; nothing else is guessed", () => {
  const items = [{ str: "Ossancora punctata, Oxy-" }];
  assert.equal(words(items, findOnPage(items, "Oxydoras niger")[0]), "Oxy");
  assert.deepEqual(findOnPage(items, "Pterodoras granulosus"), []);
  assert.deepEqual(findOnPage(items, "Ox"), []);
});

test("letters with accents and ligatures keep their place", () => {
  const items = [{ str: "Vaupés ﬁsh: Creagrutus" }];
  assert.equal(words(items, findOnPage(items, "Creagrutus")[0]), "Creagrutus");
});

test("the box of half a line, also of a turned page", () => {
  const it = { str: "abcdefghij", width: 100, transform: [10, 0, 0, 10, 50, 700] };
  const flat = boxOf(it, { item: 0, from: 5, to: 10 }, [2, 0, 0, -2, 0, 1600]);
  assert.ok(Math.abs(flat[0][0] - 2 * 99.4) < 0.01 && flat[0][1] < 200 && flat[2][1] > 200, JSON.stringify(flat));
  const turned = boxOf({ ...it, transform: [0, 10, -10, 0, 50, 700] }, { item: 0, from: 0, to: 10 }, [1, 0, 0, -1, 0, 800]);
  assert.ok(Math.abs(turned[1][1] - turned[0][1]) > 100 && Math.abs(turned[1][0] - turned[0][0]) < 0.01);
});
