import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { gbifImageCacheUrl, md5, photoCreditHtml, photoHtml, photoLicence, photosFromOccurrence, photosFromSearch , heroHtml, heroPhoto } from "../src/frontend/photos.ts";

test("md5 matches Node's", () => {
  for (const s of ["", "a", "abc", "message digest", "https://inaturalist-open-data.s3.amazonaws.com/photos/620981592/original.jpg",
    "ü€ 𝄞", "x".repeat(55), "x".repeat(56), "x".repeat(64), "y".repeat(1000)]) {
    assert.equal(md5(s), createHash("md5").update(s, "utf8").digest("hex"), JSON.stringify(s.slice(0, 20)));
  }
  assert.equal(gbifImageCacheUrl(2005380410, "abc"), "https://api.gbif.org/v1/image/cache/200x/occurrence/2005380410/media/900150983cd24fb0d6963f7d28e17f72");
});

test("licences: what may be shown, and how it is named", () => {
  const cases: [string, string, boolean, boolean][] = [
    ["http://creativecommons.org/licenses/by-nc/4.0/", "CC BY-NC 4.0", true, false],
    ["http://creativecommons.org/licenses/by/4.0/legalcode", "CC BY 4.0", true, true],
    ["https://creativecommons.org/licenses/by-sa/3.0/", "CC BY-SA 3.0", true, true],
    ["http://creativecommons.org/licenses/by-nc-sa/4.0/", "CC BY-NC-SA 4.0", true, false],
    ["http://creativecommons.org/licenses/by-nc-nd/4.0/", "CC BY-NC-ND 4.0", false, false],
    ["http://creativecommons.org/licenses/by-nd/4.0/", "CC BY-ND 4.0", false, true],
    ["http://creativecommons.org/publicdomain/zero/1.0/", "CC0 1.0", true, true],
    ["CC_BY_NC_4_0", "CC BY-NC 4.0", true, false],
    ["CC BY-NC 4.0", "CC BY-NC 4.0", true, false],
    ["cc-by", "CC BY 4.0", true, true],
    ["All rights reserved", "all rights reserved", false, false],
    ["", "licence not stated", false, false],
    ["Some museum terms", "licence not recognised", false, false],
  ];
  for (const [raw, name, display, commercial] of cases) {
    const l = photoLicence(raw);
    assert.deepEqual([l.name, l.display, l.commercial], [name, display, commercial], raw);
  }
  assert.equal(photoLicence("http://creativecommons.org/licenses/by-nc/4.0/").url, "https://creativecommons.org/licenses/by-nc/4.0/");
});

const OCC = {
  key: 6178619894, datasetName: "iNaturalist research-grade observations",
  media: [
    { type: "StillImage", format: "image/jpeg", identifier: "https://inaturalist-open-data.s3.amazonaws.com/photos/1/original.jpg",
      license: "http://creativecommons.org/licenses/by-nc/4.0/", creator: "Yorick Van Hoef", rightsHolder: "Yorick Van Hoef",
      references: "https://www.inaturalist.org/photos/1" },
    { type: "StillImage", identifier: "https://example.org/2.jpg", license: "http://creativecommons.org/licenses/by-nc-nd/4.0/", creator: "A. Person" },
    { type: "StillImage", identifier: "https://example.org/3.jpg", license: "http://creativecommons.org/licenses/by/4.0/" }, // nobody to credit
    { type: "StillImage", identifier: "https://example.org/4.jpg", license: "http://creativecommons.org/publicdomain/zero/1.0/" },
    { type: "Sound", identifier: "https://example.org/5.mp3", license: "http://creativecommons.org/licenses/by/4.0/", creator: "B" },
    { type: "StillImage", identifier: "javascript:alert(1)", license: "http://creativecommons.org/licenses/by/4.0/", creator: "C" },
    { type: "StillImage", identifier: "https://example.org/6.jpg\"onerror=x", license: "http://creativecommons.org/licenses/by/4.0/", creator: "D" },
  ],
};

