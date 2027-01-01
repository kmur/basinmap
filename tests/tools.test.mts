import { test } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { EXTENSION_URL, TOOLS, toolOfAddress, toolStep, toolsHtml, waitingText, waitingTool } from "../src/frontend/tools.ts";

const none = { species: "", selected: 0, pinned: "", basin: "", sameBasin: false };

test("an address names a tool only by its id", () => {
  assert.equal(toolOfAddress("?map=1&tool=screen"), "screen");
  assert.equal(toolOfAddress("?tool=<b>"), "");
  assert.equal(toolOfAddress(""), "");
});

test("a waiting tool is kept over a page load, not for long", () => {
  const raw = waitingText("basins", 1000);
  assert.equal(waitingTool(raw, 2000), "basins");
  assert.equal(waitingTool(raw, 1000 + 11 * 60 * 1000), "");
  assert.equal(waitingTool("{", 0), "");
  assert.equal(waitingTool(null, 0), "");
  assert.equal(waitingTool('{"id":"other","at":0}', 1), "");
});

test("screening asks for one species", () => {
  assert.equal(toolStep("screen", none).step, "species");
  assert.match(toolStep("screen", { ...none, selected: 3 }).say, /one species at a time/);
  assert.equal(toolStep("screen", { ...none, species: "Channa argus", selected: 1 }).step, "ready");
});

test("comparing takes two different basins", () => {
  assert.equal(toolStep("basins", none).step, "first");
  assert.equal(toolStep("basins", { ...none, basin: "1" }).step, "pin");
  assert.equal(toolStep("basins", { ...none, basin: "1", pinned: "Potomac", sameBasin: true }).step, "second");
  assert.match(toolStep("basins", { ...none, pinned: "Potomac" }).say, /First basin: Potomac/);
  assert.equal(toolStep("basins", { ...none, basin: "2", pinned: "Potomac" }).step, "ready");
});

test("the menu shows what the open map can do", () => {
  const all = toolsHtml(() => true, String);
  for (const t of TOOLS) assert.ok(all.includes(t.href ? `href="${t.href}"` : `data-tool="${t.id}"`));
  assert.equal(toolOfAddress("?tool=web"), "", "a link, not a tool of this page");
  assert.ok(!toolsHtml((id) => id !== "new", String).includes('data-tool="new"'));
  assert.ok(!toolsHtml((id) => id === "list", String).includes("<h3>Places"));
});

test("the killifish tools stand together at the end, and keep their addresses (2026-12-25)", () => {
  const own = TOOLS.filter((t) => t.group === "Killifish specialist tools").map((t) => t.id);
  assert.deepEqual(own, ["killicollectors", "bag", "names"]);
  const html = toolsHtml(() => true, String);
  assert.ok(html.lastIndexOf("<section") === html.indexOf('<section class="tools-special"'));
});

test("the Chrome extension is recommended with one store address everywhere (2026-12-25)", () => {
  const dir = new URL("../src/frontend/", import.meta.url);
  const pages = readdirSync(dir).filter((f) => f.endsWith(".html"));
  const links = pages.flatMap((f) => [...readFileSync(new URL(f, dir), "utf8").matchAll(/https:\/\/chromewebstore[^"]*/g)].map((m) => ({ f, url: m[0] })));
  for (const l of links) assert.equal(l.url, EXTENSION_URL, l.f);
  for (const f of ["index.html", "river.html", "bag.html", "collector.html", "ichthyologists.html", "killi-names.html"]) assert.ok(links.some((l) => l.f === f), f);
  const index = readFileSync(new URL("index.html", dir), "utf8");
  const dialog = index.slice(index.indexOf('id="checklist-modal"'), index.indexOf('id="cl-page"'));
  assert.ok(dialog.includes(EXTENSION_URL), "beside the paper reader");
});
