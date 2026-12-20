// 2026-12-13: link previews for shared views. Facebook, WhatsApp, Slack and others read a page's Open Graph tags
// without running its scripts, so every basinmap.org link used to show the same title and picture. For a home-page
// address that names a map, species, group or caption, the Worker rewrites those tags in index.html:
//   title       caption, else the species or group and the map, else the map
//   description what the view shows, with record and basin counts for a single species (species-maps.json)
//   image       the map's own picture, releases/previews/<id>.png (made by the "Make link preview pictures"
//               workflow, listed in releases/previews/index.json), else the site's default picture
// Small shared files are read from the public bucket and kept for five minutes per Worker instance.

export interface PreviewData {
  datasets: any | null; // releases/datasets.json
  speciesMaps: any | null; // releases/species-maps.json, only read when the address names species
  previews: any | null; // releases/previews/index.json
}

export interface PreviewMeta {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  url: string;
}

const SITE_IMAGE = "https://basinmap.org/og-image.jpg";
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const KEY = /^[A-Za-z0-9]{1,24}$/;
const PARAMS = ["dataset", "species", "taxon", "caption", "report"];

/** Whether an address is worth its own preview (it names a map, species, group, caption or report). */
export function wantsPreview(search: URLSearchParams): boolean {
  return PARAMS.some((k) => search.has(k));
}

