// Stage 12c: hillshade, elevation colours, 3D terrain, dated satellite imagery and layer opacity.
// Pure helpers (no DOM, no window access at import) so they can be unit-tested; app.ts does the wiring.
//
// Sources (open data, no keys):
// - Terrain Tiles on AWS (Terrarium PNG encoding; Mapzen/Tilezen with USGS 3DEP, SRTM, GMTED2010, ETOPO1 and others)
// - NASA EOSDIS GIBS, Terra MODIS Corrected Reflectance true colour (about 250 m pixels, daily)

export const TERRAIN_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
export const TERRAIN_MAXZOOM = 15;
export const TERRAIN_ATTRIBUTION =
  'Elevation: <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles on AWS</a> (Mapzen/Tilezen; USGS, SRTM, GMTED2010 and others)';
export const TERRAIN_CREDIT = "Elevation: Terrain Tiles on AWS (USGS, SRTM, GMTED2010 and others)";

export const GIBS_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";
export const GIBS_MATRIX = "GoogleMapsCompatible_Level9";
export const GIBS_MAXZOOM = 9;
export const GIBS_FIRST_DATE = "2000-02-24";
export const GIBS_ATTRIBUTION =
  'Imagery: <a href="https://www.earthdata.nasa.gov/data/tools/gibs">NASA EOSDIS GIBS</a>, Terra MODIS Corrected Reflectance';
export const GIBS_CREDIT = "Imagery: NASA EOSDIS GIBS, Terra MODIS Corrected Reflectance";

/** Height in metres from a Terrarium-encoded pixel. */
export function decodeTerrarium(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}

/** Elevation colours (metres, RGB), blended between stops; below 0 m stays uncoloured. */
export const ELEVATION_RAMP: number[][] = [
  [0, 76, 138, 91], [200, 152, 182, 111], [500, 220, 211, 139], [1000, 230, 181, 101],
  [2000, 201, 133, 90], [3000, 162, 112, 95], [4000, 184, 164, 156], [5000, 244, 241, 238],
];

export function elevationColour(m: number): number[] | null {
  if (!Number.isFinite(m) || m < 0) return null;
  const last = ELEVATION_RAMP[ELEVATION_RAMP.length - 1];
  if (m >= last[0]) return [last[1], last[2], last[3]];
  for (let i = 1; i < ELEVATION_RAMP.length; i++) {
    const hi = ELEVATION_RAMP[i];
    if (m <= hi[0]) {
      const lo = ELEVATION_RAMP[i - 1];
      const t = (m - lo[0]) / (hi[0] - lo[0]);
      return [1, 2, 3].map((k) => Math.round(lo[k] + (hi[k] - lo[k]) * t));
    }
  }
  return null;
}

/** Colour a decoded Terrarium tile in place (RGBA bytes); below sea level becomes transparent. */
export function colouriseTerrarium(px: Uint8ClampedArray): Uint8ClampedArray {
  for (let i = 0; i < px.length; i += 4) {
    const c = elevationColour(decodeTerrarium(px[i], px[i + 1], px[i + 2]));
    if (!c) {
      px[i + 3] = 0;
      continue;
    }
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
    px[i + 3] = 255;
  }
  return px;
}

/** Tile and pixel (256 px tiles, Web Mercator) for a coordinate at zoom ``z``. */
export function tilePixel(lng: number, lat: number, z: number): { x: number; y: number; px: number; py: number } {
  const n = Math.pow(2, z);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const xf = ((((lng + 180) / 360) % 1) + 1) % 1 * n;
  const rad = (clampedLat * Math.PI) / 180;
  const yf = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const x = Math.min(n - 1, Math.floor(xf));
  const y = Math.min(n - 1, Math.max(0, Math.floor(yf)));
  return { x, y, px: Math.min(255, Math.floor((xf - x) * 256)), py: Math.min(255, Math.max(0, Math.floor((yf - y) * 256))) };
}

export function terrainTileUrl(z: number, x: number, y: number): string {
  return TERRAIN_TILES.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
}

// ---------------------------------------------------------------------------------------------
// Satellite by date (NASA GIBS)
// ---------------------------------------------------------------------------------------------

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
}

/** A YYYY-MM-DD date within the imagery record (not in the future). */
export function validImageryDate(s: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || isoDate(d) !== s) return false;
  return s >= GIBS_FIRST_DATE && s <= today;
}

export function gibsTiles(date: string): string[] {
  return [`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${GIBS_LAYER}/default/${date}/${GIBS_MATRIX}/{z}/{y}/{x}.jpg`];
}

/** Dates to try, newest first, when looking for the latest published day (imagery lags by days). */
export function candidateDates(today: string, maxBack: number): string[] {
  const out: string[] = [];
  for (let i = 1; i <= maxBack; i++) out.push(addDays(today, -i));
  return out;
}

// ---------------------------------------------------------------------------------------------
// Layer opacity (0-1), remembered per viewer
// ---------------------------------------------------------------------------------------------

export const OPACITY_LAYERS: { key: string; label: string; def: number }[] = [
  { key: "basins", label: "Basin colouring", def: 0.65 }, // 2026-12-11: was 0.5; low values looked unshaded
  { key: "outlines", label: "Basin outlines", def: 1 },
  { key: "background", label: "Background map / imagery", def: 1 },
  { key: "hillshade", label: "Hillshade", def: 0.55 },
  { key: "elevation", label: "Elevation colours", def: 0.6 },
  { key: "records", label: "GBIF records", def: 1 },
  { key: "approved", label: "Approved local observations", def: 1 },
];

export function defaultOpacity(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of OPACITY_LAYERS) out[l.key] = l.def;
  return out;
}

/** Saved settings merged over the defaults; anything malformed is ignored. */
export function parseOpacity(raw: string | null): Record<string, number> {
  const out = defaultOpacity();
  if (!raw) return out;
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== "object") return out;
    for (const l of OPACITY_LAYERS) {
      const v = Number(obj[l.key]);
      if (obj[l.key] !== undefined && obj[l.key] !== null && Number.isFinite(v)) out[l.key] = Math.max(0, Math.min(1, v));
    }
  } catch (_err) {
    // keep defaults
  }
  return out;
}

/** Hillshade has no opacity property in MapLibre 4: fade its shadow and highlight colours instead. */
export function hillshadePaint(opacity: number): Record<string, any> {
  const a = Math.max(0, Math.min(1, opacity));
  return {
    "hillshade-exaggeration": 0.5,
    "hillshade-illumination-direction": 315,
    "hillshade-shadow-color": `rgba(40, 32, 20, ${(0.9 * a).toFixed(3)})`,
    "hillshade-highlight-color": `rgba(255, 255, 255, ${(0.55 * a).toFixed(3)})`,
    "hillshade-accent-color": `rgba(40, 32, 20, ${(0.5 * a).toFixed(3)})`,
  };
}

export const TERRAIN_EXAGGERATION = { min: 1, max: 3, step: 0.25, def: 1.5 };
