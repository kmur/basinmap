// 2026-12-21: section links at the top of long reports (src/frontend/jumplinks.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { jumpLinks, reportIdentity, shortHeading } from "../src/frontend/jumplinks.ts";

test("short labels for the reports' headings", () => {
  assert.equal(shortHeading("Climate through the year"), "Climate");
  assert.equal(shortHeading("Species checklist (42)"), "Species");
  assert.equal(shortHeading("Basins with records (118)"), "Basins");
  assert.equal(shortHeading("On the same river: recorded up- or downstream, not yet here (3)"), "River");
  assert.equal(shortHeading("Contributing datasets"), "Datasets");
  assert.equal(shortHeading("Something entirely new here"), "Something entirely");
  assert.equal(shortHeading("Extraordinarilylongword another"), "Extraordinarilylo…");
});

test("one link per label after Overview; none for a short report", () => {
  const heads = ["Climate through the year", "Habitat indicators", "Species checklist", "About these numbers", "In other maps", "About these numbers"];
  const links = jumpLinks(heads);
  assert.deepEqual(links.map((l) => l.label), ["Overview", "Climate", "Habitat", "Species", "About", "Other maps"]);
  assert.equal(links[0].index, -1);
  assert.equal(links.find((l) => l.label === "Other maps")!.index, 4);
  assert.deepEqual(jumpLinks(["Climate through the year", "Species checklist"]), []);
});

test("a report's identity: switching reports, not re-rendering one", () => {
  assert.equal(reportIdentity({ kind: "basin", props: { hybas_id: 7060394680 } }), "basin:7060394680");
  assert.equal(reportIdentity({ kind: "species", row: { key: 2415432 } }), "species:2415432");
  assert.equal(reportIdentity({ kind: "country", country: { code: "GA" } }), "country:GA");
  assert.equal(reportIdentity({ kind: "maps" }), "maps:");
  assert.equal(reportIdentity(null), "");
});
