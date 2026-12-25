// Stage 12f unit tests for src/frontend/exportview.ts and src/frontend/qr.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { EXPORT_SIZES, cropForAspect, describeExport, descriptionFileName, exportTitle, exportSizeById, qrWithQuietZone } from "../src/frontend/exportview.ts";
import { qrMatrix, qrVersionFor } from "../src/frontend/qr.ts";

test("social sizes and the crop that gives the target shape", () => {
  assert.deepEqual(EXPORT_SIZES.map((s) => s.id), ["screen", "square", "landscape"]);
  assert.equal(exportSizeById("nope").id, "screen");
  const sq = cropForAspect(2000, 1400, 300, 1080, 1080); // square: map height = width - extra
  assert.equal(sq.h + 300, sq.w, "map crop plus title/legend/credits is square");
  assert.ok(sq.w <= 2000 && sq.h <= 1400);
  assert.equal(sq.sx, Math.round((2000 - sq.w) / 2));
  const land = cropForAspect(2000, 1400, 300, 1200, 630);
  assert.ok(Math.abs(land.w / (land.h + 300) - 1200 / 630) < 0.01, JSON.stringify(land));
  const tall = cropForAspect(800, 1400, 200, 1200, 630); // narrow screen: keep full width, shorter map
  assert.equal(tall.w, 800);
  assert.ok(tall.h >= 200 && tall.h <= 1400);
});

test("image description reads as plain alt text and stays short", () => {
  const info = {
    title: "Killifish of Panama", dataset: "Killifish (Cyprinodontiformes): worldwide", release: "v0.9.0", doi: "10.15468/dl.zrbh9v",
    background: "Terrain (light)", layers: ["HydroBASINS sub-basins", "GBIF occurrence records as dots"],
    metric: "Rainfall, March (mm), in bands from <100 mm to ≥700 mm", selection: "Rivulidae",
    bounds: [-83.1, 7.1, -77.2, 9.7], credits: ["BasinATLAS (Linke et al. 2019, CC BY 4.0)"], link: "https://basinmap.org/?dataset=killifish",
  };
  const d = describeExport(info);
  assert.match(d, /^Map titled “Killifish of Panama” from basinmap.org, dataset Killifish/);
  assert.match(d, /River basins are coloured by Rainfall, March/);
  assert.match(d, /Records are highlighted for Rivulidae\./);
  assert.match(d, /spans about 83.1°W to 77.2°W and 7.1°N to 9.7°N/);
  assert.match(d, /doi:10.15468\/dl.zrbh9v/);
  assert.match(d, /Interactive map: https:\/\/basinmap.org/);
  assert.match(describeExport({ ...info, bounds: [-180, -85, 180, 85] }), /whole world/);
  assert.ok(describeExport({ ...info, layers: new Array(80).fill("a very long layer description") }).length <= 1000);
  const every = describeExport({ ...info, everyMap: true, doi: "", dataset: "" });
  assert.match(every, /Data: GBIF\.org occurrence downloads of every map on basinmap\.org; DOIs: basinmap\.org\/\?report=maps; HydroBASINS/);
  assert.ok(!every.includes("doi:"), "colours over every map are not credited to one map's download");
  assert.match(describeExport({ ...info, everyMap: true }), /report=maps; dots: GBIF\.org occurrence download doi:10/);
  assert.equal(exportTitle({ map: "Killifish: worldwide", taxon: "", everyMap: "Fish species, all maps" }), "Fish species recorded in each river basin");
  assert.equal(exportTitle({ map: "Killifish: worldwide", taxon: "Rivulus", everyMap: "" }), "Rivulus: Killifish: worldwide");
  assert.equal(descriptionFileName("killifish-2026-12-09.png"), "killifish-2026-12-09-description.txt");
});

test("QR codes: version choice, finder patterns, quiet zone", () => {
  assert.equal(qrVersionFor(14), 1);
  assert.equal(qrVersionFor(15), 2);
  assert.equal(qrVersionFor(213), 10);
  assert.equal(qrVersionFor(214), 0, "longer than version 10 holds at level M");
  const m = qrMatrix("https://basinmap.org");
  assert.equal(m.length, 25); // version 2
  // Finder pattern corners: dark 7x7 ring with a dark 3x3 centre; separator light.
  for (const [x, y] of [[0, 0], [18, 0], [0, 18]]) {
    assert.equal(m[y][x], true);
    assert.equal(m[y + 1][x + 1], false);
    assert.equal(m[y + 3][x + 3], true);
  }
  for (let i = 8; i < 17; i++) assert.equal(m[6][i], i % 2 === 0, "timing pattern");
  assert.equal(m[25 - 8][8], true, "dark module");
  const q = qrWithQuietZone("https://basinmap.org");
  assert.equal(q.length, 33);
  assert.ok(q[0].every((v) => v === 0) && q.every((row) => row[0] === 0 && row[32] === 0));
  assert.throws(() => qrMatrix("x".repeat(300)));
});
