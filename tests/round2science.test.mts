// 2027-01-02, round 2, pass 2: introductions below the level of a country, type specimens, dates, sensitive species, counts.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { griisBadgeHtml, griisPlaces, griisSummary, withScope } from "../src/frontend/griis.ts";
import { nationalList, recordsLeftOut, standingOf } from "../src/frontend/riverlife.ts";
import { doubtOf } from "../src/frontend/reached.ts";
import { trueFirst, trueYears } from "../src/frontend/falseyears.ts";
import { EXTINCT_IN_WILD, sensitiveInfo, withExtinctInWild } from "../src/frontend/sensitive.ts";
import { EXTINCT_IN_WILD as SERVER } from "../src/worker/sensitive.ts";
import { AUTHOR_OF_SAME_NAME } from "../src/frontend/homonyms.ts";
import { mapsWithout } from "../src/frontend/guessedplaces.ts";
import { bestSynonyms, misspelled } from "../src/frontend/explore.ts";
import { noPoint } from "../src/frontend/unmapped.ts";

const data = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}`, import.meta.url), "utf8"));
const name = (c: string) => ({ AU: "Australia", US: "United States", CO: "Colombia" } as any)[c] || c, esc = (s: any) => String(s);

test("a national checklist speaks only for what it says", () => {
  assert.deepEqual(nationalList(["AU~"], ["AU"], "5060603240"), { any: true, listed: false, unsure: false, moved: "AU", lists: [] });
  assert.equal(nationalList(["US@199"], ["US"], "7060612640").any, false, "Hawaii's list says nothing of the Ohio");
  assert.equal(nationalList(["US@199"], ["US"], "1990600001").listed, true, "and everything of Hawaii");
  assert.equal(nationalList(["CO?"], ["CO"], "6060000000").unsure, true);
  assert.equal(nationalList(["MX!"], ["MX"], "7060000000").listed, true);
  const platypus = { scientificName: "Ornithorhynchus anatinus", taxonKey: "74WBV", family: "Ornithorhynchidae", map: "freshwater-mammals", count: 967, est: {} } as any;
  const now = standingOf(platypus, "5060603240", ["AU"], ["AU~"]), before = standingOf(platypus, "5060603240", ["AU"], ["AU"]);
  assert.equal(before.standing, "maybe");
  assert.equal(now.standing, "wild");
  assert.match(now.why, /native and as introduced/);
  assert.equal(standingOf({ ...platypus, est: { introduced: 900 } }, "5060603240", ["AU"], ["AU~"]).standing, "introduced", "records that say so still count");
});

test("the published GRIIS files get the checklists' own words back", () => {
  const doc = withScope({ species: { A: { AU: { em: "", status: "present" } }, B: { US: { em: "introduced", invasive: false } } } }, { means: { A: { AU: "native and introduced" } }, only: { B: { US: ["Hawaii"] } } });
  assert.equal(griisPlaces(doc, "A")[0].also, "native");
  assert.match(griisBadgeHtml(griisPlaces(doc, "A"), name, esc), /native and introduced in Australia/);
  assert.match(griisBadgeHtml(griisPlaces(doc, "B"), name, esc), /introduced in Hawaii/);
  assert.match(griisSummary(doc, "A", name), /Australia \(native there too\)/);
  const scope = data("griis-scope.json"), lite = data("species-lite.json").species;
  assert.equal(scope.means["74WBV"].AU, "native and introduced");
  for (const [key, by] of Object.entries<any>(scope.only)) for (const cc of Object.keys(by)) assert.ok(!(lite[key]?.[1] || "").split(" ").includes(cc), `${key} ${cc} is no listing of the whole country`);
});

test("an undated type is not dated by the name, and may belong to a later one", () => {
  const carp: any = { t: "Holotype", w: "nordmann", in: [["Cyprinus nordmannii", "Valenciennes, 1842"]] };
  assert.deepEqual(doubtOf(carp, { authorship: "Linnaeus, 1758" }), { other: ["Cyprinus nordmannii", "Valenciennes, 1842"], early: true });
  assert.equal(doubtOf({ ...carp, w: "Hildebrand", in: [["Fundulus hildebrandi", "Smith, 1950"]] }, { authorship: "Hildebrand, 1930" }), null, "its own author");
  assert.equal(doubtOf({ t: "Neotype", y: 1990, w: "Kottelat" } as any, { authorship: "Linnaeus, 1758" }), null, "a dated later type, such as a neotype, stands");
  assert.equal(doubtOf({ t: "Holotype", w: "Smith" } as any, { authorship: "Smith, 1950" }), null);
});

test("placeholder dates do not begin a timeline, real early ones do", () => {
  const index = trueYears("/releases/v0.1.0-freshwater-mammals/species_index.json", { species: [{ key: "74WBV", first_year: 1599 }, { key: "72PQL", first_year: 1557 }] });
  assert.deepEqual(index.species.map((s: any) => s.first_year), [1800, 1557]);
  const shard = trueYears("https://x/api/r2/releases/v0.1.0-freshwater-mammals/basins/5060077790.json", { basin: { hybas_id: "5060077790", min_year: 1599, max_year: 2026 }, species: [{ taxonKey: "74WBV", firstYear: 1599 }], temporal_histogram: { 1599: 2, 1810: 1, 2020: 9 } });
  assert.deepEqual([shard.species[0].firstYear, shard.basin.min_year, shard.temporal_histogram[1599]], [1800, 1810, undefined]);
  const rows = trueYears("/releases/v0.1.0-freshwater-mammals/species_basins.json", { basin_info: {}, species: { "74WBV": [["5060077790", 1599, 9, 0], ["5060603240", 1839, 9, 0]] } });
  assert.equal(rows.species["74WBV"][0][1], 1800);
  assert.equal(trueFirst("5060077790", "freshwater-mammals", 1599), 1800);
  assert.equal(trueFirst("2060023010", "cyprinidae", 1575), 1575);
  const py = readFileSync(new URL("../data-pipeline/ingest_gbif_download.py", import.meta.url), "utf8");
  assert.match(py, /"2985efd1-45b1-46de-b6db-0465d2834a5a", "1599-12-31"/);
});

test("species that are extinct in the wild are sensitive, in the browser and on the server", () => {
  const doc = withExtinctInWild("/api/r2/releases/v0.14.4/sensitive.json", { species: {} });
  assert.equal(sensitiveInfo(doc, "6Z49J").iucn, "EW");
  assert.deepEqual(Object.values(EXTINCT_IN_WILD).map((n) => n.toLowerCase()).sort(), [...SERVER].sort());
  const app = readFileSync(new URL("../src/frontend/app.ts", import.meta.url), "utf8");
  assert.match(app.slice(app.indexOf("async function runClimateMatch")).slice(0, 200), /climateHidden/, "not by another way in");
  assert.ok(!app.includes("Climate screening (exploratory)"), "one name for the tool");
});

test("records left out of an estimate add up to the page's number", () => {
  const sp = (standing: string, count: number) => ({ standing, count }) as any;
  const life = { records: 18771, species: [sp("wild", 18245), sp("doubtful", 1), sp("sea", 1)] } as any;
  assert.equal(recordsLeftOut(life, 18245), "The page counts 18,771 records. Left out of this estimate: 1 of uncertain species, 1 of species of the sea or of river mouths and 524 not named to a species.");
  assert.equal(recordsLeftOut({ records: 5, species: [] } as any, 5), "");
});

test("counts of a species are the same on all pages; names shared by two species carry their author", () => {
  const guessed: any = { maps: { cichlidae: "v1" }, points: [["x", 0, 0, "", "", "", { CJC9: 2 }]], lost: { CJC9: 1 }, less: {}, unnamed: {} };
  const doc = { maps: [{ id: "cichlidae", version: "v1" }, { id: "other", version: "v9" }], species: { CJC9: ["Amatitlania nigrofasciata", [[0, 1634, 117], [1, 50, 5]]] } };
  assert.deepEqual(mapsWithout(mapsWithout(doc, guessed), guessed).species.CJC9[1], [[0, 1632, 116], [1, 50, 5]], "once, and only for the release it was made for");
  const genera = data("genera.json").genera, seen = new Map<string, string[]>();
  for (const g of Object.values<any>(genera)) for (const s of g.s || []) seen.set(s[1], [...(seen.get(s[1]) || []), s[0]]);
  const twice = [...seen].filter(([, keys]) => new Set(keys).size > 1);
  assert.deepEqual(twice.filter(([, keys]) => keys.some((k) => !AUTHOR_OF_SAME_NAME[k])), [], "a new pair needs its authors in homonyms.ts");
});

test("spelling slips and trade names are no scientific synonyms; kept animals have no wild place", () => {
  assert.deepEqual(bestSynonyms(["Endlers guppy (aquarium trade)", "Lebistes wingei"], "Poecilia wingei"), ["Lebistes wingei"]);
  assert.equal(misspelled("Cryptoheros nigrofascaitus", ["Heros nigrofasciatus"]), "nigrofasciatus");
  assert.equal(misspelled("Heros nigrofasciatus", ["Cichlasoma nigrofasciatum"]), "");
  for (const locality of ["Göteborgs Akvarium", "Import", "Kasetsart University Collection, Bangkok", "Manaus, from ornamental fish exporter's tanks"]) assert.equal(noPoint({ key: 1, countryCode: "BR", locality }).skip, "captive", locality);
  assert.equal(noPoint({ key: 1, countryCode: "BR", locality: "Important lake near Manaus" }).skip, "");
});

test("the Mae Klong eel is named after the Mae Klong", () => {
  const doc = data("named-after.json"), f = doc.fish.find((x: any[]) => x[0] === "Macrognathus meklongensis");
  assert.match(doc.places[f[3]][0], /Mae Klong/);
  assert.match(f[6], /ETYFish writes Mekong/);
  assert.match(doc.places[doc.fish.find((x: any[]) => x[0] === "Pangasius mekongensis")[3]][0], /Mekong/);
});
