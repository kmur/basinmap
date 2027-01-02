// Stage 15 part 2: downstream basins at risk. For a selected species, follow the river network
// downstream from the basins where it is recorded as introduced (or, on request, from every basin
// with records) and list the connected basins that have no record of it yet.
// A network fact, not a prediction: upstream spread and moves between river systems by people
// are not modelled. Pure helpers (unit-tested in tests/risk.test.mts).
import { counted } from "./count.ts"; // 2027-01-02


export interface RiskBasin {
  id: string;
  steps: number; // basins downstream from the nearest source
  from: string; // that source basin
}

export interface RiskResult {
  sources: string[];
  atRisk: RiskBasin[]; // connected downstream, no record yet; nearest first
  recordedDownstream: string[]; // downstream basins that already have records
  outlets: number; // distinct outlets reached
}

/** Walk downstream from every source; keep the shortest distance to each basin reached. */
export function downstreamAtRisk(net: any, recorded: Set<string>, sources: string[], maxSteps = 2000): RiskResult {
  const best: Map<string, RiskBasin> = new Map();
  const outlets: Set<string> = new Set();
  const srcSet = new Set(sources);
  for (const src of sources) {
    let cur = src;
    let steps = 0;
    const seen: Set<string> = new Set();
    while (steps < maxSteps) {
      const b: any = net.byId.get(cur);
      if (!b || seen.has(cur)) break;
      seen.add(cur);
      if (!b.down || b.down === "0" || !net.byId.has(b.down)) {
        outlets.add(cur);
        break;
      }
      cur = b.down;
      steps += 1;
      if (srcSet.has(cur)) break; // another source carries on from here
      const prev = best.get(cur);
      if (!prev || steps < prev.steps) best.set(cur, { id: cur, steps, from: src });
    }
  }
  const atRisk: RiskBasin[] = [];
  const recordedDownstream: string[] = [];
  best.forEach((r) => {
    if (recorded.has(r.id)) recordedDownstream.push(r.id);
    else atRisk.push(r);
  });
  atRisk.sort((a, b) => a.steps - b.steps || a.id.localeCompare(b.id));
  return { sources: [...srcSet].filter((s) => net.byId.has(s)), atRisk, recordedDownstream, outlets: outlets.size };
}

export const RISK_COLORS = ["#7f0000", "#b30000", "#d7301f", "#ef6548", "#fc8d59", "#fdbb84"];
export const RISK_RECORDED = "#969696";
export const RISK_SOURCE = "#111827";

export function riskColor(steps: number): string {
  return RISK_COLORS[Math.min(RISK_COLORS.length - 1, Math.floor(Math.log2(Math.max(1, steps))))];
}

/** fill-color and the ids it covers, for the map overlay. */
export interface RiskLayer {
  ids: string[];
  color: any;
}

export function riskLayer(res: RiskResult): RiskLayer {
  const pairs: any[] = [];
  const ids: string[] = [];
  for (const s of res.sources) { pairs.push(s, RISK_SOURCE); ids.push(s); }
  for (const id of res.recordedDownstream) { pairs.push(id, RISK_RECORDED); ids.push(id); }
  for (const r of res.atRisk) { pairs.push(r.id, riskColor(r.steps)); ids.push(r.id); }
  if (!pairs.length) return { ids: [], color: "rgba(0,0,0,0)" };
  return { ids, color: ["match", ["to-string", ["get", "hybas_id"]], ...pairs, "rgba(0,0,0,0)"] };
}

export function riskSummary(res: RiskResult, basis: string): string {
  const from = basis === "all" ? "every basin with records" : "the basins with records stated as introduced";
  if (!res.sources.length) return basis === "all" ? "No recorded basins found in the river network." : "No basins with records stated as introduced. Try starting from every basin with records.";
  const n = res.atRisk.length;
  return `From ${res.sources.length.toLocaleString("en-US")} source basin${res.sources.length === 1 ? "" : "s"} (${from}): ` +
    `${n.toLocaleString("en-US")} basin${n === 1 ? "" : "s"} downstream have no record yet` +
    (res.recordedDownstream.length ? `; ${res.recordedDownstream.length.toLocaleString("en-US")} downstream already have records` : "") + ".";
}

export const RISK_ABOUT =
  "Connected downstream, not yet recorded: basins the water from the source basins flows through. It is a network fact, not a prediction. Upstream spread, moves between river systems by people, and basins nobody has surveyed are not taken into account.";

// --- 2026-12-24: the dams on the way (dams.json, data-pipeline/dams.py: level 6 basins only) ---

export interface RiskDam {
  name: string; // of the dam or its reservoir; often empty in the source
  lon: number;
  lat: number;
  basin: string;
  steps: number; // of its basin from the nearest source
  beyond: number; // basins without a record further down the same river
}

export interface RiskDams {
  before: Map<string, number>; // basin downstream -> the fewest dams on the way there from any source
  dams: RiskDam[]; // nearest first
  behind: number; // basins without a record that have at least one such dam on the way
}

