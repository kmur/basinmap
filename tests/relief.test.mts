// Stage 12c unit tests for src/frontend/relief.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  OPACITY_LAYERS,
  addDays,
  candidateDates,
  colouriseTerrarium,
  decodeTerrarium,
  defaultOpacity,
  elevationColour,
  gibsTiles,
  hillshadePaint,
  parseOpacity,
  terrainTileUrl,
  tilePixel,
  validImageryDate,
} from "../src/frontend/relief.ts";

test("Terrarium decoding and elevation colours", () => {
  assert.equal(decodeTerrarium(128, 0, 0), 0);
  assert.equal(decodeTerrarium(129, 144, 0), 400); // 256 + 144
  assert.equal(decodeTerrarium(127, 0, 128), -255.5);
  assert.deepEqual(elevationColour(0), [76, 138, 91]);
  assert.deepEqual(elevationColour(100), [114, 160, 101]); // halfway to 200 m
  assert.deepEqual(elevationColour(9000), [244, 241, 238]);
  assert.equal(elevationColour(-1), null, "below sea level stays clear");
  assert.equal(elevationColour(NaN), null);
  const px = new Uint8ClampedArray([128, 0, 0, 255, 127, 0, 0, 255]); // 0 m, then -256 m
  colouriseTerrarium(px);
  assert.deepEqual([...px.slice(0, 4)], [76, 138, 91, 255]);
  assert.equal(px[7], 0, "sea is transparent");
});

test("tile and pixel lookup for point elevation", () => {
  assert.deepEqual(tilePixel(0, 0, 0), { x: 0, y: 0, px: 128, py: 128 });
  const t = tilePixel(-122.4194, 37.7749, 12); // San Francisco
  assert.equal(t.x, 655);
  assert.equal(t.y, 1583);
  assert.ok(t.px >= 0 && t.px < 256 && t.py >= 0 && t.py < 256);
  const edge = tilePixel(180, 89.9, 3);
  assert.ok(edge.x <= 7 && edge.y >= 0);
  assert.equal(terrainTileUrl(12, 655, 1583), "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/655/1583.png");
});

test("satellite by date: tile addresses and dates", () => {
  assert.equal(gibsTiles("2026-03-10")[0],
    "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2026-03-10/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.ok(validImageryDate("2010-06-15", "2026-12-09"));
  assert.ok(!validImageryDate("2026-12-10", "2026-12-09"), "no future dates");
  assert.ok(!validImageryDate("1999-12-31", "2026-12-09"), "before the record");
  assert.ok(!validImageryDate("2026-02-30", "2026-12-09"));
  assert.ok(!validImageryDate("June 2026", "2026-12-09"));
  assert.deepEqual(candidateDates("2026-12-09", 3), ["2026-12-08", "2026-12-07", "2026-12-06"]);
});

test("layer opacity: defaults, saved values and hillshade fading", () => {
  const d = defaultOpacity();
  assert.equal(Object.keys(d).length, OPACITY_LAYERS.length);
  assert.equal(d.basins, 0.72);
  assert.deepEqual(parseOpacity(null), d);
  assert.deepEqual(parseOpacity("not json"), d);
  const p = parseOpacity(JSON.stringify({ basins: 0.3, records: 2, approved: -1, unknown: 0.5, outlines: "x" }));
  assert.equal(p.basins, 0.3);
  assert.equal(p.records, 1, "clamped to 100%");
  assert.equal(p.approved, 0, "clamped to 0%");
  assert.equal(p.outlines, 1, "malformed value ignored");
  assert.ok(!("unknown" in p));
  const h = hillshadePaint(0.5);
  assert.equal(h["hillshade-shadow-color"], "rgba(40, 32, 20, 0.450)");
  assert.equal(hillshadePaint(0)["hillshade-highlight-color"], "rgba(255, 255, 255, 0.000)");
});
