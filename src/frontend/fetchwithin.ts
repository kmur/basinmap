// 2027-01-02: reading one of the site's files with a limit on the wait. A file that never came left whole pages at
// "Opening the river…" and the search at "Looking in every map…": nothing failed, so nothing was said and nothing else went on.

export const WAIT_MS = 15000;

/** fetch() that gives up, its body included, after `ms`. */
export function fetchWithin(url: string, ms = WAIT_MS, opts: RequestInit = {}): Promise<Response> {
  const timeout = (AbortSignal as any).timeout as ((n: number) => AbortSignal) | undefined; // missing in Safari before 16
  return fetch(url, timeout && !opts.signal ? { ...opts, signal: timeout.call(AbortSignal, ms) } : opts);
}
