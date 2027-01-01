# Quality passes of January 1, 2027: tracker

Three passes the owner asked for on January 1, 2027 (staging only): functional defects, scientific accuracy, research workflows
and accessibility. Starting revision: `f3698de` (staging). The specification that the request refers to
arrived during pass 2 (21:14 UTC); the finished work was then checked against it.
States: confirmed, already resolved, not reproduced, intended, limitation, deferred.

Baseline at the start: 1,022 node tests, 465 and 127 Python tests and the type check passed. Loading in a local copy, median of three:
crayfish map 2.95 s, whole Rhine 0.39 s, Lake Volta 0.31 s. After pass 1: 2.64 s, 0.37 s, 0.30 s. All scripts, zipped: 1,145 kB, then 1,150 kB.

## Pass 1: functional defects

| Issue | State | What was done |
| --- | --- | --- |
| GBIF taxon links | Not reproduced | GBIF uses Catalogue of Life keys since 2026: `gbif.org/taxon/<key>`. 400 random keys asked of GBIF: 399 known, 1 not answered (too many requests). |
| Species filter on another map | Confirmed, fixed (the coho salmon itself: see the matrix below) | `forOtherMap` in `viewstate.ts`: a list of species, its label, a species report, group colors, overlays and risk stay behind; view, years, places, background and a family or genus go along. |
| Group descriptions, crocodilians on the Rhine | Confirmed, fixed | `groupAbout` in `riverlife.ts` first says what is true of the group in this river. Fewer than five crocodilian records far from home are uncertain records, whatever the record says. |
| Export map | Works with WebGL; confirmed without | The simplified map now exports as PNG or PDF with key, credits, DOI and QR code. |
| `/rivers` | Confirmed, fixed | `REDIRECTS` in `build_dist.py` writes `_redirects`; `dev_server.py` reads the same list. Also /places, /collectors, /museums, /publications, /genera. |
| Country and group filters in the address | Map: `pl=MY` worked, `country=MY` did not (see the matrix below). `/place`, `/river`: confirmed, fixed | `group`, `standing` and `q` in the address; a reload and a link show the same list. |
| Lake pages in search | Confirmed, fixed | A lake's own name is a best match: first with the word lake, after a country, river or fish of that name without it. |
| Late search answers | Header, map and river searches: already resolved. US watershed search: confirmed, fixed | A sequence number drops the answer to an earlier line. |
| Fish words for other animals | Mostly resolved before; five texts fixed | Species pages of crayfish, mussels, shrimp, frogs, crocodilians and mammals were read through. The footer's recommendation of the fish name extension is intended. |
| Spelling | Confirmed, fixed | Eleven everyday names misspelled or misplaced in the Catalogue of Life (`USUAL` in `species_lite.py`). The old spelling still finds the species. |
| Close-button signs | Not reproduced; made safe | The sign ✕ is missing in some fonts. Every close button now uses ×. |
| Species names in a narrow side panel | Confirmed, fixed | Names take a second line instead of ending in "…". |
| Quiz feedback | No quiz exists; the stories end in a question | "Check your answer" on the six stories whose question has one answer that the story's sources give. The other questions are open ones. |

## Pass 2: scientific accuracy

