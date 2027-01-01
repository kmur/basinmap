import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { signInUrl } from "../src/frontend/siteheader.ts";
import { asksForMenu, toolOfAddress } from "../src/frontend/tools.ts";
import { opensOnAllFishes } from "../src/frontend/richness.ts";
import { LIST_KEY, takeListText } from "../src/frontend/checklisttext.ts";

const read = (f: string) => readFileSync(new URL(`../src/frontend/${f}.html`, import.meta.url), "utf8");
const PAGES = ["river", "place", "bag", "collector", "ichthyologists", "illustrators", "killi-names", "stories", "embed", "papers", "habitat", "compare", "genus", "lake", "lakes", "museum", "publication", "tree"];
const KILLI = ["/collector?group=killifishes", "/killi-names", "/bag"];
const WAYS = ["/?map=1", "/river", "/?map=1&amp;tool=menu", "/papers", "/stories.html", "/collector", ...KILLI];
const links = (html: string) => [...html.matchAll(/<nav[^>]*aria-label="Site"[^>]*>(.*?)<\/nav>/gs)][0][1].match(/href="[^"]*"/g)!;
const header = (html: string) => html.match(/<header class="site-top".*?<\/header>/s)?.[0].replace(/ (id="nav-river"|aria-current="page")/g, "");

test("the same header on every page without a map: ways, submitting and signing in", () => {
  const river = header(read("river"));
  assert.ok(river?.includes('href="/?map=1&amp;submit=1"') && river.includes("Sign in with ORCID"));
  for (const f of PAGES) {
    const html = read(f);
    assert.equal(header(html), river, f);
    assert.deepEqual(links(html), WAYS.map((h) => `href="${h}"`), f);
    assert.ok(html.includes("/assets/siteheader.css") && html.includes("/assets/siteheader.js"), f);
  }
});

test("the map's header has the same ways, in the same words", () => {
  const app = read("index"), top = app.slice(app.indexOf('<div id="header-menu"'), app.indexOf('<div id="gsearch"'));
  for (const h of WAYS.filter((w) => !w.includes("tool=menu"))) assert.ok(top.includes(`href="${h}"`), h);
  assert.equal((app.match(/id="btn-tools"/g) || []).length, 1);
  const words = (html: string) => [...html.matchAll(/<span class="nv-(?:long|short)">([^<]+)/g)].map((m) => m[1]);
  assert.deepEqual(words(top), words(read("river")));
});

test("signing in leads back to the page it was asked on, never to another site", () => {
  assert.equal(signInUrl("/river", "?basin=7060055450"), "/api/auth/login?return_to=%2Friver%3Fbasin%3D7060055450");
  assert.equal(signInUrl("//evil.example", ""), "/api/auth/login?return_to=%2F");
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
