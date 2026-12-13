import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildDwca, isoDate, generalise, metaXml, zipStore, OCCURRENCE_TERMS, emlXml, isOrganisation } from "../src/frontend/dwca.ts";
import { readTable, suggestMapping, reviewRows, acceptedRows, cleanName, swapRow } from "../src/frontend/localities.ts";

const opts = {
  title: "Killifish localities <2019>", creator: "Ken Murch", email: "", license: "cc-by", basisOfRecord: "HumanObservation",
  idPrefix: "km-trip", generalise: 0, description: "Field trip to Gabon.", mapTitle: "Killifish (Cyprinodontiformes): worldwide",
  version: "v0.13.0", created: "2026-12-10T21:00:00Z",
};

function rows(text: string) {
  return acceptedRows(reviewRows(readTable(text), suggestMapping(readTable(text))));
}

test("dates GBIF reads and dates kept verbatim", () => {
  for (const d of ["2019", "2019-03", "2019-03-02", "2019-03-02/2019-03-05"]) assert.ok(isoDate(d), d);
  for (const d of ["3/2/2019", "2019-13-01", "March 2019", ""]) assert.ok(!isoDate(d), d);
  assert.equal(generalise(9.3312, 0.1), 9.3);
  assert.equal(generalise(-82.2405, 0.01), -82.24);
  assert.equal(generalise(5.55, 0), 5.55);
});

test("occurrence.txt: one row per named point, terms in meta.xml order", () => {
  const rs = rows("species,lat,lon,locality,date,notes\nAphyosemion australe Rachow 1921,0.62,9.35,Cap Esterias,2019-03-02,pool\nAphyosemion ogoense,-0.5,10.25,Lastoursville,3/2/2019,\n,1.25,10.5,no name,,\n");
  const b = buildDwca(rs, { 1: { "06": { hybas_id: "1060000010" }, "08": null } },
    { "Aphyosemion ogoense": { status: "spelling", label: "Aphyosemion ogoensis", note: "spelling suggestion: Aphyosemion ogoensis?" } }, cleanName, opts);
  assert.equal(b.included, 2);
  assert.equal(b.skipped, 1);
  const lines = b.occurrence.trim().split("\n").map((l) => l.split("\t"));
  assert.deepEqual(lines[0], OCCURRENCE_TERMS.map((t) => t[0]));
  const col = (name: string, i: number) => lines[i][lines[0].indexOf(name)];
  assert.equal(col("occurrenceID", 1), "km-trip:1");
  assert.equal(col("scientificName", 1), "Aphyosemion australe Rachow 1921", "names are never changed");
  assert.equal(col("eventDate", 1), "2019-03-02");
  assert.equal(col("verbatimEventDate", 2), "3/2/2019");
  assert.equal(col("eventDate", 2), "");
  assert.match(col("identificationRemarks", 2), /spelling suggestion/);
  assert.equal(col("identificationRemarks", 1), "");
  assert.equal(col("dynamicProperties", 1), '{"hydrobasins_l06":"1060000010","hydrobasins_l08":null}');
  assert.equal(col("license", 1), "http://creativecommons.org/licenses/by/4.0/legalcode");
  assert.equal(col("recordedBy", 1), "Ken Murch");
  assert.equal(col("occurrenceRemarks", 1), "pool");
  assert.deepEqual(b.bbox, [9.35, -0.5, 10.25, 0.62]);
  const meta = metaXml();
  OCCURRENCE_TERMS.forEach((t, i) => assert.ok(meta.includes(`<field index="${i}" term="${t[1]}${t[0]}"/>`)));
  assert.ok(meta.includes('<id index="0"/>'));
});

test("unique IDs in the list become occurrenceIDs; corrections and rounding are recorded", () => {
  const text = "species,lat,lon,code\nAphyosemion australe,120.55,45.12,GAB-01\nAphyosemion australe,0.6234,9.3511,GAB-02\n";
  const all = reviewRows(readTable(text), suggestMapping(readTable(text)));
  assert.equal(all[0].status, "rejected");
  const fixed = acceptedRows([swapRow(all[0], "120.55", "45.12"), all[1]]);
  assert.equal(fixed.length, 2);
  const b = buildDwca(fixed, {}, {}, cleanName, { ...opts, generalise: 0.1 });
  const lines = b.occurrence.trim().split("\n").map((l) => l.split("\t"));
  const col = (name: string, i: number) => lines[i][lines[0].indexOf(name)];
  assert.equal(col("occurrenceID", 1), "GAB-01");
  assert.equal(col("decimalLatitude", 1), "45.1");
  assert.match(col("georeferenceRemarks", 1), /swapped by the compiler/);
  assert.match(col("dataGeneralizations", 2), /rounded to 0.1 degrees/);
  assert.equal(col("coordinateUncertaintyInMeters", 2), "7872");
  assert.equal(col("decimalLatitude", 2), "0.6");
});

