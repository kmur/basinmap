// 2026-12-24: rivers a person follows. Kept in this browser only: no account, no e-mail address, nothing sent. At each
// visit the river's lists are read again and compared with what was there when the person last looked. Pure functions
// but for the two that touch localStorage; unit-tested in tests/riverlife.test.mts.
import { type LifeSpecies, type RiverLife } from "./riverlife.ts";

export interface FollowedRiver {
  id: string; // HYBAS_ID
  parent: string; // for a small basin, the level 6 basin around it
  name: string;
  since: string; // ISO date followed
  seen: { at: string; records: number; species: Record<string, [string, number, number]> }; // key: [name, records, last year]
}

export interface RiverNews {
  species: LifeSpecies[]; // recorded here for the first time
  more: { s: LifeSpecies; n: number }[]; // species with more records than before, most first
  records: number; // how many more records in all
  gone: number; // species no longer listed: a map was rebuilt or a record withdrawn
}

const KEY = "bm.rivers";
export const FOLLOW_MAX = 30;

export function snapshot(life: RiverLife, today: string): FollowedRiver["seen"] {
  const species: Record<string, [string, number, number]> = {};
  for (const s of life.species) species[s.key] = [s.name, s.count, s.last];
  return { at: today, records: life.records, species };
}

/** What a river has now that it had not when last looked at. */
export function newsFor(river: FollowedRiver, life: RiverLife): RiverNews {
  const had = river.seen.species;
  const names = new Set(Object.values(had).map((r) => r[0]));
  const known = (s: LifeSpecies) => Boolean(had[s.key]) || names.has(s.name) || s.joined.some((j) => had[j.key] || names.has(j.name));
  const now = new Set(life.species.flatMap((s) => [s.key, ...s.joined.map((j) => j.key)]));
  return {
    species: life.species.filter((s) => !known(s)),
    more: life.species.map((s) => ({ s, n: had[s.key] ? s.count - had[s.key][1] : 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n),
    records: Math.max(0, life.records - river.seen.records),
    gone: Object.keys(had).filter((k) => !now.has(k)).length,
  };
}

export function newsText(n: RiverNews): string {
  const parts = [n.species.length ? `${n.species.length} species new to this river` : "", n.records ? `${n.records.toLocaleString("en-US")} new record${n.records === 1 ? "" : "s"}` : ""].filter(Boolean);
  return parts.length ? parts.join(" and ") : "nothing new since you last looked";
}

export function parseFollowed(raw: string | null): FollowedRiver[] {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v.filter((r) => r && /^\d{10}$/.test(r.id) && typeof r.name === "string" && r.seen && typeof r.seen.species === "object").slice(0, FOLLOW_MAX) : [];
  } catch (_err) {
    return [];
  }
}

export function followedRivers(): FollowedRiver[] {
  try { return parseFollowed(window.localStorage.getItem(KEY)); } catch (_err) { return []; }
}

/** False when the browser keeps nothing (private mode, or full). */
export function saveFollowed(list: FollowedRiver[]): boolean {
  try { window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, FOLLOW_MAX))); return true; } catch (_err) { return false; }
}
