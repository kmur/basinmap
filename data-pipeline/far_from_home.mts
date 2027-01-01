// 2026-12-26: records that would read "presumed native" though every basin where a source has the species native lies far
// away: seven angelfish jars from Manitoba, a single Mexican cichlid from Malaysia. Written for each region of the world as
// src/frontend/data/nativity-far-<region>.json: {species: {name: "pfaf +pfaf ..."}}; riverlife.ts then calls
// them uncertain, or possibly introduced ("+") where there are many records (Nile tilapia on Réunion).
//
//   node --experimental-strip-types data-pipeline/far_from_home.mts --data <copy of the maps' files, or their address> --out src/frontend/data
//
// Reads species_index.json and species_basins.json of every map (about 100 files), so give it a local copy where there is
// one. Run it after nativity.py and nativity_more.py whenever maps are new. It uses the site's own rules (riverlife.ts).
import { readFileSync, writeFileSync } from "node:fs";
import { NOT_FISH_MAPS } from "../src/frontend/animals.ts";
import { judgeBasins } from "../src/frontend/profilesets.ts";

/** Further than this from every basin with a source, and with fewer records than that: uncertain. The distance is that of
 *  far_records.py beyond which a record never comes back; ten records at one place are no slip of the pen. */
const FAR_KM = 1500;
/** Mussels, crayfishes and the other animals that are no fishes have lists for the United States and Europe alone, so a gap elsewhere says less. */
const FAR_KM_SHELL = 3000;
/** They swim from river to river through the sea (ROVERS in species_lite.py). */
const ROVERS = new Set(["Mugilidae", "Kuhliidae", "Megalopidae", "Centropomidae", "Syngnathidae", "Pristidae", "Carcharhinidae"]);
const FEW = 10;
const SHARE = 0.05;

const arg = (name: string): string => { const i = process.argv.indexOf(`--${name}`); if (i < 0) throw new Error(`--${name} is missing`); return process.argv[i + 1]; };
const [data, out] = [arg("data"), arg("out")];
const local = (name: string): any => { try { return JSON.parse(readFileSync(`${out}/${name}.json`, "utf8")); } catch { return null; } };
const read = async (path: string): Promise<any> => (/^https?:/.test(data) ? (await fetch(`${data}${path}`)).json() : JSON.parse(readFileSync(`${data}${path}`, "utf8")));

const env = new Map<string, any[]>();
const lists: Record<string, any> = {};
for (const r of "123456789") {
  for (const [id, row] of Object.entries<any>(local(`basin-env-${r}`)?.basins || {})) env.set(id, row);
  lists[r] = { ...local(`nativity-${r}`), other: local(`nativity-other-${r}`), countries: local(`nativity-countries-${r}`) };
}
const lite = local("species-lite");
const km = (a: any[], b: any[]): number => {
  const rad = Math.PI / 180;
  const h = Math.sin(((a[2] - b[2]) * rad) / 2) ** 2 + Math.cos(a[2] * rad) * Math.cos(b[2] * rad) * Math.sin(((a[1] - b[1]) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

const found: Record<string, Record<string, Set<string>>> = {};
let n = 0;
for (const [id, version] of local("basin-maps").maps as string[][]) {
  if (id === "siluriformes-base") continue;
  const [index, basins] = await Promise.all([read(`/releases/${version}/species_index.json`), read(`/releases/${version}/species_basins.json`)]);
  if (Number(basins.level) !== 6) continue;
  for (const s of index.species) {
    if (ROVERS.has(s.family)) continue;
    const uses = judgeBasins({ key: s.key, name: s.name, family: s.family, map: id }, basins.species[s.key] || [], basins.basin_info || {}, env, lite, lists);
    const home = uses.filter((b) => b.standing === "wild" && b.checked).map((b) => env.get(b.id)).filter((x) => typeof x?.[1] === "number") as any[][];
    if (!home.length) continue; // no source anywhere: nothing to measure from
    const away = uses.filter((b) => { const at = env.get(b.id); return b.standing === "wild" && !b.checked && typeof at?.[1] === "number" && home.every((h) => km(at, h) > (NOT_FISH_MAPS.has(id) ? FAR_KM_SHELL : FAR_KM)); });
    // much of the species lies out there: then the lists are poor, not the records
    const sum = (list: { records: number }[]) => list.reduce((a, b) => a + b.records, 0);
    if (sum(away) > SHARE * sum(uses.filter((b) => b.standing === "wild"))) continue;
    for (const b of away) ((found[b.id[0]] ??= {})[s.name] ??= new Set()).add(`${b.records < FEW ? "" : "+"}${env.get(b.id)![0]}`);
  }
}
for (const [r, species] of Object.entries(found).sort()) {
  const rows = Object.fromEntries(Object.entries(species).sort(([a], [b]) => a.localeCompare(b)).map(([name, at]) => [name, [...at].sort().join(" ")]));
  n += Object.values(species).reduce((a, x) => a + x.size, 0);
  writeFileSync(`${out}/nativity-far-${r}.json`, `${JSON.stringify({ schema: "basinmap-nativity-far/1", species: rows }).replace(/","/g, '",\n"')}\n`);
}
console.log(n, "species and basins,", Object.keys(found).join(" "));
