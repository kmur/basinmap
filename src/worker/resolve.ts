// 2026-12-19: GET /api/resolve?name=<scientific name> — a name as a club or a page writes it -> the BasinMap species
// it belongs to: key, accepted name (Catalogue of Life, as the maps use it), how the name matched, and the maps
// with records, with ready links. Read from releases/species-names.json and species-maps.json; open to any site
// (CORS *), so a club can match its own names without building a matcher. Species-level names only.

import { publicMaps } from "../frontend/publicmaps.ts";
import { bucketJson } from "./linkpreview.ts";

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_MATCHES = 8;

/** The maps' own name normalisation (frontend explore.ts normalizeAlias; data-pipeline species_maps.normalize_name). */
export function normalizeName(name: string): string {
  return String(name ?? "")
    .replace(/æ/g, "ae").replace(/Æ/g, "Ae").replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/×/g, "x")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

export interface ResolveTry { norm: string; rule: "exact" | "without author" | "species level" }

/**
 * The forms of a written name to look up, in order: as written (subgenus in parentheses, cf./aff. and question
 * marks left out), genus + epithet + subspecies epithet (an author after it left out), then genus + epithet
 * ("species level" when the third word was a subspecies epithet, "without author" when it was an author).
 */
export function nameTries(raw: string): ResolveTry[] {
  const cleaned = String(raw || "").slice(0, 200)
    .replace(/\([A-Z][a-z]+\)/g, " ")
    .replace(/\b(cf|aff)\.?(?=\s)/g, " ")
    .replace(/[?,;]/g, " ")
    .replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").filter(Boolean);
  const out: ResolveTry[] = [];
  const push = (ws: string[], rule: ResolveTry["rule"]) => {
    const norm = normalizeName(ws.join(" "));
    if (norm.includes(" ") && !out.some((t) => t.norm === norm)) out.push({ norm, rule });
  };
  if (words.length < 2) return out;
  push(words, "exact");
  const lowerWord = (w: string | undefined) => Boolean(w && /^[a-zà-ÿ][a-zà-ÿ-]+$/.test(w));
  if (words.length > 3 && lowerWord(words[2])) push(words.slice(0, 3), "without author");
  if (words.length > 2) push(words.slice(0, 2), lowerWord(words[2]) ? "species level" : "without author");
  return out;
}

export interface ResolvedMap { id: string; title: string; records: number }

export function resolveName(raw: string, namesDoc: any, mapsDoc: any, liveIds: string[], origin: string): any {
  const query = String(raw || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 200);
  const base = { query, source: "basinmap.org species-names.json and species-maps.json", taxonomy: "Catalogue of Life, as the basinmap.org maps use it" };
  const names = namesDoc && namesDoc.schema === "basinmap-species-names/1" && namesDoc.names && typeof namesDoc.names === "object" ? namesDoc.names : null;
  const species = mapsDoc && mapsDoc.species && typeof mapsDoc.species === "object" ? mapsDoc.species : null;
  const maps = mapsDoc && Array.isArray(mapsDoc.maps) ? mapsDoc.maps : [];
  if (!names || !species) return { ...base, status: "unavailable", matches: [] };
  const live = new Set(liveIds);
  for (const t of nameTries(query)) {
    const keys = Array.isArray(names[t.norm]) ? names[t.norm].map(String).slice(0, MAX_MATCHES) : [];
    if (!keys.length) continue;
    const matches = keys.map((key: string) => {
      const e = species[key];
      const accepted = Array.isArray(e) ? String(e[0] || "") : "";
      const family = Array.isArray(e) && e[2] && typeof e[2] === "object" && typeof e[2].family === "string" ? e[2].family : "";
      const onMaps: ResolvedMap[] = [];
      for (const pair of Array.isArray(e) && Array.isArray(e[1]) ? e[1] : []) {
        const m = Array.isArray(pair) ? maps[Number(pair[0])] : null;
        const id = m ? String(m.id || "") : "";
        if (!id || !ID.test(id) || (live.size && !live.has(id)) || onMaps.some((x) => x.id === id)) continue;
        onMaps.push({ id, title: String(m.title || id), records: Number(pair[1]) || 0 });
      }
      onMaps.sort((a, b) => b.records - a.records);
      const best = onMaps[0];
      const link = best && accepted ? `${origin}/?dataset=${encodeURIComponent(best.id)}&taxon=${encodeURIComponent(`species:${accepted}`)}` : "";
      return {
        key, accepted_name: accepted, ...(family ? { family } : {}),
        matched_as: normalizeName(accepted) === t.norm ? "accepted name" : "synonym",
        records: onMaps.reduce((n, m) => n + m.records, 0),
        maps: onMaps,
        map_url: link,
        embed_url: link ? `${link}&embed=1` : "",
      };
    });
    return { ...base, status: keys.length > 1 ? "several" : "found", match: t.rule, matched_name: t.norm, matches,
      ...(keys.length > 1 ? { note: "This name belongs to more than one species (for example a species split since): choose one." } : {}),
      ...(t.rule === "species level" ? { note: "No match for the subspecies; matched its species. The maps show species only." } : {}) };
  }
  return { ...base, status: "not_found", matches: [],
    note: nameTries(query).length ? "No species with records on basinmap.org has this name." : "Give a species name: genus and epithet." };
}

function json(body: unknown, status: number, cache = "public, max-age=3600"): Response {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": cache,
  } });
}

export async function resolveResponse(url: URL, env: any): Promise<Response> {
  const name = url.searchParams.get("name");
  if (!name || !name.trim() || name.length > 200) return json({ error: "Give ?name=<scientific name> (at most 200 characters)." }, 400, "no-store");
  const [namesDoc, mapsDoc, datasets] = await Promise.all([
    bucketJson(env.PUBLIC_BUCKET, "releases/species-names.json"),
    bucketJson(env.PUBLIC_BUCKET, "releases/species-maps.json"),
    bucketJson(env.PUBLIC_BUCKET, "releases/datasets.json"),
  ]);
  const live = datasets && Array.isArray(datasets.datasets) ? publicMaps(datasets).map((d: any) => String(d && d.id || "")).filter((x: string) => ID.test(x)) : [];
  const body = resolveName(name, namesDoc, mapsDoc, live, url.origin);
  return json(body, body.status === "unavailable" ? 503 : 200, body.status === "unavailable" ? "no-store" : "public, max-age=3600");
}
