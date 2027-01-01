// 2026-12-26: an expedition on /collector?who=<id>: its stops in the order of their dates on a map, who took part, the species
// with types among its fishes, and what was written. The stops are the museum's own (data-pipeline/expeditions.py). No line is
// drawn between them: the parties travelled apart, and the records know places and dates, not ways.
// Unit-tested in tests/expedition.test.mts.

import { authorHtml } from "./people.ts";
import { thumb, type Drawing } from "./drawings.ts";

export interface Stop { n: string; p: string; xy?: [number, number]; d: string; how: "day" | "month" | "year" | ""; w: string[]; g: number[] }
export interface Trip { drawn?: string; note: string; people: [string, string, string?][]; works: [string, string, string][]; stops: Stop[]; described: { s: string; k?: string; by: string; n: number }[]; suggested?: Suggested[]; stations?: 1; kept?: Record<string, string> }
/** `stations`: the expedition numbered its stops itself, so those numbers are shown instead of ours. */
/** A record without coordinates at a station that another museum places; `day` 1 where its own date agrees. Never a place of the record. */
export interface Suggested { g: number; s: string; k?: string; n: string; m: string; p: string; xy: [number, number]; day: 0 | 1 }

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "September 4 to 7, 1865", "February 28, 1866", "October 1865", "1865, month not known": never more than the record says. */
export function stopDate(s: Pick<Stop, "d" | "how">): string {
  const [a, b = a] = s.d.split("/").map((x) => x.split("-").map(Number)), month = (x: number[]) => MONTHS[x[1] - 1];
  if (s.how === "year") return `${a[0]}, month not known`;
  if (s.how === "month") return `${month(a)} ${a[0]}`;
  if (s.how !== "day") return "No date";
  if (a.join() === b.join()) return `${month(a)} ${a[2]}, ${a[0]}`;
  const year = a[0] !== b[0];
  return `${month(a)} ${a[2]}${year ? `, ${a[0]},` : ""} to ${year || a[1] !== b[1] ? `${month(b)} ` : ""}${b[2]}, ${b[0]}`;
}

export const isDated = (s: Stop) => s.how === "day" || s.how === "month";

/** The place in today's words where the museum adds them in brackets: "Para [Belem and environs]". */
export function stopPlace(p: string): string {
  const m = /\[([^\]]+)\]/.exec(p)?.[1] || "";
  p = p.replace(/\.$/, "");
  return m && !/^(\(error\)|exact|probably|presumably|no )/i.test(m) ? m : p.replace(/\s*\[[^\]]*\]/g, "") || p;
}

