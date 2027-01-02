# Quality round 2 (January 2, 2027): tracker

Findings of outside tests (simulated judges of the GBIF challenge, clubs of cichlid, killifish and livebearer keepers, anglers, researchers of
mammals and mussels), checked one by one and worked through in three passes. Staging only. Starting revision: `3129b40` (staging). The first
round stands in `quality-passes-tracker.md`.

States: **confirmed** (and what was changed), **resolved before**, **not reproduced**, **intended**, **uncertain** (science or source data), **later** (roadmap).

A note on the tests: many of the reports come from a browser without WebGL graphics. Several "missing" things were only missing there.

## Pass 1: functions, navigation, separation of the maps

| No. | Finding | State | What was found and done |
| --- | --- | --- | --- |
| 1 | Species list of another map in the filter (coho salmon) | Resolved before | Checked on the killifish, cichlid, goby and mammal maps: the hidden list holds only "All species". |
| 1 | Yellow sunfish (*Pristolepis*) and molly "in Sunfishes and black bass" | Confirmed, fixed | One everyday name of two fishes was joined into one search row over two maps (*Lepomis gibbosus*, *L. gulosus* carry these names in the Catalogue of Life). Rows are joined only when the species' keys agree (`speciesInMaps`). |
| 1 | FishBase link of *Apistogramma cacatuoides* in the report of *A. agassizii* | Intended, wording changed | It is a source of the text about the genus, shown in every report of its species. The list of sources now says that it belongs to the genus. |
| 2 | Report stays on the former species | Confirmed, fixed | A choice of species now moves map, report, title and address in one step (`reportFollows`), also back, forward and while a report loads. |
| 3 | False "nothing found" on /stories; old species in the address; Tennessee "Kentucky Lake" | Confirmed, fixed | Searching, nothing found and failure are told apart. A whole river is called by its own name while it loads. |
| 4 | Middle Guadalupe, Lower San Antonio; Guadalupe River behind Guadiana | Confirmed, fixed | US watersheds are found by every search box and say what they are; a river of the very name stands first, and a state or country after the name counts ("Guadalupe River Texas"). No country is preferred as such. |
| 5 | darter, Chromaphyosemion, discus, Symphysodon, platy, goodeid, guppy, Lucania goodei | Confirmed, fixed | A group that has an English name leads to its families and genera; names of today come before synonyms; stories are found by the species they show; an old killifish genus leads to its history. |
| 5 | *Symphysodon haraldi* | Uncertain | The Catalogue of Life treats it as a synonym of *S. aequifasciatus*; the search finds it there and says so. |
| 5 | TZL on /bag | Confirmed in part | Letters typed alone are read as a collecting code. No list of these codes exists and no killifish record on GBIF carries TZL, so the page says that instead of guessing. |
| 6 | Story Maker: site header in the frame, tips that follow to other pages, "Opening the map…" for good | Confirmed, fixed | Only the search stays in the frame; its tools keep their state to themselves; without WebGL the page says that no view can be added and what still works. After 45 seconds it offers to load the map again. |
| 7 | Without WebGL: comparing basins opened a river page | Confirmed, fixed | Two basins are chosen on the simplified map and compared by species, with the note that climate and habitat need the full map. |
| 7 | No maps on /genus and /collector | Confirmed, fixed | `stillmap.ts`: the same basins, shores and places in the same colors on a still picture. Also on /tree, /place and in the species report. |
| 7 | Shifted overlay on Yucatán | Not shifted; badly framed, fixed | The outlines fit the coast. The range lay at the lower edge, under the note. The picture is now cut to the basins that hold the records. |
| 7 | Controls without effect | Confirmed, fixed | Dots, years, record filters, transparency, Fit records and three tools step back on the simplified map. |
| 8 | "Records on GBIF" vanishes when GBIF is silent | Confirmed, fixed | The tile says that it waits, or that no answer came, with "Ask again". Requests end after 20 seconds. |
| 8 | DOI with spaces | Confirmed, fixed | `doiInText` in `speciesrefs.ts`; only what has the form of a DOI becomes a link. |
| 8 | "Names" stops too early | Confirmed, fixed | Parts that load above the section pushed it away; the place is set right until nothing moves. |
| 16 | "No basin positions for this list yet" (mammals, mussels) | Confirmed, only without WebGL; fixed | The list now reads the view of the simplified map: 32 mammals, 911 mussels. |

