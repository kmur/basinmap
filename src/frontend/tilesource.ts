// 2026-12-23: map tiles side by side. Chrome lets one request at a time write to its cache entry for an address, and every
// tile of an archive has the same address (they differ in the range asked for), so a view's tiles arrived one after
// another (six basin tiles: about 0.5 s instead of 0.1 s). The first request goes through the browser's cache; one that
// would have to queue behind it goes straight to the network. The address stays the same, so Cloudflare's copy is used.

/** An archive source for PMTiles 3.2 (`FetchSource` from the same library, whose own switch leaves the cache out). */
export function sideBySideSource(FetchSource: any, url: string): any {
  const cached = new FetchSource(url);
  const direct = new FetchSource(url);
  direct.chromeWindowsNoCache = true;
  let waiting = 0;
  return {
    getKey: () => url,
    async getBytes(offset: number, length: number, signal?: AbortSignal, etag?: string) {
      const source = waiting && offset > 0 ? direct : cached; // offset 0 is the header: kept in the cache for the next page
      if (source === cached) waiting++;
      try { return await source.getBytes(offset, length, signal, etag); } finally { if (source === cached) waiting--; }
    },
  };
}

/** Give the protocol its archives before the map asks for them. Without the library's classes it makes its own. */
export function addTileSources(protocol: any, lib: any, sources: Record<string, any>): void {
  if (!protocol || typeof protocol.add !== "function" || !lib?.FetchSource || !lib?.PMTiles) return;
  const urls = new Set(Object.values(sources).map((s: any) => String(s?.url || "")).filter((u) => u.startsWith("pmtiles://")));
  for (const u of urls) protocol.add(new lib.PMTiles(sideBySideSource(lib.FetchSource, u.slice(10))));
}