/** Those who collected at the stops, with their stops, most first. */
export function parties(stops: Stop[]): [string, number][] {
  const n = new Map<string, number>();
  for (const s of stops) for (const w of s.w) n.set(w, (n.get(w) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** The drawings the library places at a stop; one place can have several stops, so the day is the drawing's own. */
export const drawnAt = (rows: Drawing[], s: Pick<Stop, "n">): Drawing[] => rows.filter((d) => d.stops?.includes(s.n));
/** `n` of the rows, from all parts of the list. */
export const spread = <T>(rows: T[], n: number): T[] => (rows.length <= n ? rows : Array.from({ length: n }, (_v, i) => rows[Math.floor((i * rows.length) / n)]));

/** The suggestions of one station, those of the same day apart from the others. */
export function byStation(rows: Suggested[]): { n: string; xy: [number, number]; p: string; same: number[]; other: number[] }[] {
  const at = new Map<string, { n: string; xy: [number, number]; p: string; same: number[]; other: number[] }>();
  for (const x of rows) {
    const one = at.get(x.n) || { n: x.n, xy: x.xy, p: x.p, same: [], other: [] };
    one[x.day ? "same" : "other"].push(x.g);
    at.set(x.n, one);
  }
  return [...at.values()];
}

/** The panel of records that two museums' labels together could place. Worded as what it is: a suggestion nobody has checked. */
export function suggestedHtml(t: Trip, { esc, folded }: Pick<Tools, "esc" | "folded">): string {
  const rows = byStation(t.suggested || []);
  if (!rows.length) return "";
  const same = rows.reduce((n, x) => n + x.same.length, 0), other = rows.reduce((n, x) => n + x.other.length, 0), stop = new Map(t.stops.map((s) => [s.n, s])), n = (k: number) => `${k.toLocaleString("en-US")} record${k === 1 ? "" : "s"}`;
  return `<div class="rv-panel trip-suggested" id="trip-suggested"><h3>Places the two museums could share</h3>
    <p>${n(same)} of the museum in Brussels have no coordinates on GBIF. Their labels name a station, though, and the museum in Tervuren has fishes from the same station, on the same day, with a point on the map. ${other ? `Another ${n(other)} name such a station but have another date, so they need a closer look.` : ""}</p>
    <p class="rv-care">This is only a suggestion from comparing the two lists. Neither museum has checked it, GBIF does not have it, and we do not put these records on our maps.</p>
    ${folded(rows.map((x) => `<li><strong>Station ${esc(x.n)}</strong> at ${x.xy[1]}, ${x.xy[0]} <button type="button" class="link-btn" data-station="${esc(x.n)}">See ${n(x.same.length + x.other.length)}</button>${x.other.length ? ` <span class="rv-care">(${x.same.length ? `${x.other.length} with another date` : "another date"})</span>` : ""}<br /><span class="rv-care">Brussels: ${esc(x.p.replace(/\.+$/, ""))}. Tervuren: ${esc((stop.get(x.n)?.p || "").replace(/\.+$/, ""))}.</span></li>`), 8, "stations")}</div>`;
}

type Esc = (s: any) => string;
export interface Tools { esc: Esc; fish: (s: string, k?: string) => string; kindDot: (name: string) => string; folded: (rows: string[], shown: number, what: string) => string; map: (el: any, box: [number, number][], dots: any) => any; show: (title: string, keys: number[]) => void; museums: [string, number][]; drawn?: { id: string; name: string; short: string; drawings: Drawing[] } }

export function drawTrip(el: any, t: Trip, name: string, { esc, fish, kindDot, folded, map: newMap, show, museums, drawn }: Tools): void {
  const dated = t.stops.filter(isDated), rest = t.stops.filter((s) => !isDated(s)), no = (s: Stop, i: number) => (t.stations ? s.n : String(i + 1)), many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
  const item = (s: Stop, i: number, no: string) => `<li><button type="button" class="trip-stop" data-stop="${i}">${no ? `<b>${no}</b> ` : ""}<span>${esc(stopPlace(s.p))}</span><span class="rv-care">${esc(stopDate(s))}${s.w.length ? ` · ${esc(s.w.join(", "))}` : ""} · ${many(s.g.length, "record")}</span></button></li>`;
  const who = parties(t.stops).filter(([, n]) => n > 1);
  el.innerHTML = `<h2>The journey, stop by stop</h2>
    <p class="rv-sub">${dated.length} stops have a date to the day or the month, ${t.stations ? "in that order, each with the expedition’s own station number" : "numbered in that order"}.${rest.length ? ` ${rest.length} more have only a year, or none, and are listed after them.` : ""}</p>
    <div class="col-lists"${who.length ? "" : " hidden"}><label>Collected by<select id="trip-who"><option value="">Everybody</option>${who.map(([w, n]) => `<option value="${esc(w)}">${esc(w)} (${n})</option>`).join("")}</select></label></div>
    <div class="bag-two trip"><div><div class="bag-map" id="trip-map" role="region" aria-label="Map of the stops"></div>
        <div class="rv-actions"><button type="button" class="btn" id="trip-back">Previous stop</button><button type="button" class="btn" id="trip-next">Next stop</button></div><p id="trip-here" aria-live="polite"></p></div>
      <ol class="trip-stops" id="trip-list" tabindex="0" aria-label="Stops">${dated.map((s, i) => item(s, i, no(s, i))).join("")}${rest.map((s, i) => item(s, dated.length + i, "")).join("")}</ol></div>
    <p class="rv-care">${esc(t.note)}</p>
    ${drawn ? `<div class="rv-panel" id="trip-drawn"></div>` : ""}<div class="bag-two">
      <div class="rv-panel"><h3>Who took part</h3>${folded(t.people.map(([w, what, url]) => `<li>${url ? `<a href="${esc(url)}">${esc(w)}</a>` : esc(w)} <span class="rv-care">${esc(what)}</span></li>`), 8, "people")}</div>
      <div class="rv-panel"><h3>Species with type specimens from ${esc(name)}</h3>${folded(t.described.map((s) => `<li>${fish(s.s, s.k)} <span class="rv-care">${kindDot(s.s)}${authorHtml(s.by, esc, { key: s.k, name: s.s })}${s.by ? ", " : ""}${many(s.n, "record")}</span></li>`), 8, "species")}<p class="rv-care">Fishes on which somebody founded a name, under the name used today. An older name for the same species can go before it, so not all of them were new.</p></div>
      <div class="rv-panel"><h3>Written about it</h3><ul class="bag-places">${t.works.map(([w, url, what]) => `<li>${url ? `<a href="${esc(url)}"${url.startsWith("/") ? "" : ` target="_blank" rel="noopener noreferrer"`}>${esc(w)}</a>` : esc(w)} <span class="rv-care">${esc(what)}</span></li>`).join("")}</ul></div>
      <div class="rv-panel"><h3>Where the fishes are now</h3>${folded(museums.map(([m, n]) => `<li>${t.kept?.[m] ? `<a href="${esc(t.kept[m])}">${esc(m)}</a>` : esc(m)} <span class="rv-care">${many(n, "record")}</span></li>`), 8, "museums")}</div></div>${suggestedHtml(t, { esc, folded })}`;
  el.querySelectorAll("[data-station]").forEach((b: any) => b.addEventListener("click", () => show(`Station ${b.dataset.station}, Brussels’ records without coordinates`, (t.suggested || []).filter((x) => x.n === b.dataset.station).map((x) => x.g))));
  const all = [...dated, ...rest], $ = (id: string) => el.querySelector(`#${id}`);
  let by = "", at = -1;
  const open = () => all.map((_s, i) => i).filter((i) => !by || all[i].w.includes(by));
  const dots = () => ({ type: "FeatureCollection", features: open().filter((i) => all[i].xy).map((i) => ({ type: "Feature", properties: { i, no: i < dated.length ? no(all[i], i) : "", on: i === at ? 1 : 0 }, geometry: { type: "Point", coordinates: all[i].xy } })) });
  const map = newMap($("trip-map"), all.filter((s) => s.xy).map((s) => s.xy!), dots());
  const pictures = () => {
    const box = $("trip-drawn"), s = all[at], here = s && drawnAt(drawn?.drawings || [], s);
    if (!box || !drawn) return;
    const rows = here?.length ? here : s ? [] : drawn.drawings, some = here?.length ? rows.slice(0, 6) : spread(rows, 6);
    box.innerHTML = `<h3>${s ? `Drawn at ${esc(stopPlace(s.p))}` : "Drawn on the journey"}</h3><p>${rows.length ? `${many(rows.length, "sheet")} of freshwater fishes by ${esc(drawn.name)}${rows.length > some.length ? `, ${some.length} of them here` : ""}.` : `No sheet by ${esc(drawn.name)} is known to us from this place.`} <a href="/illustrators?who=${esc(drawn.id)}">All of ${esc(drawn.short)}’s drawings</a></p><div class="ills-small">${some.map((d) => thumb(d, drawn.id, drawn.name)).join("")}</div>`;
  };
  const go = (i: number, move = true) => {
    at = i;
    pictures();
    el.querySelectorAll("[data-stop]").forEach((b: any) => { const on = Number(b.dataset.stop) === i; b.setAttribute("aria-current", String(on)); if (on) { const list = $("trip-list"); list.scrollTop = b.offsetTop - list.offsetTop - 60; } });
    const s = all[i];
    $("trip-here").innerHTML = s ? `<strong>${i < dated.length ? `${t.stations ? "Station " : ""}${no(s, i)}${t.stations ? ":" : "."} ` : ""}${esc(stopPlace(s.p))}</strong>, ${esc(stopDate(s))}. ${s.xy ? "" : "Its place is not known well enough for the map. "}<button type="button" class="link-btn" id="trip-fish">See its ${many(s.g.length, "record")}</button><br /><span class="rv-care">On the label list: ${esc(s.p)}</span>` : "";
    $("trip-fish")?.addEventListener("click", () => show(stopPlace(s.p), s.g));
    map?.getSource("dots")?.setData(dots());
    if (s?.xy && move) map?.easeTo({ center: s.xy, zoom: Math.max(map.getZoom(), 5) });
  };
  const step = (by1: number) => { const o = open(), k = o.indexOf(at); go(o[k < 0 ? 0 : (k + by1 + o.length) % o.length]); };
  pictures();
  $("trip-next").addEventListener("click", () => step(1));
  $("trip-back").addEventListener("click", () => step(-1));
  el.querySelectorAll("[data-stop]").forEach((b: any) => b.addEventListener("click", () => go(Number(b.dataset.stop))));
  $("trip-who").addEventListener("change", (e: any) => {
    by = e.target.value;
    const o = new Set(open());
    el.querySelectorAll("[data-stop]").forEach((b: any) => { b.parentElement.hidden = !o.has(Number(b.dataset.stop)); });
    go(-1);
  });
  map?.on("click", "dots", (e: any) => go(Number(e.features[0].properties.i), false));
  map?.on("load", () => map.getSource("dots")?.setData(dots()));
}
