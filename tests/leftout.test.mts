import { test } from "node:test";
import assert from "node:assert/strict";
import { leftOutHtml, leftOutRows, leftOutSpecies } from "../src/frontend/leftout.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const killifish = {
  download_rows: 515255, occurrences: 500952, dropped_offshore: 14303, offshore_max_km: 1, excluded_fossil: 0,
  invalid_coordinates: 0, unassigned_occurrences: 16190, unassigned_kept: 16190, island_records: 1022, island_basins: 45,
  dropped_offshore_species: [["Lucania parva", 10038], ["Cyprinodon variegatus", 669], ["bad"], ["<b>x</b>", 2]],
};

test("rows follow the counts a release has", () => {
  const rows = leftOutRows(killifish);
  assert.deepEqual(rows.map((r) => [r.key, r.count]), [["offshore", 14303], ["outside", 16190]]);
  assert.equal(rows[0].label, "At sea, more than 1 km from the shore");
  assert.equal(rows[1].label, "Shown as dots, but outside every basin");
  assert.equal(leftOutRows({ ...killifish, offshore_max_km: 10 })[0].label, "At sea, more than 10 km from the shore");
  assert.equal(leftOutRows({ ...killifish, offshore_max_km: 0.5 })[0].label, "At sea, more than 0.5 km from the shore");
  assert.equal(leftOutRows({ unassigned_occurrences: 5 })[0].label, "Outside every basin (left out)");
  assert.deepEqual(leftOutRows({ occurrences: 72, species: 10 }), []);
  assert.deepEqual(leftOutRows(null), []);
});

test("the Provenance block", () => {
  const html = leftOutHtml(killifish, esc);
  assert.match(html, /^<details class="left-out"/);
  assert.match(html, /leaves out: 14,303 of 515,255 downloaded records \(2\.8%\)/, "records on the map are not counted as left out");
  assert.match(html, /<em>Lucania parva<\/em> 10,038/);
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/, "names are escaped");
  assert.equal(leftOutSpecies(killifish, 5).length, 3, "malformed rows are skipped");
  assert.match(html, /1,022 records on islands .* 45 island basins/);
  assert.equal(leftOutHtml({ occurrences: 72 }, esc), "", "older releases show nothing");
  assert.match(leftOutHtml({ island_records: 3, island_basins: 1 }, esc), /^<details/);
});
