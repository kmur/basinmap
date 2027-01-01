import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { bareLake, LAKE_PAGES, lakePageHits } from "../src/frontend/lakenames.ts";
import { findLake, lakeOfTile, scaleKm, viewOf, type LakePages } from "../src/frontend/lakedata.ts";
import { binOf, csvOf, factsHtml, inLake, lakeCounts, mapSays, mapSvg, rowHtml, rowsOf, shoalText, shoalsSay, shoreCounts, type LakeDoc, type LakeRow } from "../src/frontend/lakepage.ts";
import { matches } from "../src/frontend/lakelist.ts";
import { pageHits } from "../src/frontend/sitepages.ts";
import { pageOfHit, withLakePages } from "../src/frontend/riverask.ts";
import { publishedLists } from "../src/frontend/nativity.ts";

const file = (f: string) => new URL(`../src/frontend/data/${f}`, import.meta.url);
const read = (f: string): any => (existsSync(file(f)) ? JSON.parse(readFileSync(file(f), "utf8")) : null);
const pages: LakePages = read("lake-pages.json"), registry = JSON.parse(readFileSync(new URL("../data-pipeline/lake_registry.json", import.meta.url), "utf8")), lite = read("species-lite.json");
const docs = new Map<string, LakeDoc>(pages.lakes.map((l) => [l.id, read(`lake-${l.id}.json`)]));
const all = new Map<string, LakeRow[]>();
for (const l of pages.lakes) {
  const d = docs.get(l.id)!;
  all.set(l.id, rowsOf(d.species, d.basins, d.years, d.countries, lite, await publishedLists(String(d.basins[0][0])[0], async (u: string) => read(u.slice(1))), pages.sources[l.listSource || ""]?.s).rows);
}
const of = (id: string, name: string) => all.get(id)!.find((r) => r.s.name === name || r.s.joined.some((j) => j.name === name));

test("every lake of the registry has a page, a file, a source for each fact, and the same names in the search", () => {
  assert.deepEqual(LAKE_PAGES, registry.lakes.map((l: any) => [l.id, l.name, l.names]));
  assert.equal(new Set(registry.lakes.map((l: any) => l.id)).size, registry.lakes.length);
  for (const l of pages.lakes) {
    assert.match(l.id, /^bl-\d{4}$/);
    assert.equal(docs.get(l.id)!.id, l.id);
    for (const f of l.facts) { assert.ok(pages.sources[f.source], `${l.name}: ${f.what}`); assert.ok(["measured", "published", "modeled"].includes(f.kind)); }
    const c = lakeCounts(all.get(l.id)!);
    assert.deepEqual(l.counts, { species: c.here, endemic: c.endemic, more: docs.get(l.id)!.unseen.length }, `${l.name}: run data-pipeline/lake_counts.mts`);
  }
});

test("Malawi, Nyasa and Niassa are one lake", () => {
  for (const n of ["Malawi", "Lake Malawi", "nyasa", "Lago Niassa", "bl-0002", "BL-0002"]) assert.equal(findLake(pages, n)?.id, "bl-0002", n);
  assert.equal(findLake(pages, "Bermin")?.id, "bl-0004");
  assert.equal(findLake(pages, "Atlantis"), null);
  assert.equal(findLake(pages, "lake"), null);
  assert.equal(bareLake("Lac Tanganyika"), "tanganyika");
  assert.ok(matches(pages.lakes[1], "nyasa mozambique") && !matches(pages.lakes[1], "canada"));
});

test("a click on the map finds the lake by place, area and name", () => {
  assert.equal(lakeOfTile(pages, { Lake_name: "Malawi", Lake_area: 30000 }, [34.5, -12])?.id, "bl-0002");
  assert.equal(lakeOfTile(pages, { Lake_name: "", Lake_area: 0.27 }, [9.636, 5.159])?.id, "bl-0004");
  assert.equal(lakeOfTile(pages, { Lake_name: "", Lake_area: 0.27 }, [20, 50]), null);
  for (const l of pages.lakes) assert.equal(lakeOfTile(pages, { Lake_name: "", Lake_area: Number(l.drawn.toPrecision(2)) }, [(l.box[0] + l.box[2]) / 2, (l.box[1] + l.box[3]) / 2])?.id, l.id, l.name); // as the tiles round it
  assert.equal(lakeOfTile(pages, { Lake_name: "Victoria", Lake_area: 3 }, [33, -1]), null);
});

test("the site's search and the river question lead to a lake's page", () => {
  assert.equal(pageHits("lake malawi", 4)[0].act.url, "/lake?id=bl-0002");
  assert.ok(pageHits("lakes", 4).some((h) => h.act.url === "/lakes"));
  assert.equal(lakePageHits("la").length, 0);
  assert.equal(pageOfHit(withLakePages("Lake Erie", [{ id: "1", label: "Lake Erie at Detroit", detail: "" }])[0]), "/lake?id=bl-0006");
  assert.equal(withLakePages("Erie", [{ id: "1", label: "Erie, a town", detail: "" }])[1].page, "/lake?id=bl-0006");
  assert.deepEqual(withLakePages("Rhine", []), []);
});