Checked: killifishes, cichlids, sunfishes, silversides, gobies, mammals, mussels, crocodilians, shrimp and crayfishes, each on a desktop and as an
embedded map, with and without WebGL, five of them on a phone: no script errors, nothing wider than the screen.
New tests: `tests/round2.test.mts`.

## Pass 2: science, classification, reports

| No. | Finding | State | What was found and done |
| --- | --- | --- | --- |
| 9 | Platypus "possibly introduced" in the Murray | Confirmed, fixed | The Australian checklist of GRIIS says "native\|introduced". GBIF has no such value, leaves the field empty, and we read empty as introduced. `griis_scope.py` reads the checklist's own words: 70 species and country pairs say "native and introduced", 30 "uncertain" (`griis-scope.json`). The first no longer make a river's animal "possibly introduced"; the page says that people also brought it to other waters of the country and that the list does not say which. Now "presumed native", 967 records. |
| 9 | Lists of a part of a country | Confirmed, fixed | GRIIS has own checklists for Hawaii, Alaska, the Azores, Madeira and others, all with the code of the country. 38 species (bluegill, largemouth bass, channel catfish) stood as introduced to the United States or Portugal because of these lists alone. They count there only. |
| 9 | *Poecilia wingei* in Spain | Intended | On no GRIIS list. Four records of 2022 in the Canary Islands; no publisher states an origin, so "Stated introduced" is empty there, while the river page calls it an uncertain record by our own rule (few records, far from home). Two statements of two sources. |
| 10 | Carp, "holotype by 1758" of Nordmann | Confirmed, fixed | "By 1758" was our conclusion from the year of the name. Undated types now say "Undated" (2,483 species). Where the collector is honored in a later merged name, or the name is older than 1800, the specimen is shown after the name as "listed by the museum as holotype, not confirmed". Museum data and link are unchanged. Dated later types, such as neotypes, stay as they were. |
| 10 | What MNHN 0000-3375 is | Uncertain | Most likely a type of *Cyprinus nordmannii* Valenciennes, 1842. Only the museum can settle it. |
| 11 | GBIF addresses with 33HLW, KTXGM, 33HRJ, 3S5Z9 | Intended | gbif.org/taxon/ with Catalogue of Life keys is GBIF's own address since 2026 (399 of 400 tried were known in the first round). |
| 11 | IUCN search links | Limitation | We hold no assessment numbers and do not guess them. The search by name works. |
| 12 | CN for Canada; numbers in place of names | Confirmed, fixed in pass 1 | Translated where the USGS file is read (`areaWords` in `huc8.ts`), nowhere else. |
| 13 | *Macrognathus meklongensis* and the Mekong | Confirmed, fixed | Our source (ETYFish) itself writes Mekong. The first specimens are from the Khwae Noi, a river of the Mae Klong. Corrected with a note. `named_after.py` now lists every name that fits another river of the same country as well; the other 14 were looked at and stand. |
| 14 | *Skiffia francesae* open to the climate tool | Confirmed, fixed | The list of sensitive species held CR, EN and VU only. EW is added for all maps and for submissions (12 species). The tool is also kept back by the species' own category and while the list has not loaded; before, a list that failed to load opened it. |
| 14 | Extinct species (EX) | Intended | No living population to protect. They are not marked sensitive. |
| 14 | Two names of one tool | Confirmed, fixed | "Similar climates" everywhere. |
| 15 | Platypus from 1599 | Confirmed, fixed | A placeholder: 46,616 records of the Tasmanian Natural Values Atlas carry December 31, 1599, and 26 of a Japanese museum December 31, 1598. `PLACEHOLDER_DATES` drops them in new builds, `falseyears.ts` corrects the 19 species and 3 basins in the present ones. Other records from before 1700 (Spain's surveys of 1575 to 1581, the fisheries off Newfoundland) are real and stay. |
| 16 | Potomac without mammals | Not reproduced | The list holds four mammals, all nine basins. |
| 16 | 33 or 32 mammals | Intended | The baiji is on the map's list and has no usable record. Explained in pass 3. |
| 17 | *Cyprinus acutidorsalis* twice | Confirmed, fixed | Two entries of the Catalogue of Life by different authors. Not merged, since they are not proved to be one species; their authors now stand beside them (six pairs, `homonyms.ts`). |
| 17 | 1,632 / 116 or 1,634 / 117 | Confirmed, fixed | Two records whose place is only a country had been taken out on one page. Now on all (`mapsWithout`). |
| 17 | *Symphysodon* 31 / 30, *Austrolebias* 51 / 50, *Xiphophorus* 29 / 27 / 28, pupfish, *Ameca*, *P. wingei* | Intended, explained | One mapped record outside any river basin; provisional names of the Catalogue, counted on the map and listed apart on the genus page (now said there); records known only by country; strays, which the family tree leaves out and counts under the map. |
| 17 | *Tropheus moorii* twice at Lake Tanganyika | Not reproduced | One row, in the lake's list and in the search. |
| 18 | Timeline sentence ignores the filter | Confirmed, fixed | It counts the chosen species and says what the bars show. |
| 18 | 18,771 and 18,245 records | Intended, explained | 524 not named to a species, 1 of an uncertain species, 1 of a sea fish. Shown with every estimate. |
| 19 | Aquarium, import, university collection | Confirmed, fixed | Recognized in several languages, listed as not wild with their own words. Certain places far from home (Durban) are told, not shaded. |
| 19 | "Monterey, USA" under Mexico | Confirmed, fixed | A label that ends with another country than its record gets no place; both are named. |
| 20 | "livebearer or lampeye" | Intended | In the Catalogue of Life the African lampeyes belong to Poeciliidae. It describes the family, not *Xiphophorus*. |
| 20 | *P. wingei* freshwater, genus also brackish | Intended | The species' badge is its own; the text is headed "About the genus". |
| 20 | Desert pupfish endangered or Vulnerable | Confirmed, fixed | The story names United States law and the IUCN Red List apart. |
| 20 | Gunther in the citation | Intended | The citation is given as its source writes it; the author's name is Günther everywhere else. |
| 20 | *nigrofascaitus*, "Endlers guppy" | Confirmed, fixed | The first is marked as misspelled in its source; names with brackets are no scientific synonyms. |
| 20 | *Garcialebias* "is now" *Austrolebias* | Confirmed, fixed | The page tells of the split of 2023 and that the Catalogue of Life does not follow it. |

New tests: `tests/round2science.test.mts`. No map was rebuilt; `species-lite.json`, `named-after.json` and `griis-scope.json` were made anew from the published releases.

## Pass 3: wording, layout, links and access (items 21 to 28)

| No. | Finding | State | What was found and done |
|---|---|---|---|
| 21 | "fish" on maps of mussels, mammals and others | Confirmed, fixed | Search hints, chips and empty notes follow the animals of the open map; the example in the search box is taken from that map's own species. Baikal's page speaks of its animals. |
| 22 | Everyday names in lower case or odd case ("iberian nase") | Confirmed, fixed | One shared rule (`namecase.ts`, the same in `species_lite.py`) capitalizes only known places, peoples and persons. Both versions agree on all 17,281 names. 306 names corrected. |
| 22 | The name repeats the scientific one | Confirmed, fixed | 51 names that only repeat genus or epithet fall back to a real everyday name or none. Agone, Arapaima and Hippopotamus stay, for they are the everyday names. |
| 22 | "1 records", "1 species are" | Confirmed, fixed | One function counts in words (`count.ts`), used in 39 places. |
| 23 | Gray story pictures | Not reproduced | All cards had pictures; the cause is most likely a slow answer of GBIF. After three seconds the map's picture now takes their place. |
| 23 | "Loading the map…" does not end in "Three lakes" | Not reproduced; without WebGL improved | The map came within 5 s. Without WebGL the picture stays, the text opens and the simple map is linked. |
| 23 | Quiz tells right from wrong by color only | Confirmed, fixed | Signs and words ("your answer", "right answer"), and `aria-pressed` for screen readers. A hovered answer had too little contrast; fixed. |
| 24 | Cut-off titles and long country lists | Confirmed, fixed | Titles wrap, scroll lists leave room for the bar, lists of more than twelve countries are folded behind their number (guppy: 81). |
| 24 | Order of countries | Confirmed, fixed | Sorted by name, those with "invasive" first. |
| 25 | Mussels without links out | Confirmed, fixed | MolluscaBase and WoRMS by AphiaID from ChecklistBank for 2,815 of 2,889 species. The other 74 get no link. Never built from a name. |
| 25 | Mussels without a family | Confirmed, fixed | 173 genera carry Unionidae, as MolluscaBase has it, and so get a family tree. |
| 25 | No Red List badges on Lake Erie's mussels | Intended | All 56 have their category in the data; lists show a badge for near threatened or worse, as for fishes. |
| 25 | MUSSELp, NatureServe | Later | No way to check their species addresses from here. |
| 25 | Species without records look like a gap in the map | Confirmed, fixed | The family tree says what "no records" means and links to the species' own explanation. This also explains 33 and 32 mammals (the baiji). |
| 26 | "0 people and 6 expeditions" | Confirmed, fixed | "6 expeditions"; they follow the order chosen, each order with its own explanation. |
| 26 | Thayer Expedition stands under T | Intended | The article does not count. |
| 27 | Embed help lists few maps | Confirmed, fixed | All maps with their names, from the catalog itself; four example lists. |
| 27 | Addresses of the live site on staging | Intended, explained | Code for other sites must point to the public address; test copies say so. |
| 28 | Six steps as 5 and 1 on /papers | Confirmed, fixed | 3 and 3, on tablets 2 and 2 and 2, on phones one below the other. |
| 28 | Gizzard shad as a catch in the Guadalupe | Confirmed, fixed | Shads, minnows and silversides have their own line, "Food and bait fishes here". They are not removed. |
| 28 | Lake Fork as a HUC-8 watershed | Resolved before | The search says "US watershed (USGS HUC-8 12010003) · TX · the land that drains there, not the lake itself". Streams of that name are listed as rivers. |

New tests: `tests/namecase.test.mts`, `data-pipeline/tests/test_name_case.py`; more in `griis`, `taxonlinks` and `explore`. No map was rebuilt.

## Last check over all three passes

- **Found here:** `/?species=Cyprinus carpio` (a name where a number belongs, an address `ROADMAP.md` promises) only said that it is no species ID. Confirmed, fixed: the name is looked up (`speciesNameIn`, `/api/resolve`) and opens like a link with the number. A name nobody knows still gets the note.
- **Pages:** platypus, *Epioblasma torulosa* and common carp reports, embeds, rivers, lakes, genera, papers, stories, collectors, embed help and places, at 1,280 and 360 px, with and without WebGL, each as a first visit without signing in. No script errors, nothing wider than the screen, no picture without a text, no repeated ids.
- **Speed, old and new build side by side** (median of the last two of three loads): crayfish map 2.86 and 2.89 s, whole Rhine 0.41 and 0.43 s, lake page 0.34 and 0.34 s. Main script 289 and 293 kB zipped; all scripts together 1,240 and 1,270 kB. The mussel numbers (16 kB zipped) load only on the mussel map.
- **Not checked:** signing in with ORCID and sending an observation; MolluscaBase's and WoRMS' own pages, which refuse automatic visits from here (the numbers come from ChecklistBank's copy).