function clean(s: unknown, max = 120): string {
  const t = String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function n(x: number): string {
  return Number(x || 0).toLocaleString("en-US");
}

function mapTitle(datasets: any, id: string): string {
  const list = datasets && Array.isArray(datasets.datasets) ? datasets.datasets : [];
  const d = list.find((x: any) => x && x.id === id);
  return clean(d && d.title ? d.title : id === "default" ? "Killifish (Cyprinodontiformes): worldwide" : id, 80);
}

function mapIds(datasets: any): string[] {
  const list = datasets && Array.isArray(datasets.datasets) ? datasets.datasets : [];
  return list.map((x: any) => String(x && x.id || "")).filter((x: string) => ID.test(x));
}

/** The map a species is best shown on: the live map with most of its records (species-maps.json). */
function bestMapFor(speciesMaps: any, key: string, live: string[]): { id: string; records: number; basins: number } | null {
  const e = speciesMaps && speciesMaps.species ? speciesMaps.species[key] : null;
  const maps = speciesMaps && Array.isArray(speciesMaps.maps) ? speciesMaps.maps : [];
  if (!Array.isArray(e) || !Array.isArray(e[1])) return null;
  for (const pair of e[1]) {
    const m = Array.isArray(pair) ? maps[Number(pair[0])] : null;
    const id = m ? String(m.id || "") : "";
    if (id && (!live.length || live.includes(id))) return { id, records: Number(pair[1]) || 0, basins: Number(pair[2]) || 0 };
  }
  return null;
}

/** The preview for an address, or null when the site's own tags should stay. */
export function previewMeta(search: URLSearchParams, origin: string, data: PreviewData, dataUrl: string): PreviewMeta | null {
  if (!wantsPreview(search)) return null;
  const live = mapIds(data.datasets);
  let id = ID.test(search.get("dataset") || "") ? String(search.get("dataset")) : "";
  const keys = String(search.get("species") || "").split(",").map((k) => k.trim()).filter((k) => KEY.test(k));
  const caption = clean(search.get("caption"), 80);
  const taxon = String(search.get("taxon") || "");
  const tKind = taxon.includes(":") ? taxon.slice(0, taxon.indexOf(":")) : "";
  const tLabel = clean(taxon.includes(":") ? taxon.slice(taxon.indexOf(":") + 1) : "", 80);

  let what = "";
  let description = "";
  if (keys.length === 1) {
    const e = data.speciesMaps && data.speciesMaps.species ? data.speciesMaps.species[keys[0]] : null;
    const name = Array.isArray(e) ? clean(e[0], 80) : "";
    const best = bestMapFor(data.speciesMaps, keys[0], live);
    if (!id && best) id = best.id;
    if (name) {
      what = name;
      const on = best && (!search.get("dataset") || best.id === id) ? best : null;
      description = on
        ? `GBIF records of ${name} mapped by river basin: ${n(on.records)} record${on.records === 1 ? "" : "s"} in ${n(on.basins)} river basin${on.basins === 1 ? "" : "s"}, with its species page, photos and climate.`
        : `GBIF records of ${name} mapped by river basin, with its species page, photos and climate.`;
    }
  } else if (keys.length > 1) {
    what = `${n(keys.length)} species`;
    description = `A map of ${n(keys.length)} freshwater species from GBIF records, river basin by river basin.`;
  } else if (tLabel && ["genus", "family", "species", "subspecies", "synonym", "common"].includes(tKind)) {
    what = tKind === "genus" || tKind === "family" ? `${tLabel} (${tKind})` : tLabel;
    description = `GBIF records of ${what} mapped by river basin, with species lists for every basin.`;
  }
  if (!id) id = "default";
  const map = mapTitle(data.datasets, id);
  const title = caption ? `${caption} · basinmap.org` : what ? `${what}: ${map} on basinmap.org` : `${map} on basinmap.org`;
  if (!description) description = `${map}: GBIF records mapped river basin by river basin, with species lists, reports and embeddable maps.`;
  if (caption && what) description = `${what}. ${description}`;

  const pv = data.previews && data.previews.maps ? data.previews.maps[id] : null;
  const base = String(dataUrl || "").replace(/\/+$/, "");
  const image = pv && base ? `${base}/releases/previews/${id}.png${pv.updated ? `?v=${encodeURIComponent(String(pv.updated))}` : ""}` : SITE_IMAGE;
  const url = new URL("/", origin);
  for (const [k, v] of search) if (k !== "embed" && k !== "tour") url.searchParams.append(k, v);
  return {
    title: clean(title, 140),
    description: clean(description, 300),
    image,
    imageAlt: pv ? `Map of ${map} records on basinmap.org` : "basinmap.org map of freshwater species records",
    url: url.toString(),
  };
}

function attr(s: string): string {
  return s.split("&").join("&amp;").split('"').join("&quot;").split("<").join("&lt;").split(">").join("&gt;");
}

/** index.html with its title, description and Open Graph / Twitter tags set from a preview. */
export function applyMeta(html: string, m: PreviewMeta): string {
  const set = (re: RegExp, tag: string) => (re.test(html) ? (html = html.replace(re, tag)) : (html = html.replace("</head>", `    ${tag}\n  </head>`)));
  set(/<title>[^<]*<\/title>/, `<title>${attr(m.title)}</title>`);
  set(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${attr(m.description)}" />`);
  set(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${attr(m.title)}" />`);
  set(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${attr(m.description)}" />`);
  set(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${attr(m.url)}" />`);
  set(/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${attr(m.image)}" />`);
  set(/<meta property="og:image:alt" content="[^"]*" \/>/, `<meta property="og:image:alt" content="${attr(m.imageAlt)}" />`);
  set(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${attr(m.title)}" />`);
  return html;
}

// ---------------------------------------------------------------- the Worker side

const cache = new Map<string, { at: number; value: any }>();
const TTL_MS = 5 * 60 * 1000;

export async function bucketJson(bucket: any, key: string): Promise<any> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  let value: any = null;
  try {
    const o = bucket ? await bucket.get(key) : null;
    value = o ? JSON.parse(await o.text()) : null;
  } catch (_err) {
    value = null;
  }
  cache.set(key, { at: Date.now(), value });
  return value;
}

export function resetPreviewCache(): void {
  cache.clear();
}

/**
 * The home page with this address's own preview tags; the plain page when the address needs none or anything
 * goes wrong (a preview must never stop the site from loading).
 */
export async function homeWithPreview(request: Request, env: any): Promise<Response> {
  const page = await env.ASSETS.fetch(request);
  try {
    const url = new URL(request.url);
    if (request.method !== "GET" || !wantsPreview(url.searchParams)) return page;
    const type = page.headers.get("content-type") || "";
    if (!page.ok || !type.includes("text/html")) return page;
    const needsSpecies = url.searchParams.has("species");
    const [datasets, previews, speciesMaps] = await Promise.all([
      bucketJson(env.PUBLIC_BUCKET, "releases/datasets.json"),
      bucketJson(env.PUBLIC_BUCKET, "releases/previews/index.json"),
      needsSpecies ? bucketJson(env.PUBLIC_BUCKET, "releases/species-maps.json") : Promise.resolve(null),
    ]);
    const dataUrl = env.PUBLIC_DATA_URL || `${url.origin}/api/r2`;
    const meta = previewMeta(url.searchParams, url.origin, { datasets, speciesMaps, previews }, dataUrl);
    if (!meta) return page;
    const headers = new Headers(page.headers);
    headers.delete("content-length");
    headers.delete("etag");
    headers.set("cache-control", "public, max-age=300");
    return new Response(applyMeta(await page.text(), meta), { status: page.status, headers });
  } catch (_err) {
    return page;
  }
}
