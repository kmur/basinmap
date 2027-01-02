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
