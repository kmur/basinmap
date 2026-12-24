// 2026-12-24: time limits that count only while the page is being drawn. A browser stops requestAnimationFrame in a frame
// that is scrolled out of sight (and in a background tab), and MapLibre reads its style and draws in those callbacks, while
// setTimeout and Date.now() go on: limits meant for a map that fails ran out on maps nobody had looked at yet.
// index.html has a small copy of this for the time before the modules load. Tested in tests/visibletime.test.mts.

/** The start-up limits, in ms on screen. embed.html#readiness states them: change both (a test compares them). */
export const STYLE_LIMIT_MS = 15000; // the map's style is read, else the view is applied without it
export const VIEW_DRAWN_LIMIT_MS = 9000; // a view that is set, with some basins or records still missing
export const START_LIMIT_MS = 20000; // whatever happens
export const MAP_READY_LIMIT_MS = 15000; // after ready: how long to look for the first basins (mapReady)

/** Looks in a row, 250 ms apart or more, without an animation frame, that make a frame out of sight: it then says ready. */
export const OUT_OF_SIGHT_LOOKS = 4;

/** The most that one step between two animation frames counts: the first one after a pause spans the whole pause. */
export const MAX_STEP_MS = 1000;

export interface VisibleClock {
  /** Milliseconds on screen since the clock started; 0 until two animation frames have run. */
  elapsed(): number;
  stop(): void;
}

export function startVisibleClock(
  nextFrame: (fn: () => void) => unknown = (fn) => requestAnimationFrame(fn),
  now: () => number = () => performance.now(),
): VisibleClock {
  let total = 0;
  let last: number | null = null;
  let running = true;
  const tick = () => {
    if (!running) return;
    const t = now();
    if (last !== null) total += Math.min(Math.max(0, t - last), MAX_STEP_MS);
    last = t;
    nextFrame(tick);
  };
  nextFrame(tick);
  return { elapsed: () => total, stop: () => { running = false; } };
}