test("the lakes' own checks", () => {
  // Tanganyika: fishes of Lake Kivu and the rivers stay out of the lake's count
  assert.ok(docs.get("bl-0001")!.elsewhere.some((s) => s.n === "Haplochromis vittatus") && !of("bl-0001", "Haplochromis vittatus"));
  // Malawi: a Tanganyika fish under its name is no fish of the lake
  for (const r of all.get("bl-0002")!.filter((x) => x.d.home === "Lake Tanganyika")) assert.ok(r.ev === "uncertain" && !inLake(r), r.s.name);
  assert.ok(all.get("bl-0002")!.some((x) => x.d.home === "Lake Tanganyika"));
  // Victoria: brought in by people
  for (const n of ["Lates niloticus", "Oreochromis niloticus"]) assert.equal(of("bl-0003", n)?.s.standing, "introduced", n);
  // Bermin: nine endemics, and no catchment drawn from the basin around it
  assert.equal(all.get("bl-0004")!.filter((r) => r.d.st === "endemic" && inLake(r)).length, 9);
  assert.equal(docs.get("bl-0004")!.flow!.in, null); // a crater lake: its own land is too small for these basins
  // Barombi Mbo: records by label are kept apart from those in the outline
  assert.ok(docs.get("bl-0005")!.zones.label > 0 && all.get("bl-0005")!.filter((r) => r.d.st === "endemic").length === 12);
  // Erie: rainbow smelt came with people, whatever one list says; the upper lakes are not its catchment
  assert.equal(of("bl-0006", "Neogobius melanostomus")?.s.standing, "introduced");
  assert.ok(docs.get("bl-0006")!.catchment.length < 20);
  // Baikal says what it does not show; Inle has its sources
  assert.ok(pages.lakes[6].missing?.includes("amphipods"));
  assert.equal(of("bl-0008", "Oreochromis niloticus")?.s.standing, "introduced");
});

test("shaded shores: only species bound to the lake, or one species", () => {
  const d = docs.get("bl-0002")!, l = pages.lakes[1], n = shoreCounts(d);
  assert.equal(n.length, d.shore!.lines.length);
  assert.ok(Math.max(...n) > 50 && n.some((x) => x === 0));
  const river = d.species.findIndex((s) => s.n === "Clarias gariepinus"), own = d.species.findIndex((s) => s.n === "Labeotropheus fuelleborni");
  assert.ok(mapSays(d, { mode: "shore", one: river, shoals: true }).includes("no shore is shaded"));
  assert.ok(!mapSvg(l, d, { mode: "shore", one: river, shoals: true }).includes("data-stretch"));
  assert.ok(mapSvg(l, d, { mode: "shore", one: own, shoals: true }).includes("lk-bin3"));
  assert.deepEqual([0, 1, 5, 6, 20, 21, 50, 51].map(binOf), [0, 1, 1, 2, 2, 3, 3, 4]);
  const v = viewOf([33, -14, 35, -9]);
  assert.ok(Math.abs(v.h - 1000) <= 1 && v.w < v.h && scaleKm(v) === 100);
});

test("shoals come from soundings alone, and say so where there are none", () => {
  const d = docs.get("bl-0003")!;
  for (const s of d.shoals!.list) assert.ok(s.n >= 3 && s.max <= 40 && s.around - s.max >= 2, JSON.stringify(s).slice(0, 80));
  for (const id of ["bl-0006", "bl-0007"]) { // from depth maps drawn from soundings: no number of soundings is claimed
    const e = docs.get(id)!;
    assert.equal(e.shoals!.list.length, 2);
    for (const s of e.shoals!.list) assert.ok(s.n === 0 && s.max <= 40 && s.around - s.min >= 8 && !shoalText(s).includes("sounding"));
    assert.ok(shoalsSay(e.shoals!).startsWith("2 shoals") && pages.sources[pages.lakes.find((l) => l.id === id)!.shoalSource!]);
  }
  assert.ok(docs.get("bl-0001")!.shoals === undefined && docs.get("bl-0002")!.shoals === undefined);
  assert.ok(mapSvg(pages.lakes[2], d, { mode: "dots", one: -1, shoals: true }).includes("data-shoal"));
  assert.ok(!mapSvg(pages.lakes[2], d, { mode: "dots", one: -1, shoals: false }).includes("data-shoal"));
});

test("the download leaves out what rests on FishBase, and the page escapes what it is given", () => {
  const csv = (i: number) => csvOf(pages.lakes[i], docs.get(pages.lakes[i].id)!, all.get(pages.lakes[i].id)!, [], pages, "https://basinmap.org");
  assert.ok(!csv(1).split("\r\n")[0].includes("only_in_this_lake") && !/Documented native/.test(csv(1)));
  assert.ok(csv(3).split("\r\n")[0].includes("only_in_this_lake"));
  const r = all.get("bl-0004")![0];
  assert.ok(!rowHtml({ ...r, s: { ...r.s, name: "<b>x" } }, true).includes("<b>x"));
  assert.ok(factsHtml(pages.lakes[3], pages).includes("modeled"));
});
