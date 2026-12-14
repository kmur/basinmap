// 2026-12-14: the details panel as a bottom sheet on narrow screens (phones, narrow embeds): it rises from the bottom
// with the map still usable above it, and rests at one of three heights: peek (the name and the first numbers),
// half and full. Dragging the handle moves it; letting go settles it at the nearest height, or closes it when
// dragged well below the peek. Pure helpers here; app.ts wires them to the page.

export type SheetState = "closed" | "peek" | "half" | "full";
export const SHEET_MAX_WIDTH = 700; // px: narrower screens use the sheet

/** The resting heights in px for a viewport of this height. */
export function sheetHeights(viewportH: number): Record<Exclude<SheetState, "closed">, number> {
  const peek = Math.min(190, Math.round(viewportH * 0.3));
  return { peek, half: Math.round(viewportH * 0.52), full: Math.max(Math.round(viewportH - 56), Math.round(viewportH * 0.52) + 40) };
}

/** Where a sheet dragged to height h settles: the nearest resting height, or closed when well below the peek. */
export function snapSheet(h: number, viewportH: number): SheetState {
  const hs = sheetHeights(viewportH);
  if (h < hs.peek * 0.6) return "closed";
  const order: Exclude<SheetState, "closed">[] = ["peek", "half", "full"];
  let best = order[0];
  for (const s of order) if (Math.abs(hs[s] - h) < Math.abs(hs[best] - h)) best = s;
  return best;
}

/** A tap on the handle: peek opens to half, otherwise back to the peek. */
export function tapSheet(s: SheetState): SheetState {
  return s === "peek" || s === "closed" ? "half" : "peek";
}

/** New details arrived: show them, but never shrink a sheet the reader has opened further. */
export function sheetOnNewDetails(s: SheetState): SheetState {
  return s === "closed" ? "peek" : s;
}
