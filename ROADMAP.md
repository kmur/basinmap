# basinmap roadmap

The state of the site on staging, what is still open, and how to release it. Last checked December 31, 2026.
How each part works is in `AGENTS.md`. Nothing here is on the live site until the owner approves a release.

## Verified on staging after the last retest of December 31

| Area | State | What to know |
| --- | --- | --- |
| Records far from a species' home rivers | Fixed | One rule for every map (`recordquality.ts`, `far_levels.py`). They stay in the data, marked and explained, and no longer set views, counts or threatened lists. |
| Peacock bass (*Cichla piquiti*) in Asia | Intended, documented | Singapore: introduced, by a published survey (Kwik and others 2020). It counts in the river's list, not in the native habitat. The one record in Taiwan stays "to check". |
| Words for animals that are no fish | Fixed | Reasons beside a record say "a released animal". A test covers a crayfish, a frog and a mussel. |
| First visit | Verified | The tour and the search are in view at 1280 × 720, 1920 × 1080 and on a phone. Closing lasts for the visit; the welcome note never returns. The opening question is the front page and shows again on a new visit to the bare address, not on links. |
| How close the map zooms to rare species | Fixed | One policy (`sensitive.ts`): no link or button opens closer than zoom 9, or 7 for species marked sensitive. |
| CITES | Fixed for fishes and poison frogs | `cites.ts`, as in force March 5, 2026. Separate from IUCN status, national rules and sensitivity. Freshwater mussels are open. |
| Search for animals we do not map | Fixed | `outside.ts` explains Redfish, axolotl, cherry shrimp, peixe-boi and others instead of guessing. |
| Paraná and Paranã | Fixed | Two rivers. Both are listed, each with the river it flows to; the spelling typed comes first. |
| Compare on genus pages | Fixed | Two or three species. The button says why when it is off. |
| Eschmeyer's Catalog of Fishes | Fixed | Linked by genus on species and genus pages. The Catalogue of Life stays the backbone. |
| Embeds | Fixed | 320 × 240, 340 × 600 and 360 × 260 checked. The link names the site it really opens. |
| Dams and downloads | Fixed | Dam figures on both the Habitat and Conservation tabs; the species table (CSV) beside the checklist and on Conservation. |
| Tour and explanations | Fixed | Offered under the search box; short explanations of HydroBASINS, GBIF and other words. |

## Open or partly done

1. **Freshwater mussels in CITES.** The appendix's mussel list has not been read in full, so mussel pages say nothing about CITES.
2. **National rules.** Quotas, export bans and national red lists are not shown. Each needs a source that can be kept up to date.
3. **Marks inside the published maps.** The pipeline now marks far-off records in larger basins too. Until a map is rebuilt, the site adds the marks from `far-basins.json`.
4. **Philadelphia records.** GBIF lost the species names of dataset `de22e531-395a-468b-8830-bd1a8ad04673` on December 26, 2026. Do not rebuild a map until they are back. Mullets, river flounders, noodlefishes, hardyheads and mountain carps then need a rebuild.
5. **Review by an ichthyologist** of unsettled native and introduced cases, once the owner asks for it.

## Policy for sensitive species (owner's decision, December 31, 2026)

