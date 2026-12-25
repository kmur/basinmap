// 2026-12-20: the "Colour basins by" picker (src/frontend/layerpicker.ts) and legend focus (report.ts focusExpression)
import { test } from "node:test";
import assert from "node:assert/strict";
import { LAYER_HINTS, pickerHtml, swatchCss } from "../src/frontend/layerpicker.ts";
import { METRICS, focusExpression, focusable, metricFullName } from "../src/frontend/report.ts";
import { MONTHLY_METRICS } from "../src/frontend/climate.ts";

test("every colouring has a hint", () => {
  for (const m of [...METRICS, ...MONTHLY_METRICS]) assert.ok(LAYER_HINTS[m.id], m.id);
});

test("swatches: blends for ramps, hard stops for bands, nothing for no colours", () => {
  assert.equal(swatchCss(["#000000", "#ffffff"], false), "linear-gradient(90deg, #000000, #ffffff)");
  assert.equal(swatchCss(["#000000", "#ffffff"], true), "linear-gradient(90deg, #000000 0.0% 50.0%, #ffffff 50.0% 100.0%)");
  assert.equal(swatchCss([], false), "transparent");
  assert.equal(swatchCss(["url(x)"], false), "transparent"); // only colours reach the style attribute
});

test("picker list: groups, the chosen one marked, text escaped", () => {
  const html = pickerHtml([{ label: "Water <b>", items: [{ id: "env_runoff_mm", label: "Land surface runoff", hint: "a & b", swatch: "#fff" }] },
    { label: "Empty", items: [] }], "env_runoff_mm");
  assert.match(html, /aria-selected="true" data-lp="env_runoff_mm"/);
  assert.match(html, /Water &lt;b&gt;/);
  assert.match(html, /a &amp; b/);
  assert.doesNotMatch(html, /Empty/);
});

test("a legend entry in focus fades the other basins", () => {
  const lith: any = METRICS.find((m) => m.id === "env_lithology");
  const gw: any = METRICS.find((m) => m.id === "env_groundwater_cm");
  const eco: any = METRICS.find((m) => m.id === "env_ecoregion");
  const sparse: any = METRICS.find((m) => m.id === "sparse_records");
  assert.ok(focusable(lith) && focusable(gw) && focusable(eco));
  assert.ok(!focusable(sparse) && !focusable(METRICS.find((m) => m.id === "env_air_temp_c") as any));
  const base = "#123456";
  assert.equal(focusExpression(gw, null, base), base);
  const s = JSON.stringify(focusExpression(lith, 5, base)); // carbonate rock: class 6, [6, 7)
  assert.ok(s.includes('[">=",["to-number",["get","env_lithology"],-999],6]') && s.includes('["<",["to-number",["get","env_lithology"],-999],7]'), s);
  const last = JSON.stringify(focusExpression(gw, gw.bands.edges.length - 1, base));
  assert.ok(last.includes('[">=",["to-number",["get","env_groundwater_cm"],-999],5000]') && !last.includes('"<"'), last);
  assert.deepEqual(focusExpression(eco, 147, base)[1], ["==", ["to-number", ["get", "env_ecoregion"], 0], 147]);
  assert.equal(focusExpression(gw, 99, base), base);
});

test("a plain label keeps its exact term: in the picker's hint and in exports", () => {
  for (const m of METRICS) assert.ok(m.label.trim() && (m.id === "none" || LAYER_HINTS[m.id]?.trim()), `${m.id} has a label and a hint`); // Gemini, 2026-12-25: "three empty labels"
  const withTerm = METRICS.filter((m) => m.term);
  assert.ok(withTerm.length >= 9);
  for (const m of withTerm) assert.ok(LAYER_HINTS[m.id].includes(m.term!), `${m.id}: ${LAYER_HINTS[m.id]}`);
  assert.equal(metricFullName(METRICS.find((m) => m.id === "env_aridity_index")!), "Climate, dry to humid (aridity index, P/PET)");
  assert.equal(metricFullName(METRICS.find((m) => m.id === "species_count")!), "Number of species");
  assert.ok(METRICS.every((m) => !/limnicity|P\/PET|GLiM|FEOW|CR\/EN/.test(m.label)), "no codes in the names people choose from");
});
