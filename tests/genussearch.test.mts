import assert from "node:assert/strict";
import test from "node:test";
import { askTaxa } from "../src/frontend/asktaxa.ts";
import { buildTaxonEntries, searchTaxa } from "../src/frontend/explore.ts";
import { arrange, markBest, speciesItems, withGenusPages } from "../src/frontend/globalsearch.ts";
import { parseNames } from "../src/frontend/genuslinks.ts";
import { pageResults } from "../src/frontend/pagesearch.ts";

const names = parseNames({ now: "Aphyosemion Argentina", old: "Columbia Haplochilus" });
const rows = [{ label: "Aphyosemion", kind: "genus", maps: [{ id: "default", title: "Killifish" }] }, { label: "Aphyosemion australe", kind: "species", maps: [{ id: "default", title: "Killifish" }] }];
const items = () => speciesItems(rows, "default", () => "", 6);
const entries = buildTaxonEntries({ vernacular_order: "ranked", species: [{ key: "A1", name: "Aphyosemion australe", genus: "Aphyosemion", family: "Nothobranchiidae", vernacular: [], occurrence_count: 7 }] }, null);

test("a genus has its map and its page side by side, both as best match", () => {
  const over = (first: boolean) => arrange(markBest(withGenusPages(items(), "aphyosemion", names, first), "aphyosemion"))[0];
  assert.deepEqual([over(false).key, ...over(false).items.map((i) => i.label)], ["best", "Aphyosemion", "Aphyosemion: genus page"]);
  assert.deepEqual(over(true).items.map((i) => i.label), ["Aphyosemion: genus page", "Aphyosemion"]);
  assert.equal(over(true).items[0].act.url, "/genus?name=Aphyosemion");
  assert.equal(withGenusPages(items(), "aphyos", null, false)[1].act.url, "/genus?name=Aphyosemion", "while it is being typed");
  assert.equal(withGenusPages(items(), "australe", names, false).length, 2, "not for a species");
});
test("an old genus has a page, and never stands before a river or country of its name", () => {
  const [old] = withGenusPages([], "haplochilus", names, false);
  assert.equal(old.act.url, "/genus?name=Haplochilus");
  assert.match(old.detail, /^an old name/);
  const places = [{ group: "places" as const, label: "Argentina", detail: "", act: {} }];
  assert.equal(arrange(markBest([...withGenusPages([], "Argentina", names, true), ...places], "Argentina"))[0].items[0].group, "places");
  assert.deepEqual(withGenusPages([], "nosuchus", names, true), []);
});
test("pages without a map and the opening question lead to the genus page first", () => {
  const groups = [{ id: "default", title: "Killifish", entries }];
  assert.equal(pageResults("Aphyosemion", [], groups, false, "https://x.org", null, names)[0].act.url, "/genus?name=Aphyosemion");
  const src = { search: searchTaxa, country: (c: string) => c, indexes: groups, genera: names };
  assert.deepEqual(askTaxa("Aphyosemion", src as any).slice(0, 2).map((h) => h.act.url), ["/genus?name=Aphyosemion", "/?taxon=genus%3AAphyosemion"]);
  assert.equal(askTaxa("aphyos", src as any)[0].act.url, "/genus?name=Aphyosemion");
  assert.match(askTaxa("Haplochilus", src as any)[0].detail, /^An old name/);
  assert.ok(!askTaxa("Aphyosemion australe", src as any).some((h) => h.act.url.startsWith("/genus")));
});
