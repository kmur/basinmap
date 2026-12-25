// 2026-12-24: the killifish pool from space: one savanna pan in southern Mozambique on 13 clear days, September 2020 to
// September 2021 (Sentinel-2, 10 m, about 3 km across). Used by the picture strip at the top of the Stories page (storyfilm.ts) and by
// the same story in the map and in embeds (app.ts lays a picture on its place). The pictures are files of the site
// (stories-media/pool/), so playing the story asks no other service. How they were chosen and measured: AGENTS.md.
// Biology: Reichard and Polačik 2019 (eLife 8:e41548, CC BY). The species was collected at this pan: Reichard 2018
// (doi 10.6084/m9.figshare.7017167); that list states no licence, so its sites and codes are not reproduced here.
// Pure data and functions.

/** The picture's corners on the map: top left, top right, bottom right, bottom left (longitude, latitude). */
export const POOL_CORNERS: [number, number][] = [[32.083983, -22.726868], [32.113195, -22.727033], [32.11302, -22.754131], [32.083803, -22.753966]];
export const POOL_CREDIT = "Contains modified Copernicus Sentinel data 2020–2021";

export interface PoolFrame { day: string; title: string; text: string; ha?: number }

export const POOL_FRAMES: PoolFrame[] = [
  { day: "20200920", title: "Dry clay", text: "It is the end of the dry season. The grey patch is the floor of an empty pan. Nothing here looks like a place for a fish." },
  { day: "20201030", title: "Still waiting", text: "Six weeks later, still dry. Buried in this clay, eggs can wait out a dry season of 5 to 11 months." },
  { day: "20201124", title: "The last dry weeks", text: "The eggs in the dry clay have paused their growth, at the stage that best survives losing water." },
  { day: "20201229", title: "The land turns green", text: "The first rains have fallen and the savanna has leafed out. The pan has darkened, but no open water shows yet." },
  { day: "20210128", title: "The pan fills", ha: 24, text: "About 24 hectares of open water. When water floods the clay, the eggs hatch." },
  { day: "20210309", title: "A race to grow", ha: 1.8, text: "Water plants spread over the pan. A killifish can go from hatching to breeding in as little as two weeks." },
  { day: "20210403", title: "The water shrinks", ha: 0.3, text: "Less than half a hectare of open water still shows. Most wild fish live only 3 to 10 weeks before their pool dries." },
  { day: "20210428", title: "The last of the pool", text: "No open water can be seen. Only plants mark where it stood. The adults die when it dries, but their eggs are in the clay." },
  { day: "20210528", title: "The plants fade", text: "The rains have stopped. The pan turns from green to brown." },
  { day: "20210627", title: "Bare ground returns", text: "The clay shows again around the edge of the pan." },
  { day: "20210722", title: "Dry season", text: "Nothing is left to see of a whole generation of fish." },
  { day: "20210816", title: "Dry season", text: "The next generation is underground, as eggs." },
  { day: "20210920", title: "Dust again", text: "One year on, the picture is almost the same as the first. In between, a pool filled and dried: time enough for a whole generation to hatch, breed and die. Aquarists keep these eggs in damp peat for months to copy this clay." },
];

/** Greenness of the whole picture (mean NDVI) on each clear day. */
export const POOL_GREEN: [string, number][] = [["20200915", 0.183], ["20200920", 0.202], ["20200925", 0.211], ["20201010", 0.215],
  ["20201020", 0.265], ["20201025", 0.254], ["20201030", 0.249], ["20201109", 0.245], ["20201114", 0.267], ["20201119", 0.237], ["20201124", 0.256],
  ["20201229", 0.498], ["20210128", 0.536], ["20210309", 0.571], ["20210403", 0.532], ["20210423", 0.511], ["20210428", 0.503], ["20210508", 0.489],
  ["20210513", 0.503], ["20210523", 0.479], ["20210528", 0.466], ["20210617", 0.445], ["20210622", 0.445], ["20210627", 0.423], ["20210707", 0.403],
  ["20210712", 0.407], ["20210717", 0.387], ["20210722", 0.378], ["20210801", 0.367], ["20210806", 0.346], ["20210816", 0.332], ["20210826", 0.307],
  ["20210831", 0.317], ["20210905", 0.307], ["20210915", 0.273], ["20210920", 0.282], ["20210925", 0.272], ["20211015", 0.24], ["20211204", 0.34]];

export function poolImage(day: string): string {
  return `/stories-media/pool/${/^\d{8}$/.test(day) ? day : POOL_FRAMES[0].day}.jpg`;
}

export function poolDate(day: string): Date {
  return new Date(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6, 8)));
}

export function poolDateText(day: string): string {
  return poolDate(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** What the picture's label says about water: measured open water, or none seen (water under plants does not count). */
export function poolWaterText(f: PoolFrame): string {
  if (!f.ha) return "no open water seen";
  return f.ha < 0.5 ? "under half a hectare of open water" : `about ${Math.round(f.ha)} hectares of open water`;
}
