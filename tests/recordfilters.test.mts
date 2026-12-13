// Stage 13 part 2 unit tests for src/frontend/recordfilters.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeFilters, describeFilters, emptyFilters, encodeFilters, filtersActive, issueText, licenceClass, recordFilterClauses, recordPasses } from "../src/frontend/recordfilters.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

const rec = (o: any) => ({ basisOfRecord: "HUMAN_OBSERVATION", institutionCode: "iNaturalist", license: "http://creativecommons.org/licenses/by/4.0/legalcode", year: 2019, ...o });

test("licence classes from GBIF licence URLs", () => {
  assert.equal(licenceClass("http://creativecommons.org/publicdomain/zero/1.0/legalcode"), "cc0");
  assert.equal(licenceClass("http://creativecommons.org/licenses/by/4.0/legalcode"), "by");
  assert.equal(licenceClass("http://creativecommons.org/licenses/by-nc/4.0/legalcode"), "bync");
  assert.equal(licenceClass("CC_BY_NC_4_0"), "bync");
  assert.equal(licenceClass(""), "other");
});

test("filters: no filter passes everything; each filter narrows", () => {
  const none = emptyFilters();
  assert.equal(filtersActive(none), false);
  assert.deepEqual(recordFilterClauses(none), []);
  assert.equal(recordPasses(none, rec({})), true);
  const specimens = { ...none, basis: ["PRESERVED_SPECIMEN"] };
  assert.equal(recordPasses(specimens, rec({})), false);
  assert.equal(recordPasses(specimens, rec({ basisOfRecord: "PRESERVED_SPECIMEN" })), true);
  assert.deepEqual(recordFilterClauses(specimens), [["in", ["get", "basisOfRecord"], ["literal", ["PRESERVED_SPECIMEN"]]]]);
  const inst = { ...none, institution: " os " };
  assert.equal(recordPasses(inst, rec({ institutionCode: "OS" })), true, "case-insensitive, trimmed");
  assert.equal(recordPasses(inst, rec({})), false);
  assert.deepEqual(recordFilterClauses(inst), [["==", ["downcase", ["to-string", ["get", "institutionCode"]]], "os"]]);
  const free = { ...none, licences: ["cc0", "by"] };
  assert.equal(recordPasses(free, rec({})), true);
  assert.equal(recordPasses(free, rec({ license: "http://creativecommons.org/licenses/by-nc/4.0/legalcode" })), false);
  const lic = recordFilterClauses(free)[0];
  assert.equal(lic[0], "any");
  assert.equal(lic.length, 3);
  const dated = { ...none, hideUndated: true };
  assert.equal(recordPasses(dated, rec({ year: 0 })), false);
  assert.deepEqual(recordFilterClauses(dated), [[">", ["to-number", ["get", "year"], 0], 0]]);
  assert.equal(describeFilters({ ...emptyFilters(), basis: ["PRESERVED_SPECIMEN", "HUMAN_OBSERVATION"], institution: "OS", licences: ["cc0"], hideUndated: true }),
    "GBIF records: preserved specimen or human observation; institution OS; licence CC0; dated records only");
});

test("filters in the page address round-trip and reject junk", () => {
  const f = { ...emptyFilters(), basis: ["PRESERVED_SPECIMEN", "MATERIAL_SAMPLE"], institution: "AMNH", licences: ["cc0", "by"], hideUndated: true };
  const enc = encodeFilters(f);
  assert.equal(enc, "b=ps,ms;i=AMNH;l=cc0,by;u=1");
  assert.deepEqual(decodeFilters(enc), f);
  const q = encodeView({ records: enc });
  assert.equal(q, "rf=b=ps,ms;i=AMNH;l=cc0,by;u=1");
  assert.equal(parseView(`?${q}`, "2026-12-09").records, enc);
  assert.deepEqual(decodeFilters("b=zz,ps;i=<script>;l=gpl,bync;u=0"), { ...emptyFilters(), basis: ["PRESERVED_SPECIMEN"], licences: ["bync"] });
  assert.equal(parseView("?rf=junk", "2026-12-09").records, undefined);
});

