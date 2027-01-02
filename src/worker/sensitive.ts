// Stage 18 part 2: the server decides which submitted species are sensitive, from the live releases'
// own sensitive.json files (IUCN CR/EN/VU, CITES-listed, trade-targeted), never from the browser alone.
// A submitter can still ask for generalisation and a threatened IUCN category still counts: the list
// only ever adds protection. Public GBIF records are not affected (they stay mapped).

const CACHE_MS = 10 * 60 * 1000;
const SENSITIVE_IUCN = new Set(["EW", "CR", "EN", "VU"]);

/** Species whose authors keep the exact site back: `withheld` in data-pipeline/sensitive_taxa.json (tests/sensitive.test.mts holds the
 *  two together). They count although no map has them yet, and their public position is far coarser: about a province. */
export const WITHHELD = ["betta mulyadii", "betta iaspis"];
/** 2027-01-02: extinct in the wild, missing in the lists of releases built before (src/frontend/sensitive.ts holds the same names, by key). */
export const EXTINCT_IN_WILD = ["esmaeilius persicus", "cyprinodon alvarezi", "cyprinodon longidorsalis", "cyprinodon veronicae", "allotoca goslinei", "skiffia francesae", "xiphophorus couchianus", "xiphophorus meyeri", "acipenser dabryanus", "notropis amecae", "scardinius racovitzai", "oncorhynchus kawamurae"];
const SITE_WITHHELD = "site withheld by its authors";

/** Genus and epithet, lower case: the key names are matched on (authorship and subspecies ignored). */
export function binomial(name: unknown): string {
  return String(name ?? "").trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase();
}

let cache: { at: number; names: Map<string, string> } | null = null;

/** For tests: forget the cached list. */
export function resetSensitiveCache(): void {
  cache = null;
}

async function readJson(bucket: R2Bucket, key: string): Promise<any> {
  try {
    const obj = await bucket.get(key.replace(/^\/+/, ""));
    return obj ? JSON.parse(await obj.text()) : null;
  } catch (_err) {
    return null;
  }
}

/**
 * Binomial -> reasons ("IUCN EN, CITES II") across every map in the catalog (releases/datasets.json,
 * else the main map's manifest). Cached for ten minutes; an unreadable file just adds nothing.
 */
export async function sensitiveSpeciesNames(bucket: R2Bucket | undefined, now = Date.now()): Promise<Map<string, string>> {
  if (cache && now - cache.at < CACHE_MS) return cache.names;
  const names = new Map<string, string>([...WITHHELD.map((n) => [n, SITE_WITHHELD] as [string, string]), ...EXTINCT_IN_WILD.map((n) => [n, "IUCN EW"] as [string, string])]);
  if (bucket) {
    const catalog = await readJson(bucket, "releases/datasets.json");
    const manifestKeys: string[] = [];
    for (const d of (catalog && Array.isArray(catalog.datasets) ? catalog.datasets : [])) {
      if (d && typeof d.manifest_path === "string" && /^\/?releases\/[A-Za-z0-9/_.-]+\.json$/.test(d.manifest_path)) manifestKeys.push(d.manifest_path);
    }
    if (!manifestKeys.length) manifestKeys.push("releases/manifest.json");
    for (const mk of manifestKeys) {
      const manifest = await readJson(bucket, mk);
      const path = manifest && manifest.layers && manifest.layers.sensitive ? manifest.layers.sensitive.path : null;
      if (typeof path !== "string" || !/^\/?releases\/[A-Za-z0-9/_.-]+\.json$/.test(path)) continue;
      const doc = await readJson(bucket, path);
      for (const v of Object.values((doc && doc.species) || {}) as any[]) {
        const key = binomial(v && v.name);
        if (key.includes(" ") && !names.has(key)) names.set(key, Array.isArray(v.reasons) ? v.reasons.join(", ") : "sensitive");
      }
    }
  }
  cache = { at: now, names };
  return names;
}

export interface Generalised {
  isSensitive: number;
  publicLat: number;
  publicLon: number;
  publicUncertaintyM: number;
  informationWithheld: string | null;
}

/** The public position of a record: exact, or the 0.1° grid (about 11 km) for sensitive species, or 1° where the site is withheld. */
export function generalise(lat: number, lon: number, uncertaintyM: number | null | undefined, sensitiveReason: string | null): Generalised {
  if (sensitiveReason === SITE_WITHHELD) {
    return {
      isSensitive: 1, publicLat: Math.round(lat), publicLon: Math.round(lon), publicUncertaintyM: Math.max(Number(uncertaintyM || 0), 100000),
      informationWithheld: "Coordinates generalized to a 1 degree grid (about 110 km) because the authors of the species withhold its exact site. Exact coordinates and locality retained privately for authorized reviewers.",
    };
  }
  if (sensitiveReason !== null) {
    return {
      isSensitive: 1,
      publicLat: Math.round(lat * 10) / 10,
      publicLon: Math.round(lon * 10) / 10,
      publicUncertaintyM: Math.max(Number(uncertaintyM || 0), 10000),
      informationWithheld:
        `Coordinates generalized to a 0.1 degree grid (about 11 km, the scale of a small river basin) because the species is sensitive` +
        `${sensitiveReason ? ` (${sensitiveReason})` : ""}. Exact coordinates and locality retained privately for authorized reviewers.`,
    };
  }
  return { isSensitive: 0, publicLat: lat, publicLon: lon, publicUncertaintyM: Number(uncertaintyM || 30), informationWithheld: null };
}

/** Why a submission is sensitive ("" when the submitter asked), or null when it is not. */
export function sensitiveReason(scientificName: unknown, iucnCategory: unknown, submitterAsked: boolean, names: Map<string, string>): string | null {
  const listed = names.get(binomial(scientificName));
  if (listed) return listed;
  const cat = String(iucnCategory ?? "").toUpperCase();
  if (SENSITIVE_IUCN.has(cat)) return `IUCN ${cat}`;
  if (submitterAsked) return "";
  return null;
}

/**
 * A stored record's public position for the overlay and exports. Records saved before their species was
 * listed as sensitive are generalised here too, so a new listing protects old records at once.
 */
export function publicPosition(row: Record<string, unknown>, names: Map<string, string>): Generalised {
  if (Number(row.is_sensitive_species) === 1) {
    return {
      isSensitive: 1, publicLat: Number(row.public_latitude), publicLon: Number(row.public_longitude),
      publicUncertaintyM: Number(row.public_coordinate_uncertainty_m), informationWithheld: (row.information_withheld as string) ?? null,
    };
  }
  const listed = names.get(binomial(row.scientific_name));
  if (listed) return generalise(Number(row.public_latitude), Number(row.public_longitude), Number(row.public_coordinate_uncertainty_m), listed);
  return {
    isSensitive: 0, publicLat: Number(row.public_latitude), publicLon: Number(row.public_longitude),
    publicUncertaintyM: Number(row.public_coordinate_uncertainty_m), informationWithheld: (row.information_withheld as string) ?? null,
  };
}