test("eml.xml escapes text and states licence and coverage", () => {
  const eml = emlXml({ ...opts, email: "ken@example.org" }, [9.35, -0.5, 10.25, 0.62], 2);
  assert.ok(eml.includes("Killifish localities &lt;2019&gt;"));
  assert.ok(eml.includes("<givenName>Ken</givenName><surName>Murch</surName>"));
  assert.ok(eml.includes("ken@example.org"));
  assert.ok(eml.includes("Creative Commons Attribution (CC-BY) 4.0"));
  assert.ok(eml.includes("<westBoundingCoordinate>9.35</westBoundingCoordinate>"));
  assert.ok(eml.includes("eml-gbif-profile/1.1/eml.xsd"));
  const org = emlXml({ ...opts, creator: "British Killifish Association" }, null, 1);
  assert.ok(org.includes("<organizationName>British Killifish Association</organizationName>"));
  assert.ok(!org.includes("<surName>Association</surName>"));
  assert.ok(isOrganisation("Natural History Museum") && !isOrganisation("Ken Murch"));
  // Both XML files are well-formed.
  for (const xml of [eml, org, metaXml()]) {
    execFileSync("python3", ["-c", "import sys,xml.dom.minidom;xml.dom.minidom.parseString(sys.stdin.read())"], { input: xml });
  }
});

test("the zip opens with a standard reader and its checksums are right", () => {
  const z = zipStore([["occurrence.txt", "a\tb\nü\t1\n"], ["meta.xml", metaXml()], ["eml.xml", "<x/>"]], new Date(2026, 11, 10, 13, 5, 6));
  const dir = mkdtempSync(join(tmpdir(), "dwca-"));
  const f = join(dir, "t.zip");
  writeFileSync(f, z);
  const out = execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(z.namelist());print(z.read('occurrence.txt').decode('utf-8'))", f]).toString();
  assert.match(out, /^None/);
  assert.ok(out.includes("['occurrence.txt', 'meta.xml', 'eml.xml']"));
  assert.ok(out.includes("ü\t1"));
});

test("a place chosen from a GBIF locality is documented as approximate (2026-12-11)", () => {
  const rs = rows("species,lat,lon,locality\nAphyosemion australe,0.62,9.35,Cap Esterias\n").map((r: any) => ({ ...r, placed: { text: "Cap Esterias", gbifID: 6178619894, country: "GA" } }));
  const b = buildDwca(rs, {}, {}, cleanName, opts);
  const lines = b.occurrence.trim().split("\n").map((l) => l.split("\t"));
  const remarks = lines[1][lines[0].indexOf("georeferenceRemarks")];
  assert.match(remarks, /GBIF record 6178619894/);
  assert.match(remarks, /Cap Esterias/);
  assert.match(remarks, /approximate/);
});

test("a row's own uncertainty, source and method reach the archive (2026-12-12)", () => {
  const o: any = { title: "t", creator: "A Person", email: "", license: "cc-by", basisOfRecord: "MaterialCitation", idPrefix: "x", generalise: 0,
    description: "", mapTitle: "m", version: "v1", created: "2026-12-12T00:00:00Z" };
  const rows = [{ n: 1, species: "Aa bb", lat: 7.5, lon: -9, locality: "", date: "", id: "", notes: "", problems: [], uncertainty: 6000,
    reference: "Smith (2011) Fig. 1", georef: "Placed from a published map" }];
  const b = buildDwca(rows, {}, {}, (s: string) => s, o);
  const [head, line] = b.occurrence.trim().split("\n").map((l) => l.split("\t"));
  const get = (k: string) => line[head.indexOf(k)];
  assert.equal(get("basisOfRecord"), "MaterialCitation");
  assert.equal(get("coordinateUncertaintyInMeters"), "6000");
  assert.equal(get("associatedReferences"), "Smith (2011) Fig. 1");
  assert.equal(get("georeferenceSources"), "Smith (2011) Fig. 1");
  assert.equal(get("georeferenceProtocol"), "Placed from a published map");
  const rounded = buildDwca(rows, {}, {}, (s: string) => s, { ...o, generalise: 0.1 });
  const [h2, l2] = rounded.occurrence.trim().split("\n").map((l) => l.split("\t"));
  assert.equal(l2[h2.indexOf("coordinateUncertaintyInMeters")], "7872", "rounding's uncertainty when it is larger");
});
