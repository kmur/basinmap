# basinmap.org: freshwater species mapped by river basin

basinmap.org answers one question for any river in the world: **what lives here?** It joins public GBIF occurrence
records to HydroSHEDS river basins, over 51 maps of freshwater fishes, crayfishes, mussels and frogs, and shows for each
river what has been recorded, since when, what is native and what people introduced, and how well the river has been
searched. People can also compare rivers, check a species list or a paper against the records, export maps and data,
embed maps in their own sites, and submit observations for publication to GBIF. Built for the **GBIF Ebbe Nielsen
Challenge**.

- **Production:** https://basinmap.org (public data: https://data.basinmap.org)
- **Map stories:** https://basinmap.org/stories
- **Staging:** https://staging.basinmap.org (new work is tried here first; [Status](#status-december-2026) says what is not
  on basinmap.org yet)
- **Source:** https://github.com/kmur/basinmap (code under the [MIT license](LICENSE); exceptions in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))
- **For coding agents and maintainers:** [AGENTS.md](AGENTS.md) holds every rule, decision and detail. This README is
  the overview.
- **Deploying and running it:** [DEPLOYMENT.md](DEPLOYMENT.md)
- **Hosting and cost plan:** [hosting-and-gbif-publishing-plan.md](hosting-and-gbif-publishing-plan.md)
- **Data pipeline in depth:** [data-pipeline/README.md](data-pipeline/README.md)
- **Using the data in scripts:** [DATA_ACCESS.md](DATA_ACCESS.md). **Adding a map:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Companion tool:** [Fish Taxonomy Highlighter](https://chromewebstore.google.com/detail/fish-taxonomy-highlighter/keeaclfhfkembbiknmfgieingaikolkk),
  a free Chrome extension that marks fish names on web pages and in PDFs, using the same Catalogue of Life release. The site
  recommends it beside the paper reader, in Tools and on the river and species pages

### What's new

These are on staging since December 24 and 25, 2026. Only the 13 new maps are on basinmap.org already:

- **What lives in your river.** The site opens with that question. A river's page lists every fish, crayfish, mussel and
  frog recorded there on all maps together, tells documented and presumed native from introduced and uncertain, and plays **this river through
  time**. See [River pages](#river-pages).
- **Freshwater shrimp and crocodilians.** Two maps that are no fishes: the shrimp family Atyidae, and all crocodiles, alligators,
  caimans and gharials. They count in a river's life, never among its fishes. All crocodilians are listed by CITES, so the map opens no closer than a river basin for them.
- **Freshwater mammals.** A showcase of 33 chosen species: river dolphins, manatees, otters, beavers, the platypus, hippos and others. Each page says how the animal is tied to fresh water, and which tools do not fit it.
  Five poached or very rare species have their places rounded to 0.1 degree at the build. The baiji has a page and no dots.
- **Sampling history.** Each river's page and basin card says when its records were made (before 1950, 1950 to 1999, 2000 on, or
  no year given), which museums and surveys supplied most, and which collectors with a page here fished there.
- **Clearer labels and cleaner climate profiles.** The word "wild" is gone from the lists: native by a published source and
  native by default are told apart. A species' temperature, rainfall and habitat ranges now stand on its native basins; a
  choice above them takes in every record that passes the checks, or all published records, and the basins left out are
  listed with the reason. The climate match says first that it is exploratory screening, not a prediction.
- **Genus pages** (`/genus?name=Metynnis`): every species of a genus, on our maps and off them, and those that once carried its
  name. Genus names on the species reports, stories, collector, author and illustrator pages lead there.
- **Compare species side by side** (`/compare`): two or three species with their shared basins and overlap scores, climate and
  land on one scale, checks of their GBIF records, and one download of all tables with settings, versions, methods and sources.
- **Every basin has a name.** All 16,397 river basins and the 292 larger ones are named after their river, or described by
  the nearest town where no river name could be confirmed. The great rivers keep their names down to their mouths. 705 whole rivers and 673 lakes are found by name too. See
  [Basin names](#basin-names).
- **Native and introduced from published lists**, with the source named for each species, or a plain statement that there
  is none.
- **13 more maps, 51 in all** (live since December 25)**:** shads, sculpins, gobies, river stingrays, freshwater drum, lungfishes, botias and
  hillstream loaches, ricefishes, glassfishes, pufferfishes, blue-eyes, pygmy sunfishes and southern smelts.
- **Five colorings over every map:** fish species, how well studied, fishes found almost nowhere else, the threatened
  ones among those, and **where to protect, where to look first**, which joins narrow ranges, threat and sampling.
- **How well a river has been searched**, and **how alike two rivers are**, estimated with published methods and
  explained in plain words.
- **A group and a place in one search:** "cichlids in Mexico" opens that map with that country's records.
- **Check a paper or species list.** Open a PDF or paste names: which species GBIF has no record of in that river basin.
  The paper's collecting sites go on the map with their basins, and a page can be shown with the name marked.
- **For aquarists:** trade names in the search, reported water temperature, pH and hardness, photos at the top of a
  species, and the community of its basin.
- **Filters by size, food, place in the water, journeys and tie to the sea** for a river's fishes, and the **dams on the way** when
  screening where a species could spread downstream.
- **Three killifish pages,** under **Killifish** at the top of the map. **What’s behind the name on the bag?** looks up a label
  such as "Fp. gardneri Makurdi" in the records.
  **Killifish collectors** shows what 29 well-known collectors, from Roloff and Scheel to Wildekamp and Costa, collected,
  where and when; a page for George Latimer Bates has every kind of fish, not only killifishes. **Old killifish names** tells what became of Haplochilus, Fundulus, Roloffia, Cynolebias, Rivulus, Cyprinodon and
  Aphanius, and what an old name is called today.
- **A Tools menu** with everything the site can do, and a simpler first visit.
- **Stories rebuilt** as picture cards, now 51, grouped by seven kinds of reader, some with satellite pictures; the how-to tours have
  [their own page](#map-stories-and-tours).
- **Make your own map story:** a few map views with your own words, shared as one link.
  Five templates help with the start. See
  [Making your own story](#making-your-own-story).

<details>
<summary>Earlier in December 2026</summary>

- **December 2026: maps for partner sites.** A club or society can now put basinmap.org maps on its own pages and
  keep its visitors there: species and genus links in the map open the host's own pages (`openReport`), "Open full
  map" can open the host's larger map, the host's own localities appear as diamonds colored like the dots with a
  switch and a count (`overlayParent` and `basinmap:setOverlay`), and a list of species can be named as the host
  groups them (`label=`, for example a genus in an older sense). Clubs without scripts can show their own points from
  a GeoJSON file (`points=`), link a species or genus by name alone (`?taxon=Lucania goodei`), match their own names
  through **`/api/resolve`**, and post maps on **phpBB** forums. The WordPress plugin (1.4) has resizable maps and a
  picture while the map loads. Embedded maps open on the records' home region (a stray record on another continent no
  longer zooms them out), the dot key sits at the bottom right and counts the records **on screen**, and a map of one
  country colors that country's own species one by one. See [Embedding](#embedding-maps-in-other-sites).
- **December 2026: more ways to color basins.** From BasinATLAS: **soil water in the driest month** (where land
  dries out each year, for annual killifishes), soil water through the year, land surface runoff, wetland extent,
  modeled groundwater depth, the dominant surface rock (GLiM), cropland, urban area, and the **Freshwater
  Ecoregions of the World**, named on the map. Basin details add pasture, irrigated area and the basin's ecoregion,
  linked to feow.org. (On every map once it is rebuilt on the new shared base, December 2026.)
- **December 2026: rivers, lakes, springs and river temperatures.** Every river with 10 km² or more upstream
  (HydroRIVERS, with flow, gradient and dams), every lake of 10 ha or more (HydroLAKES), thermal and measured springs
  colored by water temperature (US agencies, state lists and OpenStreetMap), and US rivers colored by modeled
  water temperature (USGS, 1991–2021).
- **December 2026: 38 maps.** New maps for mooneyes, milkfish and relatives, swamp eels, trout-perches, grunters,
  Lates perches, spined and stone loaches, tench, temperate perches and basses, New World silversides, sleepers,
  smelts, gudgeons, freshwater eels, salmon and trout, carps and minnows, and burbot (see [Maps](#maps)).
- **December 2026: map stories and how-to tours.** A [Stories page](https://basinmap.org/stories) of one-minute
  tours told with the map: press play and the map moves, colors, filters and opens records while a caption tells the
  story, then hands over. Stories for seven kinds of reader (getting started, conservationist, aquarium hobbyist,
  ichthyologist, historian, data nerd, cartographer) and a fifth section, **How do I…?**, of eight tours that use the site's own tools as a
  visitor would. Every story has its own link with a preview picture, can be emailed or embedded, and plays in full
  screen on phones. See [Map stories and tours](#map-stories-and-tours).
- **December 2026: Your localities reads more.** Excel workbooks (.xlsx), USGS NAS search results, and tables copied
  from web pages whose cells hold a latitude above its longitude. Columns are found
  by words in their headings in several languages, by their values (coordinates, dates, codes, places), or from your
  own earlier choice for a list with the same headings; guesses are marked for checking.
- **December 2026: a shared basin base and two new maps.** The world's river basin data (outlines, climate,
  environment and river network) is now built once and shared; new maps carry only the basins with records, about
  a third of the size. Suckers and sticklebacks are the first maps built this way (19 maps in all).
- **January 2027: lakes with pages of their own** (`/lakes`, `/lake?id=bl-0002`), 27 so far, Lake Chad and Tonle Sap with the shore that moves with the seasons: what lives in the lake
  itself, apart from its rivers, its shores shaded by species, shoals where depths were measured, and a source for each fact. Each page has a detailed
  map with the basins that run in and lead out in two colors, and opens the main map on the lake (`show=rivers,lakes&lake=bl-0002`).
- **December 2026: species pages, map keys and sampling gaps.** Species pages list their **records on GBIF** (type
  specimens, collectors, records by decade and a paged table, including records without coordinates) and a ranked
  **taxonomy** block. A **live key on the map** says what the dot colors mean, and dots can now be colored **by
  species**; choosing a genus or family opens its card first, with its lineage (*Whole map › Fundulidae ›
  Fundulus*), and large families are colored by genus. **Few GBIF records** shades basins by how thinly they are
  recorded and outlines those with records nearby on the same river. Exported maps and reports carry the dot key.
- **December 2026: richer reports and river context.** Printable species reports now show the species panel's range
  bars, the median climate of its basins month by month, credited photos, synonyms, introduced-country listings and
  related species, with every basin and species name linking to its own report. Basin cards list species recorded
  up- or downstream on the same river but not yet in the basin. **Species in view** lists the species in the basins
  on screen. Species introduced elsewhere on the same continent are flagged. US basins name their **USGS HUC-8
  watersheds**, which can be searched by code or name and drawn as outlines.
- **December 2026: 12 more maps.** Catfishes, characins, knifefishes, sunfishes and black bass, perches and darters,
  pikes, galaxiids, gouramis and snakeheads, ancient fishes (sturgeons, gars, bowfin, bichirs, bonytongues), lampreys,
  and the first two invertebrate maps: freshwater crayfish and freshwater mussels. 17 maps in all (see [Maps](#maps)).
- **December 2026: watch-list species upstream, "only basin" marks and a sampling line** on basin cards (see
  [Rivers, time and sampling](#rivers-time-and-sampling)).
- **December 2026: places, several maps at once, and finding maps.** Show one country, state or province's records
  alone (or fade the rest); add other maps' records as colored rings; search the map menu by map, species, genus or
  family; see which other maps have records in a basin; and an All maps page with every map's counts, DOI and
  citation. Species pages list states and provinces. Embedded maps keep the place and the added maps, and credit
  each map's DOI.

</details>

![Cichlid records around Lakes Tanganyika and Malawi on basinmap.org, colored by genus, with river basins shaded by
record counts](docs/images/cichlids-tanganyika-malawi.jpg)

**See it live:**

- [Cichlids around Lakes Tanganyika and Malawi](https://basinmap.org/?dataset=cichlidae&v=31.5,-6.5,5.2), colored by
  genus.
- [A basin report](https://basinmap.org/?dataset=cichlidae&report=basin&level=06&basin=1061265730&shard=basins%2F1061265730.json):
  a Lake Tanganyika sub-basin with 88 cichlid species, its climate and habitat.
- [A species page](https://basinmap.org/?dataset=default&report=species&species=FL4M&v=10.5,0,5.5): the killifish
  *Aphyosemion australe* on Gabon's coast, with its basins, countries and photos.
- [Invasive watch list](https://basinmap.org/?dataset=invasive-watch&taxon=genus:Channa): snakeheads (*Channa*), with
  native and introduced statements and new-record alerts.
- [An embedded map](https://basinmap.org/?embed=1&dataset=cichlidae&taxon=genus:Tropheus) as another website shows it,
  and [how to embed one](https://basinmap.org/embed.html).

---

## What the site does

### River pages

**What lives in your river?** The front page asks it, and the search takes a river, a town on it, a lake or a basin. The
river's page (`/river?basin=<HYBAS_ID>`) reads every map at once, and clicking a basin on the map starts with the same
list. It covers one stretch of river and its basin, or with `&whole=1` the whole river above it.

- **What is there,** in groups people know (catfishes, darters, mussels), each with a line for beginners and its first and
  last year of record. A species on two maps counts once, and a renamed species' two names are joined.
- **Documented native, presumed native, introduced, possibly introduced, uncertain record or sea fish.** Every species in a
  list wears one of these labels. "Documented" means that a published source says so for this river; "presumed native" that
  nothing says people brought it, or only a list by country has it as native. Uncertain records are not counted. Fishes
  are checked first against two published lists, the USGS native ranges by watershed (2022) and the native and introduced
  fishes of 3,119 river basins (Tedesco and others 2017). The mussels of the United States, Europe and Russia, and
  crayfishes moved within the United States, have lists of their own, and a list by country (FishBase) helps where
  nothing speaks of the river. Else rules decide from what the publishers say, the GRIIS lists, where else it is recorded and a list of our own. Each species names its source, or says
  that there is none. **These labels are best estimates: no ichthyologist has reviewed our own list yet,** and
  frogs, most native crayfishes and the mussels of the southern continents are in no published list we could use.
- **This river through time:** first and last records year by year, from the first museum jar to this year, to play.
- **River stories:** 15 short, sourced notes, such as the Potomac's shad and the snail darter.
- **How well it has been searched:** from how many species were recorded only once or twice, the page says how many new
  ones the next 100 records would likely bring, and how many may be missing (sample coverage, Chao and Jost 2012; Chao1).
  Nothing is estimated under 50 records or 5 species.
- **Filters** by size, food, place in the water, journeys and tie to the sea (FishBase). The filter says how many species it leaves out for
  want of data.
- **Notes for five readers:** newcomers, anglers, aquarists, conservationists and scientists; a table to download, with the
  reason and source for each label; and a ready citation with the DOIs of all maps read.
- **Follow a river:** the page shows what is new since the last visit. It is remembered in the browser only, with no account
  and no e-mail.

### Maps, basins and records

**Maps.** 51 maps share one site, chosen from the searchable map menu (see [Maps](#maps)). Each is a versioned release
built from one GBIF download with its own DOI.

**Basins.** HydroBASINS polygons at three levels (3, 6 and 8) switch automatically as you zoom. They are shaded by
record or species counts, or by BasinATLAS environment values (climate, forest cover, elevation and others). Clicking a
basin opens its species list, climate profile, nearby basins and a printable basin report.

![Killifish records around the Gulf of Guinea, colored by family, with river basins shaded by mean annual air
temperature](docs/images/killifish-gulf-of-guinea.jpg)

**The opening map.** Behind the opening question, the bare address colors basins by the number of **fish species over all
maps**. Choosing a species, a group or a map brings its dots. A link to one map opens with basins as outlines over the
terrain, so the land, rivers and records show through. **Featured views** opens 17 ready-made maps.

**Map layers.** **Color basins by**, at the top of the layer panel, shades basins in one click or, from its menu, by
month-by-month climate, rainy or dry seasons, threatened species and other basin data, with a **Shading** slider for how
strongly. Hillshade, elevation colors and 3D terrain are under **Terrain and background**, each with its own strength
slider. If you wander off, **Fit records** (and a "No records
in view · Back to the records" prompt that appears on its own) brings the map back to the records of the species shown.
If the browser runs out of graphics memory (3D terrain and hillshade use the most), the map offers a reload that keeps
the view.

**Basin colorings.** The "Color basins by" menu has five colorings over every fish map: **fish species**, **how well
studied**, **fishes found almost nowhere else** (with records in at most three river basins of the world) and the
**threatened** ones among those, and **where to protect, where to look first**, five classes that join narrow ranges, threat and
sampling (a first screening, not a formal assessment). The rest are for the open map: climate (annual,
month by month, rainy and dry seasons), records (occurrences, species, threatened species, few GBIF records,
introduced), BasinATLAS environment (elevation, forest, lakes, protected area, human footprint), terrain, geology and
flooding (slope, aridity, karst, floodplain inundation, wetland extent, modeled groundwater depth, dominant surface
rock), **water through the year** (soil water in the driest month and over the year, land surface runoff) and **land
use** (cropland, urban area, and the Freshwater Ecoregions of the World, each named on the map). Each coloring has a
legend with its source and a note on what it does not tell you. A coloring appears only on maps whose data carry it.

**Rivers, lakes and springs.** Under Map layers: **Rivers** (HydroRIVERS: every river and stream with 10 km² or more
upstream, wider for more flow, more appearing as you zoom; click one for its flow, gradient and dams), **Rivers by
water temperature** (US, modeled: the warmest month's mean daily maximum, below 20 °C cold, 20–25 °C cool, above
25 °C warm), **Lakes** (HydroLAKES: every lake and reservoir of 10 ha or more, with area, depth, volume and residence
time) and **Springs** (thermal and measured springs colored by water temperature, from USGS, NOAA's 1980 list,
Florida's and Texas's spring lists, the Water Quality Portal and OpenStreetMap). US basins can also show their USGS
HUC-8 watersheds.

**Records.** Record dots are colored by family (the default when a map has several), by genus, by species (the 10 most
recorded in view) or in one color. A **key on the map** says what the colors mean at that moment: families, genera or
species with their records in view, the species of a chosen genus with their letters, approved observations and other
maps' records. Clicking an entry shows only that group, or hides or shows one species; the key folds away when not
needed. Zoomed out, dots sit on a real record, not on a grid center. Each record
shows its GBIF details, a **confidence label** (high, medium or low, with the reasons: location uncertainty, distance
moved into a basin, GBIF quality flags, date) and, when the record has one, a **photo** with its credit and license.

**Search.** The box at the top finds rivers, lakes, species, groups, maps, countries and stories over the whole site (`/` or
Ctrl K jumps to it). It knows everyday names and about 500 names from the aquarium trade and angling, and reads
a group and a place in one line ("cichlids in Mexico", "Mexican cichlids"). The box in the left
panel finds a species, genus or family. Choosing one opens its card at the top of the right panel, with
its lineage (*Whole map › Fundulidae › Fundulus*: each step widens the map to it), its species with colors and
record counts, and an **In view only** switch that keeps the species with records in the basins on screen. A family
with more than ten species is colored by genus, with its species folded under each genus. Species names open
**species pages**: a **taxonomy** block (order where the map's own group is an order, then family and genus with how
many species the map has in each, then the species with its authority; family and genus open on the map), basins
(with names and countries), countries, photos, a range check, **records on GBIF** (below) and a full printable report. Under **More ways to search**, another box searches the **locality text**
publishers wrote on records (for example "Cap Esterias" or a collector's field number), including records without
coordinates that can then be placed. Clicking a basin outlines it in orange on the map, and its report's **species
checklist covers every map** (killifishes, cichlids, catfishes and the rest), each species labeled with its map;
"This map only" narrows it. Species on the invasive watch list carry an "Invasive (watch list)" tag in basin lists.
The list of names behind the search is published for other tools (see [DATA_ACCESS.md](DATA_ACCESS.md)).

**Tools.** The **Tools** button in the header lists what the site can do, by purpose: screen an invasive species, check a
species list or paper, see what is new, see two groups on one map, compare two basins or several countries, find sampling
gaps, see the land by date (NASA satellite pictures), check your own localities, digitize a published map and make a map story. It also
holds the tour, the stories and the guides. `?tool=<id>` opens a tool from a link.

**Check a paper or species list.** Paste a species list or a table, or open a PDF or text file. Every species name the
maps know is found, old names (synonyms) and abbreviated genera included, each with its accepted name, the maps with
records and, from a file, the page and the words around it. Likely misspellings are offered, never applied. The list opens
on a map or is compared with one river basin: older names, species with no GBIF record there, threatened ones, those not
recorded for many years, and species of the same families that the text does not name. A name in a text is not a record,
so the Darwin Core export holds only the species ticked by hand, with their source. The file is read in the browser and
never sent, and no language model is used. A scanned PDF without a text layer cannot be read. Fishes that no map
here covers (drums, soles, most fishes of the sea) are recognized too, from the Catalogue of Life, and marked "on no map here".
Older ways of writing are understood: lists after one genus ("Aphyosemion australe, bivittatum and cognatum"), subgenera in
brackets, shortened genus names ("Fundulop. mamfensis") and capital species names ("Barbus Smithii"). Every pair of
coordinates in the text is listed too, with the place beside it and its river basin: the sites go to "Your localities" and onto
the map, and their basin is one click from the comparison. Which species was caught where is not read. "Show page" draws the page
of the PDF with the name or the coordinates marked.

**For aquarists.** A species card opens with a photo that says whether the animal was wild or a museum specimen, and shows
the temperature, pH and hardness FishBase reports for the whole species, where it reports them. Basin values are labeled
as those of the air and the land, not of the water. **Explore this basin's community** opens the basin with most of its
records on the wild species it lives with.

**What's behind the name on the bag?** (`/bag`, or under Tools) reads a killifish label as hobbyists write it, "Aph.
australe Cap Esterias BSWG 97/24", into a fish, a place and a collecting code. It looks the place up in the locality texts
of the GBIF records and shows its river, its rain and temperature by month and the killifishes recorded beside it. If no
record names the place, the page says so, shows the fish as a whole, and looks for an African village of that name in or near
the range of the fish, shown on a map ("Misaje" is Missaje, Cameroon). A code such as LEC 93/29 is recognized but not looked
up, because the records seldom carry codes. A match does not prove where a fish in a bag came from. The
village names are from GeoNames (CC BY 4.0); `data-pipeline/killi_villages.py` renews them. `/bag?name=<label>` links to one answer.

**Every fish of a place** (`/place?in=MX`, or type "fish in Mexico" in any search box) counts the species of all maps together for a country, a state (`US-CA`) or a part of the world (`west-africa`): how many killifishes, cichlids, catfishes and the rest, with a link to each map, the full list of species, and a CSV file. "Fishes of the Santa Ana River" opens that river's page, which lists every fish recorded in it. A small map at the head of this page and of every river's page shows where it is and opens the big map there; its outlines come from `data-pipeline/place_shapes.py`.

**Historical collectors and collections** (`/collector`, or **Collectors** at the top of every page, or by typing a collector's name in the search box) has a page each for 29 well-known killifish collectors, among them Erhard
Roloff, Jørgen J. Scheel, Jean H. Huber, Jacques Géry, Ruud Wildekamp and Wilson Costa: a map, the years, the species, the type specimens, the
species they named and every GBIF record with their name as collector, also those without coordinates. A specimen that both
FishBase and its museum publish is counted once. The records are a copy, dated on the page;
The first page also searches all of them by fish, place or country (`/collector?q=Makokou`). `data-pipeline/killi_collectors.py` renews it. They are what museums have put online, not all that anyone collected.
George Latimer Bates (`/collector?who=bates`) has a page for every kind of fish that they sent to the museums, mostly from southern Cameroon between 1900 and
1920: the groups of fishes, the rivers with their names today, the years in which the museum in London entered them, the species named after them, and how many
birds, plants and other animals GBIF has from them. Where the museum names them only as the giver of a fish, the record says so.
Dirk Thys van den Audenaerde (`/collector?who=thys`) has such a page too: about 4,100 records of every kind of fish from West and Central Africa, and all
freshwater fishes that Thys named. William John Ansorge (`/collector?who=ansorge`) has one for the fishes from Angola, the Shiloango, Nigeria, Portuguese Guinea and Gabon.

`/collector?group=cichlids` shows the people of one group of fishes. The front page has two kinds of people: those who caught fishes and those who named them.

**Ichthyologists** (`/ichthyologists?who=<id>`, also under **Collectors**) is about the people who named the fishes or looked after them:
Albert Günther, Ethelwynn Trewavas, Wilhelm Peters and others. A page has the freshwater fishes the person named that still carry the name, with a map link for each group,
the countries the type specimens came from and who sent them (from the Natural History Museum in London, or from every museum, on GBIF), the names given up since, and the fishes named after them.
Where little is documented the page is short and says so. `data-pipeline/ichthyologists.py` renews it; a new person is an entry in `data-pipeline/ichthyologists.json`.

**Illustrators** (`/illustrators?who=<id>`, also under **Collectors**) shows the people who drew the fishes, with each sheet's date, place, words, holder and rights; Jacques Burkhardt (Thayer Expedition), Kawahara Keiga (Nagasaki), J. Green and P. J. Smit (The Fishes of the Nile), Francis Day and his artists (The Fishes of India), Sherman Foote Denton (New York), Charles Alexandre Lesueur, H. L. Todd and Albertus Hutchinson Baldwin (rivers of North America), the unnamed artists of the United States Fish Commission, George Henry Ford (the British Museum’s artist), Jobin (Madagascar), Paul-Louis Oudart (Castelnau’s journey through South America) and, for poison frogs, Jacques Barraband, John H. Richard, Robert Mintern and the unnamed artists of Spix and Fitzinger. **Collectors > Illustrators** (`/collector?role=illustrators`) has them together with a picture of every fish drawn, by family and genus.
Drawings also stand on that expedition's page and on species reports. They are never counted as records. `data-pipeline/illustrators.py` renews them; people are in `data-pipeline/illustrators.json`.

**Old killifish names** (`/killi-names`, also under **Killifish**) tells how Haplochilus, Fundulus, Aphyosemion, Roloffia, Cynolebias,
Rivulus, Cyprinodon and Aphanius were split, with where the species of each are today, and finds what an old name is called now. It covers the
egg-laying killifishes of the whole world, about 1,150 species; goodeids and livebearers are left out. The names come from the GBIF Backbone Taxonomy, corrected and completed with the Catalogue of Life; `data-pipeline/killi_names.py` renews them.

**Records on GBIF.** A species page's **Records on GBIF** section, read live from GBIF when opened, shows the
**type specimens** GBIF holds (holotypes, paratypes and others, with institution, catalog number, locality and
license), the **collectors** in the records (choose one to list its records), **records by decade**, and a paged
table of every record, with or without coordinates, filtered to preserved specimens or types if wanted. Records with
coordinates can be shown on the map. It is GBIF today, not the map's release, and says so with its retrieval date.

**Reports.** Basins, countries, states and species each have a **full report** that opens in the page, with a
button for a tab of its own, ready to print or save as PDF, with a progress bar while it is prepared. Maps print whole on one page with their caption,
long links wrap inside the margin, and every species and basin name in a report links to its own report on
basinmap.org (also from a saved PDF).

- **Basin reports** show the basin close up and among its surroundings with the map layers chosen, its species,
  climate, habitat readings and the species recorded up- or downstream on the same river (see below).
- **Species reports** show the species' records and a wider view; "Also known as" (its synonyms in the map's
  taxonomy); how many species of its genus and family the map has; up to three photos with photographer, license and
  source; **where it has been recorded**: range bars across its native basins (or those that pass the checks, or all) for temperature, rainfall, elevation, forest
  cover and other BasinATLAS values (median, middle half and range), and the median climate of its basins month by
  month; its countries (with a GRIIS introduced-species column), states and basins (each opening that basin's
  report); and the species most often **recorded in the same basins**, with the rest of its genus among them; a
  **taxonomy** table under the title; and, from GBIF today, its type specimens and records by decade.
- Every map picture (reports and **Export map**) carries a **key for the dot colors**; a basin report's key counts the
  basin's own records, and its close-up fades everything outside the basin.

**Introduced species.** Publisher statements (native or introduced) and **GRIIS** country checklists of introduced
species are shown with each species in basin lists and reports. When GRIIS does not list a species for the basin's
own country but lists it as introduced elsewhere on the same continent (the guppy in Gabon, for example), it is
marked "Introduced elsewhere in Africa", as a hint about the region, not a statement about the basin. The lists of what
lives in a river go further and check published lists first (see [River pages](#river-pages)).

### Rivers, time and sampling

**River network.** From any basin, trace the river downstream to the sea, upstream through every basin that drains
into it, or the whole river system (HydroBASINS network topology). For a selected species, **Downstream basins at
risk** lists the connected basins downstream with no record of it yet, with the larger **dams on the way** (Global Dam
Watch; a dam is not a barrier to every animal), and **Spread over time** colors basins by the
year it was first recorded there and plays that forward.

**Few GBIF records.** "Color basins by" → **Few GBIF records** shades basins by their records in this map: none,
1–5, 6–20, more than 20, and those whose last record is 25 or more years old. Basins with few records but records
within ten basins up- or downstream are outlined, and **List those in view** gives them as a table with a CSV, as
places worth a look. A basin card with few records says how many basins nearby on the same river have records. All of
it reads GBIF records as published: few records may mean little sampling or few published records, not absence.

**On the same river.** Each basin card lists the species recorded upstream or downstream of it but not yet in it,
nearest first, with the distance in basins and river kilometers; one click shows where along the river each is
recorded, and the basin report has the full list. It is a list of records, not a prediction: dams, waterfalls,
salinity and habitat limit what moves along a river. On the invasive watch list the card lists the watch-list species
recorded upstream.

**Reading the numbers.** Basin cards and reports show records per year and a sampling line: years with records,
median records per species, how many species come from a single record, and the last year recorded. That way a short
species list caused by little sampling stands out. A species recorded in only one basin is marked "only basin", with
its record count (judged at level 6, and not called endemic: one basin in GBIF often means little sampling). Two basins
can be compared side by side (**Compare with another river** asks for the river by name). The comparison counts every
map's species and says how alike the two are (Jaccard, Sørensen and Simpson), and how much of the difference is other
species and how much is one list being poorer (Baselga 2010). It warns when one basin has far more records. Common names are shown with species
and can be searched.

### Places and several maps at once

**Countries, states and provinces.** Every map lists its countries, and builds since December 12, 2026, also list states
and provinces. Each place has a species list and report. Several places can be ticked and combined into one list (for
example Texas and Oklahoma, or Panama and Costa Rica), showing which species are in all of them or only one, with a
CSV and a link that reopens the same selection, also in the other maps. **Map a place alone** shows only the records
made in the chosen countries or states (or fades the others), with a link that reopens that map.

**Species in view.** The **Species in view** button lists the species with records in the basins that reach into the
view (counted on basins, not on the dots, which are thinned when zoomed out), with filters, a CSV and a button to show them
all on the map.

**US watersheds (USGS HUC-8).** US basins name the USGS 8-digit hydrologic units they overlap, with each one's share
of the basin (for example "Middle Willamette (17090007, 64%), North Santiam (17090005, 30%)"), on the basin card and in
reports, with a link to the USGS Nonindigenous Aquatic Species (NAS) list of drainages for that state. **Find a US
watershed** searches HUC-8s by code or name, outlines the one chosen and lists the river basins it overlaps; **US
watersheds** under Map layers draws all their outlines and names. HUC-8s are a cross-reference only: species counts
and climate always come from the river basins.

**Choosing a map.** The map menu is searchable: type part of a map's name, or a species, genus or family to see
which maps have it. Each map shows its record and species counts and an Overlay switch.

**Basins across maps.** A basin's card and report also list what the other maps have in the same basin, with a link
to it in that map and a button to show that map's records here.

**All maps.** The map picker's "All maps" link lists every map with its counts, release, GBIF download DOI and a
ready-to-copy citation (also as CSV), at `?report=maps`.

**Several maps at once.** Under the map menu, **Also show records from** adds other maps' records as colored rings on
top of the current map (for example cichlids on the killifish map), with the same year and place filters. Basin colors,
species lists and reports stay with the map chosen in the menu. **See two groups on one map**, under Tools, has ready
pairs, such as mussels over the fishes that carry their young.

### Your data and observations

**Digitize a published map.** In Your localities, a distribution map from a paper (or a sketch map) can be laid over
the live map and its locality symbols turned into points: add the figure with its citation (an image, or a page of a PDF
cropped to the map), line it up with three or more alignment points (typed, or picked on the map) or tick marks (with
seven or more points, a curved fit is used for maps drawn in a projection when it predicts the points clearly better),
check it over the map, and mark the symbols: **Find all
symbols** marks every symbol and sorts them into species by shape, fill, color and size (letters, lines, borders and the
legend box are left out; symbols sitting on a river, a border or against their label are found too; uncertain finds are
dashed for checking), **Find like this** marks every symbol like one you
click, and any can be added or moved by hand. **Read the legend and labels** uses text recognition in the browser to
name each species from the legend box and to fill in localities from the place labels beside symbols (on any side, in
English or one of nine other languages), for you to check. Each name is checked against the map's taxonomy: an old
name (synonym), a common name or a likely misspelling offers the accepted name, and the figure's wording is kept in
the notes.
Place them in a new list or add them to your list: each point carries the
citation, how it was placed and an uncertainty in meters, and exports as a material citation. The work (alignment,
names and marks, never the image) can be saved to a file and opened again. The figure never leaves the browser: the PDF
reader and text recognition are downloaded from a public code site (jsDelivr) only when used, and nothing is sent back.

**Your localities.** People can paste or open their own locality lists to see which basin each falls in, fix
positions, and export the result as CSV or a Darwin Core Archive. Everything stays in the browser. It reads:

- pasted text, a table copied from a web page (a cell holding a latitude above its longitude, or two species, keeps
  its lines apart), or the same table pasted as plain text with one cell per line;
- files: Excel workbooks (.xlsx; every sheet read, the one with coordinates kept, dates as dates), CSV, TSV, text,
  GeoJSON, GBIF or USGS NAS search results (JSON), and saved projects;
- coordinates in decimal degrees or degrees, minutes and seconds, with or without minute marks, run together or on
  separate lines.

Columns are matched in three passes: exact heading names, then words in the headings in several languages
("Breite", "Fundort", "Latitud (S)", "Collecting site", "Valid species name"), then the values themselves
(coordinates in range with decimals, dates, short codes, uncertainty in m or km, place names). Of two species
columns the valid or accepted one is preferred; whole-number columns (ids, altitudes, years) are never taken for
coordinates. Columns found only from their values are marked "guessed from the values: check it", and a column you
choose by hand is remembered in your browser for lists with the same headings.

**Observations.** Signed-in contributors (ORCID) submit observations with photos. Reviewers approve them, and approved
records are published to GBIF as a Darwin Core Archive (see
[Accounts and publishing to GBIF](#accounts-and-publishing-to-gbif)).

**Alerts.** Each build lists species recorded in a basin for the first time since the previous release, as JSON, CSV
and an Atom feed, with possible introductions first.

### Sharing and embedding

**Sharing and embedding.** Every view has a link. A species link needs no map: `https://basinmap.org/?species=<Catalogue of Life ID>` opens the map with the most records of that species (its page lists the other maps that have it), or says that no map covers it yet. Genus and family links need no map either (`?taxon=genus:Apistogramma` opens the map with most of its species; family links once the shared species file carries families, from the next map publish), and `?lat=<lat>&lon=<lon>` opens the river basin at that place. A list of up to 200 species (`?species=<ID>,<ID>,...`, or after `#` for long lists) opens the map with most of them and links to the other maps that have the rest. A compact embed (`embed=1&compact=1`) fits a narrow side panel such as a browser extension's. The [map embed resources page](https://basinmap.org/embed.html) (a button in Share view) has the WordPress plugin, iframe and WordPress instructions, and live examples, including a map steered by buttons on your own page. Maps embed in any site with an iframe, in WordPress with the plugin,
on phpBB forums with two BBCodes, and anywhere that reads oEmbed (see [Embedding](#embedding-maps-in-other-sites)). A
species or genus can also be linked by name alone (`?taxon=Lucania goodei`, `?taxon=Aphyosemion`): the link opens the
map with most records and the accepted name, even from a synonym, an author or a subspecies.

**Layout.** On wide screens the side panels can be resized by dragging their edge or hidden. A one-minute tour
(under **Tools**) introduces the map; see [Map stories and tours](#map-stories-and-tours) for the rest.

---

## Map stories and tours

The [Stories page](https://basinmap.org/stories) (`/stories.html`, also **▶ Map stories** in the header) holds
one-minute stories told with the map. It opens with one told in satellite pictures: a savanna pool in Mozambique through a
year, and the killifish that waits in its dust. The others are picture cards, each with the question it answers and a photo
from a GBIF record. A card opens its story in place: press **▶ Play the story** and the map flies to each place, recolors
the basins, filters the records, opens a record or a basin, and captions each step. Under the map stand the answer in a
sentence or two, something to try yourself, **Read the story** (the same story as text), sharing, embedding and the next
story.

The 51 stories are grouped by seven kinds of reader: getting started, conservationist, aquarium hobbyist, ichthyologist,
historian, data nerd and cartographer. Among them are the northern snakehead's spread year by year, three African lakes and
their cichlids, a biotope tank from the records of the Rio Negro, the Tecopa pupfish lost at a desert hot spring, and a
2002 fish survey in Gabon retraced stop by stop. The full list is in `src/frontend/storydata.ts`.

The dorado's story opens with the Madeira river before and after its two dams, and the Aral Sea's with the lake as it shrank, in
Landsat pictures. Stories play in the embedded map, so they look as they would on another website. **Retracing a 2002 fish survey** is
an expedition story: it draws the survey's route through six numbered stops, filters the records to that team and
year at each stop (the filter comes off at the end), and lights the stops in turn.

**How do I…? tours.** A page of their own (`/how-to.html`, also under **Tools**) shows the site's tools at work. These tours play the whole site rather than an
embed, because they use its tools as a visitor would: they press the real buttons and fill the real boxes, outlining
each one in amber a moment before it is pressed, and end with the tool left open to try (**▶ Show me**, then
**Try it yourself**).

| Tour | What it does |
|---|---|
| Put records from another source on the map | Opens Your localities and loads the USGS NAS records of the bluefin killifish in Texas (a dated copy in `src/frontend/samples/`), which are read, checked and placed in their basins beside the GBIF records |
| Check a species list | Pastes a killifish auction list with an old genus name and a common misspelling into the species list tool, and finds the names |
| Trace a river | Opens the Potomac basin and traces downstream, upstream and the whole river system |
| Compare two basins | Pins Gabon's coastal forest as the reference, opens the Everglades, and compares them side by side |
| See a year of rain or temperature | Colors Africa's basins by monthly rainfall and plays the year |
| Show only old or recent records | Filters South Florida's records to before 1950, then to since 2010 |
| Make a map picture for a talk or paper | Opens Export map and gives the picture a title |
| Share this view or put it on a website | Opens Share view: the link, the embed code and its options |

**Playing a tour.** Every tour has **‹ Back**, **Pause**, **Next ›** and **Stop**. Any click, tap or key on the map
takes it over; pressing the full-screen button does not, so a tour carries on in full screen. A story scrolled out
of view is stopped. On phones the caption sits at the top, clear of the map's buttons and the details sheet, and full
screen fills the whole screen (on an iPhone, where Safari has no full screen for pages, the Stories page stretches
the story over the page, with a ✕ to close).

**Sharing a story.** `https://basinmap.org/stories/<id>` (for example `/stories/club-species`) opens the Stories page at
that story and plays it; shared, the link shows the story's own title, summary and picture. **Share** under a story
copies that link, writes an email, opens the phone's share sheet, or gives embed code that plays the story's tour on
another site (`demo=story&story=<id>`). Each story's preview picture shows its own place and coloring, made by the
**Make link preview pictures** workflow with "Stories" ticked (`releases/previews/stories/<id>.png`).

**Tours in any map.** Every embedded map has a **▶ Tour** button; `demo=1` (or `demo=genus:Apistogramma`) plays a
general tour by itself and `demo=0` turns the button off. The full site's **Tour** button does the same.

**Adding a story to the Stories page.** Its stories live in [`src/frontend/storydata.ts`](src/frontend/storydata.ts): a view (the map link
it opens), the question it answers (`ask`), a headline, a one-line lede, the answer (`answer`), something to try (`turn`),
a photo from a GBIF record (`photo`), the text for Read the story, and a script of up to eight steps. A step has a
caption (`say`) and any of: a place to fly to (`at`: longitude, latitude, zoom), the groups to show (`only`), a basin
coloring and month (`metric`, `month`, `play` to run through the year), something to open (`open`: a record or the
basin), a place to find from the data (`find`: a sampling gap, an old record, a threatened species, a basin
downstream), years and a collector to filter by (`years`, `collector`), the route stops to light (`stops`), the ground from
above without basin colors (`ground`), a satellite picture of one day (`picture`), first records played year by year
(`spread`), a step length (`ms`), and, for How do I…? tours, actions on the site's own controls (`ui`: press, fill a box from text or a
sample file, choose from a list, wait). A story with `full: true` plays on the whole site. The tests check every
story's places, captions and step count, and that every button a tour presses exists on the site.

### Making your own story

Anyone can tell a story with the map at `/story-maker` (Tools → **Make a map story**, or from the Stories page). Set the
map, press **Add this view**, write a heading and a few sentences, and repeat, for up to 20 steps. A step can carry a photo
from a GBIF record, and the story an introduction and sources. Five templates (a fish and its home, my river, a fish out of place, then and now,
from my tank to the wild) lay out the steps and ask the questions; the words stay the visitor's own. **Share** gives one link, which plays the story at `/story`.

There is no account, no copy on our server and no public list. The whole story is packed into the link, in the part that
browsers do not send, and drafts stay in the author's own browser. A link therefore cannot be changed once it is sent;
share a new one instead. Readers are told that the words are a visitor's, not basinmap.org's. The code is in
`src/frontend/storymaker.ts`, `story.ts`, `storycode.ts` and `storyphoto.ts`; AGENTS.md has the rules for changing it.

---

## Data sources and rules

basinmap.org uses **public scientific data only**:

- **Records:** GBIF occurrence downloads, one DOI per release, with the query, the download's SHA-256 and the
  publishers' own licenses kept in the release information.
- **Names:** the **Catalogue of Life (via GBIF, COL XR)**, GBIF's current taxonomy, for species lists, synonyms,
  families and genera. The older GBIF Backbone is still supported for legacy builds.
- **Basins and environment:** HydroSHEDS **HydroBASINS v1c** (CC BY 4.0) and **BasinATLAS v1.0** (CC BY 4.0).
- **Coastline:** **GSHHG 2.3.7** full-resolution shoreline, for the at-sea rule below.
- **States and provinces:** **Natural Earth admin-1, 1:10m (v5.1.2)**, public domain. A record's country is GBIF's
  country code; its state or province is the division of that country it lies in, or the nearest one within 10 km
  (coasts and border rivers).
- **Introduced species:** **GRIIS** (Global Register of Introduced and Invasive Species) country checklists, via GBIF.
- **Native and introduced fishes by river:** **Tedesco and others 2017** (3,119 river basins) and the **USGS native ranges**
  of North American fishes by watershed (Daniel and Neilson 2022), both CC0.
- **Size, food, habits and reported water of fishes:** **FishBase** (version 04/2025), CC BY-NC 4.0, so never in embedded
  maps. Values that FishBase estimates from related species are left out.
- **Dams:** **Global Dam Watch v1.0** (CC BY 4.0), those on the main course of a basin's river.
- **Names of rivers, lakes and towns:** **GeoNames**, **Wikidata**, **Natural Earth** and the USGS watershed names.
- **Aquarium numbers of catfishes** (L, LDA, C and CW): **Wikipedia** (CC BY-SA 4.0), **Wikidata** (CC0) and the papers that
  describe the species. Nothing is taken from the hobby's own databases or magazines.
- **US watersheds:** the **USGS Watershed Boundary Dataset** (WBD), 8-digit hydrologic units, public domain, as a
  cross-reference for US basins.
- **Rivers and lakes:** **HydroRIVERS** via RiverATLAS v1.0 and **HydroLAKES** via LakeATLAS v1.0 (HydroSHEDS, CC BY
  4.0); US river temperatures from the **USGS** modeled daily stream temperatures (CC0).
- **Springs:** USGS and Water Quality Portal measurements, NOAA's 1980 thermal springs list (via PANGAEA, CC BY 4.0),
  Florida's and Texas's spring lists, and OpenStreetMap (ODbL), each spring labeled with its source.
- **Freshwater ecoregions:** the **Freshwater Ecoregions of the World** (Abell et al. 2008; TNC and WWF) as
  BasinATLAS gives them, with names from feow.org.
- **Satellite pictures in stories:** Copernicus Sentinel-2 and USGS Landsat, stored with the site.
- **Satellite pictures on /habitat:** Sentinel-2 cloudless 2016 (EOX) and the JRC Global Surface Water seasonality layer, read from their own servers.
- **Photos:** images attached to GBIF records, shown through GBIF's image cache, each under its own license.
- **Records on GBIF** (species pages): read live from GBIF's public occurrence API when opened, labeled with the
  retrieval date; the maps themselves always come from their own GBIF download.

Each build applies the same rules, and every count they produce is in the release information and on the map's
Provenance card ("What this map leaves out"):

| Rule | What it does |
|---|---|
| Records in a basin | A record counts in the basin its coordinates fall in. Rivers, lakes, lagoons and estuaries are all inside basins. |
| On land, just outside | Records on land within 2 km of a basin are counted in it. Farther ones stay on the map as dots outside every basin. |
| Islands | Records on islands HydroBASINS does not cover (Hawaii, Réunion and others) are counted in stand-in basins drawn from the coastline. |
| At sea | Records at sea are never moved into a basin. Those farther from shore than the map's limit are left out: 25 km for invasive fishes (carp in the IJsselmeer, which the coastline data draws as sea), ancient fishes (sturgeons feed at sea) and lampreys (adults live at sea); 10 km for every other map (brackish and coastal species, and rough coastal coordinates); 1 km for a map that sets no limit. Each map's reason is in its definition (`offshore_note`). |
| Fossils | Records from paleontology collections are left out (`data-pipeline/exclusions.py`). |
| Far from the rest | A record far from the rest of its species' records (more than 10 times their typical spread, at least 500 km) with no other records of the species nearby and out of its usual reach (300 to 1,500 km, from the distance between the places it is known from), or an isolated one whose locality mentions an aquarium or captivity, is kept but hidden on the map by default, marked in basin lists ("far-off records only"), and left out of the species' box, countries and states. An aquarium-bred specimen georeferenced to the aquarium is the typical case. Records stated as introduced are never hidden; the invasive watch list does not use this rule (`data-pipeline/far_records.py`). |
| Counted once | River pages, country and state reports and the all-fishes coloring join fishes that the Catalogue of Life holds under two names, and set apart old names, strays and fishes that live only in the sea. |
| Sensitive species | Threatened and traded species carry a badge. Their public GBIF records stay on the map with the coordinates GBIF gives. Observations submitted for them are published with coordinates generalized to 0.1°. |
| Record drops | A build warns when a species lost more than 10% (and more than 100) of its records since the live release. |

**Photos and licenses.** Photos licensed CC0, public domain, CC BY, CC BY-SA, CC BY-NC or CC BY-NC-SA are shown with
their credit and license. Clicking one opens a full-screen viewer (previous and next, thumbnails, zoom and pan, credit
always visible; Esc, Back, ✕ or a click beside the photo closes it). No-derivatives and unknown licenses are only linked. Non-commercial (NC) photos are shown
because basinmap.org is non-commercial. Embedded maps link to NC photos instead of showing them.

---

## Maps

Each map is a definition file in [`data-pipeline/datasets/`](data-pipeline/datasets): the Catalogue of Life taxa to
download, a title, a theme, and its limits.

| Theme | Id | Map | Taxa (Catalogue of Life) |
|---|---|---|---|
| Fishes | `default` | Killifish (Cyprinodontiformes), worldwide | order Cyprinodontiformes |
| Fishes | `cichlidae` | Cichlids | family Cichlidae |
| Fishes | `melanotaeniidae` | Rainbowfishes | family Melanotaeniidae |
| Fishes | `siluriformes` | Catfishes | order Siluriformes |
| Fishes | `characiformes` | Characins | order Characiformes |
| Fishes | `gymnotiformes` | Knifefishes | order Gymnotiformes |
| Fishes | `centrarchidae` | Sunfishes and black bass | family Centrarchidae |
| Fishes | `percidae` | Perches and darters | family Percidae |
| Fishes | `esociformes` | Pikes and mudminnows | order Esociformes |
| Fishes | `galaxiidae` | Galaxiids | family Galaxiidae |
| Fishes | `gouramis-snakeheads` | Gouramis, snakeheads and leaffishes | order Anabantiformes |
| Fishes | `ancient-fishes` | Ancient fishes | orders Acipenseriformes, Lepisosteiformes, Amiiformes, Polypteriformes, Osteoglossiformes |
| Fishes | `petromyzontiformes` | Lampreys | order Petromyzontiformes |
| Fishes | `catostomidae` | Suckers | family Catostomidae |
| Fishes | `gasterosteidae` | Sticklebacks | family Gasterosteidae |
| Fishes | `hiodontiformes` | Mooneyes | order Hiodontiformes |
| Fishes | `gonorynchiformes` | Milkfish and relatives | order Gonorynchiformes |
| Fishes | `synbranchiformes` | Swamp eels and spiny eels | order Synbranchiformes |
| Fishes | `percopsiformes` | Trout-perches, pirate perch and cavefishes | order Percopsiformes |
| Fishes | `terapontidae` | Grunters | family Terapontidae |
| Fishes | `latidae` | Lates perches | family Latidae |
| Fishes | `cobitidae` | Spined loaches | family Cobitidae |
| Fishes | `nemacheilidae` | Stone loaches | family Nemacheilidae |
| Fishes | `tincidae` | Tench | family Tincidae |
| Fishes | `percichthyidae` | Temperate perches | family Percichthyidae |
| Fishes | `moronidae` | Temperate basses | family Moronidae |
| Fishes | `shads` | Shads and river herrings | families Alosidae, Dorosomatidae |
| Fishes | `sculpins` | Freshwater sculpins | *Cottus*, other freshwater genera and the Baikal families |
| Fishes | `gobies` | Gobies and freshwater sleepers | families Gobiidae, Butidae, Odontobutidae, Rhyacichthyidae, Milyeringidae |
| Fishes | `potamotrygonidae` | River stingrays | family Potamotrygonidae |
| Fishes | `freshwater-drum` | Freshwater drum | genus *Aplodinotus* |
| Fishes | `atherinopsidae` | New World silversides | family Atherinopsidae |
| Fishes | `eleotridae` | Sleepers | family Eleotridae |
| Fishes | `osmeridae` | Smelts | family Osmeridae |
| Fishes | `gobionidae` | Gudgeons | family Gobionidae |
| Fishes | `anguillidae` | Freshwater eels | family Anguillidae |
| Fishes | `salmonidae` | Salmon, trout and whitefishes | family Salmonidae |
| Fishes | `cyprinidae` | Carps and minnows | family Cyprinidae |
| Fishes | `burbot` | Burbot | genus *Lota* |
| Fishes | `lungfishes` | Lungfishes | genera *Protopterus*, *Lepidosiren*, *Neoceratodus* |
| Fishes | `hillstream-loaches` | Botias and hillstream loaches | families Botiidae, Balitoridae, Gastromyzontidae, Gyrinocheilidae and four small ones |
| Fishes | `ricefishes` | Ricefishes, river halfbeaks and river needlefishes | families Adrianichthyidae, Zenarchopteridae; four needlefish genera |
| Fishes | `glassfishes` | Glassfishes, archerfishes and tigerperches | families Ambassidae, Toxotidae, Datnioididae |
| Fishes | `pufferfishes` | Freshwater pufferfishes | *Tetraodon*, *Pao* and four other genera; three species of *Sphoeroides* |
| Fishes | `blue-eyes` | Blue-eyes, Celebes and Madagascar rainbowfishes | families Pseudomugilidae, Telmatherinidae, Bedotiidae |
| Fishes | `pygmy-sunfishes` | Pygmy sunfishes | family Elassomatidae |
| Fishes | `retropinnidae` | Southern smelts and graylings | family Retropinnidae |
| Fishes | `pipefishes` | River and estuary pipefishes | *Microphis*, *Pseudophallus*, *Enneacampus*, *Hippichthys*; four species of *Syngnathus* |
| Fishes | `mullets` | Mullets | family Mugilidae |
| Fishes | `river-croakers` | River croakers | *Plagioscion*, *Pachyurus*, *Pachypops*, *Petilipinnis*, *Boesemania* |
| Fishes | `snooks-tarpons` | Snooks, tarpons and flagtails | families Centropomidae, Megalopidae, Kuhliidae |
| Fishes | `leaffishes` | Leaffishes of South America and West Africa | family Polycentridae |
| Fishes | `river-soles` | Freshwater soles and tonguefishes | family Achiridae; river genera and species of Soleidae and *Cynoglossus* |
| Fishes | `river-flounders` | River flounders | *Platichthys*, *Rhombosolea retiaria* |
| Fishes | `river-anchovies` | River anchovies, sprats and pellonas | river Engraulidae and Pristigasteridae; families Ehiravidae, Denticipitidae |
| Fishes | `hardyheads` | Hardyheads and river silversides | family Craterocephalidae; *Atherina boyeri*, *Leptatherina wallacei*, *Alepidomus*, *Teramulus* |
| Fishes | `noodlefishes` | Ayu and noodlefishes | families Plecoglossidae, Salangidae |
| Fishes | `mountain-carps` | Mountain carps and tiny carps | families Psilorhynchidae, Paedocyprididae |
| Fishes | `river-sharks` | Sawfishes, river sharks and Old World river stingrays | family Pristidae; *Glyphis*, bull shark, river Dasyatidae |
| Amphibians | `dendrobatidae` | Poison dart frogs | family Dendrobatidae |
| Reptiles | `crocodilians` | Crocodiles, alligators, caimans and gharials | the nine living genera of Crocodylia |
| Mammals | `freshwater-mammals` | Freshwater mammals (river dolphins, otters, beavers and others) | 33 species, chosen by hand |
| Invertebrates | `atyidae` | Freshwater shrimp | family Atyidae |
| Invertebrates | `crayfish` | Freshwater crayfish | families Astacidae, Cambaridae, Parastacidae |
| Invertebrates | `unionida` | Freshwater mussels | order Unionida |
| Invasive species | `invasive-watch` | Invasive freshwater fishes: watch list | carp, tilapias, snakeheads, mosquitofishes |

A species can be in more than one map (snakeheads are in both the gouramis-and-snakeheads map and the watch list).
Each map counts its own species; river pages count a species once over all maps. Freshwater fishes still without a map
are few and small: river cardinalfishes (*Glossamia*), priapiumfishes, scats and moonyfishes, freshwater toadfishes,
threadfins, blennies and clingfishes, cave brotulas, the tule perch, the torrentfish, the congolli and the salamanderfish.

A definition looks like this (fields: `id`, `title`, `theme`, `description`, `taxa`, and optionally `coastal_snap_km`,
`land_snap_km`, `offshore_max_km` and `offshore_note`):

```json
{
  "id": "cichlidae",
  "title": "Cichlids (Cichlidae)",
  "theme": "Fishes",
  "description": "Cichlids worldwide.",
  "taxa": [{"key": "KV2FP", "name": "Cichlidae", "rank": "family"}],
  "coastal_snap_km": 0,
  "land_snap_km": 2,
  "offshore_max_km": 10,
  "offshore_note": "Tilapias and other cichlids live in coastal lagoons and brackish water."
}
```

`python3 data-pipeline/datasets.py list` checks and lists every definition.

---

## Building and publishing a map

Map data is built by GitHub Actions from one GBIF download per release: **Build data release** downloads the records,
joins them to the basins, and writes and publishes the tiles and indexes. A global build takes a few hours. Its run
summary shows the counts, what was left out and any species whose record count fell sharply.
`scripts/check_release.py` then checks every live map the way the site reads it. Other workflows switch a map to an
existing release (also how to roll back) and check GBIF monthly for changes worth a rebuild.

The settings for each step are in [DEPLOYMENT.md](DEPLOYMENT.md#building-and-publishing-a-map).

**Shared basin base.** The world's basin data (HydroBASINS outlines at levels 3, 6 and 8, BasinATLAS climate and
environment, the river network and island stand-ins) is built once by **Build shared base** into `base/<id>/`
(`hb-v1c-ha-v10-2` for new maps) and copied unchanged to production by **Publish shared base to
production** (a dry run first; it only adds files and sends the base's manifest last). A map built with `base_id`
carries only the basins with records (the catfish map: 5,814 level-6 basins instead of 16,422, and basin tiles a
third of the size); the site draws the rest from the base. Existing maps move to the base when they are next rebuilt.
Design: [docs/shared-base-design.md](docs/shared-base-design.md).

`python3 scripts/run_builds.py` queues several builds from a terminal and waits for each: `--new id,id --base <base
id>` builds new maps on staging and makes each live, and with `--dataset id` the same maps are built for production
from their staging releases (same GBIF download, same base). A queue run again skips maps already built. The USGS HUC-8
cross-reference is built once for all maps by its own workflow, **Build HUC-8 cross-reference**;
`bash scripts/run_huc8.sh` runs it on staging and then, when you confirm, on production. After each map switch,
**Make link preview pictures** opens that map in headless Chrome and saves the picture shown when a link to it is
shared (`releases/previews/<id>.png`); run it by hand for every map at once. Shared links also get their own title
and description (the species, group or caption, with record and basin counts) from the Worker.

### After a new map

River pages, the search and the colorings over every map read small files in `src/frontend/` (most of them in
`data/`) that are made from the live maps. After a new map or release, run these from `data-pipeline/`, in this order (each file's header has its options;
AGENTS.md has the details), and ship the changed files:

| Script | Makes |
|---|---|
| `environments.py` | Which species live only in the sea (needed for maps with sea fishes) |
| `basin_maps.py` | Which maps have records in each basin, and where each map opens |
| `species_lite.py` | Everyday names, introduced-species listings and strays by region |
| `basin_classes.py` | Ecoregion and main rock of basins that are new |
| `whole_rivers.py` | The whole-river pages (a test fails when they are older than the maps) |
| `fish_names.py` | Names of the fishes no map covers, for the paper reader (Catalogue of Life; again after a new release of it) |
| `fish_traits.py`, `old_names.py` | FishBase's size, food, habits and water; old names to set apart |
| `nativity.py` | Native and introduced by river, once when a batch of maps is done |
| `nativity_more.py` | Mussels, crayfishes, and fishes by country, after `nativity.py` |
| `far_from_home.mts` | A few records far from every basin where a source has the species native: uncertain. After `nativity_more.py`, run with Node |
| `family_orders.py` | The order of each family, for the family tree (after `genera.py`) |
| `first_specimens.py`, `lineage.py` | "How this fish reached science" on the species reports: type specimens, and species merged and split |
| `basin_env.py` | BasinATLAS values of every level 6 basin, by region, for species profiles over chosen basins |
| `basin_richness.py` | The colorings over every map. Run it last |

They read many files, so watch the hosting plan's daily or monthly request limit, which staging and production share.

### Basin names

HydroBASINS has codes, not names. `src/frontend/data/basin-names.json` holds names checked by hand;
`src/frontend/data/basin-names-world.json` is made for every other basin from public sources (HydroRIVERS, GeoNames,
Wikidata, Natural Earth). To correct a name, edit the first file: it wins, and no map needs rebuilding. To make the
second file again (about 5 GB of downloads, 4 minutes of work after that):

```bash
pip install numpy scipy shapely
python3 data-pipeline/basin_names_inputs.py --work /path/to/folder
python3 data-pipeline/basin_names.py --work /path/to/folder --out src/frontend/data/basin-names-world.json
python3 data-pipeline/basin_names_check.py --hydrobasins /path/to/folder   # hand corrections; can be run on its own, and again
```

Former and other names of a river ("Benito" for the Mbini), with the fishes named after them, are the rows under `former` in
`basin-names.json`; each needs a source for the name and for every fish.

What each fish is named after (a river, a lake, a town, a region or a country) is in `data-pipeline/named_after.tsv`, one line
a fish with the source above it. After a change run `python3 data-pipeline/named_after.py`; it writes
`src/frontend/data/named-after.json` and lists the places that have no page of their own.

`basin_names_check.py` puts in the hand-named large basins (`basin_names_large.tsv`, level 3) and the rivers of level 6
that the sources miss or have wrong (`basin_names_rivers.tsv`: a stretch of a river and its name, one a line), and
carries a river's name down to its mouth. To correct a whole river rather than one basin, add a line to the second table
and run it.

`data-pipeline/small_rivers.py` makes the rivers inside basins of another name (`small-rivers.json`, Wikidata). `data-pipeline/lakes.py` (same folder) makes the lakes (`lakes.json`), and `data-pipeline/river_towns.py` the towns that
find a river (`river-towns.json`, GeoNames).

A river name is used only where two sources agree or one stands out; the basin's details say how its name was found.

---

## Shipping code changes

`bash scripts/ship.sh "message"` checks for stray files and keeps the workflow copies in step, then builds, runs every
test, commits and pushes to staging. `bash scripts/promote.sh` merges staging into production. Details, including the
launch-day steps: [DEPLOYMENT.md](DEPLOYMENT.md#shipping-code-changes).

---

## Embedding maps in other sites

The **Share view** button gives a link and ready-made code for each platform, and its **Map embed resources**
button opens [`/embed.html`](https://basinmap.org/embed.html): the plugin download, step-by-step iframe and WordPress
instructions, and live examples to copy (a whole map, one genus, basins colored by species richness, one region,
the basin at a point, a genus map visitors can re-color, the compact version, the full site in a frame, and a map steered by buttons on your own page), a guided tour (a ▶ Tour button in every embed, or `demo=1` / `demo=genus:Apistogramma` to play it by itself,
`demo=0` to switch it off: the map shows its layers, a group, single records and a basin's species list step by step
until a visitor takes over; it works on the full site too), several groups in one link (`taxon=family:A,genus:B`), a Cite button in every embed, sections for conservation
(threatened species, an invasion's spread and the rivers downstream, introduced species) and science (survey gaps,
first records per basin),
plus a section for aquarium clubs:
species of the month, a biotope tank, a "never release" map and a box that turns a members' species list into a map.
Embeds can carry a caption (`caption=`) in their top bar.

- **Any site** (HTML, Wix, Squarespace and others): an iframe, responsive (16:10, at least 400 px high), a fixed
  height, or **compact** (`embed=1&compact=1`, 360–400 px wide, for a side panel or a browser extension: the map, its
  dot key, a link to the full map and the data credit). In the iframe the map runs alone, with a credit bar.
  `controls=layers` (a tick box in Share view) adds a **Layers** button so visitors can color basins by records,
  species, rainfall, temperature, forest cover and the other basin layers, and change the background map.
- **WordPress:** the **basinmap.org map embeds** plugin (download it from the site's `/downloads/basinmap-embed.zip`;
  source in [`integrations/wordpress/basinmap-embed/`](integrations/wordpress/basinmap-embed)). It offers a
  shortcode, a block, and pasted links that turn into maps:

  ```text
  [basinmap view="https://basinmap.org/?dataset=cichlidae" genus="Tropheus" colour="genus" height="500"]
  ```

  Shortcode options: `view`, `dataset`, `species` / `genus` / `family`, `colour` (`family`, `genus` or `one`),
  `layout` (`responsive` or `fixed`), `height`, `title` and `align`. Test steps in WordPress Playground:
  [integrations/wordpress/TESTING.md](integrations/wordpress/TESTING.md).
- **oEmbed:** `https://basinmap.org/api/oembed?url=<map link>` returns a rich embed, so platforms that read oEmbed
  can turn a pasted link into a map.
- **phpBB forums:** a board administrator adds two BBCodes once (Share view → phpBB forum shows them); members then
  post `[basinmap]Lucania goodei[/basinmap]` (a species or genus by name) or a view copied from Share view as
  `[basinmapview]…[/basinmapview]`. Both keep the frame on basinmap.org whatever is typed.
- **Your own points, no script needed:** `points=<https address of a GeoJSON file>&pointsLabel=<what they are>` draws
  a club's points as diamonds over the records, colored like the dots when a point names its species, with a switch,
  a count and "from <site>" in the key and the site in the map credits. At most 2,000 points and 5 MB; the file's site
  must allow other sites to read it (GitHub and Gist do). The map reads the file in each visitor's browser and keeps
  no copy. Example: [`/samples/points-example.json`](https://basinmap.org/samples/points-example.json).
- **Links by name, and matching names:** `?taxon=<species or genus name>` needs no map or key. For a whole list,
  `https://basinmap.org/api/resolve?name=<scientific name>` answers any site with JSON: the BasinMap key, the accepted
  name (Catalogue of Life), how the name matched (exact, without author, or at species level for a subspecies), the
  maps with records and ready `map_url` and `embed_url` links.
- **Species lists named as you group them:** `?species=<key>,<key>,…&label=<name>` shows the list under that name
  (for example "Rivulus (club catalog)"), each species keeping its accepted name.
- **Where an embed opens:** on the species' records together with any host or file points, leaving out a
  few-record species' stray records and, when 85% or more of the records are in one region (the Americas count as
  one), other continents; records elsewhere stay on the map. `v=<lon>,<lat>,<zoom>` in the address always wins. A map
  in a tab that is hidden at first fits once it is shown.
- **The key:** at the bottom right of an embed, it lists the species (or genera) with records on screen and their
  records there, most first; with `pl=<country>` ("records in this place only") it counts that place, and a place
  with 26 species or fewer gets one color and letter per species. Escape closes the Details panel.
- **Talking to the map:** an embedded map posts `basinmap:ready`, `basinmap:basin` and `basinmap:view` messages to
  its host page, and accepts `basinmap:setView` (longitude, latitude, zoom) from it. For partner sites (the host
  says what it offers with `basinmap:host`): `openFull` sends "Open full map" to the host's own larger map,
  `openReport` sends species, genus and basin links to the host's pages (only on a click, never for a page named in
  the embed's own address), `inOverlay` marks a map already shown large, and `overlayParent=<host origin>` with
  `basinmap:setOverlay` draws the host's own localities (diamonds colored by species, a fit, and a click message
  back). These points stay in the visitor's browser; basinmap.org never receives or stores them.
- **WordPress plugin extras:** `resizable="1"` lets readers drag the map larger, and the box shows the map's preview
  picture while it loads.

The [map embed resources page](src/frontend/embed.html) (`/embed.html`) has the examples, details and privacy notes.

---

## Architecture

1. **Front end:** TypeScript, MapLibre GL JS and PMTiles, served as static files by Cloudflare Workers.
   `scripts/build_dist.py` turns each file into a plain ES module in `dist/` with TypeScript's own transpiler
   (`scripts/transpile_frontend.mjs`, run `npm install` first); there is no bundler.
   The pages are the map (`index.html`), the river page (`river.html`), the stories and how-to pages, and the embed
   resources page.
2. **Worker API** (`/api/*` on the same domain): ORCID sign-in, submissions, review, media, oEmbed, name matching
   (`/api/resolve`), link previews, configuration and health. It uses Cloudflare D1 (`basinmap-db`), private R2 for uploaded media (`basinmap-intake-media`) and public R2
   for releases (`basinmap-public-data`).
3. **Public data** (`https://data.basinmap.org`, staging through `/api/r2/`):
   - `/releases/<version>/`: immutable PMTiles archives, basin files, species index, locality index, alerts and the
     release information (`release_manifest.json`), cached for a year.
   - `/releases/manifest.json`, `/releases/datasets.json` and `/releases/datasets/<id>/manifest.json`: which release
     each map uses, cached for 60 seconds.
   - `/releases/species-maps.json`, `/releases/species-names.json`, `/releases/species-details.json` and
     `/releases/huc8/`: shared by every map (which maps have each species, names and synonyms to species, each
     species' habitat, extent and top countries, and the US HUC-8 cross-reference; see [DATA_ACCESS.md](DATA_ACCESS.md)).
   - `/base/<id>/`: the shared basin base (outlines, environment, river network), immutable.
   - `/releases/previews/`: link preview pictures for maps and stories.
   - `/overlays/approved.geojson`: approved observations waiting for GBIF.
   - `/media/`: published observation photos, with location data (EXIF) removed.
   - `/exports/`: the Darwin Core Archive (`dwca-latest.zip`, `eml.xml`, `status.json`) for GBIF.
4. **Staging** (`staging.basinmap.org`) has its own database and buckets (`-staging`), deployed from the `staging`
   branch.

---

## Repository layout

```text
.
├── .github/workflows/          # deploy, build-release, switch-release, scheduled-refresh, d1-backup, build-huc8,
│                               #   make-previews, build-base, publish-base, measure-r2, retire-map
├── ops/github-workflows/       # copies of the workflows (keep them the same)
├── AGENTS.md                   # the maintainer and agent handbook: rules, decisions, details
├── DEPLOYMENT.md               # operator's guide: shipping, builds, secrets, GBIF publishing, backups
├── docs/images/                # README pictures
├── data-pipeline/              # Python release builder (standard library only; README.md inside)
│   ├── datasets/               # one definition per map
│   ├── queries/                # GBIF download queries
│   ├── ingest_gbif_download.py # GBIF download → basins, tiles, indexes, release information
│   ├── release_tiling.py, pmtiles_writer.py   # vector tiles and PMTiles archives
│   ├── hydrobasins.py, hydroatlas.py, basin_levels.py, landmask.py, coastal.py
│   ├── taxonomy.py, col_taxonomy.py           # species index from the Catalogue of Life
│   ├── locality_index.py, alerts.py, spread.py, network.py, countries.py, admin1.py, sensitive.py, griis.py
│   ├── far_records.py, species_maps.py, huc.py   # far-off records, shared species files, USGS HUC-8
│   ├── basin_names_inputs.py, basin_names.py, lakes.py, river_towns.py   # names of basins, lakes and towns
│   ├── basin_maps.py, species_lite.py, whole_rivers.py, basin_richness.py, …   # files for the river pages, made
│   │                           #   from the live maps (see "After a new map")
│   ├── nativity.py, fish_traits.py, old_names.py, dams.py   # published lists, FishBase, Global Dam Watch
│   ├── base_build.py           # the shared basin base: build, publish, copy to production
│   ├── exclusions.py, record_drops.py, release_summary.py, publish_release.py, refresh_plan.py
│   └── tests/
├── integrations/wordpress/     # the WordPress plugin and its test checklist
├── migrations/                 # D1 schema (0001 to 0004)
├── public-r2/                  # small demo release for local development
├── scripts/
│   ├── ship.sh, promote.sh     # ship to staging (with safety checks); promote to production
│   ├── run_builds.py, run_huc8.sh   # queue map builds; build the HUC-8 cross-reference
│   ├── check_release.py        # check a site's live maps
│   ├── production_plan.py      # production build settings copied from staging's checked releases
│   ├── build_dist.py           # front-end build (also zips the WordPress plugin)
│   ├── dev_server.py           # local server with the demo release and a local API
│   ├── backend_engine.py, export_dwca.py, backup_restore_check.py, d1.sh
├── src/
│   ├── frontend/               # app.ts plus one module per feature (dotcolor, photos, locsearch, confidence,
│   │                           #   panels, leftout, embed, fullreport, upstream, viewspecies, huc8, gbifrecords,
│   │                           #   tour, stories, storydata, storyroute, fullscreen, basemerge, xlsx, …),
│   │                           #   river, riverlife, rivernotes, nativity, completeness, similarity, basinaudit, tools, …
│   │                           #   index.html, river.html, embed.html, stories.html, styles.css,
│   │                           #   data/ (names, native lists, traits, dams: made by data-pipeline/),
│   │                           #   stories-media/ (satellite pictures), fonts/ (the map's letters),
│   │                           #   samples/ (sample files the How do I…? tours load),
│   │                           #   static/ (icons and the link-preview image, served from the site root)
│   └── worker/                 # index.ts, auth.ts, media.ts, oembed.ts, resolve.ts, linkpreview.ts, storylink.ts,
│                               #   publication.ts, overlay.ts, sensitive.ts
├── tests/                      # front-end (*.test.mts), back end, Worker harness, release check, browser tests
├── package.json, tsconfig.json, wrangler.jsonc, r2-cors.json
```

---

## Local development and tests

Python 3.9 or later runs the build, the tests and a local server with the demo release. Node.js is needed for the
TypeScript check and the front-end tests.

```bash
npm install                                   # once
python3 scripts/build_dist.py                 # build dist/
python3 scripts/dev_server.py --port 8787     # http://127.0.0.1:8787
python3 -m unittest discover -s data-pipeline/tests
python3 -m unittest discover -s tests         # includes the node tests and the Worker harness
npx tsc --noEmit
```

Locally there is no ORCID: use the **Dev sign-in** menu in the header (pilot contributor or pilot reviewer) to try
submission and review. Turnstile is bypassed in development only.

Front-end modules that the Node tests import must stay within what Node's type stripping runs (no enums, no
parameter properties, no namespaces); AGENTS.md has the details.

---

## Accounts and publishing to GBIF

Contributors and reviewers sign in with **ORCID**; their ORCID iD becomes Darwin Core `recordedByID` (and
`identifiedByID` when a reviewer re-identifies a record). Submissions are protected by Cloudflare Turnstile, a rate
limit and photo limits, and photos have their location data (EXIF) removed. Until the secrets are set, the API fails
closed: sign-in and submissions are off and the map works as usual.

A daily job rebuilds the basinmap.org Darwin Core Archive from approved records with an open license (CC BY 4.0 or
CC0), validates it with the GBIF Data Validator, asks GBIF to read it, and marks records GBIF has indexed. Until GBIF
has registered the dataset, the archive is still built and served at `/exports/dwca-latest.zip`, and contributors are
told their approved records will be published after registration. The database is backed up nightly, encrypted, with
a test restore.

Setup, secrets, admin endpoints and restore steps: [DEPLOYMENT.md](DEPLOYMENT.md).

---

## How to cite

The **Cite this map** button on the map's Provenance card, and the "Sources and citation" section of every printable
report, give a ready-made citation for the exact map, release and view. It has this form:

```text
basinmap.org (2026). Killifish (Cyprinodontiformes): worldwide, release v0.14.0. <link to the view> Accessed <date>.
Occurrence data: GBIF.org (11 December 2026) GBIF Occurrence Download https://doi.org/10.15468/dl.6bu5e6
River basins: Lehner, B. & Grill, G. (2013). Global river hydrography and network routing: baseline data and new
  approaches to study the world's large river systems. Hydrological Processes 27(15): 2171-2186.
  https://doi.org/10.1002/hyp.9740 (HydroBASINS v1c)
Basin environment: Linke, S., Lehner, B., Ouellet Dallaire, C. et al. (2019). Global hydro-environmental sub-basin and
  river reach characteristics at high spatial resolution. Scientific Data 6: 283.
  https://doi.org/10.1038/s41597-019-0300-6 (BasinATLAS v1.0)
Names: Catalogue of Life 2026-10-16 XR. https://doi.org/10.48580/dgzlf
```

Each release has its own GBIF download DOI, so cite the release you used.

To cite the software rather than a map, use [CITATION.cff](CITATION.cff) ("Cite this repository" on GitHub).

The **Rivers** layer (2026-12-18) comes from RiverATLAS v1.0 (Linke et al. 2019, above; CC BY 4.0), whose river reaches
are HydroRIVERS (Lehner & Grill 2013, above) from HydroSHEDS (Lehner, B., Verdin, K., Jarvis, A. (2008). New global
hydrography derived from spaceborne elevation data. Eos, Transactions 89(10): 93-94; https://www.hydrosheds.org).
This product incorporates data from the HydroSHEDS version 1 database which is © World Wildlife Fund, Inc.
(2006-2022) and has been used herein under license. Stream gradient: EarthEnv-DEM90 (Robinson et al. 2014); degree of
regulation: GRanD (Lehner et al. 2011); catchment air temperature: WorldClim v1.4 (Hijmans et al. 2005).

The **Lakes** layer (2026-12-18) is HydroLAKES v1.0: Messager, M.L., Lehner, B., Grill, G., Nedeva, I., Schmitt, O.
(2016). Estimating the volume and age of water stored in global lakes using a geo-statistical approach. Nature
Communications 7: 13603. https://doi.org/10.1038/ncomms13603. Read from LakeATLAS v1.0: Lehner, B., Messager, M.L.,
Korver, M.C., Linke, S. (2022). Global hydro-environmental lake characteristics at high spatial resolution. Scientific
Data 9: 351. https://doi.org/10.1038/s41597-022-01425-z (data: https://doi.org/10.6084/m9.figshare.19312001; CC BY 4.0).

**Modeled water temperature** on US rivers (2026-12-18): Diaz, J.A., Oliver, S.K. (2025). Daily predictions of water
temperature for streams across the contiguous United States (1979-2021). U.S. Geological Survey data release.
https://doi.org/10.5066/P13DG5CA (CC0); methods: Diaz, J.A., Oliver, S.K., Gorski, G. (2025), Environmental Modeling &
Software 193: 106655, https://doi.org/10.1016/j.envsoft.2025.106655. Reaches: Bock, A.R. et al. (2020) Geospatial
Fabric for National Hydrologic Modeling, version 1.1, https://doi.org/10.5066/P971JAGF (CC0). Each HydroRIVERS reach
takes the range of the USGS reach it runs along (coldest month's mean daily minimum, warmest month's mean daily
maximum, 1991-2021).

---

## Status (December 2026)

- **On staging:** 66 maps: the twelve of December 26, 2026 (pipefishes, mullets and others, see "The maps") and the three of January 1, 2027 (freshwater shrimp, crocodilians, freshwater mammals) are there alone.
- **Live on basinmap.org:** 51 maps, each built from its own GBIF download, with the reports, layers, embeds and tools
  listed under "Earlier in December 2026" at the top.
- **On staging, not on basinmap.org yet:** the river pages and everything else in the first list under
  [What's new](#whats-new), except the 13 newer maps.
- **Not on every map yet:** the BasinATLAS colorings added in December (water through the year, land use, ecoregions,
  wetland, groundwater, surface rock) reach each map as it is rebuilt on shared base `hb-v1c-ha-v10-2`.
- **Next map rebuilds:** class and order for every species (the site already shows them once a build carries them).
- **Possible later:** record markers by how certain a location is, a photo grid for a species or basin, Records on
  GBIF for basins, and records by month and year in each map's own data (needs a data build; species pages already
  show records by decade from GBIF live).
- **Waiting on GBIF:** registering the observations dataset (Darwin Core Archive), then `GBIF_DATASET_KEY` in the
  site settings. Every other account step is done: sign-in, spam protection, dataset contact, the GBIF account the
  site uses, and the backup key (see [DEPLOYMENT.md](DEPLOYMENT.md)).

---

## Licenses

| What | License |
|---|---|
| basinmap.org code (this repository) | MIT ([LICENSE](LICENSE)); exceptions in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) |
| WordPress plugin (`integrations/wordpress/basinmap-embed`) | GPL-2.0-or-later |
| GBIF occurrence records | Each publisher's own license (CC0, CC BY 4.0 or CC BY-NC 4.0), kept per record in the release information; cite the map's GBIF download DOI |
| Photos on GBIF records | Each photo's own license and credit, shown with it (see [Photos and licenses](#data-sources-and-rules)) |
| HydroBASINS v1c and BasinATLAS v1.0 (HydroSHEDS) | CC BY 4.0; cite the papers in [How to cite](#how-to-cite) |
| Natural Earth (countries, states and provinces) | Public domain |
| USGS Watershed Boundary Dataset (HUC-8) | Public domain (U.S. Geological Survey) |
| GRIIS country checklists | CC BY 4.0 |
| USGS Nonindigenous Aquatic Species records (tour sample) | Public domain (U.S. Geological Survey) |
| GSHHG shoreline (land check in builds) | LGPL |
| Catalogue of Life (names) | CC BY 4.0 |
| [Bionomia](https://bionomia.net) (links from people to their specimens on the pages of collectors, ichthyologists and illustrators; and 673 attributions of first specimens, accepted one by one: `attributions.json`, `connections.json`) | CC0 |
| HydroRIVERS / RiverATLAS, HydroLAKES / LakeATLAS (HydroSHEDS) | CC BY 4.0 |
| USGS modeled stream temperatures | CC0 |
| Dams (`dams.json`): Global Dam Watch v1.0 (Lehner et al. 2024) | CC BY 4.0 |
| Water temperature, pH and hardness reported for fishes (`fish-water.json`): FishBase (Froese and Pauly, eds., version 04/2025) | CC BY-NC 4.0: non-commercial use only; not used in embeds |
| Size, food and habits of fishes (`fish-traits.json`): FishBase (Froese and Pauly, eds., version 04/2025) | CC BY-NC 4.0: non-commercial use only, with credit |
| River and lake names for basins: GeoNames; Wikidata; Natural Earth | CC BY 4.0; CC0; Public domain |
| Native and introduced fishes: Tedesco and others 2017 (doi 10.1038/sdata.2017.141); USGS native ranges, Daniel and Neilson 2022 (doi 10.5066/P9C4N10N) | CC0; CC0 |
| Native mussels and introduced crayfishes: Hopper and others 2023 (doi 10.1038/s41597-023-02635-9); West Palearctic freshwater bivalves 2025 (doi 10.1038/s41597-025-05318-9); USGS Nonindigenous Aquatic Species | CC BY 4.0; see the notice; public domain |
| Native or introduced by country: FishBase 04/2025, SeaLifeBase 07/2024 | CC BY-NC 4.0, not in embeds |
| Aquarium numbers of catfishes (`fishcodes.ts`): Wikipedia; Wikidata; papers | CC BY-SA 4.0; CC0; facts, cited |
| Satellite pictures in stories: Copernicus Sentinel-2; Landsat (U.S. Geological Survey) | Free to reuse with credit; Public domain |
| Satellite pictures on /habitat: Sentinel-2 cloudless 2016 by EOX IT Services GmbH; JRC Global Surface Water (EC JRC/Google; Pekel and others 2016) | CC BY 4.0; free to use with credit |
| Springs: USGS and Water Quality Portal; NOAA 1980 list (PANGAEA); OpenStreetMap | Public domain; CC BY 4.0; ODbL |
| Freshwater Ecoregions of the World (in BasinATLAS); ecoregion names (feow.org, listed in the feowR package) | CC BY 4.0 via BasinATLAS; © The Nature Conservancy and World Wildlife Fund, non-commercial use with citation and link (feowR itself is CC BY 4.0) |
| Observations published by basinmap.org to GBIF | CC BY 4.0 or CC0, chosen by each contributor |
