// 2026-12-14: expedition stories: the route through numbered stops (src/frontend/storyroute.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { activeStopsExpr, roundStop, routeGeoJSON } from "../src/frontend/storyroute.ts";
import { storyRoute, storyScript } from "../src/frontend/storydata.ts";

test("the route: a line through the stops in order and a numbered point for each", () => {
  const fc = routeGeoJSON({ stops: [{ at: [9.853, -1.897], label: "A" }, { at: [9.988, -1.941], label: "B", date: "July 12, 2002" }] });
  assert.equal(fc.features[0].geometry.type, "LineString");
  assert.deepEqual(fc.features[0].geometry.coordinates, [[9.853, -1.897], [9.988, -1.941]]);
  assert.deepEqual(fc.features.slice(1).map((f: any) => f.properties.n), [1, 2]);
  assert.equal(fc.features[2].properties.date, "July 12, 2002");
  assert.equal(routeGeoJSON({ stops: [{ at: [1, 2], label: "only" }] }).features.length, 1, "one stop: no line");
});

test("a stop can be rounded so an unpublished site is never shown exactly", () => {
  assert.deepEqual(roundStop(9.853, -1.897), [9.853, -1.897]);
  const [lon, lat] = roundStop(9.853, -1.897, 10);
  assert.ok(Math.abs(lon - 9.853) <= 0.05 && Math.abs(lat + 1.897) <= 0.05);
  assert.deepEqual(roundStop(9.853, -1.897, 10), roundStop(9.86, -1.9, 10), "nearby sites fall on the same point");
});

test("the step's stops are lit", () => {
  assert.equal(activeStopsExpr(undefined, "on", "off"), "on");
  assert.deepEqual(activeStopsExpr([4, 5], "on", "off"), ["match", ["get", "n"], [4, 5], "on", "off"]);
});

test("the Rabi survey story: its stops in date order, its steps lighting real stops, filtered to the team and year", () => {
  const r = storyRoute("sci-expedition")!;
  assert.equal(r.stops.length, 3); // 2026-12-25: three numbered stops; the other places are the story's own dots
  const days = r.stops.map((s) => Number(String(s.date).split(" ")[0]));
  assert.deepEqual([...days].sort((a, b) => a - b), days, "in date order");
  for (const sc of storyScript("sci-expedition")) {
    for (const n of sc.stops || []) assert.ok(n >= 1 && n <= r.stops.length);
    if (sc.collector) assert.deepEqual(sc.years, [2002, 2002]);
  }
  assert.equal(storyScript("sci-expedition").at(-1)!.collector, undefined, "the last step shows every record");
});
