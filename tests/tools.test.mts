import { test } from "node:test";
import assert from "node:assert/strict";
import { TOOLS, toolOfAddress, toolStep, toolsHtml, waitingText, waitingTool } from "../src/frontend/tools.ts";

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
