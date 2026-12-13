import { test } from "node:test";
import assert from "node:assert/strict";
import { CAPTIVE, FAR, farBadgeHtml, farClause, farNoteHtml, farProvenanceHtml, farReason } from "../src/frontend/farrecords.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

test("filter clause, reasons and notes", () => {
  assert.deepEqual(farClause(false), ["==", ["to-number", ["get", "far"], 0], 0]);
  assert.equal(farClause(true), null);
  assert.match(farReason(FAR), /far from the rest/);
  assert.match(farReason(CAPTIVE), /aquarium or captivity/);
  assert.equal(farReason(0), "");
  assert.equal(farNoteHtml(undefined, esc), "");
  assert.match(farNoteHtml(2, esc), /Hidden by default:<\/strong> isolated/);
});

test("basin list badges", () => {
  assert.equal(farBadgeHtml({ count: 5 }, esc), "");
  assert.match(farBadgeHtml({ count: 1, far: 1 }, esc), />far-off records only</);
  assert.match(farBadgeHtml({ count: 9, far: 2 }, esc), />2 far-off records</);
  assert.match(farBadgeHtml({ count: 9, far: 1 }, esc), /1 of 9 records here/);
});

test("provenance line", () => {
  const c = { flag_far_records: true, far_records: 12, far_records_species: [["Lamprichthys <t>", 1], ["B c", 4]] };
  const h = farProvenanceHtml(c, false, esc);
  assert.match(h, /Hidden on the map: 12 records/);
  assert.match(h, /Lamprichthys &lt;t&gt; 1, B c 4/);
  assert.match(h, />Show them</);
  assert.match(farProvenanceHtml(c, true, esc), /Shown on the map: .*>Hide them</s);
  assert.equal(farProvenanceHtml({ flag_far_records: false, far_records: 3 }, false, esc), "");
  assert.equal(farProvenanceHtml({ far_records: 0 }, false, esc), "");
  assert.equal(farProvenanceHtml(null, false, esc), "");
});
