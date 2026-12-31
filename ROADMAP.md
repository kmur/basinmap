# basinmap roadmap

The state of the site on staging, what is still open, and how to release it. Last checked December 31, 2026.
How each part works is in `AGENTS.md`. Nothing here is on the live site until the owner approves a release.

## Verified on staging after the December retests

| Area | State | What to know |
| --- | --- | --- |
| Records far from a species' home rivers | Fixed | One rule for every map (`recordquality.ts`, `far_levels.py`). They stay in the data, marked and explained, and no longer set views, counts or threatened lists. |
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
5. **Exact points of sensitive species.** Public GBIF records stay mapped (owner's decision, December 10, 2026).
6. **Review by an ichthyologist** of unsettled native and introduced cases, once the owner asks for it.

## Planned, not started

- A language switcher: French, German, Spanish, Portuguese, Russian, Japanese and Chinese.
- Relationship maps for historical people, and more profiles.
- A choice for scientists of how strict the record checks are.

## Release checklist

Each step waits for the one before it. Steps 3 to 8 need the owner.

1. **Test staging.** Run the full test suites and the addresses in "Addresses to check".
2. **Check that production is ready.** `python3 scripts/production_plan.py` lists the maps to build and their settings. Check the Philadelphia dataset on GBIF, the database migrations (`migrations/`) and the Cloudflare request count. Leave out the test map `siluriformes-base`.
3. **Get the owner's approval**, in writing, for this release: the code, and which maps.
4. **Promote.** `scripts/promote.sh` moves the code from staging to main. Then run "Build data release" for each approved map, from the same GBIF download as on staging, and "Switch live release" for maps that are new.
5. **Publish the public species list.** The two workflows rewrite `releases/species-maps.json`, `species-names.json` and `species-details.json` after each map. If one warned, run `scripts/publish_species_maps.sh <production bucket> <live datasets.json>`. Never copy staging's list to production: it names maps the live site lacks.
6. **Check production.** Every map in `releases/datasets.json` is in the species list, with the version of its live manifest and the same number of species. Open the addresses below on basinmap.org.
7. **Refresh the extension's copy**, `data/basinmap-species.json` in the Fish Taxonomy Highlighter, from the production list. Check that the schema is still `basinmap-species-maps/1`, that the species count did not fall, and that ten species links from the new copy open.
8. **Turn on BasinMap in the extension's store build**, test it with that copy, and publish it. The owner publishes to the store.

**To go back:** switch a map to its former version with "Switch live release" (the list follows), and redeploy the former commit of main. The extension keeps its former copy until step 7 is repeated.

### What the public species list promises

- Address: `https://data.basinmap.org/releases/species-maps.json`, schema `basinmap-species-maps/1`. Fields are only added; a changed meaning needs a new schema number.
- It is made from the live maps' own files, so it lags staging on purpose. On December 31, 2026 production had 51 maps and 19,634 species, staging 64 maps (one a test copy) and 20,073 species. Counted again from the maps themselves, both lists matched with no species missing or extra.
- Links other tools may keep: `/?species=KEY`, `/?species=NAME`, `/?dataset=MAP&species=KEY`, `/habitat?species=KEY`, `/compare?species=A,B`, `/genus?name=GENUS`, `/river?basin=ID`.

### Addresses to check

`/?species=FL4M,33HRJ` · `/?species=FL4M,6K72F` · `/?species=UNKNOWN_TEST` · `/habitat?species=3BL2Q` · `/habitat?species=LH94` · `/compare?species=FL4M,LH94` · `/compare?species=3BL2Q,3TG2M,6F2RZ` · `/?dataset=sculpins&taxon=family%3ACottidae` (81 species) · `/river?basin=6030011780` · `/genus?name=Noturus` · `/api/auth/me` (200 for a visitor)
