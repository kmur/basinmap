// Which names of people still stand without a link, most frequent first: a help in choosing whom to add next, never a list to add from unread.
//
//   python3 scripts/build_dist.py
//   node --experimental-strip-types data-pipeline/unlinked_people.mts <folder> [<species.json>]
//
// It asks the very resolver of the site (src/frontend/people.ts) and writes authors.csv and labels.csv. <folder> must lie outside the repository:
// a label can hold the name of a private collector. <species.json>, optional: {key: [name, authorship]} of the species on the maps, which are in
// the releases and not in the repository; without it only the old names of lineage.json are read.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inAuthority, onLabel, type PeopleIndex } from "../src/frontend/people.ts";
import { senderKind } from "../src/frontend/senderkind.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), ".."), out = resolve(process.argv[2] || root);
if (!relative(root, out).startsWith("..")) { console.error("Give a folder outside the repository."); process.exit(2); }
const read = (f: string) => JSON.parse(readFileSync(f, "utf8")), data = join(root, "src/frontend/data");
const x: PeopleIndex = read(join(root, "dist/people-index.json"));
const names: [string, string, string][] = process.argv[3] ? Object.entries(read(process.argv[3]) as Record<string, string[]>).map(([k, v]) => [k, v[0], v[1] || ""]) : [];
for (const v of Object.values(read(join(data, "lineage.json")).species) as any[]) for (const [n, by] of [...(v.in || []), ...(v.out || [])]) names.push(["", n, by]);

type Row = { n: number; from: number; to: number; eg: string; close: boolean };
const count = (m: Map<string, Row>, who: string, year: number, eg: string, close = false) => {
  const r = m.get(who) || { n: 0, from: 9999, to: 0, eg, close };
  r.n++; if (year) { r.from = Math.min(r.from, year); r.to = Math.max(r.to, year); }
  m.set(who, r);
};
const surnames = new Set(x.authors.flatMap((a) => a[1].flatMap((s) => s.split(" & "))));
const authors = new Map<string, Row>(), labels = new Map<string, Row>();
let linked = 0;
for (const [key, name, by] of names) {
  const found = inAuthority(by, x, key, name), year = Number(/\b(1[789]|20)\d\d\b/.exec(by)?.[0] || 0);
  if (found.length) linked++;
  let at = 0;
  for (const part of by.split(/([,，;&()[\]]|\sin\s|\sand\s|\set\s)/)) {
    const from = at, who = part.trim();
    at += part.length;
    if (/^\sin\s$/.test(part)) break;
    if (/^\p{Lu}[\p{L}. '’-]+$/u.test(who) && !found.some(([a, b]) => a < from + part.length && b > from)) count(authors, who, year, `${name} ${by}`, surnames.has(who.replace(/^(?:\p{Lu}\.\s?)+/u, "")));
  }
}
for (const t of Object.values(read(join(data, "first-specimens.json")).species) as any[]) {
  if (!t.w || !["person", "several"].includes(senderKind(t.w))) continue;
  const found = onLabel(t.w, x, { museum: t.m, country: t.land, year: t.y });
  let at = 0;
  for (const part of t.w.split(/([|;&])/)) {
    const from = at;
    at += part.length;
    if (part.trim().length > 2 && !found.some(([a, b]) => a < from + part.length && b > from)) count(labels, `${part.trim()}\t${t.m || ""}`, t.y || 0, "");
  }
}
const cell = (s: any) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
const save = (file: string, head: string[], rows: any[][]) => writeFileSync(join(out, file), [head, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n");
const top = (m: Map<string, Row>) => [...m].filter(([, r]) => r.n > 1).sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]));
mkdirSync(out, { recursive: true });
save("authors.csv", ["author", "names", "first year", "last year", "surname of somebody with a page", "example"], top(authors).map(([w, r]) => [w, r.n, r.from === 9999 ? "" : r.from, r.to || "", r.close ? "yes" : "", r.eg]));
save("labels.csv", ["label", "museum", "type specimens", "first year", "last year"], top(labels).map(([w, r]) => [...w.split("\t"), r.n, r.from === 9999 ? "" : r.from, r.to || ""]));
console.log(`${names.length} names, ${linked} with a link; ${authors.size} authors and ${labels.size} labels without one, those seen more than once are in ${out}`);
