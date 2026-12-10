import { test } from "node:test";
import assert from "node:assert/strict";
import { introducedRecords, introducedSpecies, statusBadge, statusBadgeHtml, statusOf, statusText } from "../src/frontend/establishment.ts";
import { availableMetrics } from "../src/frontend/report.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

test("status from publisher statements", () => {
  assert.equal(statusOf(undefined), "");
  assert.equal(statusOf({}), "");
  assert.equal(statusOf({ native: 2 }), "native");
  assert.equal(statusOf({ invasive: 1, managed: 2 }), "introduced");
  assert.equal(statusOf({ native: 1, introduced: 1 }), "mixed");
  assert.equal(statusOf({ uncertain: 3 }), "uncertain");
  assert.equal(statusOf({ introduced: -2, native: "x" }), "", "junk counts are ignored");
  assert.equal(introducedRecords({ introduced: 2, naturalised: 1, native: 5 }), 3);
});

test("badges and text say whose statement it is", () => {
  assert.equal(statusBadge({}), null);
  assert.equal(statusBadgeHtml({}, esc), "");
  const b = statusBadge({ introduced: 2, invasive: 1 })!;
  assert.equal(b.label, "Introduced (stated)");
  assert.match(b.title, /3 records here stated as 2 introduced, 1 invasive by the publisher/);
  assert.match(statusBadge({ native: 1, managed: 1 })!.title, /disagree.*1 record native, 1 managed/);
  assert.match(statusBadgeHtml({ native: 1 }, esc), /class="est-badge est-native"/);
  assert.equal(statusText({}), "");
  assert.match(statusText({ native: 4 }), /^Native \(stated\): 4 records/);
});

test("introduced species list, most records first", () => {
  const list = introducedSpecies([
    { scientificName: "B", est: { introduced: 1 } }, { scientificName: "A", est: { native: 9 } },
    { scientificName: "C", est: { invasive: 5 } }, { scientificName: "D" }, { scientificName: "A2", est: { managed: 1 } },
  ]);
  assert.deepEqual(list.map((s) => s.scientificName), ["C", "A2", "B"]);
});

test("introduced metrics only for releases that carry the fields", () => {
  const ids = (m: any) => availableMetrics(m).map((x) => x.id);
  assert.ok(!ids({ field_definitions: { occurrence_count: "" } }).includes("introduced_species"));
  const withFields = ids({ field_definitions: { introduced_count: "x", introduced_species: "y" } });
  assert.ok(withFields.includes("introduced_species") && withFields.includes("introduced_count"));
});