test("each photo judged on its own; embeds drop non-commercial thumbnails", () => {
  const ph = photosFromOccurrence(OCC);
  assert.deepEqual(ph.map((p) => [p.identifier.split("/").pop(), p.show, p.reason]), [
    ["original.jpg", true, ""],
    ["2.jpg", false, "no-derivatives licence"],
    ["3.jpg", false, "no photographer or rights holder named"],
    ["4.jpg", true, ""],
  ]);
  assert.equal(ph[0].link, "https://www.inaturalist.org/photos/1");
  assert.equal(ph[3].link, "https://www.gbif.org/occurrence/6178619894");
  assert.match(ph[0].thumb, /^https:\/\/api\.gbif\.org\/v1\/image\/cache\/200x\/occurrence\/6178619894\/media\/[0-9a-f]{32}$/);
  const emb = photosFromOccurrence(OCC, true);
  assert.deepEqual(emb.map((p) => p.show), [false, false, false, true]);
  assert.equal(emb[0].reason, "non-commercial licence");
  assert.deepEqual(photosFromOccurrence({ key: "x", media: OCC.media }), []);
});

test("credit line and markup", () => {
  const [p, nd, , cc0] = photosFromOccurrence(OCC);
  assert.equal(photoCreditHtml(p), `Photo: © Yorick Van Hoef · <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener noreferrer license">CC BY-NC 4.0</a> · <a href="https://www.inaturalist.org/photos/1" target="_blank" rel="noopener noreferrer">source</a> · via GBIF, resized`);
  assert.match(photoCreditHtml(cc0), /^Photo · <a href="https:\/\/creativecommons.org\/publicdomain\/zero\/1.0\/"/);
  assert.match(photoHtml(p), /<img src="https:\/\/api\.gbif\.org\/v1\/image\/cache\/200x\//);
  assert.match(photoHtml(p), /alt="Photo by Yorick Van Hoef, iNaturalist research-grade observations"/);
  assert.doesNotMatch(photoHtml(nd), /<img/);
  assert.match(photoHtml(nd), /Photo at its source<\/a>\s*<span class="muted">\(no-derivatives licence, © A\. Person\)/);
  const evil = photosFromOccurrence({ key: 1, media: [{ type: "StillImage", identifier: "https://e.org/a.jpg", license: "CC_BY_4_0",
    creator: "<img src=x onerror=alert(1)>", references: "https://e.org/p" }] })[0];
  assert.doesNotMatch(photoHtml(evil), /<img src=x/);
});

test("search results: one photo per record, up to the limit", () => {
  const res = { results: [OCC, { ...OCC, key: 2 }, { ...OCC, key: 3 }] };
  const ph = photosFromSearch(res, false, 2);
  assert.deepEqual(ph.map((p) => [p.occurrenceKey, p.identifier.split("/").pop()]), [["6178619894", "original.jpg"], ["2", "original.jpg"]]);
  assert.deepEqual(photosFromSearch(res, true, 5).map((p) => p.identifier.split("/").pop()), ["4.jpg", "4.jpg", "4.jpg"]);
  assert.deepEqual(photosFromSearch(null), []);
});

test("the photo at the top: wild before museum, never one in human care", () => {
  const occ = (key: number, basisOfRecord: string, more = {}) => ({ key, basisOfRecord, ...more, media: [{ type: "StillImage", identifier: `https://x.org/${key}.jpg`, license: "http://creativecommons.org/licenses/by/4.0/", creator: "Ann" }] });
  const ph = (list: any[]) => photosFromSearch({ results: list }, false, 24);
  assert.equal(heroPhoto(ph([occ(1, "PRESERVED_SPECIMEN"), occ(2, "HUMAN_OBSERVATION")]))!.occurrenceKey, "2");
  assert.equal(heroPhoto(ph([occ(1, "LIVING_SPECIMEN"), occ(2, "HUMAN_OBSERVATION", { degreeOfEstablishment: "captive" })])), null);
  const page = occ(1, "PRESERVED_SPECIMEN");
  (page.media[0] as any).title = "Zoology Accessions Register: Fishes: 1937 - 1960: page 61";
  assert.equal(heroPhoto(ph([page])), null, "a page of a museum's register is no picture of the fish");
  const html = heroHtml(heroPhoto(ph([occ(2, "HUMAN_OBSERVATION")]))!);
  assert.match(html, /Wild specimen · photo by Ann \(<a [^>]*>CC BY 4\.0<\/a>\)/);
  assert.match(heroHtml(heroPhoto(ph([occ(1, "PRESERVED_SPECIMEN")]))!), /Museum specimen/);
});
