# Quality round 3 (January 2, 2027): tracker

Scientific accuracy and checks of the data, after three rounds of simulated judges and bug hunters (27 persona reviews, six bug sweeps, all
in browsers without WebGL). Staging only. Starting revision: `bfbf776` (staging). Earlier rounds: `quality-passes-tracker.md`, `quality-round-2.md`.

States: **confirmed** (and what was changed), **resolved before**, **not reproduced**, **intended** (and what now says so), **uncertain** (science or source data), **later** (roadmap).

## Pass 1: scientific accuracy, data, counts

| No. | Finding | State | What was found and done |
| --- | --- | --- | --- |
| 1 | GBIF links with keys such as `33HRJ` are broken | Not reproduced | They are valid. GBIF took the Catalogue of Life's extended release as its taxonomy in 2026, with its keys. All eleven examples answer at `api.gbif.org` with the right accepted name, and its own pages have this form (`/taxon/33HRJ`). Tests now cover one species of each map, fishes or not, and genera. IUCN stays a search: we hold no assessment numbers. |
| 2 | Lake headers and tabs count differently (ten lakes) | Confirmed, fixed | One cause: the header counted the animals in the lake, the buttons also those recorded only beside it. Both now come from one list and say "83, +7 beside it". Animals whose standing is open are "possibly introduced", no longer "introduced". The same list joins older names, so a few totals fell by one or two (Erie 207). Checked for all 71 lakes at every build (`tests/invariants.test.mts`). |
| 3 | "16,401 basins" on the poison frog map | Confirmed, fixed | That was the number of basins the map draws. "About the data" now gives basins with records (456), those with a record named to species (427), and basins drawn. Counts come from the manifest (new builds) or `map-views.json`. Map squares (tiles) are named as such. The 5,656, 427 and 2,975 of the test are the basins with a species; its 1,452 crocodilian "basin tiles" are map squares. |
| 4 | Real introductions hidden as far-off records (weather loach, snakehead, silver and bighead carp) | Confirmed, fixed | A far-off group now stays when the country lists the species as introduced (GRIIS, whole-country lists only), unless the records are captive, at the middle of a country, or at a place GBIF marks as in the wrong country. On the rebuilt maps: weather loach 560 hidden records to 25, northern snakehead 136 to 17, bullseye snakehead 203 to 105; loaches together 1,084 to 141, snakeheads and gouramis 718 to 260. Points that stand for a whole country (271 and 584) are now counted as such and no longer as strays. No species is exempt by name. |
| 5A | Sterlet "possibly introduced" in the Caspian Sea | Confirmed, fixed | Read from Kazakhstan's and Russia's national lists, which also hold other waters. The lake's own list and the countries' native ranges now come first. |
| 5B | *Anodontites trapesialis*, *Dendrobates leucomelas* "possibly introduced" in the Amazon | Confirmed, fixed | A national list of one country beside the basin spoke for the basin. Settled by country now; for the mussel a curated line, since its range covers the Amazon in the literature but no list says so. |
| 5C | Lungfish and *Astyanax argyrimarginatus* beside Lake Titicaca | Confirmed, fixed | The lungfishes are fossils from Laguna Umayo (Paleobiology Database). The *Astyanax* was caught at Vila Cuiú-Cuiú on the Tapajós and carries mistyped coordinates. Fossils and points more than 300 km outside their stated country were taken out of 23 lake files and out of the build. |
| 5D | *Melanosuchus latrubessei* mapped as a living caiman | Confirmed, fixed | A fossil recorded as a plain specimen. 15 such taxa with records on seven maps lose their dots, basins and counts; their reports say why. Lists: `fossils.ts` and `exclusions.py`. Species that died out in our time stay. |
| 5E | Madeira in Spain | Confirmed, fixed | One level 6 basin holds Madeira and the Canary Islands; it was named for the larger part. It and 43 others that join islands of several countries now carry all names. |
| 6 | Wrong everyday names | Confirmed, fixed | The Catalogue of Life files some names under the wrong animal. All names were compared with FishBase (539 candidates, read by hand): about 20 are taken out. A species no longer goes by another's usual name when it has a better one ("sand goby" stood for four fishes). *Zacco platypus* was "freshwater sprat", now "pale chub". |
| 6 | Largemouth and Florida bass | Uncertain, said | Until 2023 both were *Micropterus salmoides*. Old records can be either, so the name is now "Florida or largemouth bass", and the report explains the split. |
| 6 | "sturgeon" leads to the pallid sturgeon, "molly" finds the warmouth | Resolved before, sturgeon name fixed | "White sturgeon" leads to *Acipenser transmontanus* only. |
| 6 | Two inconnus in Great Slave Lake | Confirmed, fixed | *Stenodus leucichthys* lives in the Caspian basin only; northern records under it are joined to *S. nelma*, with a note. |
| 7 | `/embed` lists 67 maps with a test copy | Confirmed, fixed | `publicmaps.ts` and a `visibility` mark in the catalog, set by the register of maps (`data-pipeline/datasets/`). |
| 7 | "Thirty-three mammals" | Confirmed, fixed | No number any more; comes with the next publication of a map. |
| 7 | Poison frogs: Argentina, Trinidad "0 sp, 3 rec" | Intended, now said | Real records that GBIF names only to family or genus: "none named to species". |
| 7 | *Austrolebias* 51 or 56, sunfishes 44 or 49 | Confirmed, fixed | The lists also held species without a mapped record. They are now counted apart. |
| 7 | Common carp: 2,255 or 2,249 basins | Intended, now said | Six basins hold only records that fail our checks: "2,249 basins whose records pass our checks (of 2,255)". |
| 7 | Collectors: 132 by role, 137 in all | Confirmed, fixed | Five people who looked after collections had no button: "Other museum work". Each person is listed once, which the page says. |
| 8 | "Nothing is hidden" on protected species | Confirmed, fixed | The sentence now says that publishers leave places out and that our pages on collectors do too. |
| 9 | Checks at build time | Done | See AGENTS.md, "Round 3". Hard failures stop the tests; shared everyday names are printed for a person to read. |