1. **Views.** The map never opens closer than zoom 7 for them by itself: links, embeds, reports and buttons alike. A reader may zoom in, and a shared link that carries its own view keeps it. Map stories and the site's own tour keep to it too, except for a few famous or guarded places, each with its reason in `CLOSE_STORIES` (storydata.ts; owner's choice, December 31, 2026).
2. **Public GBIF points stay**, as exact or as rounded as their publishers made them, and every page says so. No page claims that a place is hidden when the map shows it.
3. **Predictions stay back.** Unrecorded basins with a fitting climate are not listed, except to signed-in reviewers. The habitat page stops at the river basin.
4. **What people send us is rounded** to 0.1° (about 11 km), or 1° where a species' authors keep the site back. Exact places are for reviewers only, and place names and photo positions are removed.
5. **Species whose authors keep the site back** (*Betta mulyadii*, *Betta iaspis*) get no point at all.
   Collectors, authors, expeditions and species reports of all threatened or traded species are stricter than the map: no place, number or link, whatever the maps were when the person was read (`careful-species.json`, checked at every build). The killifish label lookup stops at the country for them, because a village that we work out is no public record.
   The shaded areas for records without coordinates (unmapped.ts) go down to the river basin for them, without the village or town that led to it, and stop at the country for the species whose authors keep the site back (owner's decision, January 1, 2027).
   *Ours and others':* this is about what basinmap.org shows. GBIF, FishBase and the museums publish the same records under their own rules, and our links to a species' page there lead to them.
6. **Downloads and the public species list** hold river basins, counts and whole-degree extents. No GBIF points.

## Planned, not started

- **Data coverage and knowledge gaps** (owner's brief, December 31, 2026). Steps 1 and 2 are on staging: records that have only a country are out of the basin counts, genus headings and reasons are right, and genus, species and family pages say where
  coverage is uneven. Waiting for the owner's approval: step 3, map views of coverage and links to the tools; step 4, a list of knowledge gaps. Remove the correction file `guessed-places.json` once every map has been built again.

- A language switcher: French, German, Spanish, Portuguese, Russian, Japanese and Chinese.
- Relationships between people, expeditions, specimens and books, in five steps, each approved by the owner before the next:
  1. Registry and identity (`data-pipeline/registry/`): built December 31, 2026, not visible on the site. The owner accepted the first names on labels for existing people the same day; the rest of the surnames alone stay open.
  2. Typed links that read both ways, first the ones already on the pages: built December 31, 2026, on staging. Species reports lead to the people on the label of the first specimen by the confirmed names.
  3. First rules that find links, on data the site already has. Findings stay private until reviewed. Eight rules built December 31, 2026 (`registry_discover.py`, `rules.json`); of 299 findings the owner accepted 271 the same day, which are on staging; the patterns stay private.
  4. Outside sources, in parts, each approved by the owner. (a) First what our own data and GBIF still hold: spellings of people we have, who determined a specimen later, Wikidata numbers for artists. Tools built December 31, 2026 (`--check-identifiers`); the owner accepted 73 spellings, 76 links and 17 numbers the same day, on staging. (b) A private Bionomia pilot with twenty people and one fixed version of the bulk files, joined by GBIF number inside the pipeline, with thresholds for going on or stopping (done December 31, 2026). (c) Accepted attributions, credited to Bionomia (673 for first specimens and 33 connections, on staging since December 31, 2026). (d) Museums as entries, then the Biodiversity Heritage Library's bulk files.
  5. New profiles in small batches, chosen by specimens and publications together with historical, geographical, scientific and editorial weight. Begun 2026-12-31 with eight collectors, on staging for the owner’s review: Darwin, Anisits, Hartt, William James, Edward Bartlett, Baudon, Christy and Ternetz.
  - Names of people with a page become links all over the site (`people.ts`, `people-index.json`): built December 31, 2026, on staging for the owner's review.
- A choice for scientists of how strict the record checks are.
- **Managed aquatic habitats, farm wetlands and water through time** (owner's brief, January 1, 2027). Canals, rice fields, farm ponds and regulated floodplains where they matter for freshwater life, and sharper satellite
  pictures by date for lakes, reservoirs and wetlands too. Planned only: no phase, the audit included, begins until the owner says so. Datasets, limits, dependencies and demonstrations: `docs/managed-aquatic-habitats-plan.md`.
  It comes after entities and links, provenance, lakes and reservoirs, and the first history cluster. In order:
  - A. Audit of the irrigation and land-use figures we have. Low effort.
  - B. Irrigation on the habitat and comparison pages (low effort; basin reports have it already), then as a map coloring (needs a separate file, or a new shared base and all maps again).
  - C. Rice and seasonal water by basin, in one pilot region, together with the first part of D: dated picture sets for chosen places. Moderate.
  - D. Sharp pictures of any place by date. High; any service or running cost needs its own approval.
  - E. A few canals and irrigation systems as entities. High. A canal never counts as proof that a fish can pass.
  - F. Stories and case studies, where the evidence holds.
- **Cenotes, springs and groundwater habitats** (named in the same brief): a plan of its own, still to be written. To come after phase B above and before phase C.

## Bionomia (pilot done; the first accepted attributions are on staging)

[Bionomia](https://bionomia.net) links people to the specimens they collected and identified, by their Wikidata or ORCID numbers, on top of GBIF. Its
"Frictionless Data for Bionomia" by David Shorthouse took second prize in GBIF's [2023 Ebbe Nielsen Challenge](https://www.gbif.org/article/1G82GL7jw08kS0g6k6MuSa).
For basinmap it is an upstream source for who is who and for finding relationships. We use what it has and do not build it again: where a name should be attributed,
the place to do so is Bionomia.

**Now:** the pilot is done, and the owner accepted 673 attributions of first specimens and 33 connections on December 31, 2026 (staging). 555 more species reports name who collected the first
specimen: 2,635 in all. They come from v23 of the bulk files and, where there is one, the person's own file on Zenodo with the day of each attribution. Whatever comes next needs the owner's yes too.
No live calls to Bionomia from public pages.

**Where we stand without it** (staging, December 31, 2026): of 13,545 species with a type specimen, 10,920 have a collector or giver on the label and 1,925 lead to a page (1,801 to a person). GBIF itself has a collector's
number (`recordedByID`) on 6 of 2,000 type specimens sampled. The join has to run in the pipeline: the site's files leave out the GBIF number of sensitive species on purpose.

To evaluate, in this order:

1. **Bulk files.** All public profiles and attributions stand on Zenodo as two CSV files, CC0, renewed every few months ([v23, December 1, 2026](https://zenodo.org/records/24706004), about
   264 MB). For single datasets there are Frictionless Data packages with people, records, attributions and their makers. Which one serves our people with the least load?
2. **Identity crosswalk.** Bionomia, Wikidata and ORCID numbers against the registry's own. Wikidata numbers are in our people files already; ORCID numbers are not.
3. **Interfaces.** The [reconciliation service](https://api.bionomia.net/reconcile) for OpenRefine (version 0.2 of the standard, 25 names at a time) and the API, for single questions only. A match is a proposal, never a confirmation.
4. **Attributions of collectors and identifiers.** Compared with our confirmed names: where they agree, where only one side has the specimen, where they contradict each other.
5. **Dates.** The packages already list records dated outside a collector's or identifier's life. We read those lists and add only what they lack: documented years of activity, and journeys.
6. **Conflicts.** Ambiguous and unresolved names, and Bionomia's own "not this person" statements, which count as evidence against.
7. **People we do not have.** Historically significant collectors and identifiers who appear through the specimens. Candidates stay private, living private people are never listed, and a new profile is step 5 above.
8. **Giving back.** Reviewed improvements in a form others can use: a Frictionless Data package, or Darwin Core `recordedByID` and `identifiedByID`. Nothing is sent without the owner.

**Kept with every attribution** (`attributions.json`, checked by `registry.py`): the GBIF record it began with; when it was made there; the version of the source, which names who made it, and
the day we read it; and our own review, apart from Bionomia's. Places of sensitive species follow the policy above, since the packages hold coordinates.

## After the quality passes of January 1, 2027

What was found and done: [docs/quality-passes-tracker.md](docs/quality-passes-tracker.md). Left for later, none of it approved yet:

- **People and institutions from the regions themselves.** Counted on January 1, 2027: of 68 authors of names, 57 collectors and 18 illustrators with a page, 46 authors and collectors are from the United States and none is from Ghana, Nigeria, Cameroon, Mexico or Nicaragua. Candidates to check against sources before any page:
  - *Mexico, goodeids and Lake Pátzcuaro:* José Álvarez del Villar and the Escuela Nacional de Ciencias Biológicas ([its Anales](https://biblat.unam.mx/hevila/AnalesdelaEscuelaNacionaldeCienciasBiologicas/1973/vol20/no1-4/9.pdf)), Fernando de Buen.
  - *Nicaragua, cichlids of the lakes:* Jaime Villa ([bibliography](https://repositories.lib.utexas.edu/bitstream/2152/85521/2/Sunyer_etal_2021_JamieDVilla_bibliography.pdf)), author of a book on the country's freshwater fishes.
  - *Ghana, Lake Volta:* [Letitia Obeng](https://en.wikipedia.org/wiki/Letitia_Obeng) and the Volta Basin Research Project. Their work was on the lake rather than on naming fishes, so a page has to say what it was.
  A page is made where the records, names or papers carry it, not to fill a country.
- **Lakes and type specimens.** A lake page links specimens only through the shared registry. Lake Volta has none, which is no fault: its fishes were named from the rivers long before the dam. To do: list for each lake the species described from it, with the specimen's GBIF number, and review by hand.
- **Identifiers still missing:** 188 genera without a Catalogue of Life number (links search by name); IUCN assessment numbers, which need a key for the Red List's interface.
- **Whole rivers:** land and climate for a whole river need BasinATLAS values added up over its basins by area. Only some columns may be averaged.
- **Endemics that are no fishes:** read from the literature for Poso and Pátzcuaro. Towuti, Matano, Tanganyika and Baikal have published lists as well.

## From the second quality round (January 2, 2027), not started

Asked for in the retest, left out on purpose: each is a feature or a data source of its own, not a fault. Findings: `docs/quality-round-2.md`.

- **Lake sampling history**: a chart of records by decade, as on river pages.
- **Citations inside the river CSV**, not only beside it.
- **US state filters** and **US customary units** (miles, feet, °F) as a choice.
- **Regional fisheries links** (state agencies), only where a page for that water exists.
- **"Same basins" across maps**: species of other animal groups in the same basins.
- **More outside references for animals that are no fishes**: MUSSELp and NatureServe (their species addresses could not be checked), WoRMS numbers for shrimps, a crayfish source. Only by a verified identifier, never by name.
- **74 mussels without an AphiaID** in the ChecklistBank copy of MolluscaBase: look again after its next release.
- **MNHN 0000-3375**: ask the museum in Paris what the specimen is.

## From the third quality round (January 2, 2027), not started

Findings: `docs/quality-round-3.md`.

- **Fossils in their own time**: 15 fossil taxa lost their dots on the maps of living animals. Showing them would need maps of old rivers and coasts, and ages from the Paleobiology Database: a project of its own.
- **For the planned framework on record quality and nearness to institutions**: 24,128 of 47,504 records that GBIF marks as in the wrong country lie more than 300 km from it. The rule for far-off records (`far_records.py`) is the place to join it to.
- **All US watershed levels** as a layer of the map; today HUC-8s can be found, opened and linked.
- **Filters by kind** on the Stories page, in place of jumps.
- **Old bass records**: which are Florida bass and which largemouth bass can only be told with genetic or published work on each place.

## Release checklist

Each step waits for the one before it. Steps 3 to 8 need the owner.

1. **Test staging.** Run the full test suites and the addresses in "Addresses to check".
2. **Check that production is ready.** `python3 scripts/production_plan.py` lists the maps to build and their settings. Check the Philadelphia dataset on GBIF, the database migrations (`migrations/`) and the Cloudflare request count. Leave out the test map `siluriformes-base`.
3. **Get the owner's approval**, in writing, for this release: the code, and which maps.
4. **Promote.** `scripts/promote.sh` moves the code from staging to main. Then run "Build data release" for each approved map, from the same GBIF download as on staging, and "Switch live release" for maps that are new.
5. **Publish the public species list.** The two workflows rewrite `releases/species-maps.json`, `species-names.json` and `species-details.json` after each map. If one warned, run `scripts/publish_species_maps.sh <production bucket> <live datasets.json>`. Never copy staging's list to production: it names maps the live site lacks.
6. **Check production.** `python3 scripts/check_species_feed.py` compares the species list with every live map and stops on a difference. Open the addresses below on basinmap.org.
7. **Refresh the extension's copy**, `data/basinmap-species.json` in the Fish Taxonomy Highlighter, from the production list. `python3 scripts/check_species_feed.py --before <its old copy>` names every species that would be lost. Then open ten species links from the new copy, a killifish, a ricefish and a mullet among them.
8. **Turn on BasinMap in the extension's store build**, test it with that copy, build it with the extension's `tools/build_release.py`, and publish it. The owner publishes to the store.

**To go back:** switch a map to its former version with "Switch live release" (the list follows), and redeploy the former commit of main. The extension keeps its former copy until step 7 is repeated.

### What the public species list promises

- Address: `https://data.basinmap.org/releases/species-maps.json`, schema `basinmap-species-maps/1`. Fields are only added; a changed meaning needs a new schema number.
- It is made from the live maps' own files, so it lags staging on purpose. On December 31, 2026 production had 51 maps and 19,634 species, staging 64 maps (one a test copy) and 20,073 species. Counted again from the maps themselves, both lists matched with no species missing or extra.
- Links other tools may keep: `/?species=KEY`, `/?species=NAME`, `/?dataset=MAP&species=KEY`, `/habitat?species=KEY`, `/compare?species=A,B`, `/genus?name=GENUS`, `/river?basin=ID`.

### Why a species may be missing from the list

- **Its map is not live yet.** 439 species of twelve new staging maps, such as *Mugil cephalus*. The release adds them. None is lost.
- **Its name is a synonym.** `species-names.json` leads from the old name to the one used.
- **GBIF has no record with a usable place**, or it lives in the sea. No release changes that.

*Aphyosemion australe*, *Nothobranchius furzeri*, *Oryzias latipes*, *Oryzias woworae* and *Oryzias sarasinorum* are in the live list already. An older copy that lacks them is out of date.

### Addresses to check

`/?species=FL4M,33HRJ` · `/?species=FL4M,6K72F` · `/?species=UNKNOWN_TEST` · `/habitat?species=3BL2Q` · `/habitat?species=LH94` · `/compare?species=FL4M,LH94` · `/compare?species=3BL2Q,3TG2M,6F2RZ` · `/?dataset=sculpins&taxon=family%3ACottidae` (81 species) · `/river?basin=6030011780` · `/genus?name=Noturus` · `/api/auth/me` (200 for a visitor)
