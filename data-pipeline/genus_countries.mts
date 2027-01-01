// 2027-01-01: the countries of each genus for /genus ("is this genus in Vietnam?"): src/frontend/data/genus-countries.json.
//
//   node --experimental-strip-types data-pipeline/genus_countries.mts --data <copy of the maps' files, or their address> --out src/frontend/data
//
// Run it after genera.py whenever maps are new. Each species counts on the map that genera.json gives it, without the strays
// that the map's own country report sets apart (placedoubt.ts, the same rules with the same files), so the page and the report it
// links to agree. Reads each map's manifest, countries.json and species_basins.json.
import { readFileSync, writeFileSync } from "node:fs";
import { againIn, doubtfulInPlace, introducedShare, regionsHere } from "../src/frontend/placedoubt.ts";

const arg = (name: string): string => { const i = process.argv.indexOf(`--${name}`); if (i < 0) throw new Error(`--${name} is missing`); return process.argv[i + 1]; };
const [data, out] = [arg("data"), arg("out")];
const read = async (path: string): Promise<any> => {
  if (!/^https?:/.test(data)) return JSON.parse(readFileSync(`${data}${path}`, "utf8"));
  const answer = await fetch(`${data}${path}`);
  if (!answer.ok) throw new Error(`${path}: HTTP ${answer.status}`);
  return answer.json();
};
const own = (name: string) => JSON.parse(readFileSync(`${out}/${name}.json`, "utf8"));

const lite = own("species-lite"), { genera, maps: titles } = own("genera");
const genusOf = new Map<string, Map<string, string>>(); // map -> species -> its genus; names that are not settled are not counted
for (const [genus, g] of Object.entries<any>(genera)) for (const s of g.s || []) {
  if (s[6] || !s[3]) continue;
  if (!genusOf.has(s[5])) genusOf.set(s[5], new Map());
  genusOf.get(s[5])!.set(s[0], genus);
}
const catalog: any[] = (await read("/releases/datasets.json")).datasets.filter((d: any) => titles[d.id]);
const versions: [string, string][] = [];
const found = new Map<string, Map<string, [number, number, Map<string, number>]>>(); // genus -> country -> species, records, species by map
for (const d of catalog) { // one after the other: a missing file stops it, rather than counting too few
  const manifest = await read(d.manifest_path), { countries, species_basins: basins } = manifest.layers;
  versions.push([d.id, manifest.current_version]);
  const mine = genusOf.get(d.id);
  if (!countries || !mine) continue;
  const [doc, spread] = await Promise.all([read(countries.path), basins ? read(basins.path) : null]);
  for (const c of doc.countries) {
    if (!/^[A-Z]{2}$/.test(c.code) || c.code === "ZZ") continue;
    const doubt = spread ? doubtfulInPlace(c.species || [], c.code, lite, introducedShare(spread, c.code), regionsHere(spread, c.code), againIn(spread, c.code)) : doubtfulInPlace(c.species || [], c.code, lite);
    for (const s of c.species || []) {
      const genus = mine.get(String(s.key));
      if (!genus || doubt.has(String(s.key)) || !Number(s.count)) continue;
      if (!found.has(genus)) found.set(genus, new Map());
      const at = found.get(genus)!;
      if (!at.has(c.code)) at.set(c.code, [0, 0, new Map()]);
      const row = at.get(c.code)!;
      row[0]++; row[1] += Number(s.count); row[2].set(d.id, (row[2].get(d.id) || 0) + 1);
    }
  }
}
// [country, species, records], and the map to open where it is not the genus's first one
const rows = [...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([genus, at]) => [genus, [...at].map(([code, [n, records, on]]) => {
  const map = [...on].sort((a, b) => b[1] - a[1])[0][0];
  return [code, n, records, ...(map === genera[genus].m?.[0]?.[0] ? [] : [map])];
}).sort((a: any, b: any) => b[1] - a[1] || b[2] - a[2] || (a[0] < b[0] ? -1 : 1))] as const);
writeFileSync(`${out}/genus-countries.json`, `{"schema": "basinmap-genus-countries/1",\n"maps": ${JSON.stringify(versions)},\n"genera": {\n${rows.map(([g, list]) => `${JSON.stringify(g)}:${JSON.stringify(list)}`).join(",\n")}\n}}\n`);
console.log(`${versions.length} maps, ${rows.length} genera, ${rows.reduce((n, r) => n + r[1].length, 0)} rows`);
