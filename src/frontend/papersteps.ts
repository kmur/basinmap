// 2027-01-01: the six steps from a name in a paper to a Darwin Core row, and where the reader is now, above the results of
// "Check a paper or species list" (checklistpanel.ts) and on /papers. Pure; tests/papersteps.test.mts.
import type { FoundName } from "./checklist.ts";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as any)[c]);

export interface StepState { found: number; toCheck: number; basin: string; ticked: number; cite: boolean; saved: boolean }

export function stepsHtml(s: StepState): string {
  const steps: [string, string, boolean][] = [
    ["Names found", s.found ? `${s.found} in the text` : "none yet", s.found > 0],
    ["Matched to today’s names", s.found ? (s.toCheck ? `${s.toCheck} for you to settle` : "all settled") : "", s.found > 0 && !s.toCheck],
    ["River basin", s.basin || "choose it below", Boolean(s.basin)],
    ["Checked by you", s.ticked ? `${s.ticked} reported from there` : "tick what the paper reports from there", s.ticked > 0],
    ["Source", s.cite ? "given" : "author, year, title", s.cite],
    ["Darwin Core", s.saved ? "saved" : "save the ticked species", s.saved],
  ];
  const now = steps.findIndex((x, i) => !x[2] && i !== 1); // names left open do not hold up the rest
  return `<ol class="cl-steps" aria-label="From the text to a Darwin Core table">${steps.map(([name, say, done], i) => `<li class="${done ? "is-done" : ""}"${i === now ? ` aria-current="step"` : ""}><strong>${name}</strong><span>${done ? `<span class="sr-only">Done: </span>` : ""}${esc(say)}</span></li>`).join("")}</ol>`;
}

/** The one map that has every species of the list which any map has; null for a mixed list. */
export function oneMap(found: FoundName[], groups: { id: string; title: string; keys: string[] }[]): { id: string; title: string; keys: string[] } | null {
  const keys = new Set(found.filter((f) => f.maps.length).map((f) => f.keys[0]));
  const all = groups.filter((g) => g.id !== "invasive-watch" && g.keys.length === keys.size && g.keys.every((k) => keys.has(k)));
  return keys.size && found.every((f) => !f.maps.length || f.status === "accepted" || f.status === "synonym") ? all[0] || null : null;
}

/** What the list is read against, and what the map behind the window shows. */
export function contextSays(groups: { id: string; title: string }[], shown: string): string {
  const on = groups.filter((g) => g.id !== "invasive-watch");
  const all = `The list is read against every map${shown ? ", not only the one behind this window" : ""}`;
  if (on.length < 2) return `${all}${shown ? ` (${esc(shown)})` : ""}.`;
  return `A mixed list: its species are on ${on.length} maps. ${all}${shown ? `, which shows ${esc(shown)}` : ""}.`;
}
