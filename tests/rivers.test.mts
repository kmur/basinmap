// 2026-12-18: river lines (HydroRIVERS roadmap step 3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { riverPopupHtml, riversTilesPath, RIVER_WIDTH, RIVER_TEMP_COLOR } from "../src/frontend/rivers.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

test("rivers path only from releases/rivers/*.pmtiles", () => {
  assert.equal(riversTilesPath({ tiles: "/releases/rivers/rivers-riveratlas-v10-r1.pmtiles" }), "/releases/rivers/rivers-riveratlas-v10-r1.pmtiles");
  assert.equal(riversTilesPath({ tiles: "https://evil.example/x.pmtiles" }), "");
  assert.equal(riversTilesPath({ tiles: "/releases/rivers/../datasets.json" }), "");
  assert.equal(riversTilesPath(null), "");
});

test("river popup: values in plain units, no-data left out", () => {
  const html = riverPopupHtml({ DIS_AV_CMS: 1200, ORD_STRA: 6, UPLAND_SKM: 52000, DIST_DN_KM: 340, sgr_dk_rav: 7,
    dor_pc_pva: 254, tmp_dc_cmn: -3.2, tmp_dc_cmx: 24.1, tmp_dc_cyr: 10.4 }, esc);
  assert.match(html, /Mean flow about 1,200 m³\/s/);
  assert.match(html, /Stream order 6/);
  assert.match(html, /Stream gradient 0\.7 m per km/);
  assert.match(html, /Dams upstream can hold 25% of a year's flow/);
  assert.match(html, /coldest month -3\.2 °C, warmest 24\.1 °C, year 10\.4 °C \(air, not water\)/);
  const small = riverPopupHtml({ DIS_AV_CMS: 0.05, sgr_dk_rav: -999, dor_pc_pva: 0, tmp_dc_cmn: -999.9, tmp_dc_cmx: -999.9 }, esc);
  assert.match(small, /50 L\/s/);
  assert.match(small, /No flow regulated by dams/);
  assert.doesNotMatch(small, /gradient|air temperature/);
});

test("river width grows with zoom", () => {
  assert.equal(RIVER_WIDTH[0], "interpolate");
  assert.deepEqual(RIVER_WIDTH[2], ["zoom"]);
});

test("river popup: USGS modelled water temperature where the reach has one (2026-12-18)", () => {
  const html = riverPopupHtml({ DIS_AV_CMS: 30, wt_min: 3.1, wt_max: 24.6, wt_cls: "g" }, esc);
  assert.match(html, /warmest month about 24\.6 °C \(mean daily maximum\), coldest month about 3\.1 °C \(mean daily minimum\), 1991–2021, within about 2 °C/);
  assert.match(html, /Groundwater-fed reach: the model is less reliable here/);
  assert.match(html, /USGS model \(Diaz and Oliver 2025\)/);
  assert.doesNotMatch(riverPopupHtml({ DIS_AV_CMS: 30 }, esc), /Water temperature/);
  assert.equal(RIVER_TEMP_COLOR[0], "case");
});
