// Stage 15 part 2: downstream basins at risk. For a selected species, follow the river network
// downstream from the basins where it is recorded as introduced (or, on request, from every basin
// with records) and list the connected basins that have no record of it yet.
// A network fact, not a prediction: upstream spread and moves between river systems by people
// are not modelled. Pure helpers (unit-tested in tests/risk.test.mts).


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

export function csvCell(v: any): string {
  const s = String(v === undefined || v === null ? "" : v);
  const q = String.fromCharCode(34);
  return s.includes(q) || s.includes(",") || s.includes("\n") ? q + s.split(q).join(q + q) + q : s;
}

export function riskCsv(res: RiskResult, net: any, label: string): string {
  const head = ["species", "hybas_id", "steps_downstream", "from_source_basin", "upstream_area_km2", "lon", "lat", "status"];
  const lines = [head.join(",")];
  const row = (id: string, steps: any, from: string, status: string) => {
    const b: any = net.byId.get(id);
    lines.push([label, id, steps, from, b ? b.upArea : "", b ? b.lon : "", b ? b.lat : "", status].map(csvCell).join(","));
  };
  for (const r of res.atRisk) row(r.id, r.steps, r.from, "downstream, not yet recorded");
  for (const id of res.recordedDownstream) row(id, "", "", "downstream, already recorded");
  for (const id of res.sources) row(id, 0, id, "source");
  return lines.join("\n") + "\n";
}
