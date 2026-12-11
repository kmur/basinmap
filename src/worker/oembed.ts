// 2026-12-11: oEmbed (https://oembed.com) for basinmap.org map links, so platforms that read oEmbed
// (Ghost, Discourse, iframely-based editors and others) turn a pasted link into an embedded map.
// GET /api/oembed?url=<basinmap.org link>[&maxwidth=][&maxheight=][&format=json]
// Only links to this site's own hosts are answered; the HTML is the same frame the share dialog writes.

const HOSTS = ["basinmap.org", "www.basinmap.org", "staging.basinmap.org"];

function esc(s: string): string {
  return String(s)
    .split("&").join("&amp;")
    .split("<").join("&lt;")
    .split(">").join("&gt;")
    .split(String.fromCharCode(34)).join("&quot;");
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": status === 200 ? "public, max-age=3600" : "no-store",
    },
  });
}

/** The link as the full map (no embed or tour parameters), or "" when it is not one of ours. */
export function oembedTarget(raw: string, requestHost: string): string {
  let u: URL;
  try {
    u = new URL(String(raw || ""));
  } catch (_err) {
    return "";
  }
  const host = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || u.port || u.username || u.password) return "";
  if (!HOSTS.includes(host) && host !== String(requestHost || "").toLowerCase()) return "";
  if (u.pathname !== "/" && u.pathname !== "/index.html") return "";
  u.searchParams.delete("embed");
  u.searchParams.delete("tour");
  u.pathname = "/";
  return u.toString();
}

function clamp(v: string | null, lo: number, hi: number, def: number): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.max(lo, Math.min(hi, n)) : def;
}

export function oembedResponse(params: URLSearchParams, requestHost: string): Response {
  const format = (params.get("format") || "json").toLowerCase();
  if (format !== "json") return json({ error: "Only format=json is offered" }, 501);
  const target = oembedTarget(params.get("url") || "", requestHost);
  if (!target) return json({ error: "Not a basinmap.org map link" }, 404);
  const width = clamp(params.get("maxwidth"), 300, 1200, 800);
  const height = clamp(params.get("maxheight"), 300, 1200, Math.max(320, Math.round(width * 0.625)));
  const frameUrl = new URL(target);
  frameUrl.searchParams.set("embed", "1");
  const q = new URL(target).searchParams;
  const taxon = q.get("taxon") || "";
  const title = taxon.includes(":") ? `${taxon.slice(taxon.indexOf(":") + 1)} on basinmap.org` : "basinmap.org map";
  const html = `<iframe src="${esc(frameUrl.toString())}" title="${esc(title)}" width="${width}" height="${height}" style="border:0;max-width:100%" loading="lazy" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`
    + `<p style="font-size:12px;margin:4px 0 0">Map: <a href="${esc(target)}">${esc(title)}</a> · Occurrence data from GBIF.org</p>`;
  return json({
    version: "1.0",
    type: "rich",
    provider_name: "basinmap.org",
    provider_url: "https://basinmap.org/",
    title,
    html,
    width,
    height,
    cache_age: 3600,
  }, 200);
}