/** Dams between the sources and the basins below them. A dam in a source's own basin is not counted (the records may lie
 * on either side of it), and one in the basin arrived at is counted only for the basins after it. */
export function damsOnTheWay(net: any, res: RiskResult, basins: Record<string, any[]>): RiskDams {
  const sources = new Set(res.sources);
  const steps = new Map(res.atRisk.map((r) => [r.id, r.steps]));
  const before: Map<string, number> = new Map();
  const reached: Map<string, number> = new Map();
  for (const src of res.sources) {
    let count = 0;
    let cur = String((net.byId.get(src) || {}).down || "");
    const seen: Set<string> = new Set([src]);
    for (let n = 1; net.byId.has(cur) && !seen.has(cur) && !sources.has(cur); n += 1) {
      seen.add(cur);
      before.set(cur, Math.min(count, before.get(cur) ?? Infinity));
      reached.set(cur, Math.min(n, reached.get(cur) ?? Infinity));
      count += (basins[cur] || []).length;
      cur = net.byId.get(cur).down;
    }
  }
  const dams: RiskDam[] = [];
  reached.forEach((n, basin) => {
    const here = basins[basin] || [];
    if (!here.length) return;
    let beyond = 0;
    const seen: Set<string> = new Set([basin]);
    for (let cur = net.byId.get(basin).down; reached.has(cur) && !seen.has(cur); cur = net.byId.get(cur).down) {
      seen.add(cur);
      if (steps.has(cur)) beyond += 1;
    }
    for (const d of here) dams.push({ name: String(d[0] || ""), lon: Number(d[1]), lat: Number(d[2]), basin, steps: n, beyond });
  });
  dams.sort((a, b) => a.steps - b.steps || b.beyond - a.beyond); // a basin's own order, upstream first, stays
  return { before, dams, behind: res.atRisk.filter((r) => (before.get(r.id) || 0) > 0).length };
}

export function damsSummary(res: RiskResult, d: RiskDams): string {
  if (!res.atRisk.length) return "";
  if (!d.dams.length) return "No dam in our list stands on the way.";
  const n = d.behind;
  return `${d.dams.length.toLocaleString("en-US")} dam${d.dams.length === 1 ? " stands" : "s stand"} on these rivers. ` +
    (n ? `${n.toLocaleString("en-US")} of the ${counted(res.atRisk.length, "basin")} without a record ${n === 1 ? "lies" : "lie"} beyond at least one.`
      : "None stands before a basin without a record.");
}

export const DAMS_ABOUT =
  "A dam does not make the river below it safe. It can slow or stop some animals, but many pass downstream over or through it, and reservoirs help newcomers to settle (Johnson, Olden and Vander Zanden 2008). Counted are the dams on a basin's main river in the Global Dam Watch list. It holds most large dams and some locks and low weirs, but many small ones, and a few large ones, are missing. A dam in a source basin itself is not counted.";
export const DAMS_CREDIT = "Dams: Global Dam Watch v1.0 (Lehner et al. 2024), CC BY 4.0";
export const DAM_COLOR = "#2563eb";

/** What a click on a dam's dot says. */
export function damPopupHtml(d: RiskDam, basin: string, esc: (s: any) => string): string {
  return `<strong>${esc(d.name || "Dam without a name in the list")}</strong><br><span class="muted">Dam or its reservoir, ${esc(basin)}</span>
    <p>${d.steps} basin${d.steps === 1 ? "" : "s"} downstream of the nearest source basin (black on the map). ${d.beyond ? `${d.beyond} basin${d.beyond === 1 ? "" : "s"} further down the river ${d.beyond === 1 ? "has" : "have"} no record yet.` : "Every basin further down the river has records already."}</p>
    <p class="muted">A dam can slow a fish, but many pass through or over it. ${esc(DAMS_CREDIT)}</p>`;
}

export function csvCell(v: any): string {
  const s = String(v === undefined || v === null ? "" : v);
  const q = String.fromCharCode(34);
  return s.includes(q) || s.includes(",") || s.includes("\n") ? q + s.split(q).join(q + q) + q : s;
}

export function riskCsv(res: RiskResult, net: any, label: string, dams: RiskDams | null = null): string {
  const head = ["species", "hybas_id", "steps_downstream", "from_source_basin", "upstream_area_km2", "lon", "lat", "status"];
  if (dams) head.push("dams_on_the_way");
  const lines = [head.join(",")];
  const row = (id: string, steps: any, from: string, status: string) => {
    const b: any = net.byId.get(id);
    const cells = [label, id, steps, from, b ? b.upArea : "", b ? b.lon : "", b ? b.lat : "", status];
    if (dams) cells.push(dams.before.get(id) ?? "");
    lines.push(cells.map(csvCell).join(","));
  };
  for (const r of res.atRisk) row(r.id, r.steps, r.from, "downstream, not yet recorded");
  for (const id of res.recordedDownstream) row(id, "", "", "downstream, already recorded");
  for (const id of res.sources) row(id, 0, id, "source");
  return lines.join("\n") + "\n";
}
