// 2026-12-27: how many species of fish each country and state has over every map, for "Browse by country" and the search
// while all fishes are shown together: src/frontend/data/place-counts.json (read by src/frontend/allplaces.ts).
//
//   node --experimental-strip-types data-pipeline/place_counts.mts --data <copy of the maps' files, or their address> --out src/frontend/data
//
// Reads each map's manifest, countries.json and states.json (about 190 files), so give it a local copy where there is
// one. Run it after species_lite.py whenever maps are new. It counts with the page's own rules (placeLife in place.ts):
// fishes alone, each species once, without strays and fishes of the sea.
import { readFileSync, writeFileSync } from "node:fs";
import { PLACE_COUNTS } from "../src/frontend/allplaces.ts";
import { mergePlaces } from "../src/frontend/countrymulti.ts";
import { placeLife, type MapDoc } from "../src/frontend/place.ts";
import { LIFE_SKIP } from "../src/frontend/riverlife.ts";

const arg = (name: string): string => { const i = process.argv.indexOf(`--${name}`); if (i < 0) throw new Error(`--${name} is missing`); return process.argv[i + 1]; };
const [data, out] = [arg("data"), arg("out")];
const read = async (path: string): Promise<any> => {
  if (!/^https?:/.test(data)) return JSON.parse(readFileSync(`${data}${path}`, "utf8"));
  const answer = await fetch(`${data}${path}`);
  if (!answer.ok) throw new Error(`${path}: HTTP ${answer.status}`);
  return answer.json();
};

const lite = JSON.parse(readFileSync(`${out}/species-lite.json`, "utf8"));
const catalog: any[] = (await read("/releases/datasets.json")).datasets.filter((d: any) => !LIFE_SKIP.has(d.id));
const versions: [string, string][] = [];
const at = new Map<string, { entry: any; maps: MapDoc[] }>(); // each place, with the maps that have it
for (const d of catalog) { // one after the other: a missing file stops it, rather than counting too few
  const manifest = await read(d.manifest_path);
  const { countries, states } = manifest.layers;
  versions.push([d.id, manifest.current_version]);
  if (!countries) continue;
  const doc = mergePlaces(await read(countries.path), states ? await read(states.path) : null);
  for (const entry of doc.countries) {
    if (!/^[A-Z]{2}(-|$)/.test(entry.code) || entry.code === "ZZ") continue;
    if (!at.has(entry.code)) at.set(entry.code, { entry, maps: [] });
    at.get(entry.code)!.maps.push({ id: d.id, title: d.title, doc: { countries: [entry] } });
  }
}

const count = (maps: MapDoc[], codes: string[]): [number, number] => {
  const fishes = placeLife(maps, codes, lite).fishes;
  return [fishes.reduce((n, g) => n + g.species, 0), fishes.reduce((n, g) => n + g.records, 0)];
};
const countries: any[] = [], states: any[] = [];
for (const [code, { entry, maps }] of [...at].sort(([a], [b]) => (a < b ? -1 : 1))) {
  const [species, records] = count(maps, [code]);
  if (!species) continue;
  if (entry.kind === "state") states.push([code, entry.name, entry.type, entry.iso, species, records]);
  else countries.push([code, entry.continent || "", species, records]);
}
const continents = [...new Set(countries.map((c) => c[1]))].filter(Boolean).sort().map((continent) => {
  const codes = countries.filter((c) => c[1] === continent).map((c) => c[0]);
  const byMap = new Map<string, MapDoc>();
  for (const code of codes) for (const m of at.get(code)!.maps) {
    if (!byMap.has(m.id)) byMap.set(m.id, { ...m, doc: { countries: [] } });
    byMap.get(m.id)!.doc.countries.push(...m.doc.countries);
  }
  return [continent, count([...byMap.values()], codes)[0]];
});
const rows = (list: any[]) => `[\n${list.map((x) => JSON.stringify(x)).join(",\n")}\n]`;
writeFileSync(`${out}/place-counts.json`, `{"schema": "${PLACE_COUNTS}",\n"maps": ${JSON.stringify(versions)},\n"continents": ${JSON.stringify(continents)},\n"countries": ${rows(countries)},\n"states": ${rows(states)}}\n`);
console.log(`${versions.length} maps, ${countries.length} countries, ${states.length} states; ${continents.map((c) => c.join(" ")).join(", ")}`);
