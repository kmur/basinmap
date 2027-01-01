// 2027-01-01: how many species each lake has, for /lakes, counted with the page's own rules (rowsOf and lakeCounts in lakepage.ts).
//   node --experimental-strip-types data-pipeline/lake_counts.mts      (after every lake_life.py build)
import { readFileSync, writeFileSync } from "node:fs";
import { lakeCounts, rowsOf } from "../src/frontend/lakepage.ts";
import { publishedLists } from "../src/frontend/nativity.ts";

const at = new URL("../src/frontend/data/", import.meta.url);
const read = (name: string): any => { try { return JSON.parse(readFileSync(new URL(name, at), "utf8")); } catch (_err) { return null; } };
const pages = read("lake-pages.json"), lite = read("species-lite.json");
for (const l of pages.lakes) {
  const d = read(`lake-${l.id}.json`), lists = await publishedLists(String(d.basins[0][0])[0], async (url: string) => read(url.replace(/^\//, "")));
  const c = lakeCounts(rowsOf(d.species, d.basins, d.years, d.countries, lite, lists).rows);
  l.counts = { species: c.here, endemic: c.endemic, more: d.unseen.length };
  console.log(l.name, c);
}
writeFileSync(new URL("lake-pages.json", at), `${JSON.stringify(pages)}\n`);
