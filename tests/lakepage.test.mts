import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { bareLake, LAKE_PAGES, lakePageHits } from "../src/frontend/lakenames.ts";
import { findLake, lakeOfTile, scaleKm, viewOf, wholeLake, type Lake, type LakeList, type LakePages } from "../src/frontend/lakedata.ts";
import { beyondHtml, binOf, cardCounts, csvOf, damHtml, livesOf, factsHtml, inLake, lakeCounts, mapSays, mapSvg, rowHtml, rowsOf, shoalText, shoalsSay, shoreCounts, type LakeDoc, type LakeRow, tilesSay, whyTwoNumbers, twinHtml } from "../src/frontend/lakepage.ts";
import { matches } from "../src/frontend/lakekinds.ts";
import { pageHits } from "../src/frontend/sitepages.ts";
import { arrange, markBest } from "../src/frontend/globalsearch.ts";
import { pageOfHit, withLakePages } from "../src/frontend/riverask.ts";
import { publishedLists } from "../src/frontend/nativity.ts";

const file = (f: string) => new URL(`../src/frontend/data/${f}`, import.meta.url);
const read = (f: string): any => (existsSync(file(f)) ? JSON.parse(readFileSync(file(f), "utf8")) : null);
const list: LakeList = read("lake-pages.json"), registry = JSON.parse(readFileSync(new URL("../data-pipeline/lake_registry.json", import.meta.url), "utf8")), lite = read("species-lite.json");
const docs = new Map<string, LakeDoc>(list.lakes.map((l) => [l.id, read(`lake-${l.id}.json`)]));
const pages: LakePages = { ...list, sources: Object.assign({}, ...[...docs.values()].map((d) => d.about.sources)) }, lakes: Lake[] = list.lakes.map((l) => wholeLake(l, docs.get(l.id)!)), lake = (id: string) => lakes.find((l) => l.id === id)!;
const all = new Map<string, LakeRow[]>();
for (const l of lakes) {
  const d = docs.get(l.id)!;
  all.set(l.id, rowsOf(d.species, d.basins, d.years, d.countries, lite, await publishedLists(String(d.basins[0][0])[0], async (u: string) => read(u.slice(1))), pages.sources[l.listSource || ""]?.s, false, Boolean(l.dam), pages.sources, l.box).rows);
}
const of = (id: string, name: string) => all.get(id)!.find((r) => r.s.name === name || r.s.joined.some((j) => j.name === name));

test("every lake of the registry has a page, a file, a source for each fact, and the same names in the search", () => {
  assert.deepEqual(LAKE_PAGES, registry.lakes.map((l: any) => [l.id, l.name, l.names]));
  assert.equal(new Set(registry.lakes.map((l: any) => l.id)).size, registry.lakes.length);
  for (const l of lakes) {
    assert.match(l.id, /^bl-\d{4}$/);
    assert.equal(docs.get(l.id)!.id, l.id);
    for (const f of l.facts) { assert.ok(pages.sources[f.source], `${l.name}: ${f.what}`); assert.ok(["measured", "published", "modeled"].includes(f.kind)); }
    assert.deepEqual(list.lakes.find((x) => x.id === l.id)!.counts, cardCounts(docs.get(l.id)!, all.get(l.id)!), `${l.name}: run data-pipeline/lake_counts.mts`);
  }
});

