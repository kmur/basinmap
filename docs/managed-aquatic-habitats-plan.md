# Plan: managed aquatic habitats, farm wetlands and water through time

Owner's brief of January 1, 2027. **Planned only. Nothing here is built, and no phase begins, Phase A included, until the
owner says so.** Written the same day from the code on staging and from the pages of each dataset. No dataset was downloaded.

**The aim:** BasinMap describes fresh water as nature drains it. Many fishes, amphibians, shrimps, mussels and mammals also live
in canals, rice fields, farm ponds and regulated floodplains. This plan adds those places where they matter for freshwater life,
and shows how water changes through the year and over the years. It is not an atlas of farming.

## In short

1. **Part of the first step is on the site already.** Basin reports show cropland, pasture and the area equipped for irrigation,
   and cropland can color the map. Adding irrigation to `/habitat` and `/compare` needs no new data.
2. **Coloring the map by irrigation is not a small step.** Map tiles carry no irrigation value, and the upstream figure
   (`ire_pc_use`) was never taken from BasinATLAS. Both need a new shared base and every map built again, or a small separate file.
3. **Pictures by date exist, but coarse.** The map has NASA pictures for any day since 2000, with a swipe between two dates. They
   are too coarse for a canal or a paddy. The sharp dated pictures on the site are prepared by hand, one place at a time.
4. **No dataset in the brief maps flooded fields in all seasons.** Irrigation, rice and standing water come from different sources, years and
   methods, so each keeps its own name and date on every page.

## 1. Scientific value

- It answers a question that drainage and rainfall cannot: is there water here in the dry season, and who put it there?
- It separates a rainy season from a flooded landscape. That matters for annual killifishes, wild bettas and ricefishes.
- It shows where records lie in heavily managed basins, which helps to read both introduced species and losses.
- The same tools serve reservoirs, drying lakes, floodplains and lost wetlands. That wider use is the main reason to do it.

## 2. What the site has that this can use

| What | State on staging | What is missing |
| --- | --- | --- |
| Irrigated area (`irrigated_pc`, from `ire_pc_sse`) | In the basin files; a bar in the basin report | The year beside it; `/habitat`, `/compare`; a map coloring; the upstream figure |
| Cropland and pasture | Basin report and `/habitat`; cropland is also a map coloring | Upstream figures |
| Inundation (GIEMS-D15, 1993 to 2004) | Long-term maximum as a map coloring; yearly minimum and maximum in the basin report | Whether it counts flooded paddies: to be read in its paper |
| Pictures by date | NASA Terra MODIS, any day since February 2000, swipe between two dates, dates kept in the link | Detail (tiles stop at zoom 9); species and basins on both sides of the swipe |
| Sharp dated pictures | Three sets prepared by hand: a lagoon in Mozambique (Sentinel-2), the Aral Sea and two dams on the Madeira (Landsat) | A repeatable way to make them |
| Months under water | `/habitat` shows Global Surface Water for 2021; Lake Chad and Tonle Sap have a slider (`lake_seasons.py`) | The same for a place that is no lake |
| Lakes, reservoirs and dams | 63 lakes, 8 of them reservoirs with their dams as entities | Canals: one `canal-to` link, the Welland Canal, and no canal entity |
| Registry | Typed links with a source each, publications, museums | See section 4 |
| Protection of sensitive species | One policy (ROADMAP.md, `sensitive.ts`); `/habitat` gives them no places and no close-ups | The same rule for each new picture, layer and figure |

## 3. Candidate datasets

Read from their own pages on January 1, 2027, unless the last column says otherwise. "To check" means that we could not confirm it.

