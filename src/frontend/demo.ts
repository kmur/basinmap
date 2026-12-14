// 2026-12-13: an autoplay demo for embeds and the site (demo=1, or demo=genus:Apistogramma / family:… / species:…).
// The map shows, step by step with a caption, what a visitor can do: colour the basins by climate, pick a group,
// zoom in to single records, open a basin's species list and change the background. Any click, scroll or key press
// by the viewer stops it. The steps and their captions are here (tested in tests/demo.test.mts); app.ts plays them.

export interface DemoTaxon { kind: string; label: string }

export interface DemoStep {
  id: "intro" | "climate" | "taxon" | "records" | "basin" | "background" | "end";
  caption: string;
  ms: number; // how long the step stays before the next one
}

const KINDS = ["genus", "family", "species"];

/** The demo a link asks for: null when none; a group when it names one (demo=genus:Apistogramma). */
export function parseDemo(search: string): { taxon: DemoTaxon | null } | null {
  const raw = new URLSearchParams(search || "").get("demo");
  if (raw === null) return null;
  const v = String(raw).trim();
  if (v === "0" || v === "off" || v === "false") return null; // the tour button switched off
  if (v === "" || v === "1" || v === "true") return { taxon: null };
  const at = v.indexOf(":");
  const kind = at > 0 ? v.slice(0, at).toLowerCase() : "";
  const label = at > 0 ? v.slice(at + 1).replace(/\s+/g, " ").trim().slice(0, 80) : "";
  return { taxon: KINDS.includes(kind) && /^[A-Za-z][A-Za-z .-]*$/.test(label) ? { kind, label } : null };
}

/** Whether an embed's owner switched the ▶ Tour button off (demo=0). */
export function demoButtonOff(search: string): boolean {
  const v = new URLSearchParams(search || "").get("demo");
  return v === "0" || v === "off" || v === "false";
}

/**
 * An address with its tour setting: "" (the button, the default: no parameter), "0" (no button), or "1" / "kind:name"
 * (plays by itself). Other parameters and the "#" part are untouched.
 */
export function withDemo(viewUrl: string, value: string): string {
  const hashAt = viewUrl.indexOf("#");
  const hash = hashAt >= 0 ? viewUrl.slice(hashAt) : "";
  const rest = hashAt >= 0 ? viewUrl.slice(0, hashAt) : viewUrl;
  const q = rest.indexOf("?");
  const base = q >= 0 ? rest.slice(0, q) : rest;
  const params = q >= 0 ? rest.slice(q + 1).split("&").filter((x) => x && x.split("=")[0] !== "demo") : [];
  if (value) params.push(`demo=${encodeURIComponent(value).replace(/%3A/gi, ":")}`);
  return `${base}${params.length ? `?${params.join("&")}` : ""}${hash}`;
}

/** The genus with most records among species rows (the demo's group when the link names none). */
export function busiestGenus(rows: any[]): string {
  const by = new Map<string, number>();
  for (const r of rows || []) {
    const g = String((r && (r.genus || String(r.name || "").split(" ")[0])) || "");
    if (g) by.set(g, (by.get(g) || 0) + Number(r.occurrence_count || 0));
  }
  let best = "";
  let n = -1;
  for (const [g, c] of by) if (c > n || (c === n && g < best)) { best = g; n = c; }
  return best;
}

export interface DemoOptions {
  mapTitle: string;
  climate: "monthly" | "annual" | "none"; // what the release can colour basins by
  taxonLabel: string; // "" when the map has no species list
  taxonKind: string;
  satellite: boolean;
}

/** The steps for a map, with captions; steps the map cannot show are left out. */
export function demoSteps(o: DemoOptions): DemoStep[] {
  const steps: DemoStep[] = [
    { id: "intro", caption: `Every dot is a GBIF record on the ${o.mapTitle} map; the lines are river basins.`, ms: 4500 },
  ];
  if (o.climate !== "none") {
    steps.push({ id: "climate", ms: 5500, caption: o.climate === "monthly"
      ? "Colour the river basins by climate: here January air temperature. The Layers button has rainfall, forest, elevation and more."
      : "Colour the river basins by climate: here the annual air temperature. The Layers button has rainfall, forest, elevation and more." });
  }
  if (o.taxonLabel) {
    const what = o.taxonKind === "species" ? o.taxonLabel : `${o.taxonLabel} (${o.taxonKind})`;
    steps.push({ id: "taxon", ms: 6000, caption: `Pick a species, genus or family: ${what}. The key names each colour; click one to show it alone.` });
    steps.push({ id: "records", ms: 7000, caption: "Zoom in to see single records, and click one for who recorded it, when, and its GBIF page." });
  } else {
    steps.push({ id: "records", ms: 7000, caption: "Zoom in to see single records, and click one for who recorded it, when, and its GBIF page." });
  }
  steps.push({ id: "basin", ms: 7000, caption: "Click a river basin for its species list, climate and a printable report." });
  if (o.satellite) steps.push({ id: "background", ms: 4500, caption: "Change the background: satellite, streets, terrain or none." });
  steps.push({ id: "end", ms: 0, caption: "Your turn: zoom, click dots and basins, and try the Layers button." });
  return steps;
}
