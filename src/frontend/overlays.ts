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

/** Pairs worth seeing together: the map, the maps laid over it, the view, and what to look for. */
export const OVERLAY_EXAMPLES: { href: string; maps: string[]; name: string; why: string }[] = [
  { name: "Mussels and the fishes that carry them", maps: ["unionida", "centrarchidae", "percidae"], href: "?dataset=unionida&ov=centrarchidae,percidae&v=-87.0,35.6,8.6",
    why: "Young mussels ride on a fish's gills. In the Tennessee and Cumberland rivers many need a sunfish, a bass or a darter." },
  { name: "Northern snakehead among native sunfishes", maps: ["gouramis-snakeheads", "centrarchidae"], href: "?dataset=gouramis-snakeheads&taxon=species:Channa%20argus&ov=centrarchidae&v=-77.2,38.8,6.6",
    why: "The introduced hunter and the sunfishes it shares the Potomac with." },
  { name: "Lampreys and trout of the Great Lakes", maps: ["petromyzontiformes", "salmonidae"], href: "?dataset=petromyzontiformes&ov=salmonidae&v=-84.5,44.8,5",
    why: "Sea lampreys came up the canals and feed on lake trout and whitefishes." },
  // source: National Park Service, https://www.nps.gov/articles/000/smallmouth-bass-threat.htm (read 2026-12-24)
  { name: "Smallmouth bass and the dams of the Colorado River", maps: ["centrarchidae"], href: "?dataset=centrarchidae&taxon=species:Micropterus%20dolomieu&rk=intro&v=-111,37.8,4.8",
    why: "A sport fish brought to the West. When Lake Powell ran low, bass could pass through Glen Canyon Dam, towards the threatened humpback chub (National Park Service). Black and grey basins have records of the bass, red to orange ones lie downstream and have none here yet. Blue dots are dams." },
];

/** The example an address opens (its map and the maps over it), for its caption. */
export function overlayExampleOf(search: string): (typeof OVERLAY_EXAMPLES)[number] | undefined {
  const p = new URLSearchParams(search);
  return OVERLAY_EXAMPLES.find((x) => { const q = new URLSearchParams(x.href); return q.get("dataset") === p.get("dataset") && q.get("ov") === p.get("ov") && q.get("rk") === p.get("rk") && (Boolean(q.get("ov")) || q.get("taxon") === p.get("taxon")); });
}

/** The examples whose maps this site has, as links. */
export function overlayExamplesHtml(have: string[], escape: (s: any) => string): string {
  const list = OVERLAY_EXAMPLES.filter((x) => x.maps.every((m) => have.includes(m)));
  return list.length ? `<p class="muted-note">Rings of a second colour over this map. Ready-made examples, the last with dams:</p><ul class="overlay-examples">${list.map((x) => `<li><a href="${escape(x.href)}">${escape(x.name)}</a> <span class="muted-note">${escape(x.why)}</span></li>`).join("")}</ul>` : "";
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
