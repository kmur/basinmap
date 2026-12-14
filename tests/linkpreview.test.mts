// 2026-12-13: link previews for shared views (src/worker/linkpreview.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMeta, homeWithPreview, previewMeta, resetPreviewCache, wantsPreview } from "../src/worker/linkpreview.ts";

const DATASETS = { datasets: [{ id: "default", title: "Killifish (Cyprinodontiformes): worldwide" }, { id: "cichlidae", title: "Cichlids (Cichlidae)" }] };
const MAPS = { maps: [{ id: "cichlidae", title: "Cichlids" }, { id: "default", title: "Killifish" }],
  species: { AUS1: ["Aphyosemion australe", [[1, 412, 37]]], TRO1: ["Tropheus moorii", [[0, 90, 4]]] } };
const PREVIEWS = { maps: { default: { updated: "2026-12-13" } } };
const DATA = { datasets: DATASETS, speciesMaps: MAPS, previews: PREVIEWS };
const q = (s: string) => new URLSearchParams(s);

test("which addresses get their own preview", () => {
  assert.equal(wantsPreview(q("")), false);
  assert.equal(wantsPreview(q("v=1,2,3")), false);
  assert.equal(wantsPreview(q("dataset=cichlidae")), true);
  assert.equal(previewMeta(q("v=1,2,3"), "https://basinmap.org", DATA, "https://data.basinmap.org"), null);
});

test("a species link: its name, counts and its map's picture", () => {
  const m = previewMeta(q("species=AUS1"), "https://basinmap.org", DATA, "https://data.basinmap.org")!;
  assert.equal(m.title, "Aphyosemion australe: Killifish (Cyprinodontiformes): worldwide on basinmap.org");
  assert.match(m.description, /412 records in 37 river basins/);
  assert.equal(m.image, "https://data.basinmap.org/releases/previews/default.png?v=2026-12-13");
  assert.equal(m.url, "https://basinmap.org/?species=AUS1");
});

test("a map without a picture keeps the site's picture; genus, caption and lists", () => {
  const g = previewMeta(q("dataset=cichlidae&taxon=genus:Tropheus&embed=1"), "https://basinmap.org", DATA, "https://data.basinmap.org")!;
  assert.equal(g.title, "Tropheus (genus): Cichlids (Cichlidae) on basinmap.org");
  assert.equal(g.image, "https://basinmap.org/og-image.jpg");
  assert.equal(g.url, "https://basinmap.org/?dataset=cichlidae&taxon=genus%3ATropheus", "embed dropped");
  const c = previewMeta(q("dataset=default&caption=Our%20species%20of%20the%20month&taxon=species:Aphyosemion%20australe"), "https://basinmap.org", DATA, "")!;
  assert.equal(c.title, "Our species of the month · basinmap.org");
  assert.match(c.description, /^Aphyosemion australe\. GBIF records/);
  assert.equal(c.image, "https://basinmap.org/og-image.jpg", "no data address: the site's picture");
  const l = previewMeta(q("species=AUS1,TRO1&caption=<b>Members</b>"), "https://basinmap.org", DATA, "https://data.basinmap.org")!;
  assert.equal(l.title, "b Members /b · basinmap.org");
  assert.match(l.description, /^2 species\. A map of 2 freshwater species/);
  const u = previewMeta(q("species=NOPE"), "https://basinmap.org", DATA, "https://data.basinmap.org")!;
  assert.equal(u.title, "Killifish (Cyprinodontiformes): worldwide on basinmap.org", "unknown species: the default map");
});

test("index.html tags rewritten and escaped", () => {
  const html = `<html><head>
    <title>basinmap.org — Atlas</title>
    <meta name="description" content="old" />
    <meta property="og:title" content="old" />
    <meta property="og:description" content="old" />
    <meta property="og:url" content="https://basinmap.org/" />
    <meta property="og:image" content="https://basinmap.org/og-image.jpg" />
    <meta property="og:image:alt" content="old" />
  </head><body></body></html>`;
  const out = applyMeta(html, { title: 'A "quoted" & <odd> title', description: "D", image: "https://x/p.png", imageAlt: "Alt", url: "https://basinmap.org/?a=1&b=2" });
  assert.match(out, /<title>A &quot;quoted&quot; &amp; &lt;odd&gt; title<\/title>/);
  assert.match(out, /og:url" content="https:\/\/basinmap.org\/\?a=1&amp;b=2"/);
  assert.match(out, /og:image" content="https:\/\/x\/p.png"/);
  assert.match(out, /<meta name="twitter:title" content="A &quot;quoted/, "added when missing");
  assert.equal((out.match(/og:title/g) || []).length, 1);
});

test("the Worker serves the home page with the preview, and the plain page otherwise", async () => {
  resetPreviewCache();
  const html = `<html><head><title>t</title><meta property="og:title" content="old" /></head></html>`;
  const files: Record<string, string> = { "releases/datasets.json": JSON.stringify(DATASETS), "releases/species-maps.json": JSON.stringify(MAPS),
    "releases/previews/index.json": JSON.stringify(PREVIEWS) };
  const env = {
    ASSETS: { fetch: async () => new Response(html, { headers: { "content-type": "text/html; charset=utf-8", etag: "x" } }) },
    PUBLIC_BUCKET: { get: async (k: string) => (k in files ? { text: async () => files[k] } : null) },
    PUBLIC_DATA_URL: "https://data.basinmap.org",
  };
  const r = await homeWithPreview(new Request("https://basinmap.org/?species=AUS1"), env);
  const body = await r.text();
  assert.match(body, /og:title" content="Aphyosemion australe: Killifish/);
  assert.equal(r.headers.get("etag"), null);
  const plain = await homeWithPreview(new Request("https://basinmap.org/?v=1,2,3"), env);
  assert.equal(await plain.text(), html);
  const broken = { ...env, PUBLIC_BUCKET: { get: async () => { throw new Error("down"); } } };
  resetPreviewCache();
  const r2 = await homeWithPreview(new Request("https://basinmap.org/?dataset=cichlidae"), broken);
  assert.match(await r2.text(), /og:title" content="cichlidae on basinmap.org"/, "bucket down: still a page, with a plain title");
});