| Dataset | What it measures | Detail and years | License | What to know |
| --- | --- | --- | --- | --- |
| [BasinATLAS](https://developers.google.com/earth-engine/datasets/catalog/WWF_HydroATLAS_v1_Basins_level05) | Land equipped for irrigation, in the sub-basin and upstream | One figure a basin, from the [Historical Irrigation Dataset](https://hess.copernicus.org/articles/19/1521/2015/), cells of 5 arc minutes (about 9 km), 1900 to 2005 | CC BY 4.0 as a whole; some columns ODbL: to check for this one | The catalog must confirm the year (about 2005, says the brief) and which of eight versions it used |
| [FAO irrigation map 5.0](https://www.fao.org/aquastat/en/geospatial-information/global-maps-irrigated-areas/latest-version) | Equipped land; share really irrigated; share from groundwater or surface water | 5 arc minutes, about 2005; files of 1 to 23 MB | To check. FAO's [database terms](https://www.fao.org/contact-us/terms/db-terms-of-use) are CC BY 4.0 with further conditions | The shares are survey figures: every cell of a district has the same one |
| [ESA WorldCereal](https://essd.copernicus.org/articles/15/5491/2023/) | Irrigation seen on active cropland | 10 m, 2021 only | [CC BY 4.0](https://developers.google.com/earth-engine/datasets/catalog/ESA_WorldCereal_2021_MODELS_v100) | Trained mainly on dry regions, about 35% below the statistics, no measured accuracy, some zones missing. Weak evidence for monsoon rice |
| [RiceExtent](https://doi.org/10.18738/T8/JYAEHV) 1.0 | The most rice seen in any of its source maps | 10 m and 250 m, years mixed | To check: the repository did not open for us. Its [paper](https://www.nature.com/articles/s41598-026-70276-0) is listed as CC BY-NC-ND | Read from a summary of the paper only. Not the rice of one year |
| [GlobalRice20](https://essd.copernicus.org/preprints/essd-2026-24/) (not in the brief) | Rice or no rice | 20 m, 2015 and 2024, 98 countries | CC BY 4.0 | Two dated years, so change can be shown. Still a preprint; reviewers question its accuracy figure |
| [RiceAtlas](https://doi.org/10.1038/sdata.2017.74) | Planting and harvest dates, and production | 2,725 areas, production of 2010 to 2012 | Article CC BY 4.0; data to check | A calendar from reports, not water seen. Latin America is out of date |
| [Global Surface Water 1.4](https://developers.google.com/earth-engine/datasets/catalog/JRC_GSW1_4_GlobalSurfaceWater) | Open water by month | 30 m, 1984 to 2021 | Free, with credit | In use on the site. Misses water under plants, so a paddy can vanish as the rice grows |
| [OPERA water extent from Sentinel-1](https://developers.google.com/earth-engine/datasets/catalog/OPERA_DSWX_L3_V1_S1) (not in the brief) | Open water and flooded plants, by radar through cloud | 30 m, every 6 to 12 days, since August 2024 | Open, with citation | Ready made, so we need not process radar. Made for water over 3 ha and 200 m wide: no canals, no ponds |
| [Sentinel-2](https://registry.opendata.aws/sentinel-2-l2a-cogs/) | Pictures | 10 m; worldwide since December 2018 | Free and open | Clouds hide the rainy season, the time that matters most |
| [Sentinel-2 cloudless](https://eox.at/2025/03/sentinel-2-cloudless-2024/) (EOX) | A picture put together from a year | 10 m, by year | 2016: CC BY 4.0. 2018 to 2024: CC BY-NC-SA 4.0 | Not one date, so it can't serve as a dated picture |
| Landsat | Pictures | 30 m, from the 1980s (coarser from 1972) | Public domain | In use in two stories |
| OpenStreetMap | Named canals | Varies by country | ODbL 1.0 | Must stay apart from our other data, as the hot springs do. A canal not mapped is no proof of none |

Regional sources are chosen with each pilot, not before.

## 4. Changes to the data model

Small additions to what exists. No second registry, no graph database, and no profile for single fields, ponds or ditches.

- **New kinds of thing in the registry:** `canal` (a line) and `irrigation-system` (a network or district, with an area). Reservoirs and
  farm reservoirs stay lakes (`bl-`), dams stay `dam`.
- **New links:** a canal or system `takes-water-from` and `returns-water-to` a river or lake, and is `part-of` a system. `canal-to` stays, and can name its canal.
- **Passage is its own field**, never implied by a link: `documented`, `blocked`, `seasonal` or `unknown`, with a source. The default is `unknown`. The same for gates, pumps and locks.
- **A place can be several things at once:** farmed, seasonal wetland, built, floodplain. Each has its own source.
- **Indicators in one form:** value, unit, area it stands for (sub-basin, upstream, lake catchment, district), dataset and version, year, cell size, method, and kind of evidence.
- **Six kinds of evidence, never merged:** mapped farmland; irrigation inferred or reported; water seen by satellite; habitat described in
  print; a record of the species; a measurement on the spot.
- **Every picture or layer says** its source, day or period, and whether it is true color, false color, radar, a water map worked out from pictures, or a model.

## 5. Limits that every page must respect

- Cropland is not always irrigated, irrigated land is not always flooded, and rice does not prove standing water.
- Water seen from space is not proof of a home for a fish. Dry in a picture is not proof of no water.
- A record near a field does not show that the animal lives in the field. Only a label or a paper can.
- A canal that joins two rivers does not show that a fish can pass.
- A figure for a basin is not a measurement at the collecting place. Cells of 9 km say little about a small level 8 basin, so small basins get a range or no figure.
- Each source has its own years: about 2005, 2010 to 2012, 2021, 2024. Two of them side by side are no trend.
- Pictures say nothing of breeding seasons, survival or what a species tolerates.
- Farmland is private land. The page says that a mapped place is no invitation to enter or collect.

**Sensitive species.** The present policy holds for every new view. Besides: no dated close-up opens at a record of theirs, and no figure worked out from their exact
point (distance to a canal, flooding at the spot) is shown or exported, because several such figures together give the place away. For them, figures stop at the river basin.

## 6. Phases, work and order

| Phase | What | Work | Needs first |
| --- | --- | --- | --- |
| A | Audit: year, version and license of the irrigation and land-use columns; does GIEMS-D15 count paddies; choose how to color the map | Low | The owner's go |
| B1 | Irrigation on `/habitat` and `/compare`, with its year, shown only where it says something | Low | A |
| B2 | Map coloring by irrigation; the upstream figures | Low if a small separate file works, else high: a new shared base and all maps again | A; GBIF's Philadelphia fault mended, if maps are rebuilt |
| C | Rice and seasonal water for each basin, worked out offline; one pilot region | Moderate | B1; licenses in writing; pilot chosen |
| D1 | A repeatable way to make dated picture sets for a chosen place, stored as our own files | Moderate | Pilot chosen; the sensitive rule built in and tested |
| D2 | Sharp pictures of any place on any date | High | D1 found useful; the owner's yes to a service and its cost |
| E | Canals and irrigation systems as entities, a few only | High | Knowledge graph and reservoirs settled; D1 |
| F | Stories and case studies, and only then more regions | By story | Evidence from C, D1 or E |

**Two changes to the brief's order, for the owner to judge.** B is split, because its parts differ so much in cost. D is split too, so that the
cheap half (D1) can go along with C: a pilot on rice fields without pictures of the wet and dry season would miss its point. D2 stays last but one.

**D2 and the static design.** The site serves ready files and runs no image service. Sharp pictures of any place on any date need either such a service or
a browser that reads the satellite files itself. Neither is tested, and neither may be added without the owner's approval of its cost.

**Cost to the site.** B1 adds nothing to load. Figures for C go into files of their own, read only when a page shows them, never into the first load of the map. World rasters at
10 to 30 m stay offline. Size, build time and requests are measured on the pilot before anything is made for the whole world.

## 7. What it depends on

The brief's order of all initiatives, with their state on January 1, 2027:

1. **Entities and links** (`data-pipeline/registry/`): first phase on staging; later phases wait for the owner. Phase E needs them.
2. **Provenance:** maps, lakes and links carry theirs. Indicators from rasters need the form in section 4. Phases B to D need it.
3. **Lakes and reservoirs:** 63 on staging, inside the goal of 60 to 75. Phases D and E build on them.
4. **Flagship history cluster:** the Tanganyika expedition page is on staging, for the owner's review. No technical tie; it goes first.
5. **Phases A and B1** of this plan: the earliest that could start.
6. **Cenotes and groundwater:** a plan of its own, still to be written. It must not be pressed into surface drainage. The two meet only
   where a source shows it: pumping, recharge, runoff, drained wetlands.
7. **Phase C**, with D1.
8. **Phase D2.**
9. **Phase E.**

Also: the next shared base (`docs/large-maps-plan.md`, deeper tiles and nested borders) is the cheapest moment to add irrigation and the upstream columns. Ask
then, even if nothing else here has begun. Another brake is GBIF's Philadelphia fault (ROADMAP.md, "Open or partly done"): no map is rebuilt until it is mended.

## 8. Demonstrations

In the order recommended. Each starts with a search for published habitat evidence, and is dropped if there is none.

1. **Sacramento Valley.** Recommended first. The site has the whole river already, flooding of rice fields is managed there, and native and introduced fishes can be told apart. Still to
   confirm: surveys of wild fishes in the fields and canals. A known [study in the Yolo Bypass](https://caes.ucdavis.edu/node/3446) put young salmon into flooded rice fields, which shows that they can grow there, not that wild fish live there.
2. **Mekong Delta.** Tonle Sap upstream has its season slider already. The best place to set a natural flood beside a managed one.
3. **Japan's ricefishes.** The ricefish map exists. The link between paddies, ditches and streams is the story, if the papers bear it out.
4. **Central Thailand:** wild bettas and gouramis. Scientifically strong, but several are sensitive, so it can show basins only.
5. **Nile Delta.** Follows from Lake Nasser and Nubia. Best after Phase E.
6. **African seasonal wetlands.** The lagoon in Mozambique is a natural pool to compare with. Only with a documented case of farming on a killifish's habitat.

Panama (Gatún Lake, and the story of the fish in the locks) is built, and is the model for canals in Phase E. Story ideas in the brief wait for Phase F.

## 9. Before any work begins

1. The owner says go, and for which phase.
2. Items 1 to 4 of section 7 are settled, or the owner moves this forward.
3. For each dataset: license and right to pass it on, in writing, for the data itself and not only for its paper.
4. A pilot region, with published evidence that the animals use these waters.
5. The sensitive species rule for dated pictures and worked-out figures is agreed and has a test.
6. Size, build time, requests and any running cost are estimated. A paid or live service needs its own approval.

**Done means** (from the brief): present pages still work; farm waters and natural waters are told apart; irrigation, rice and flooding stay three separate figures; every
picture has its true date and credit; nearness is never given as proof of habitat, nor a canal as proof of passage; figures can be made again from a written method;
protections hold; pages stay ready files; and the tools serve more than farmland.
