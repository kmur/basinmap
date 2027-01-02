// 2027-01-02, round 3: addresses and waits (docs/quality-round-3.md).
import test from "node:test";
import assert from "node:assert/strict";
import { encodeView, parseView, forOtherMap } from "../src/frontend/viewstate.ts";
import { opensOnAllFishes } from "../src/frontend/richness.ts";
import { fetchWithin } from "../src/frontend/fetchwithin.ts";

test("a US watershed has an address of its own", () => {
  assert.equal(parseView("?huc=12100204").huc, "12100204");
  assert.equal(parseView("?huc=1210020").huc, undefined);
  assert.match(encodeView({ dataset: "default", huc: "12100204" } as any), /huc=12100204/);
  assert.ok(opensOnAllFishes("?huc=12100204", "", false));
});

test("an open report and a map kept to one country are two things in the address", () => {
  const report = parseView("?dataset=default&report=country&country=DE");
  assert.equal(report.report?.country, "DE");
  assert.equal(report.place, undefined);
  const both = parseView("?dataset=default&report=country&country=DE&pl=DE");
  assert.deepEqual([both.report?.country, both.place], ["DE", ["DE"]]);
  assert.match(encodeView(both), /report=country&country=DE.*pl=DE/);
});

test("another map keeps the place, not the species", () => {
  const p = forOtherMap(new URLSearchParams("dataset=cichlidae&pl=DE&species=A1,B2&report=species"));
  assert.equal(p.toString(), "dataset=cichlidae&pl=DE");
});

test("a file that never comes ends the wait", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = ((_u: any, o: any) => new Promise((_ok, no) => o.signal.addEventListener("abort", () => no(new Error("gave up"))))) as any;
  const alive = setTimeout(() => undefined, 1000);
  try { await assert.rejects(fetchWithin("/never", 30), /gave up/); } finally { globalThis.fetch = real; clearTimeout(alive); }
});

test("searches: a line of signs asks for letters; the animals beside the fishes are found by name", async () => {
  const { onlySigns } = await import("../src/frontend/globalsearch.ts");
  const { chosenFish } = await import("../src/frontend/place.ts");
  assert.deepEqual(["???", " -- ", "", "L46", "обь", "鲤"].map(onlySigns), [true, true, false, false, false, false]);
  const rows = [{ key: "1", name: "Ornithorhynchus anatinus", common: "Platypus", family: "", group: "mammal" }, { key: "2", name: "Galaxias maculatus", common: "Inanga", family: "", group: "galaxias" }] as any;
  assert.deepEqual(chosenFish(rows, "", "platypus").map((s) => s.key), ["1"]);
  assert.deepEqual(chosenFish(rows, "", "").map((s) => s.key), ["2"]);
});

test("expeditions by the name they are shown under", async () => {
  const { byTitle } = await import("../src/frontend/collectors.ts");
  assert.deepEqual(byTitle([{ name: "Thayer Expedition" }, { name: "The Calhamazon Project" }, { name: "American Museum Congo Expedition" }]).map((t) => t.name),
    ["American Museum Congo Expedition", "The Calhamazon Project", "Thayer Expedition"]);
});

test("a year before animals had scientific names is said to be unusual", async () => {
  const { beforeNames } = await import("../src/frontend/falseyears.ts");
  assert.match(beforeNames(1604), /dated 1604.*as published/);
  assert.deepEqual([beforeNames(0), beforeNames(1758), beforeNames(1860)], ["", "", ""]);
});
