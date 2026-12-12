// 2026-12-12: other maps' records on top of the current map ("Also show records from"). The current map keeps
// its basins, species list and reports; each overlaid map adds only its record dots, in its own colour. Pure
// helpers, unit-tested in tests/overlays.test.mts; app.ts adds the layers.

export const MAX_OVERLAYS = 4;

// Overlaid maps are drawn as rings (white centre, coloured edge), so they stay apart from the main map's filled
// dots whatever colours those use; no orange, which marks approved site observations.
export const OVERLAY_COLOURS = ["#7c3aed", "#0f766e", "#be185d", "#1d4ed8"];

/** A small ring like the map's, for the tick box and the popup. */
export function overlaySwatch(colour: string, escape: (s: any) => string): string {
  return `<span class="overlay-ring" style="border-color:${escape(colour)}"></span>`;
}

const ID = /^[a-z0-9][a-z0-9_-]{0,47}$/i;

/** Map ids from a link ("cichlidae,dendrobatidae"): valid, no repeats, not the current map, at most MAX_OVERLAYS. */
export function parseOverlayIds(text: any, current: string): string[] {
  const out: string[] = [];
  for (const raw of String(text || "").split(",")) {
    const id = raw.trim();
    if (!ID.test(id) || id === current || out.includes(id)) continue;
    out.push(id);
    if (out.length >= MAX_OVERLAYS) break;
  }
  return out;
}

/** The colour of the n-th overlaid map (in the order they were ticked). */
export function overlayColour(index: number): string {
  return OVERLAY_COLOURS[((index % OVERLAY_COLOURS.length) + OVERLAY_COLOURS.length) % OVERLAY_COLOURS.length];
}

/** Records behind a set of rendered dots: each dot carries `count` (records at that pixel or in that cell). */
export function recordsInView(features: any[]): number {
  let n = 0;
  for (const f of features || []) if (f) n += Number((f.properties && f.properties.count) || 1);
  return n;
}

/** The export credit line for an overlaid map. */
export function overlayCredit(title: string, doi: string): string {
  return `Also shown: ${title}, GBIF.org occurrence download doi:${doi || "?"}`;
}

/** Popup HTML for one overlaid record (escape is app.ts's HTML escaper). */
export function overlayPopupHtml(props: any, map: { id: string; title: string; colour: string }, escape: (s: any) => string): string {
  const p = props || {};
  const name = p.scientificName ? `<em>${escape(p.scientificName)}</em>` : "Record";
  const when = p.eventDate || (p.year ? String(p.year) : "");
  const many = Number(p.count || 1) > 1 ? ` <span class="muted">(${escape(p.count)} records at this spot)</span>` : "";
  const gbif = p.gbifID ? `<a href="https://www.gbif.org/occurrence/${encodeURIComponent(String(p.gbifID))}" target="_blank" rel="noopener noreferrer">GBIF record</a>` : "";
  const open = `<a href="?dataset=${encodeURIComponent(map.id)}">Open the ${escape(map.title)} map</a>`;
  return `<div class="overlay-popup"><div>${overlaySwatch(map.colour, escape)}
    <strong>${escape(map.title)}</strong></div><div>${name}${many}</div>
    ${when ? `<div class="muted">${escape(when)}${p.basisOfRecord ? ` · ${escape(String(p.basisOfRecord).toLowerCase().replace(/_/g, " "))}` : ""}</div>` : ""}
    <div>${[gbif, open].filter(Boolean).join(" · ")}</div></div>`;
}