| Issue | State | What was done |
| --- | --- | --- |
| Identifiers (GBIF, Catalogue of Life, IUCN, FishBase, Catalog of Fishes) | Links right; spread over the code | One module writes every outside address: `taxonlinks.ts`. Species keys are keys of the Catalogue of Life's extended release, which GBIF has used in `/taxon/<key>` since 2026. Where we hold no identifier the link is a search by name and says so. 3,140 of 3,328 genera now have their own identifier (`genus_ids.py`); the rest get a search. |
| Fishes, mussels, crocodilians… in the summary of a river | Confirmed, fixed | Written from the groups with records (pass 1). Whole Rhine: 182 species, 145 of them fishes, no crocodilians. |
| Whole rivers: environment | Confirmed, fixed | The land and climate figures shown for a whole river were those of its lowest basin. Now only what can be read at the mouth is given (discharge, regulation by reservoirs), with the reason why the others are not averaged. |
| Lake counts | Confirmed, fixed | See "What the numbers on lake pages count" below. |
| Lake Kutubu | Confirmed, fixed | *Gambusia affinis* (on the list) and *G. holbrooki* (in the records) stay two names; the page says that they may be one fish. Possible and certain introductions are counted apart. |
| Lake Volta | Both numbers right; labels wrong | 69 names in the periods = 43 species counted for the lake + 26 that only may be from it. The page now adds the two up. All other dammed lakes add up as well. |
| Lake Poso | Confirmed, fixed | Nine endemic *Caridina* from Klotz et al. 2021 (ZooKeys 1009). The Red List badge of an introduced species reads "VU worldwide" and says that it is for the species as a whole. |
| Red List codes on lake pages | Found here, fixed | 1,251 rows lacked a code that the maps have. Threatened species, Lake Victoria: 27 before, 55 after; Malawi: 30 and 34. |
| Species on a list but without a record, or without a map (Lake Pátzcuaro's achoque) | Already told apart | "We have no map of it, so it is not in the numbers above." Crayfishes of Pátzcuaro: added from the literature, with the doubt about their endemism. |
| Records per map and in all | Intended, now explained | The overview of maps adds up every map; a record on two maps counts twice. The page gives both totals, read from the release. |

### What the numbers on lake pages count

The same rules are behind the tiles, tables, periods and CSV (`lakepage.ts`, `rowsOf` and `tilesSay`; `lakedata.ts`).

| Term | Rule |
| --- | --- |
| Species counted for the lake | On a published list of the lake and recorded there ("On a published list"), or with records inside the lake's outline ("Recorded, not on the list"). |
| Possible | Recorded only within 500 m of the shore, or by a label that names the lake, and on no list. Shown, not counted. |
| Needs checking | One or two records that a full list leaves out, or a fish known only from another lake. Shown, not counted. |
| Shore | Stretches with records of a species of the lake. A map of records, not a separate count of species. |
| Rivers in, catchment | Species of the basins that drain to the lake. Listed by themselves; they don't add to the lake's number. |
| Before the dam, filling, after, no year | Every name recorded in the lake or within reach of its shore, by the years of its records, possible and doubtful ones as well. One species can stand in several periods. The page adds up how this leads to the number at the top. |
| Brought in by people | A list or register says so for this lake or country. "Possibly": the sources differ, or a name is uncertain. |
| Listed, no record | On a published list for the lake, with no usable record. Never in the headline number. |
| Endemic | A published source says so for this lake. Never concluded from records being in one lake only. |
| Distinct species | Accepted names of the Catalogue of Life; synonyms count once. Two accepted names that may be one fish stay two, with a note. |
| Threatened | Red List VU, EN or CR of the whole species. An introduced species is not counted among the lake's threatened ones. |

## Pass 3: research workflows and accessibility

| Issue | State | What was done |
| --- | --- | --- |
| Everyday names in other languages | Confirmed, fixed | `groupwords.ts`: some 350 names of groups in ten languages, read from Wikidata (CC0). "piraña", "pirana", "пиранья" lead to *Piranhas and pacus*; the species *Jupiaba pirana* stays below. A group is never shown as one species; no word is our own translation. |
| US watershed search (HUC-8) | Was folded already; now last and named by its country | "In the United States: find a watershed". Nothing was taken away. |
| Maps without WebGL | Confirmed, fixed | The key says that the colors count records and do not show families; on the watch list, that native basins count too. People's pages say that the map needs WebGL and that the numbers are below. |
| Observation preview before signing in | New | `contribpreview.ts`: fields, evidence, precision, sensitive species, review, license, credit, and that our map and GBIF are two steps. No field, no button that sends, no request. |
| From a paper to the right map | Confirmed, fixed | A list that one map covers opens that map. A mixed one says that it is read against every map. Without WebGL it used to stand before the killifish map. |
| From a paper to Darwin Core | Order was unclear; export was safe | Six steps above the results, and four states told apart: named, reported from here, recorded here, still missing. Only ticked species with a source are saved; no place, coordinate or date is made up. |
| Comparing a list with a river, without WebGL | Found here, fixed | It waited 40 seconds and gave up. It now reads the basin's lists without the map. |
| Close buttons | Names, keyboard and focus were there; some too small | At least 44 by 44 pixels on phones and touch screens. |
| Species names in narrow lists | Kept in full | Names take a second line. Shortening to *P. modestus* is not necessary then, and two genera of a list may share a letter. |
| Museum and collection links | Already there | Records, museums and people link by the numbers GBIF and Wikidata give. No link is built from a guessed number. |

## The specification's matrix

Local copy of the branch with staging's data, Chromium, with WebGL (software) and without, January 1, 2027.

| Test | Before | Now |
| --- | --- | --- |
| *Cyprinodon diabolis*, *Astyanax mexicanus* | Links right | Right: GBIF and Catalogue of Life share the key (33HLW, 687DP); IUCN and Catalog of Fishes by name |
| Gobies, `genus:Periophthalmus` | *Oncorhynchus kisutch* offered | Only the map's own species. **Cause: one file of visitors' approved observations was drawn on every map** (`approvedOnMap` in `types.ts`) |
| Gobies and `country=MY` | Dropped | Read as `pl=MY`, the site's own word for it. Share view and embeds carry it; removing the filter removes it |
| Whole Rhine, groups | "… and crocodilians" | Only groups with records |
| Whole Rhine, environment | The lowest basin's figures | Two figures at the mouth, and why no others |
| Kutubu, Volta, Poso, Pátzcuaro | See pass 2 | See pass 2 |
| Release catalogue | Two totals without a word | Both explained, read from the release |
| Lake Tanganyika, Malawi, Nyasa, Lake Nicaragua, Cocibolca, Lake Volta, Gatún, Gatun, Caspian Sea, Xolotlán, Lake Kariba, Nasser, Titicaca | Some below a basin | The lake is the best match (the country Malawi before the lake). "Gatun" no longer offers the river Katun |
| `piraña`, `pirana`, `piranha`, `piranhas`, `pirarucu` | *Jupiaba pirana*, rivers | The group first; pirarucu is *Arapaima* |
| `/rivers` | Killifish map | `/river`, with what follows the question mark |
| Any other unknown address | Killifish map, status 200 | A page that says so (`404.html`), status 404 |
| `?dataset=` with an unknown map | Killifish map without a word | A note with the way to the maps |
| Quick typing | US watershed search could show old answers | Fixed in pass 1 |
| Crocodilians, shrimp, crayfishes, mussels, frogs, mammals | Some fish words | Search box says species; what is left speaks of fishes on purpose (other maps, the counts of sampling bias) |
| Export map | Silent without WebGL | PNG checked as files: desktop, phone, without WebGL. The country filter now stands in the picture's heading |
| Watch list without WebGL | No key | Key and its limits |
| Stories' questions, observation preview, papers | See passes 1 and 3 | See passes 1 and 3 |