## Pass 2: failed states, loading, addresses

| No. | Finding | State | What was found and done |
| --- | --- | --- | --- |
| 10 | The Story Maker shows the whole site beside the story, and its controls stay gray without WebGL | Confirmed, fixed | The frame now shows only the map. Without WebGL a view is taken from the simplified map, and the page says what such a view keeps. |
| 11 | Darters stay at "Drawing the river basins…" and the search is blocked | Confirmed, fixed | Not seen on a good connection (840 basins). Seen when the map's own file does not arrive: the message then stayed for good. The files are asked for twice, the message ends, and the page says what failed, with "Try again". The simplified map says when its basins are late or missing. Searches do not wait for it. |
| 12 | "Brazil" on a lake page stays at "Looking in every map…" | Confirmed, fixed | One cause for all pages: the search waited for some 200 files with no limit on the wait. Each now has one; after five seconds the maps that answered are searched, and the line says how many did not. |
| 13 | "Map Germany alone" is lost on reload | Confirmed, fixed | The address was written half a second after the map had come to rest. Any change is now in the address at once. `report=country&country=DE` opens the report; `pl=DE` keeps the map to Germany. Both can stand together, and the title says "only Germany". |
| 14 | Back leaves old words, open menus, an old title and an old `taxon=` | Confirmed, fixed | The search box, its list and the menu of maps are emptied when a page is left. The title follows the species chosen. A species that the next map does not have stays behind. Rows of an earlier word can no longer be chosen. Saved preferences are not touched. |
| 15 | The Mekong stays at "Opening the river…" | Confirmed, fixed | Several files of the page had no limit on the wait (`fetchwithin.ts`). After ten seconds the page offers to try again, and goes on without what does not come. |
| 16 | Six broken photo previews | Confirmed, fixed | Photos that cannot be shown leave the grid; one line links them at their sources. |
| 16 | FishBase on a mussel's page | Intended; address fixed | The link is the source for the trout that carries the mussel's larvae. 1,392 of our links went to fishbase.org and others to fishbase.se; the first did not answer our test, so all go to fishbase.se. |
| 17 | HUC-8 12100204 leads nowhere | Confirmed, fixed | The cross-reference leaves out a small watershed inside a large basin: 454 of 2,456. `huc-basins.json` now gives the basins of 2,405; the other 51 (bays, Hawaii, Guam and other islands) have none, and the site says so. `/?huc=12100204` is the address of a watershed. The full HUC layer is left for later. |

## Pass 3: wording, sorting, presentation

| No. | Finding | State | What was found and done |
| --- | --- | --- | --- |
| 18 | "Fish" on pages about all animals | Confirmed, fixed | River and lake pages speak of animals; "Animals named after places here" where the list holds others than fishes; the opening text says that some maps are of other animals. Parts about fishes alone keep the word. |
| 18 | `/place?in=AU` without the platypus | Intended, path added | The page counts fishes and lists other animals in a group of their own. The first lines now name them with a link, and "platypus" in its search finds the platypus. |
| 19 | Expeditions "by name" sorted by a hidden surname key | Confirmed, fixed | Sorted by the name that is shown, without "The". Through time, records and species as before. |
| 20 | "1 records" | Confirmed, fixed | In the text for screen readers in the family tree and two lists. 25 pages were read in full for such counts and for numbers without commas; none is left. |
| 20 | "Each links" with one synonym; "Simochromis diagramma cichlid" | Confirmed, fixed | "The name links to …"; the kind of fish stands in brackets after a Latin name: "(cichlid)". |
| 21 | Numbers without commas; 31.6 million beside 31,667,943 | Confirmed, fixed | The rounded number was cut off, not rounded: now 31.7 million, from the same count. |
| 22 | Tooltip of the number of maps over the header; suggestions over the HUC-8 label | Confirmed, fixed | The browser's own tooltip on the choice of maps is gone (screen readers still hear it). The suggestions stand in the panel and push the fields down. "About the data" ran out of the window between 700 and 960 pixels. |
| 23 | FishBase `.org` and `.se`; `/stories` and `/stories.html` | Confirmed, fixed | See 16 for FishBase. The server answers at `/stories`, `/how-to` and `/embed` and redirects the addresses with `.html`; our links now go there directly, old links keep working. |
| 24 | Kinds of story are jumps in the page | Intended, now said | "Jump to", and a way back under each kind. Filters are left for later. |
| 25 | 1604 for pike, 1650 for perch | Source data, now said | 1604 to 1750 come from the Atlas of Danish Fishes, which gives observations by map square and year. 1650 comes from a survey database of Lancashire that says January 1, 1650. Neither can be shown to be wrong, so the years stay and the report says what such a record rests on. |
| 26 | "Zambezi" puts the region first | Confirmed, fixed | Only until the names of whole rivers had loaded; a region no longer counts as the best match before that. |
| 26 | "???" gives no answer | Confirmed, fixed | Every search asks for letters or numbers and looks nowhere. |
