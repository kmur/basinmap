// Stage 13 part 2 unit tests for src/frontend/recordfilters.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeFilters, describeFilters, emptyFilters, encodeFilters, filtersActive, licenceClass, recordFilterClauses, recordPasses } from "../src/frontend/recordfilters.ts";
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
  assert.equal(describeFilters({ basis: ["PRESERVED_SPECIMEN", "HUMAN_OBSERVATION"], institution: "OS", licences: ["cc0"], hideUndated: true }),
    "GBIF records: preserved specimen or human observation; institution OS; licence CC0; dated records only");
});

test("filters in the page address round-trip and reject junk", () => {
  const f = { basis: ["PRESERVED_SPECIMEN", "MATERIAL_SAMPLE"], institution: "AMNH", licences: ["cc0", "by"], hideUndated: true };
  const enc = encodeFilters(f);
  assert.equal(enc, "b=ps,ms;i=AMNH;l=cc0,by;u=1");
  assert.deepEqual(decodeFilters(enc), f);
  const q = encodeView({ records: enc });
  assert.equal(q, "rf=b=ps,ms;i=AMNH;l=cc0,by;u=1");
  assert.equal(parseView(`?${q}`, "2026-12-09").records, enc);
  assert.deepEqual(decodeFilters("b=zz,ps;i=<script>;l=gpl,bync;u=0"), { basis: ["PRESERVED_SPECIMEN"], institution: "", licences: ["bync"], hideUndated: false });
  assert.equal(parseView("?rf=junk", "2026-12-09").records, undefined);
});
