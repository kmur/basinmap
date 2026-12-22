// 2026-12-21: saved views of an embed (src/frontend/viewsnapshot.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { SNAPSHOT_MAX_BYTES, parseSnapshot, roundCamera, validRequestId } from "../src/frontend/viewsnapshot.ts";

const good = { schema: 1, dataset: "killifish", release: "v0.14.4", camera: { lng: 10.5, lat: -1.2, zoom: 6.4, bearing: 0, pitch: 0 },
  background: "terrain-light", hillshade: true, elevation: false, terrain: 0, basins: true, level: "06", metric: "month_precip", month: 6,
  monthScale: "lock", opacity: { basins: 0.8 }, layers: { rivers: true, lakes: false, records: true } };

test("a full snapshot is read as it is", () => {
  const r: any = parseSnapshot(good);
  assert.equal(r.ok, true);
  assert.deepEqual(r.state, good);
  assert.deepEqual(r.ignored, []);
});

test("unknown schema versions and malformed states are refused, with codes", () => {
  assert.deepEqual(parseSnapshot({ ...good, schema: 2 }), { ok: false, code: "unsupported_schema", message: "schema 2 is not supported (this map reads 1)" });
  for (const [bad, field] of [[{ ...good, schema: undefined }, "schema is missing"], [{ ...good, camera: { lng: 0, lat: 99, zoom: 3 } }, "camera"],
    [{ ...good, month: 12 }, "month"], [{ ...good, metric: "Rain fall" }, "metric"], [{ ...good, opacity: { basins: 2 } }, "opacity.basins"],
    [{ ...good, layers: { rivers: "yes" } }, "layers.rivers"], [{ ...good, monthScale: "huge" }, "monthScale"], [{ ...good, level: "6" }, "level"]] as [any, string][]) {
    const r: any = parseSnapshot(bad);
    assert.equal(r.ok, false, field);
    assert.equal(r.code, "invalid_state");
    assert.equal(r.message, field);
  }
  for (const v of [null, [], "x", 5]) assert.equal((parseSnapshot(v) as any).code, "invalid_state");
  assert.equal((parseSnapshot({ ...good, pad: "x".repeat(SNAPSHOT_MAX_BYTES) }) as any).code, "invalid_state");
});

test("newer or older snapshots: unknown fields, layers and opacity keys are ignored and listed", () => {
  const r: any = parseSnapshot({ schema: 1, camera: { lng: 1, lat: 2, zoom: 3 }, futureThing: 1, layers: { rivers: true, glaciers: true }, opacity: { glow: 0.5 } });
  assert.equal(r.ok, true);
  assert.deepEqual(r.state, { schema: 1, camera: { lng: 1, lat: 2, zoom: 3, bearing: 0, pitch: 0 }, layers: { rivers: true }, opacity: {} });
  assert.deepEqual(r.ignored, ["futureThing", "opacity.glow", "layers.glaciers"]);
  assert.equal(parseSnapshot({ schema: 1 }).ok, true, "an empty snapshot changes nothing");
});

test("request ids: short strings or whole numbers", () => {
  for (const ok of ["r-1", "aka:42.7", 0, 12345]) assert.equal(validRequestId(ok), true, String(ok));
  for (const no of ["", "x".repeat(65), "a b", -1, 1.5, null, undefined, {}]) assert.equal(validRequestId(no), false, String(no));
});

test("cameras are rounded for short, stable snapshots", () => {
  assert.deepEqual(roundCamera({ lng: 10.1234567, lat: -1.9876543, zoom: 6.4321, bearing: 12.345, pitch: 0.04 }),
    { lng: 10.12346, lat: -1.98765, zoom: 6.43, bearing: 12.3, pitch: 0 });
});

test("a changed look is noticed; the camera and a newly offered layer that is off are not changes", async () => {
  const { lookChanged } = await import("../src/frontend/viewsnapshot.ts");
  const a: any = { schema: 1, camera: { lng: 0, lat: 0, zoom: 2 }, metric: "none", basins: true, opacity: { basins: 0.6, records: 1 }, layers: { records: true } };
  assert.equal(lookChanged(a, { ...a, camera: { lng: 9, lat: 9, zoom: 7 } }), false);
  assert.equal(lookChanged(a, { ...a, opacity: { records: 1, basins: 0.6 }, layers: { records: true, rivers: false } }), false);
  assert.equal(lookChanged(a, { ...a, layers: { records: true, rivers: true } }), true);
  assert.equal(lookChanged(a, { ...a, metric: "env_precip_mm" }), true);
  assert.equal(lookChanged(a, { ...a, opacity: { basins: 0.3, records: 1 } }), true);
});
