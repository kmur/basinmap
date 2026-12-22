// 2026-12-20: active filter chips (src/frontend/filterchips.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFilterChips, chipKey, chipsHtml, recordFilterChips, withoutRecordFilter, yearsLabel } from "../src/frontend/filterchips.ts";
import { emptyFilters, filtersActive } from "../src/frontend/recordfilters.ts";

const years = { min: 1900, max: 2026, defaultMin: 1900, defaultMax: 2026 };

test("nothing active: no chips, no Clear filters", () => {
  assert.deepEqual(buildFilterChips({ years, records: emptyFilters(), overlays: [] }), []);
  assert.equal(chipsHtml([]), "");
});

test("year range: only when narrower than the release's own", () => {
  assert.equal(yearsLabel({ ...years, min: 2010 }), "Since 2010");
  assert.equal(yearsLabel({ ...years, max: 1990 }), "Up to 1990");
  assert.equal(yearsLabel({ ...years, min: 1950, max: 1990 }), "1950–1990");
  assert.equal(buildFilterChips({ years: { ...years, min: 1850 } }).length, 0);
});

test("one chip per record filter, and each one undoes alone", () => {
  const f = { ...emptyFilters(), typesOnly: true, collector: "Myers", maxUncertainty: 1000, establishment: ["introduced", "invasive"], showFar: true };
  const chips = recordFilterChips(f);
  assert.deepEqual(chips.map((c) => c.key), ["establishment", "typesOnly", "collector", "maxUncertainty", "showFar"]);
  assert.equal(chips[0].label, "Introduced or invasive");
  assert.equal(chips[3].label, "Uncertainty ≤ 1 km");
  let g = f;
  for (const c of chips) g = withoutRecordFilter(g, c.key);
  assert.ok(!filtersActive(g) && !g.showFar);
  assert.equal(withoutRecordFilter(f, "collector").typesOnly, true);
});

test("place, focus and overlays; Clear filters from two removable chips", () => {
  const chips = buildFilterChips({ place: { names: "Panama", mode: "fade" }, focus: { label: "Carbonate sedimentary rocks", swatch: "#4393c3" },
    overlays: [{ id: "cichlidae", title: "Cichlids", colour: "url(evil)" }] });
  assert.deepEqual(chips.map((c) => c.label), ["Panama · others faded", "Carbonate sedimentary rocks", "+ Cichlids"]);
  assert.equal(chips[2].swatch, undefined); // only colours reach the style attribute
  const html = chipsHtml(chips);
  assert.match(html, /aria-label="Remove filter: Panama · others faded"/);
  assert.match(html, /data-chip-act="all"/);
  assert.doesNotMatch(chipsHtml(chips.slice(0, 1)), /Clear filters/);
  assert.equal(chipKey(chips[0]), "place|Panama · others faded");
});

test("labels are escaped", () => {
  const html = chipsHtml(buildFilterChips({ records: { ...emptyFilters(), collector: '<img src=x onerror="a">' } }));
  assert.ok(!html.includes("<img"));
});

test("the reference basin is a chip; × unpins it", () => {
  const chips = buildFilterChips({ reference: { name: "Upper Willamette" }, place: { names: "Oregon", mode: "only" } });
  assert.deepEqual(chips.map((c) => [c.id, c.label]), [["place", "Oregon only"], ["reference", "Reference: Upper Willamette"]]);
  assert.match(chipsHtml(chips), /aria-label="Remove filter: Reference: Upper Willamette"/);
  assert.equal(buildFilterChips({ reference: null }).length, 0);
});
