import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asksForMenu, toolOfAddress } from "../src/frontend/tools.ts";
import { opensOnAllFishes } from "../src/frontend/richness.ts";
import { LIST_KEY, takeListText } from "../src/frontend/checklisttext.ts";

const read = (f: string) => readFileSync(new URL(`../src/frontend/${f}.html`, import.meta.url), "utf8");
const links = (html: string) => [...html.matchAll(/<nav[^>]*aria-label="Site"[^>]*>(.*?)<\/nav>/gs)][0][1].match(/href="[^"]*"/g)!;

test("the same ways through the site on every page", () => {
  const river = links(read("river"));
  assert.deepEqual(river, ["/?map=1", "/river", "/?map=1&amp;tool=menu", "/papers", "/stories.html", "/collector", "/bag"].map((h) => `href="${h}"`));
  for (const f of ["place", "bag", "collector", "ichthyologists", "illustrators", "killi-names", "stories", "embed", "papers", "habitat", "compare", "genus"]) assert.deepEqual(links(read(f)), river, f);
  const app = read("index");
  for (const h of ["/river", "/papers", "/stories.html", "/collector"]) assert.ok(app.includes(`href="${h}"`), h);
  assert.equal((app.match(/id="btn-tools"/g) || []).length, 1);
});

test("the tools menu by address, over the map of all fishes", () => {
  assert.ok(asksForMenu("?map=1&tool=menu"));
  assert.ok(!asksForMenu("?tool=list"));
  assert.equal(toolOfAddress("?tool=menu"), "");
  assert.ok(opensOnAllFishes("?map=1&tool=list", "", false));
});

test("a text from /papers is read once", () => {
  const kept = new Map([[LIST_KEY, "Tilapia zillii"]]);
  const store = { getItem: (k: string) => kept.get(k) ?? null, removeItem: (k: string) => { kept.delete(k); } };
  assert.equal(takeListText(store), "Tilapia zillii");
  assert.equal(takeListText(store), "");
  assert.equal(takeListText(null), "");
});
