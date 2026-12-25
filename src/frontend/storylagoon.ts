// 2026-12-25: a lagoon beside a seasonal stream in southern Mozambique from space, September 2022 to October 2023 (Sentinel-2, 10 m,
// 3 km across). The picture strip at the top of the Stories page (storyfilm.ts) and the same story on the map and in embeds. The
// pictures are files of the site (stories-media/lagoon/). The place is a GBIF record with an open licence: 1230405712, SAIAB
// fish voucher 75976, "Off channel lagoon", 2 June 2005, R. Bills and Luis da Costa, WGS84 to one second of arc (about 30 m),
// CC BY 4.0. The point falls on the small lagoon in the middle of the pictures. Water: green against short-wave infrared (above 0.1).
// Clouds hid the place between 2 February and 19 March 2023, so the day the water came is not known. Of 2020 to 2025 open water
// was seen here in January 2021 and March to April 2023 only. Biology: Reichard and Polačik 2019 (eLife 8:e41548, CC BY).
// Pure data and functions.

/** The picture's corners on the map: top left, top right, bottom right, bottom left (longitude, latitude). */
export const LAGOON_CORNERS: [number, number][] = [[33.27428, -22.582075], [33.303464, -22.582022], [33.303523, -22.609124], [33.274333, -22.609176]];
export const LAGOON_CREDIT = "Contains modified Copernicus Sentinel data 2022–2023";
export const LAGOON_RECORD = "https://www.gbif.org/occurrence/1230405712";

export interface LagoonFrame { day: string; title: string; text: string; ha?: number }

export const LAGOON_FRAMES: LagoonFrame[] = [
  { day: "20220930", title: "Dry", text: "It is the end of the dry season. The pale band is the bed of a stream with no water in it. Nothing here looks like a place for a fish." },
  { day: "20221119", title: "Still waiting", text: "The trees have come into leaf, but the bed is dry. Buried in clay like this, killifish eggs can wait out a dry season of 5 to 11 months." },
  { day: "20221229", title: "Green land, dry bed", text: "The savanna is greener with every week. The stream is still only a line of pale ground." },
  { day: "20230202", title: "The last dry weeks", text: "Clouds drift over a bed that is still dry. The eggs of a killifish pause their growth at the stage that best survives losing water." },
  { day: "20230319", title: "The water comes", ha: 72, text: "About 72 hectares of open water, where there was none in early February. When water floods the clay, the eggs hatch." },
  { day: "20230403", title: "A lagoon on its own", ha: 4.1, text: "The flood draws back and leaves small lagoons beside the stream. In one of them the turquoise killifish was caught in June 2005." },
  { day: "20230423", title: "A race to grow", text: "Plants cover the lagoon. A killifish can go from hatching to breeding in as little as two weeks." },
  { day: "20230528", title: "The stream breaks up", text: "The dark line of the stream is gone. Most wild fish live only 3 to 10 weeks before their pool dries." },
  { day: "20230702", title: "Dry season", text: "The land turns brown. Only plants show where water stood longest. The adults die when it dries, but their eggs are in the clay." },
  { day: "20230806", title: "Dry season", text: "Whether a little water is left under the plants, a satellite cannot see." },
  { day: "20231005", title: "Red ground again", text: "One year on, the stream bed is bare. The water came and went in one season: time enough for a whole generation to hatch, breed and die. Aquarists keep these eggs in damp peat for months to copy this clay." },
];

/** Greenness of the whole picture (mean NDVI) on each clear day. */
export const LAGOON_GREEN: [string, number][] = [["20220905", 0.277], ["20220910", 0.276], ["20220915", 0.262], ["20220920", 0.231], ["20220925", 0.25],
  ["20220930", 0.244], ["20221005", 0.233], ["20221025", 0.242], ["20221119", 0.332], ["20221124", 0.345], ["20221224", 0.384], ["20221229", 0.364],
  ["20230202", 0.418], ["20230319", 0.494], ["20230403", 0.537], ["20230408", 0.52], ["20230413", 0.542], ["20230423", 0.513], ["20230428", 0.52],
  ["20230528", 0.522], ["20230612", 0.496], ["20230617", 0.509], ["20230622", 0.461], ["20230702", 0.49], ["20230707", 0.47], ["20230717", 0.477],
  ["20230727", 0.452], ["20230801", 0.44], ["20230806", 0.418], ["20230811", 0.414], ["20230905", 0.358], ["20230910", 0.347], ["20230915", 0.335],
  ["20230920", 0.31], ["20230925", 0.318], ["20230930", 0.313], ["20231005", 0.315], ["20231010", 0.296], ["20231020", 0.296], ["20231104", 0.346],
  ["20231109", 0.401], ["20231124", 0.395], ["20231129", 0.41], ["20231204", 0.387], ["20231209", 0.362], ["20231224", 0.484]];

export function lagoonImage(day: string): string {
  return `/stories-media/lagoon/${LAGOON_FRAMES.some((f) => f.day === day) ? day : LAGOON_FRAMES[0].day}.jpg`;
}

export function filmDate(day: string): Date {
  return new Date(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6, 8)));
}

export function filmDateText(day: string): string {
  return filmDate(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** What the picture's label says about water: measured open water, or none seen (water under plants does not count). */
export function lagoonWaterText(f: LagoonFrame): string {
  if (!f.ha) return "no open water seen";
  return f.ha < 0.5 ? "under half a hectare of open water" : `about ${Math.round(f.ha)} hectares of open water`;
}