test("Malawi, Nyasa and Niassa are one lake", () => {
  for (const n of ["Malawi", "Lake Malawi", "nyasa", "Lago Niassa", "bl-0002", "BL-0002"]) assert.equal(findLake(pages, n)?.id, "bl-0002", n);
  assert.equal(findLake(pages, "Bermin")?.id, "bl-0004");
  assert.equal(findLake(pages, "Atlantis"), null);
  assert.equal(findLake(pages, "lake"), null);
  assert.equal(findLake(pages, "Laguna Lake")?.id, "bl-0064"); // "Laguna" is the name here, not the word for a lake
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

test("a lake typed by its name is a best match: first with the word lake, after a country of that name without it", () => {
  const order = (q: string, more: any[] = []) => arrange(markBest([...pageHits(q, 4), ...more], q)).flatMap((g) => g.items.map((i) => i.label));
  const basin = { group: "basins", label: "Lake Victoria near Kitamilo", detail: "", best: 1, act: {} }, land = { group: "places", label: "Chad", detail: "", act: {} };
  assert.deepEqual(order("lake victoria", [basin]).slice(0, 2), ["Lake Victoria", basin.label]);
  assert.deepEqual(order("lago titicaca").slice(0, 1), ["Lake Titicaca"]);
  assert.deepEqual(order("Chad", [land]).slice(0, 2), ["Chad", "Lake Chad"]);
  assert.equal(order("patzcuaro")[0], "Lake Pátzcuaro");
  assert.ok(!pageHits("lake", 4).some((h) => h.best !== undefined) && !pageHits("vict", 4).some((h) => h.best !== undefined));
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
  assert.ok(lakes[6].missing?.includes("amphipods"));
  assert.equal(of("bl-0008", "Oreochromis niloticus")?.s.standing, "introduced");
});

test("shaded shores: only species bound to the lake, or one species", () => {
  const d = docs.get("bl-0002")!, l = lakes[1], n = shoreCounts(d);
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
    assert.ok(shoalsSay(e.shoals!).startsWith("2 shoals") && pages.sources[lake(id).shoalSource!]);
  }
  assert.ok(docs.get("bl-0001")!.shoals === undefined && docs.get("bl-0002")!.shoals === undefined);
  assert.ok(mapSvg(lakes[2], d, { mode: "dots", one: -1, shoals: true }).includes("data-shoal"));
  assert.ok(!mapSvg(lakes[2], d, { mode: "dots", one: -1, shoals: false }).includes("data-shoal"));
});

test("the download leaves out what rests on FishBase, and the page escapes what it is given", () => {
  const csv = (i: number) => csvOf(lakes[i], docs.get(lakes[i].id)!, all.get(lakes[i].id)!, [], pages, "https://basinmap.org");
  assert.ok(!csv(1).split("\r\n")[0].includes("only_in_this_lake") && !/Documented native/.test(csv(1)));
  assert.ok(csv(3).split("\r\n")[0].includes("only_in_this_lake"));
  const r = all.get("bl-0004")![0];
  assert.ok(!rowHtml({ ...r, s: { ...r.s, name: "<b>x" } }, true).includes("<b>x"));
  assert.ok(factsHtml(lakes[3], pages).includes("modeled"));
});

test("Gatún: the river before the dam is not the lake, and nothing is called lost", () => {
  const l = lake("bl-0032"), d = docs.get("bl-0032")!, h = d.history!, { both, only, since } = livesOf(h), html = damHtml(l, l.dam!, d, pages);
  assert.equal(new Set([...both, ...only, ...since].map((s) => s.k)).size, both.length + only.length + since.length);
  for (const s of only) assert.ok(!all.get("bl-0032")!.some((r) => r.s.key === s.k && sumOf(r.d.z) > 0), s.n); // not counted for the lake
  assert.ok(only.length && since.some((s) => s.n === "Cichla monoculus") && !only.some((s) => s.now));
  assert.equal(h.even, undefined); // a few days of 1911: no numbers set side by side
  assert.ok(html.includes("can’t be set against each other") && html.includes("not recorded in it since") && !/\b(lost|extinct)\b/.test(html));
  assert.ok(new Set(l.dam!.dates.map((x) => x.when)).size === l.dam!.dates.length && l.dam!.claims.every((c) => pages.sources[c.s] && html.includes(`is-${c.kind}`)));
  assert.ok(!d.species.some((s) => s.fam === "Dendrobatidae"));
  assert.ok(mapSvg(l, d, { mode: "dots", one: -1, shoals: false }).includes("Gatún Dam"));
  for (const r of all.get("bl-0032")!) assert.ok(!r.s.why?.includes("Native to this lake"), r.s.name); // no fish is native to a reservoir
});

test("the lakes of Nicaragua", () => {
  assert.equal(all.get("bl-0030")!.filter((r) => r.d.st === "endemic" && inLake(r)).length, 6);
  assert.ok(all.get("bl-0031")!.filter((r) => r.d.home === "Lake Apoyo").every((r) => r.ev === "uncertain"));
  assert.equal(of("bl-0030", "Gobiomorus dormitor")?.s.standing, "introduced"); // native in the great lake beside it
  assert.equal(of("bl-0028", "Gobiomorus dormitor")?.s.standing, "wild");
  assert.ok(docs.get("bl-0030")!.topo && docs.get("bl-0031")!.topo);
});

test("the seal of Baikal is told of, and not counted", () => {
  assert.ok(beyondHtml(lake("bl-0007"), docs.get("bl-0007")!, pages).includes("Baikal seal") && !of("bl-0007", "Pusa sibirica"));
  assert.equal(beyondHtml(lake("bl-0001"), docs.get("bl-0001")!, pages), "");
});
function sumOf(z: number[]): number { return z.reduce((a, b) => a + b, 0); }

test("the stories named on lake pages exist, under their own headlines, and lead back to a lake (2027-01-01)", async () => {
  const { LAKE_STORIES } = await import("../src/frontend/lakepage.ts"), { storyHeadline, storyItem } = await import("../src/frontend/storydata.ts");
  for (const list of Object.values(LAKE_STORIES)) for (const [id, name] of list) assert.equal(storyHeadline(id), name);
  for (const id of ["hist-gatun", "ich-cameroon", "ich-crater"]) assert.ok(LAKE_STORIES[storyItem(id)!.go!.href.split("id=")[1]].some(([s]) => s === id), id);
});

// 2027-01-01, the quality round
test("Lake Poso: nine shrimps live only in the lake, two only in its rivers, by their own list", () => {
  const l = lake("bl-0040"), only = all.get("bl-0040")!.filter((r) => r.d.st === "endemic" && r.s.group === "shrimp");
  assert.equal(only.length, 9);
  assert.match(only[0].s.why, /Klotz and others \(2021\)/);
  for (const n of ["Caridina schenkeli", "Caridina acutirostris"]) { const r = of("bl-0040", n)!; assert.equal(r.ev, "uncertain"); assert.match(r.s.why, /in the rivers/); }
  assert.match(rowHtml(of("bl-0040", "Oreochromis mossambicus")!, true, true, l.same), /VU worldwide[\s\S]*nothing about the ones brought to this lake/);
});
test("Lake Kutubu: the mosquitofish has two names, and we do not choose", () => {
  const l = lake("bl-0044"), rows = all.get("bl-0044")!, d = docs.get("bl-0044")!;
  assert.equal(tilesSay(rows, d.unseen, l.same).introduced, "1 recorded only beside the lake, <a href=\"#unseen\">1</a> is on its list, without a record. These may be one fish under two names");
  assert.match(twinHtml(of("bl-0044", "Gambusia holbrooki")!, l.same), /Nothing we read settles it/);
  assert.ok(d.unseen.some((u) => u[0] === "Gambusia affinis"));
});
test("a dammed lake says why its two counts differ, and the parts add up", () => {
  for (const l of lakes.filter((x) => x.dam && docs.get(x.id)!.history)) {
    const h = docs.get(l.id)!.history!, t = whyTwoNumbers(h, all.get(l.id)!, l.dam!.periods.after);
    if (!t) continue;
    const n = (re: RegExp) => Number(re.exec(t)?.[1] || 0);
    assert.equal(n(/(\d+) of them are counted/) + n(/(\d+) (?:is|are) recorded only beside/) + n(/(\d+) (?:has|have) no map/), h.species.filter((s) => s[6] > 0).length, l.name);
  }
  assert.match(whyTwoNumbers(docs.get("bl-0033")!.history!, all.get("bl-0033")!, 1965), /Why 69 species since 1965 here, and 43 at the top/);
});
test("a lake's Red List codes are those of the maps", () => {
  const red = new Map<string, string>(Object.values(read("genera.json").genera).flatMap((g: any) => (g.s || []).map((s: any) => [s[0], s[4]])));
  for (const d of docs.values()) for (const s of [...d.species, ...d.elsewhere]) if (s.iucn === "NE") assert.ok(!red.get(s.k), `${d.id} ${s.n}`);
});