test("establishment, type, collector, data-check and uncertainty filters", () => {
  const none = emptyFilters();
  const rec = (p: any) => ({ basisOfRecord: "PRESERVED_SPECIMEN", license: "CC0_1_0", year: 1990, ...p });
  const intro = { ...none, establishment: ["introduced", "invasive"] };
  assert.equal(recordPasses(intro, rec({ establishmentMeans: "introduced" })), true);
  assert.equal(recordPasses(intro, rec({ establishmentMeans: "native" })), false);
  assert.equal(recordPasses(intro, rec({})), false, "unstated is excluded unless chosen");
  assert.equal(recordPasses({ ...none, establishment: ["unstated"] }, rec({})), true);
  const types = { ...none, typesOnly: true };
  assert.equal(recordPasses(types, rec({ typeStatus: "HOLOTYPE" })), true);
  assert.equal(recordPasses(types, rec({})), false);
  const who = { ...none, collector: "myers" };
  assert.equal(recordPasses(who, rec({ recordedBy: "C. W. Myers; J. W. Daly" })), true);
  assert.equal(recordPasses(who, rec({ recordedBy: "Daly" })), false);
  const dates = { ...none, hideDateFlags: true };
  assert.equal(recordPasses(dates, rec({ issues: "dp" })), false);
  assert.equal(recordPasses(dates, rec({ issues: "tf" })), true);
  assert.equal(recordPasses({ ...none, hideNameFlags: true }, rec({ issues: "di,tf" })), false);
  const near = { ...none, maxUncertainty: 1000 };
  assert.equal(recordPasses(near, rec({ coordinateUncertaintyInMeters: 5000 })), false);
  assert.equal(recordPasses(near, rec({ coordinateUncertaintyInMeters: 250 })), true);
  assert.equal(recordPasses(near, rec({})), true, "no stated uncertainty is kept");
  assert.equal(recordFilterClauses(none).length, 0);
  assert.equal(recordFilterClauses({ ...none, establishment: ["native"], typesOnly: true, collector: "x", hideDateFlags: true, hideNameFlags: true, maxUncertainty: 100 }).length, 6);
  assert.equal(issueText("dp,tf,zz"), "placeholder year (1800 or earlier); fuzzy name match; zz");
});

test("new filters round-trip through the page address", () => {
  const f = { ...emptyFilters(), establishment: ["introduced", "unstated"], typesOnly: true, collector: "Myers", hideDateFlags: true, hideNameFlags: true, maxUncertainty: 10000 };
  const enc = encodeFilters(f);
  assert.equal(enc, "e=introduced,unstated;t=1;c=Myers;q=d,n;p=10000");
  assert.deepEqual(decodeFilters(enc), f);
  assert.deepEqual(decodeFilters("e=alien,native;c=<b>;p=7"), { ...emptyFilters(), establishment: ["native"] });
  assert.match(describeFilters(f), /type specimens only/);
});

test("photos only (2026-12-11)", () => {
  const f = { ...emptyFilters(), photosOnly: true };
  assert.ok(filtersActive(f));
  assert.deepEqual(recordFilterClauses(f), [["==", ["to-number", ["get", "photo"], 0], 1]]);
  assert.equal(recordPasses(f, { photo: 1 }), true);
  assert.equal(recordPasses(f, {}), false);
  assert.equal(encodeFilters(f), "ph=1");
  assert.equal(decodeFilters("ph=1;u=1").photosOnly, true);
  assert.match(describeFilters(f), /with photos/);
});

test("confidence filter (2026-12-11)", () => {
  const f = { ...emptyFilters(), minConfidence: "high" };
  assert.ok(filtersActive(f));
  assert.equal(recordFilterClauses(f).length, 1);
  assert.equal(recordPasses(f, { year: 2020 }), true);
  assert.equal(recordPasses(f, { year: 2020, coordinateUncertaintyInMeters: 3000 }), false);
  assert.equal(recordPasses({ ...f, minConfidence: "medium" }, { year: 2020, coordinateUncertaintyInMeters: 3000 }), true);
  assert.equal(encodeFilters(f), "cf=h");
  assert.equal(decodeFilters("cf=m").minConfidence, "medium");
  assert.equal(decodeFilters("cf=x").minConfidence, "");
  assert.match(describeFilters(f), /high confidence only/);
  assert.equal(filtersActive({ ...emptyFilters(), minConfidence: "low" }), false);
});

test("showing far-off records is kept in the address but is not a filter (2026-12-12)", async () => {
  const m = await import("../src/frontend/recordfilters.ts");
  const f = { ...m.emptyFilters(), showFar: true };
  assert.equal(m.filtersActive(f), false);
  assert.deepEqual(m.recordFilterClauses(f), []);
  assert.equal(m.encodeFilters(f), "fa=1");
  assert.equal(m.decodeFilters("fa=1").showFar, true);
  assert.equal(m.decodeFilters("u=1").showFar, undefined);
  assert.match(m.describeFilters(f), /far from their species' other records/);
});
