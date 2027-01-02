// 2026-12-14: the map stories, shared by the embed resources page (with their code) and the Stories page.
// Moved from embed.html unchanged; each is a link (view), a title and the story (text).
/* eslint-disable */

export interface StoryExample { id: string; title: string; tags: string; view: string; name: string; text: string; wp?: string; tall?: boolean; compact?: boolean; full?: boolean; fixed?: number; [k: string]: any }

export const EXAMPLES: StoryExample[] = [
      { id: "demo", title: "Autoplay demo: what a visitor can do", tags: "Fill the width · demo=1 or demo=genus:…",
        view: "/?dataset=cichlidae&demo=genus:Apistogramma&controls=layers",
        name: "basinmap.org demo: Apistogramma", text: "The map shows itself, step by step with a caption: river basins colored by climate (with the Layers panel), a genus picked (here the dwarf cichlids, Apistogramma), a zoom to single records with one opened, a river basin's species list and a change of background. Any click or key press hands the map to the visitor; Replay starts again. demo=1 picks the map's most recorded genus; demo=genus:…, family:… or species:… picks one. It works on the full site too, for a talk or a stand at a show. Every other embed has the same tour behind its ▶ Tour button.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&demo=genus:Apistogramma&controls=layers" layout="responsive" title="basinmap.org demo"]' },
      { id: "whole", title: "A whole map", tags: "Fill the width · controls=layers", view: "/?dataset=cichlidae&m=none&controls=layers&v=20,0,2.6", tall: true,
        name: "Cichlids", text: "Every record of one map, opening on Africa, where most cichlid species live. The key in the corner names the dot colors (here genera; click one to hide or show it). Click a dot for the species recorded there, with links to their species pages; click a river basin for its species list. The Layers button lets visitors color the basins and change the background. The dataset, the GBIF download DOI and a link to the full map stay in the frame.",
        wp: '[basinmap view="https://basinmap.org/?m=none&controls=layers&v=20,0,2.6" dataset="cichlidae" height="900" title="Cichlids"]' },
      { id: "genus", title: "One genus", tags: "Fill the width · taxon=genus:…", view: "/?dataset=cichlidae&taxon=genus:Apistogramma&controls=layers",
        name: "Apistogramma (dwarf cichlids)", text: "Only one genus, zoomed to its records, with the river basins colored by annual air temperature. Use taxon=genus:…, taxon=family:… or taxon=species:… with any map; a genus or family link without a map picks the map with most of it.",
        wp: '[basinmap view="https://basinmap.org/?controls=layers" dataset="cichlidae" genus="Apistogramma" title="Apistogramma"]' },
      { id: "layers", title: "A genus map visitors can re-color", tags: "Fill the width · controls=layers", view: "/?dataset=cichlidae&taxon=genus:Apistogramma&m=env_forest_pc&controls=layers",
        name: "Apistogramma and forest cover", text: "A Layers button in the map lets visitors choose how river basins are colored (records, species, rainfall, temperature, forest cover, elevation, human footprint and the other basin layers, with month controls for monthly climate) and change the background map (terrain, streets, satellite or none). Add controls=layers to any embed, or tick the box in Share view. This one opens on forest cover; m= sets the first coloring.",
        wp: '[basinmap view="https://basinmap.org/?m=env_forest_pc&controls=layers" dataset="cichlidae" genus="Apistogramma" title="Apistogramma and forest cover"]' },
      { id: "richness", title: "Basins colored by species richness", tags: "Fill the width · m=species_count", view: "/?dataset=default&m=species_count&controls=layers&v=12,2,3.6",
        name: "Killifish species richness in West and Central Africa", text: "River basins shaded by the number of species recorded, with the color key in the frame. Other colorings: m=occurrence_count (records), m=threatened_count, m=introduced_species, and the basin environment layers (for example m=env_forest_pc).",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&m=species_count&controls=layers&v=12,2,3.6" layout="responsive" title="Killifish species richness"]' },
      { id: "region", title: "One region at a set height", tags: "Fixed height · v=lng,lat,zoom", view: "/?dataset=invasive-watch&m=none&controls=layers&v=-157.98,21.47,9.6", fixed: 500,
        name: "Watch-list fishes on Oʻahu", text: "A fixed 500-pixel frame opening on one region: the invasive watch list (carp, tilapias, snakeheads, mosquitofishes) on Oʻahu, where none of them is native. v= sets the center (longitude, latitude) and zoom; share a view and its link carries it. The watch list also holds records from these fishes' native ranges, so pick a place where they are introduced, or read the native and introduced flags.",
        wp: '[basinmap view="https://basinmap.org/?dataset=invasive-watch&m=none&controls=layers&v=-157.98,21.47,9.6" height="500" title="Watch-list fishes on Oʻahu"]' },
      { id: "place", title: "The river basin at a place", tags: "Fill the width · lat=…&lon=…", view: "/?dataset=default&lat=25.76&lon=-80.8&controls=layers",
        name: "Killifishes and livebearers in the Everglades", text: "lat= and lon= open the river basin at that point, with its species list in the details panel (Hide folds the panel, Close shuts it). This one is in the Florida Everglades, where GBIF has around a hundred records of 11 killifish and livebearer species within a few kilometers. Handy next to a locality in an article or a field guide.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&lat=25.76&lon=-80.8&controls=layers" layout="responsive" title="Killifishes in the Everglades"]' },
      { id: "compact", title: "Compact, for a side panel", tags: "380 × 420 pixels · compact=1", view: "/?dataset=siluriformes&taxon=genus:Pterygoplichthys&m=none", compact: true,
        name: "Sailfin catfishes (Pterygoplichthys)", text: "For a narrow column or a browser extension: the map with its key to the dots, a link to the full map and the data credit, without the title bar or the details panel.",
        wp: '[basinmap view="https://basinmap.org/?dataset=siluriformes&taxon=genus:Pterygoplichthys&m=none" height="420" title="Sailfin catfishes"]' },
      { id: "full", title: "The full site, with all its panels and tools", tags: "Wide pages only · no embed=1", view: "/?dataset=cichlidae", full: true,
        name: "Cichlids (full site)", text: "Leave out embed=1 to frame the whole site: the layer panel, search, filters, reports and tools, as on basinmap.org. It needs a wide page (at least about 1,100 pixels) and a tall frame; on phones the panels fold away. For most pages the map alone (the examples above) reads better." }
];

export const CLUB_EXAMPLES: StoryExample[] = [
      // 2026-12-24: the Stories page leads with this story as its own picture strip (storyfilm.ts); here, in the map
      { id: "club-lagoon", title: "A killifish lagoon from space: one year in Mozambique", tags: "Fill the width · taxon=species:… · m=season_dry · demo=story&story=club-lagoon",
        view: "/?dataset=default&taxon=species:Nothobranchius%20furzeri&m=season_dry&lvl=06&controls=layers&v=32.4,-22.4,5.8&caption=A%20killifish%20lagoon%20from%20space",
        name: "A killifish lagoon from space", text: "A seasonal stream in southern Mozambique through a year of satellite pictures: a dry bed in September 2022, about 72 hectares of open water on March 19, 2023, and bare ground again by October. In a small lagoon beside it the turquoise killifish, Nothobranchius furzeri, was caught on June 2, 2005 (South African Institute for Aquatic Biodiversity, fish voucher 75976, GBIF 1230405712, CC BY 4.0). The fish hatches when the rains flood the clay, can breed in as little as two weeks, and dies when the pool dries; only its eggs last out the dry season, buried in the clay. The pictures show the place, not the fish, and another year than the catch: the timing of its life comes from Reichard and Polačik (2019, eLife). Water under plants cannot be seen from above, and clouds hid the ground between February 2 and March 19, so the day the water came is not known. The pictures contain modified Copernicus Sentinel data 2022–2023.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Nothobranchius%20furzeri&m=season_dry&lvl=06&controls=layers&v=32.4,-22.4,5.8&caption=A%20killifish%20lagoon%20from%20space&demo=story&story=club-lagoon" layout="responsive" title="A killifish lagoon from space"]' },
      { id: "club-species", title: "Species of the month", tags: "tb=, tt= (tour) · Fill the width · taxon=species:… · caption=…",
        view: "/?dataset=default&taxon=species:Aphyosemion%20australe&m=month_air_temp&mo=7&ms=tropical&controls=layers&caption=Our%20species%20of%20the%20month&v=11.6,-2.2,5.4&tb=9.85,-1.9&tt=Streams%20near%20Rabi%20in%20the%20coastal%20forest%20of%20Gabon%2C%20south%20of%20Cape%20Lopez%2C%20which%20gave%20the%20lyretail%20its%20trade%20name%3A%20small%20streams%20and%20swamps%20in%20warm%20forest.",
        name: "Aphyosemion australe, our species of the month", text: "Put the fish your newsletter features in its home waters. The lyretail killifish, Aphyosemion australe, also sold as the Cape Lopez lyretail after the coast of Gabon where it was described, lives in small streams and swamps of the coastal lowland forest of Gabon and Congo. Each basin is colored by its July air temperature (m=month_air_temp&mo=7), the coolest season there, on a fixed scale (ms=tropical): even then every basin with records is warm. That is air, not water: a stream shaded by forest runs cooler, and FishBase gives 21 to 24 °C for this fish, not a hot tank. Pair it with the article: readers click a dot for who found the fish there and when, or a basin for the other species that share its water. Click a dot for the records there, or a basin for its other species. v= opens the map on its range (without it, the map fits every record, and one far-off specimen record can pull it out to the whole continent). Change the species by changing the name after taxon=species: (use %20 for the space), or use any species link from Share view. In WordPress: [basinmap species=\"…\"].",
        wp: '[basinmap view="https://basinmap.org/?m=month_air_temp&mo=7&ms=tropical&controls=layers&caption=Our%20species%20of%20the%20month&v=11.6,-2.2,5.4&tb=9.85,-1.9&tt=Streams%20near%20Rabi%20in%20the%20coastal%20forest%20of%20Gabon%2C%20south%20of%20Cape%20Lopez%2C%20which%20gave%20the%20lyretail%20its%20trade%20name%3A%20small%20streams%20and%20swamps%20in%20warm%20forest." dataset="default" species="Aphyosemion australe" title="Aphyosemion australe"]' },
      { id: "club-wafrica", title: "African killifishes, by genus", tags: "Fill the width · taxon=family:…,genus:… · m=env_precip_mm",
        view: "/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=env_precip_mm&lvl=06&op=basins:55&controls=layers&v=19,-4,3.6&caption=African%20killifishes%2C%20by%20genus",
        name: "African killifishes, by genus", text: "The African killifish family Nothobranchiidae across tropical Africa, from Senegal to Kenya and down to the Congo basin, plus Pachypanchax, which belongs to a different family, Aplocheilidae (the link names both groups: taxon= takes several, comma-separated). Its dots are colored by genus (the key names them, for the genera in view; click one to show it alone), over river basins colored by annual rainfall. The genera keep to their own regions: Callopanchax and Scriptaphyosemion in the wet Upper Guinea forests of Guinea, Sierra Leone and Liberia, Fundulopanchax mostly around Nigeria and Cameroon, Aphyosemion in the rainforests from Cameroon to Gabon and Congo, and Nothobranchius, the annual killifishes of seasonal pools, in the drier savannas of the Sahel and East Africa. Pachypanchax is the one African genus of Aplocheilidae, a family otherwise of Asia (Aplocheilus, the panchaxes of India, Sri Lanka and Southeast Asia); it lives on Madagascar and the Seychelles, off the mainland. Epiplatys is the exception, at home from Senegal to the Congo basin. Zoom in on a region to see its genera in the key; Layers switches the rainfall to temperature or forest cover. Use it for a club talk on why each region has its own killifishes: genera that do not travel far between drainages, so a region's forests and seasonal pools each hold their own; or set the wet-forest genera against Nothobranchius of the dry savannas (see the next example).",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=env_precip_mm&lvl=06&op=basins:55&controls=layers&v=19,-4,3.6&caption=African%20killifishes%2C%20by%20genus" layout="responsive" title="African killifishes, by genus"]' },
      { id: "club-annuals", title: "Seasonal-pool or forest-stream killifish: why hobbyists keep some eggs in peat", tags: "tb=, tt= (tour) · Fill the width · taxon=genus:…,genus:… · m=season_dry · caption=…", view: "/?dataset=default&taxon=genus:Nothobranchius,genus:Aphyosemion&m=season_dry&lvl=06&controls=layers&v=22,-3,3.4&caption=Seasonal%20pools%20or%20forest%20streams&tb=38.8,-7.95&tt=The%20Rufiji%20lowlands%20of%20coastal%20Tanzania%3A%20savanna%20pools%20that%20fill%20in%20the%20rains%20and%20dry%20out%20each%20year%2C%20home%20to%20several%20Nothobranchius.",
        name: "Seasonal-pool or forest-stream killifish: why hobbyists keep some eggs in peat", text: "Nothobranchius, the annual killifishes, against Aphyosemion, killifishes of forest streams, with river basins colored by the number of dry months a year (m=season_dry: months with 50 mm of rain or less). Nothobranchius live where the colors are strong: savannas of East Africa and the Sahel where pools fill in the rains and dry out, so the adults die each year and the eggs wait out the dry season buried in the pool bed, in particular kinds of soil that hold some moisture and let air in through the cracks that open as they dry. Aphyosemion live where the map is pale: rainforest streams that flow all year, so their eggs never have to survive drying. That is the ecology behind the husbandry: hobbyists store Nothobranchius eggs for months in barely damp peat, standing in for that soil, before wetting them to hatch, while most Aphyosemion eggs are hatched in water or after a short time on peat. For a club workshop, add Layers' rainfall by month and press Play to watch the wet season arrive. South American annuals (Austrolebias, Simpsonichthys and their relatives) are in the same map: change the genus names in taxon= to show them against stream-dwelling rivulids.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=genus:Nothobranchius,genus:Aphyosemion&m=season_dry&lvl=06&controls=layers&v=22,-3,3.4&caption=Seasonal%20pools%20or%20forest%20streams&tb=38.8,-7.95&tt=The%20Rufiji%20lowlands%20of%20coastal%20Tanzania%3A%20savanna%20pools%20that%20fill%20in%20the%20rains%20and%20dry%20out%20each%20year%2C%20home%20to%20several%20Nothobranchius." layout="responsive" title="Seasonal-pool or forest-stream killifish: why hobbyists keep some eggs in peat"]' },
      { id: "club-biotope", title: "Biotope tank: the Rio Negro at Barcelos", tags: "Fill the width · lat=…&lon=… · ov=…",
        view: "/?dataset=cichlidae&ov=characiformes&lat=-0.97&lon=-62.93&m=none&controls=layers&caption=Biotope%3A%20Rio%20Negro%20at%20Barcelos",
        name: "Rio Negro at Barcelos (biotope)", text: "The river basin around Barcelos on the Rio Negro opens with its cichlid species in the details panel; tetras and their relatives from the Characiformes map are shown too (ov=characiformes), and the panel lists what other maps have in this basin. The counts in the panel are for the one basin opened, read from the live data, so they grow as GBIF does; the middle Rio Negro is also the home of the Amazon's ornamental fish trade (cardinal tetras and discus among them). It is a starting list, not a stocking list: peacock basses are on it too, and grow far too big for a home aquarium. Change lat= and lon= to the river your biotope is based on.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&ov=characiformes&lat=-0.97&lon=-62.93&m=none&controls=layers&caption=Biotope%3A%20Rio%20Negro%20at%20Barcelos" layout="responsive" title="Rio Negro at Barcelos"]' },
      { id: "club-release", title: "Never release: tropical aquarium fish in the wild in Florida", tags: "tb=, tt= (tour) · Fill the width · m=month_air_temp&mo=1&ms=tropical · ov=… · caption=…",
        view: "/?dataset=siluriformes&taxon=family:Loricariidae&ov=cichlidae,gouramis-snakeheads,characiformes&m=month_air_temp&mo=1&ms=tropical&lvl=06&op=basins:80&controls=layers&v=-83.3,27.8,6.2&caption=Never%20release%20aquarium%20fish&tb=-80.45,25.75&tt=The%20canals%20around%20Miami%3A%20the%20mildest%20winters%20on%20the%20mainland%2C%20and%20some%20of%20the%20densest%20records%20of%20released%20tropical%20fish.",
        tall: true, name: "Tropical aquarium fish in the wild in Florida", text: "Plecos (suckermouth armored catfishes, family Loricariidae) from the catfish map, with every cichlid, gourami, snakehead and characin record overlaid (ov=, up to four maps, each in its own ring color), over river basins colored by their January air temperature (m=month_air_temp&mo=1), on a fixed scale split at 16 °C (ms=tropical): blues where the average January is below 16 °C, warm colors above it. The split is a rough guide to where tropical fish can get through the winter, not a lethal limit: water in springs, canals and deep ponds stays warmer than the air on a cold night, and some species tolerate less. The scale stays the same in every month, so Play shows the warm band shrinking south in winter and spreading north in summer. None of these groups is native to Florida, so every dot is an introduced fish; many came from home aquariums and from the ornamental fish farms of South Florida. Compare the dots with the winter colors: tropical fish released where winters are mild can survive and spread. Florida's native catfishes and livebearers are left out on purpose. Visitors can step through the months with Layers. For your own area, change v= (longitude, latitude, zoom) and check which groups are native there.",
        wp: '[basinmap view="https://basinmap.org/?dataset=siluriformes&taxon=family:Loricariidae&ov=cichlidae,gouramis-snakeheads,characiformes&m=month_air_temp&mo=1&ms=tropical&lvl=06&op=basins:80&controls=layers&v=-83.3,27.8,6.2&caption=Never%20release%20aquarium%20fish&tb=-80.45,25.75&tt=The%20canals%20around%20Miami%3A%20the%20mildest%20winters%20on%20the%20mainland%2C%20and%20some%20of%20the%20densest%20records%20of%20released%20tropical%20fish." height="900" title="Tropical aquarium fish in the wild in Florida"]' },
      { id: "club-riftlakes", title: "Three lakes, three cichlid flocks", tags: "Fill the width · taxon=genus:…,genus:…,genus:… · m=species_count · caption=…", view: "/?dataset=cichlidae&taxon=genus:Tropheus,genus:Maylandia,genus:Haplochromis&m=species_count&lvl=06&controls=layers&v=32,-6,4.6&caption=Three%20lakes%2C%20three%20cichlid%20flocks",
        name: "Cichlids of the African Great Lakes", text: "The African Great Lakes each hold their own flock of cichlids, most of them found in one lake and nowhere else. By one count Lake Tanganyika has at least 241 cichlid species, all but two endemic to its basin; Lake Malawi has the most, several hundred; Lake Victoria had hundreds before Nile perch, introduced in the 1950s, helped drive around 200 of them to extinction. Three genera stand for the three lakes: Tropheus, algae grazers of Tanganyika's rocky shores; Maylandia, among the mbuna, the rock-dwelling cichlids of Lake Malawi; and Haplochromis, the genus most of Lake Victoria's species were described in. The basins are colored by the number of cichlid species recorded in each (m=species_count); the link names the three genera (taxon=genus:…,genus:…), so the key shows them alone and the tour can show each lake's genus by itself. Swap in other genera, such as Tropheops for Malawi or Julidochromis for Tanganyika.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=genus:Tropheus,genus:Maylandia,genus:Haplochromis&m=species_count&lvl=06&controls=layers&v=32,-6,4.6&caption=Three%20lakes%2C%20three%20cichlid%20flocks" layout="responsive" title="Cichlids of the African Great Lakes"]' },
];

export const CONS_EXAMPLES: StoryExample[] = [
      { id: "cons-threatened", title: "Threatened killifishes of tropical Africa", tags: "Fill the width · taxon=… · m=threatened_count", view: "/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=threatened_count&lvl=06&controls=layers&v=12,1.5,3.5",
        name: "Threatened killifishes of tropical Africa", text: "Africa's own killifishes (the family Nothobranchiidae, and Pachypanchax of Madagascar and the Seychelles, the one African genus of the mostly Asian family Aplocheilidae) over river basins colored by records of species listed as threatened (IUCN Critically Endangered, Endangered or Vulnerable). Many killifishes live in a handful of small forest streams, so a single basin can hold most of a species' records. The link names the families so that livebearers such as guppies and mosquitofish, New World fishes introduced in Africa and on its islands, are left out of the dots. The tour zooms to a threatened species and explains how to read the colors. Pair it with the tilapia map below: one shows what is at risk, the other what is being added.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=threatened_count&lvl=06&controls=layers&v=12,1.5,3.5" layout="responsive" title="Threatened killifishes of tropical Africa"]' },
      { id: "cons-spread", title: "Northern snakehead in the eastern United States: first records by year", tags: "tb=, tt= (tour) · Fill the width · taxon=species:… · sp=all", view: "/?dataset=invasive-watch&taxon=species:Channa%20argus&sp=all&controls=layers&v=-80,38.5,5.2&tb=-77.08,38.71&tt=Little%20Hunting%20Creek%20on%20the%20Potomac%20in%20Virginia%2C%20where%20a%20northern%20snakehead%20was%20caught%20in%20May%202004%3B%20they%20soon%20turned%20up%20along%20the%20tidal%20river.",
        name: "Northern snakehead in the eastern United States: first records by year", text: "The northern snakehead (Channa argus) is native to East Asia and introduced in the United States. Basins are colored by the year it was first recorded in each (sp=all), so the colors show where it was found first and where since; a late year can be a late survey rather than a late arrival.",
        wp: '[basinmap view="https://basinmap.org/?dataset=invasive-watch&taxon=species:Channa%20argus&sp=all&controls=layers&v=-80,38.5,5.2&tb=-77.08,38.71&tt=Little%20Hunting%20Creek%20on%20the%20Potomac%20in%20Virginia%2C%20where%20a%20northern%20snakehead%20was%20caught%20in%20May%202004%3B%20they%20soon%20turned%20up%20along%20the%20tidal%20river." layout="responsive" title="Northern snakehead in the eastern United States: first records by year"]' },
      { id: "cons-risk", title: "Nile tilapia in the Zambezi: the rivers downstream", tags: "Fill the width · taxon=species:… · rk=intro · lvl=06", view: "/?dataset=invasive-watch&taxon=species:Oreochromis%20niloticus&rk=intro&lvl=06&controls=layers&v=29.5,-15.8,5.4",
        name: "Nile tilapia in the Zambezi: the rivers downstream", text: "The Nile tilapia (Oreochromis niloticus), native to the Nile basin and West Africa and farmed across the continent, in the middle Zambezi, with the basins downstream of its records stated as introduced traced along the rivers (rk=intro): the waters it could reach next without being moved by people. In Zambia it escaped from a fish farm at Mazabuka on the Kafue, probably in 1987, and by 1992 was found along 75 km of the river, mainly downstream of the farm; fish of mixed Nile, three-spotted and longfin tilapia ancestry have since been found in the Kafue, and on Lake Kariba its spread has been linked with the decline of the native Kariba tilapia. rk=all traces downstream of every record. The trace is worked out on the map's own river basins (level 6), so lvl=06 keeps those basins at every zoom; without it, zooming in switches to smaller basins and the trace drops out of sight.",
        wp: '[basinmap view="https://basinmap.org/?dataset=invasive-watch&taxon=species:Oreochromis%20niloticus&rk=intro&lvl=06&controls=layers&v=29.5,-15.8,5.4" layout="responsive" title="Nile tilapia in the Zambezi: the rivers downstream"]' },
{ id: "cons-texas", title: "Florida killifishes in Texas: introduced within one country", tags: "tb=, tt= (tour) · Fill the width · taxon=species:…,species:… · sp=all · caption=…", view: "/?dataset=default&taxon=species:Lucania%20goodei,species:Jordanella%20floridae&sp=all&controls=layers&v=-89,30,4.9&caption=Florida%20killifishes%20in%20Texas&tb=-96.96,28.66&tt=Near%20Victoria%2C%20Texas%3A%20the%20bluefin%20killifish%20was%20first%20collected%20here%20in%201998%2C%20in%20a%20wetland%20planted%20with%20aquatic%20plants%20from%20a%20Florida%20nursery.",
        name: "Florida killifishes in Texas: introduced within one country", text: "Two killifishes native to Florida, the bluefin killifish (Lucania goodei) and the flagfish (Jordanella floridae), with river basins colored by the year either was first recorded there (sp=all): early years across their native range in Florida and the Southeast, recent ones in Texas. The bluefin killifish was first collected in Texas in 1998, in an artificial wetland near Victoria planted with aquatic plants from a Florida nursery, the likely way it arrived. By 2009 it was in canals near the mouth of the Guadalupe River and by 2011 in Buffalo Bayou in Houston, and GBIF now has records from as far inland as the Dallas area. The flagfish has records since 2019 from roadside ditches and creeks around Port Bay near Rockport. A fish does not have to cross a border to be introduced: moved a few states west, outside its native range, it is as much a non-native species as one from another continent. Both are sold for aquariums and ponds, and the bluefin killifish has also turned up in California. Two species in one link: taxon= takes several, comma-separated.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Lucania%20goodei,species:Jordanella%20floridae&sp=all&controls=layers&v=-89,30,4.9&caption=Florida%20killifishes%20in%20Texas&tb=-96.96,28.66&tt=Near%20Victoria%2C%20Texas%3A%20the%20bluefin%20killifish%20was%20first%20collected%20here%20in%201998%2C%20in%20a%20wetland%20planted%20with%20aquatic%20plants%20from%20a%20Florida%20nursery." layout="responsive" title="Florida killifishes in Texas: introduced within one country"]' },
{ id: "cons-pupfish", title: "Desert pupfish, introduced mollies and mosquitofish at the Salton Sea", tags: "tb=, tt= (tour) · Fill the width · taxon= with five species · caption=…", view: "/?dataset=default&taxon=species:Cyprinodon%20macularius,species:Poecilia%20latipinna,species:Poecilia%20mexicana,species:Gambusia%20affinis,species:Poeciliopsis%20gracilis&m=none&controls=layers&v=-115.85,33.3,7&caption=Desert%20pupfish%20and%20introduced%20livebearers&tb=-115.83,33.5&tt=Salt%20Creek%20on%20the%20north%20shore%20of%20the%20Salton%20Sea%3A%20with%20San%20Felipe%20Creek%2C%20one%20of%20the%20two%20natural%20streams%20where%20desert%20pupfish%20still%20live.",
        name: "Desert pupfish, introduced mollies and mosquitofish at the Salton Sea", text: "The desert pupfish (Cyprinodon macularius), listed as endangered under United States law and as Vulnerable on the IUCN Red List, native to the Salton Sea basin, with four livebearers from elsewhere: the sailfin molly (Poecilia latipinna) of the Atlantic and Gulf coasts, the shortfin molly (Poecilia mexicana) and the porthole livebearer (Poeciliopsis gracilis), both of Mexico and Central America, and the western mosquitofish (Gambusia affinis), native from the Mississippi basin to the Gulf coast. Mosquitofish were brought from Texas to California for mosquito control in 1922 and have been stocked by mosquito-control districts ever since, so they are now the most widespread of the four across the state. The dots are colored by species, so you can see where they share the same shoreline pools, irrigation drains and creeks. Mollies have been recorded around the Salton Sea since the 1950s and 1960s, and both tolerate the salty, warm water that pupfish rely on to keep other fishes out. US Geological Survey studies in Salt Creek and the drains (1999 to 2001) found pupfish only about 1% of the catch, the only native fish caught, beside mollies, porthole livebearers, mosquitofish, tilapias and other introduced fishes. The evidence differs by species: pupfish were fewer where porthole livebearers and tilapias were common, and more common where mosquitofish were; fish remains turned up in the guts of tilapias, longjaw mudsuckers, mosquitofish, mollies and porthole livebearers, and pupfish remains in a mudsucker, so the researchers suspect predation and competition by the introduced fishes; in screened ponds where few introduced fish got in, pupfish made up over nine tenths of the catch. The California Department of Fish and Wildlife notes that desert pupfish do not tolerate large numbers of introduced fishes. The pupfish records shown are those GBIF already publishes. Mollies are kept in aquariums and ponds: never release them; and in California releasing mosquitofish into natural waters without a permit is against state rules; mosquito-control districts such as Ventura County's avoid stocking them where sensitive native fishes live.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Cyprinodon%20macularius,species:Poecilia%20latipinna,species:Poecilia%20mexicana,species:Gambusia%20affinis,species:Poeciliopsis%20gracilis&m=none&controls=layers&v=-115.85,33.3,7&caption=Desert%20pupfish%20and%20introduced%20livebearers&tb=-115.83,33.5&tt=Salt%20Creek%20on%20the%20north%20shore%20of%20the%20Salton%20Sea%3A%20with%20San%20Felipe%20Creek%2C%20one%20of%20the%20two%20natural%20streams%20where%20desert%20pupfish%20still%20live." layout="responsive" title="Desert pupfish, introduced mollies and mosquitofish at the Salton Sea"]' },
      { id: "cons-tecopa", title: "The Tecopa pupfish: lost at a desert hot spring", tags: "tb=, tt= (tour) · Fill the width · taxon= with two species · caption=…", view: "/?dataset=default&taxon=species:Cyprinodon%20nevadensis,species:Gambusia%20affinis&m=none&controls=layers&v=-116.23,35.87,7&caption=The%20Tecopa%20pupfish&tb=-116.232,35.871&tt=Tecopa%20Hot%20Springs%2C%20east%20of%20Death%20Valley%3A%20the%20home%20of%20the%20Tecopa%20pupfish%2C%20declared%20extinct%20in%201981.",
        name: "The Tecopa pupfish: lost at a desert hot spring", text: "The Amargosa pupfish (Cyprinodon nevadensis, all its subspecies together) and the western mosquitofish (Gambusia affinis) around Tecopa in the Mojave Desert, east of Death Valley. The Tecopa pupfish (Cyprinodon nevadensis calidae), a subspecies Robert Rush Miller described in 1948, lived in the outflows of Tecopa Hot Springs, about 3 km north of the town; GBIF has museum specimens of it from 1942 and 1948, from the hot springs' outflow ditch and Tecopa Springs Creek. In the 1950s and 1960s the springs became popular for bathing: building the bathhouses enlarged the pools and diverted the outflows, and in 1965 the northern and southern outflows were re-channeled and merged. Bluegill and western mosquitofish were introduced, and it interbred with the related Amargosa River pupfish. Surveys in 1972 and 1977 found no Tecopa pupfish, and in 1981 it became the first animal removed from the US endangered species list because it was extinct. Mosquitofish are still recorded at the hot springs today, and the Amargosa River and Shoshone pupfish nearby. Recent iNaturalist records of these protected pupfish have their places blurred by about 30 km, so their dots are only approximate. The year boxes show the old collections on their own (1940 to 1950).",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Cyprinodon%20nevadensis,species:Gambusia%20affinis&m=none&controls=layers&v=-116.23,35.87,7&caption=The%20Tecopa%20pupfish&tb=-116.232,35.871&tt=Tecopa%20Hot%20Springs%2C%20east%20of%20Death%20Valley%3A%20the%20home%20of%20the%20Tecopa%20pupfish%2C%20declared%20extinct%20in%201981." layout="responsive" title="The Tecopa pupfish: lost at a desert hot spring"]' },
      { id: "cons-introduced", title: "Tilapias: from African rivers to fish farms worldwide", tags: "Fill the width · taxon=species:… · m=introduced_count · caption=…", view: "/?dataset=cichlidae&taxon=species:Oreochromis%20mossambicus,species:Oreochromis%20niloticus&m=introduced_count&controls=layers&v=20,10,1.6&caption=Tilapias%3A%20from%20African%20rivers%20to%20fish%20farms%20worldwide",
        name: "Tilapias: from African rivers to fish farms worldwide", text: "Tilapias, here the Mozambique tilapia (Oreochromis mossambicus) and the Nile tilapia (Oreochromis niloticus), are cichlids native to the rivers and lakes of Africa and the Middle East. Because they grow fast on almost any food, they became one of the world's most farmed fishes, and farms in the Americas, Asia and Australia have let them escape. The dots show the records of these two; the basins are colored by cichlid records their publishers state as introduced, tilapias prominent among them, with aquarium cichlids too in places such as Florida. So the color lights up the escapes far from home, while across much of Africa the dots stand on uncolored basins: the native range (though tilapias moved between African lakes, such as the Nile tilapia in Lake Victoria, are introduced there too). Zoom to a region you know to see which basins they have reached. Pale does not always mean native: many records do not say either way. Pair it with the threatened-killifish map above: introduced fishes are one of the pressures on narrow-range natives.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=species:Oreochromis%20mossambicus,species:Oreochromis%20niloticus&m=introduced_count&controls=layers&v=20,10,1.6&caption=Tilapias%3A%20from%20African%20rivers%20to%20fish%20farms%20worldwide" layout="responsive" title="Tilapias: from African rivers to fish farms worldwide"]' },
      { id: "cons-dorado", title: "The dorado: the longest migration in fresh water", tags: "Fill the width · taxon=species:… · m=env_elevation_m · caption=…", view: "/?dataset=siluriformes&taxon=species:Brachyplatystoma%20rousseauxii&m=env_elevation_m&lvl=06&controls=layers&v=-62,-5,4.2&caption=The%20dorado%3A%20the%20longest%20migration%20in%20fresh%20water",
        name: "The dorado, a migratory Amazon catfish", text: "The dorado or gilded catfish (Brachyplatystoma rousseauxii) makes the longest known migration of any fish that lives only in fresh water. Adults swim from the Amazon estuary, where the young grow up, thousands of kilometers upriver to spawn in or near the Andes, and the young drift back down to the estuary: a life cycle spanning nearly the width of South America. On the Madeira, the Amazon's largest tributary, two dams, Santo Antônio and Jirau, now stand across the route, and fishers in Bolivia about 1,500 km upstream have caught far fewer gilded catfish since the river was closed; of 58 caught above the dams in 2015, only 3 had made the full journey, all before the closure (Hauser and others 2024). The basins are colored by elevation (m=env_elevation_m), so the Andes, where it spawns, stand out from the lowlands it crosses.",
        wp: '[basinmap view="https://basinmap.org/?dataset=siluriformes&taxon=species:Brachyplatystoma%20rousseauxii&m=env_elevation_m&lvl=06&controls=layers&v=-62,-5,4.2&caption=The%20dorado%3A%20the%20longest%20migration%20in%20fresh%20water" layout="responsive" title="The dorado, a migratory Amazon catfish"]' },
];

export const SCI_EXAMPLES: StoryExample[] = [
      { id: "sci-gaps", title: "Where to survey next: characins of the southwestern Amazon", tags: "Fill the width · m=sparse_records · lvl=06", view: "/?dataset=characiformes&m=sparse_records&lvl=06&controls=layers&v=-63,-8,5.2",
        name: "Where to survey next: characins of the southwestern Amazon", text: "Small river basins (level 6) of the Madeira, Purus and Juruá lowlands, banded by how many GBIF records of characins (tetras, piranhas and their relatives) each holds, with basins that have few records but records up- or downstream outlined as gaps. A regional view keeps the fine basins where the gaps show; a whole-continent view mostly shows big basins that are all well recorded, and draws the eye to the high Andes, where few characins live at all. A starting point for planning fieldwork or a grant: the tour explains that an empty basin means not sampled, not absent.",
        wp: '[basinmap view="https://basinmap.org/?dataset=characiformes&m=sparse_records&lvl=06&controls=layers&v=-63,-8,5.2" layout="responsive" title="Where to survey next: characins of the southwestern Amazon"]' },
      { id: "sci-oldnew", title: "Old records or recent surveys: what a quiet basin means", tags: "Fill the width · m=sparse_records · y=… to compare periods", view: "/?dataset=cichlidae&m=sparse_records&lvl=06&controls=layers&v=22,-2,4.6&caption=Old%20records%20or%20recent%20surveys",
        name: "Old records or recent surveys: what a quiet basin means", text: "Before calling a species lost from a basin, check when anyone last looked. Cichlids of the Congo basin, with river basins banded by their records (m=sparse_records): purple marks basins with more than five records but none in the last 25 years, a historic baseline with no recent survey; blue marks basins with recent records; orange and gray, few or none at all. Much of the region's record comes from museum collections made decades ago, so purple basins are where a species' absence from recent data says more about who has been there than about the fish. To compare periods directly, add a year range to the link: y=1900-1979 for the historic records, y=2000-2026 for recent ones. The dots then show only that period's records (the basin colors stay those of all years), so the same basin seen both ways shows whether a species is missing from recent surveys or was simply not looked for. For a paper or a grant, the purple basins are the case for resurveys.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&m=sparse_records&lvl=06&controls=layers&v=22,-2,4.6&caption=Old%20records%20or%20recent%20surveys" layout="responsive" title="Old records or recent surveys: what a quiet basin means"]' },
      { id: "sci-firstyear", title: "When each basin first recorded a species: the blackspotted topminnow", tags: "Fill the width · taxon=species:… · sp=all", view: "/?dataset=default&taxon=species:Fundulus%20olivaceus&sp=all&controls=layers&v=-88.5,34,5",
        name: "When each basin first recorded a species: the blackspotted topminnow", text: "Fundulus olivaceus, a native killifish of the southeastern United States, with each basin colored by the year of its first record there. For a native species this shows the history of sampling rather than spread: where collecting began, and which basins were only reached recently.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Fundulus%20olivaceus&sp=all&controls=layers&v=-88.5,34,5" layout="responsive" title="When each basin first recorded a species: the blackspotted topminnow"]' },
      { id: "start-river", title: "How to read a river on this map", tags: "Fill the width · m=all_fishes",
        view: "/?dataset=centrarchidae&m=all_fishes&lvl=06&controls=layers&v=-96,39,3.6&caption=How%20to%20read%20a%20river%20on%20this%20map",
        name: "How to read a river on this map", text: "Colors first, then the land that drains to one river, then the list of one basin, then one record: what this map shows and how to read it, on the Potomac. The basins are colored by the number of fish species recorded over all of this site's maps (m=all_fishes); the dots are sunfishes and black basses (Centrarchidae), at home in the rivers of eastern North America. A pale basin may hold fishes that nobody has recorded.",
        wp: '[basinmap view="https://basinmap.org/?dataset=centrarchidae&m=all_fishes&lvl=06&controls=layers&v=-96,39,3.6&caption=How%20to%20read%20a%20river%20on%20this%20map" layout="responsive" title="How to read a river on this map"]' },
      { id: "hist-thayer", title: "The Thayer Expedition to Brazil, 1865 to 1866", tags: "Fill the width · a story route",
        view: "/?dataset=characiformes&m=none&controls=layers&v=-56,-6,3.6&caption=The%20Thayer%20Expedition%20to%20Brazil%2C%201865%20to%201866",
        name: "The Thayer Expedition to Brazil, 1865 to 1866", text: "The tetras and their relatives that the Thayer Expedition collected in Brazil in 1865 and 1866, now in the Museum of Comparative Zoology at Harvard University, with the museum's dates, places and collectors: Louis Agassiz, Emperor Dom Pedro II, William James and others. Played as a story, the map follows the journey along a numbered route and shows only the expedition's records, then every record since. The dotted line joins the stops in order; it is not the ship's course.",
        wp: '[basinmap view="https://basinmap.org/?dataset=characiformes&m=none&controls=layers&v=-56,-6,3.6&caption=The%20Thayer%20Expedition%20to%20Brazil%2C%201865%20to%201866" layout="responsive" title="The Thayer Expedition to Brazil, 1865 to 1866"]' },
      { id: "data-null", title: "Null Island: fishes at latitude 0, longitude 0", tags: "Fill the width · a story route",
        view: "/?dataset=cichlidae&m=none&controls=layers&v=-15,6,2.2&caption=The%20fishes%20at%20zero%2C%20zero",
        name: "The fishes at zero, zero", text: "GBIF has 130 cichlid records whose position is latitude 0, longitude 0, in the Atlantic, because a missing place was stored as zero. Their labels name lakes in Cameroon, Burundi and Mexico. Played as a story, the map goes from the empty ocean to the places on the labels. This map leaves records at 0, 0 out.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&m=none&controls=layers&v=-15,6,2.2&caption=The%20fishes%20at%20zero%2C%20zero" layout="responsive" title="The fishes at zero, zero"]' },
      { id: "map-borders", title: "One fish on countries and on a river basin", tags: "Fill the width · taxon=species:…",
        view: "/?dataset=percidae&taxon=species:Gymnocephalus%20schraetser&m=none&lvl=06&controls=layers&v=18.6,46.3,4.7&caption=One%20fish%2C%20eleven%20countries%2C%20one%20river",
        name: "One fish, eleven countries, one river", text: "The schraetzer (Gymnocephalus schraetser), a perch of the Danube and its tributaries, with records in eleven countries. Played as a story, the map first shades those countries, then the land that drains into the Danube, which explains them all. Country outlines: Natural Earth.",
        wp: '[basinmap view="https://basinmap.org/?dataset=percidae&taxon=species:Gymnocephalus%20schraetser&m=none&lvl=06&controls=layers&v=18.6,46.3,4.7&caption=One%20fish%2C%20eleven%20countries%2C%20one%20river" layout="responsive" title="One fish, eleven countries, one river"]' },
      { id: "cons-aral", title: "The Aral Sea and its sturgeons", tags: "Fill the width · taxon=genus:…",
        view: "/?dataset=ancient-fishes&taxon=genus:Pseudoscaphirhynchus&m=none&controls=layers&v=61.5,43.5,5.2&caption=The%20Aral%20Sea%20and%20its%20sturgeons",
        name: "The Aral Sea and its sturgeons", text: "The shovelnose sturgeons of the Amu Darya and the Syr Darya, the two rivers that fed the Aral Sea. Played as a story, the map lays the shore of the late 1950s over a satellite picture of recent years, then follows the river to the fields that take its water and to the sturgeons that still live in it. Old shore: Natural Earth.",
        wp: '[basinmap view="https://basinmap.org/?dataset=ancient-fishes&taxon=genus:Pseudoscaphirhynchus&m=none&controls=layers&v=61.5,43.5,5.2&caption=The%20Aral%20Sea%20and%20its%20sturgeons" layout="responsive" title="The Aral Sea and its sturgeons"]' },
      { id: "ich-casiquiare", title: "The Casiquiare, between the Orinoco and the Amazon", tags: "Fill the width · taxon=species:…,species:…",
        view: "/?dataset=characiformes&taxon=species:Pygocentrus%20cariba,species:Pygocentrus%20nattereri,species:Paracheirodon%20axelrodi&m=none&lvl=06&controls=layers&v=-64,0.5,4.2&caption=The%20river%20that%20joins%20the%20Orinoco%20and%20the%20Amazon",
        name: "The river that joins the Orinoco and the Amazon", text: "Two piranhas that keep to one river system each, Pygocentrus cariba in the Orinoco and Pygocentrus nattereri in the Amazon, and the cardinal tetra, Paracheirodon axelrodi, which lives in both. Between them the Casiquiare, a natural channel, takes water from the Orinoco to the Rio Negro.",
        wp: '[basinmap view="https://basinmap.org/?dataset=characiformes&taxon=species:Pygocentrus%20cariba,species:Pygocentrus%20nattereri,species:Paracheirodon%20axelrodi&m=none&lvl=06&controls=layers&v=-64,0.5,4.2&caption=The%20river%20that%20joins%20the%20Orinoco%20and%20the%20Amazon" layout="responsive" title="The river that joins the Orinoco and the Amazon"]' },
      { id: "club-austro", title: "Annual killifishes of two continents", tags: "Fill the width · taxon=genus:…,genus:…",
        view: "/?dataset=default&taxon=genus:Austrolebias,genus:Nothobranchius&m=none&controls=layers&v=-8,-14,2.2&caption=Two%20continents%2C%20one%20trick",
        name: "Two continents, one trick", text: "The annual killifishes Austrolebias, of the grasslands of southern South America, and Nothobranchius, of Africa's savannas. Played as a story, the map runs a year of rain on both continents, then the summer and the winter of Uruguay, where heat and not a dry season empties the pools.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=genus:Austrolebias,genus:Nothobranchius&m=none&controls=layers&v=-8,-14,2.2&caption=Two%20continents%2C%20one%20trick" layout="responsive" title="Two continents, one trick"]' },
      { id: "hist-devils", title: "The Devils Hole pupfish and the Supreme Court", tags: "Fill the width · taxon=species:…",
        view: "/?dataset=default&taxon=species:Cyprinodon%20diabolis&m=none&controls=layers&v=-116.29,36.43,8.8&caption=The%20pupfish%20of%20Devils%20Hole",
        name: "The pupfish of Devils Hole", text: "The Devils Hole pupfish, Cyprinodon diabolis, lives in one flooded crack in the Nevada desert. When wells nearby lowered the water, its case went to the Supreme Court of the United States, which decided in 1976 that the pool's protection includes its water.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Cyprinodon%20diabolis&m=none&controls=layers&v=-116.29,36.43,8.8&caption=The%20pupfish%20of%20Devils%20Hole" layout="responsive" title="The pupfish of Devils Hole"]' },
      { id: "data-sweden", title: "A DNA match gone wrong: the pupfish of the Skagerrak", tags: "Fill the width · taxon=species:…",
        view: "/?dataset=default&taxon=species:Cyprinodon%20diabolis&m=none&controls=layers&v=-51,58,1.6&caption=The%20pupfish%20that%20never%20went%20to%20Sweden",
        name: "The pupfish that never went to Sweden", text: "The Devils Hole pupfish, Cyprinodon diabolis, of one pool in Nevada, and two GBIF records of it from the seas off Sweden and Slovenia that rest on a few scraps of DNA. DNA records: ARMS-MBON, doi 10.14284/620, CC BY 4.0.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Cyprinodon%20diabolis&m=none&controls=layers&v=-51,58,1.6&caption=The%20pupfish%20that%20never%20went%20to%20Sweden" layout="responsive" title="The pupfish that never went to Sweden"]' },
      { id: "data-who", title: "Whose nets drew the map", tags: "Fill the width · a story route",
        view: "/?dataset=cyprinidae&m=none&controls=layers&v=23,-2,3.6&caption=Carps%20and%20barbs%20of%20Central%20Africa",
        name: "Carps and barbs of Central Africa", text: "Records of the carp family in Central Africa. Played as a story, the map shows who collected the fishes behind the dots: officials writing to one museum, a survey from a Congolese institute, Uganda's fisheries scientists, and one small team in Myanmar.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cyprinidae&m=none&controls=layers&v=23,-2,3.6&caption=Carps%20and%20barbs%20of%20Central%20Africa" layout="responsive" title="Carps and barbs of Central Africa"]' },
      { id: "data-pale", title: "Few fishes, or few people looking?", tags: "Fill the width · m=all_fishes · lvl=06",
        view: "/?dataset=default&m=all_fishes&lvl=06&hide=records&controls=layers&v=10,25,1.8&caption=Few%20fishes%2C%20or%20few%20people%20looking%3F",
        name: "Few fishes, or few people looking?", text: "Fish species recorded in each river basin, over all the maps of this site. Played as a story, the map switches to how well each basin has been studied, to tell a river with few fishes from a river that few people have searched.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&m=all_fishes&lvl=06&hide=records&controls=layers&v=10,25,1.8&caption=Few%20fishes%2C%20or%20few%20people%20looking%3F" layout="responsive" title="Few fishes, or few people looking?"]' },
      { id: "map-size", title: "One Amazon, or 371?", tags: "Fill the width · m=all_fishes · lvl=03",
        view: "/?dataset=default&m=all_fishes&lvl=03&hide=records&controls=layers&v=-20,5,1.8&caption=One%20Amazon%2C%20or%20371%3F",
        name: "One Amazon, or 371?", text: "Fish species recorded in each river basin, over all the maps of this site, on large basins. Played as a story, the map cuts the same land into smaller basins, and the picture changes though the records do not.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&m=all_fishes&lvl=03&hide=records&controls=layers&v=-20,5,1.8&caption=One%20Amazon%2C%20or%20371%3F" layout="responsive" title="One Amazon, or 371?"]' },
      { id: "map-square", title: "Blurred places: the pupfish that lives in a square", tags: "Fill the width · taxon=species:…",
        view: "/?dataset=default&taxon=species:Cyprinodon%20nevadensis&m=none&controls=layers&v=-116.3,36.5,9.6&caption=The%20square%20pupfish",
        name: "The square pupfish", text: "The Amargosa pupfish, Cyprinodon nevadensis, of the warm springs east of Death Valley. Many of its dots fill a perfect square, because iNaturalist publishes a random point in a cell of 0.2 degrees in place of the exact position of a threatened species.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Cyprinodon%20nevadensis&m=none&controls=layers&v=-116.3,36.5,9.6&caption=The%20square%20pupfish" layout="responsive" title="The square pupfish"]' },
      { id: "cons-victoria", title: "Lake Victoria before and after the Nile perch", tags: "Fill the width · taxon=…",
        view: "/?dataset=cichlidae&taxon=genus:Haplochromis&m=none&controls=layers&v=33,-0.5,6.3&caption=The%20cichlids%20of%20Lake%20Victoria",
        name: "The cichlids of Lake Victoria", text: "The small cichlids of Lake Victoria, here Haplochromis, of which about 500 kinds lived in the lake and around 200 may have died out after the Nile perch was introduced. Played as a story, the map also shows the places with Nile perch records on GBIF.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=genus:Haplochromis&m=none&controls=layers&v=33,-0.5,6.3&caption=The%20cichlids%20of%20Lake%20Victoria" layout="responsive" title="The cichlids of Lake Victoria"]' },
      { id: "ich-gondwana", title: "Cichlids of Madagascar and India", tags: "Fill the width · taxon=…",
        view: "/?dataset=cichlidae&taxon=genus:Etroplus,genus:Paretroplus,genus:Ptychochromis&m=none&controls=layers&v=62,2,3&caption=Cousins%20across%20an%20ocean",
        name: "Cousins across an ocean", text: "Etroplus of India and Sri Lanka and Paretroplus of Madagascar, each other's closest relatives with an ocean between them, and Ptychochromis, a second old branch of the family that lives only in Madagascar.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=genus:Etroplus,genus:Paretroplus,genus:Ptychochromis&m=none&controls=layers&v=62,2,3&caption=Cousins%20across%20an%20ocean" layout="responsive" title="Cousins across an ocean"]' },
      { id: "ich-crater", title: "Midas cichlids in Nicaragua's crater lakes", tags: "Fill the width · taxon=…",
        view: "/?dataset=cichlidae&taxon=genus:Amphilophus&m=none&controls=layers&v=-86,12,8&caption=Species%20made%20in%20a%20crater",
        name: "Species made in a crater", text: "The Midas cichlids, Amphilophus, of Nicaragua's great lakes and of the crater lakes beside them. In Lake Apoyo one arrival gave rise to a species found nowhere else, Amphilophus zaliosus; in Lake Xiloá lives another, Amphilophus sagittae.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=genus:Amphilophus&m=none&controls=layers&v=-86,12,8&caption=Species%20made%20in%20a%20crater" layout="responsive" title="Species made in a crater"]' },
      { id: "start-cichlid", title: "The only cichlid native to the United States", tags: "Fill the width · taxon=…",
        view: "/?dataset=cichlidae&taxon=species:Herichthys%20cyanoguttatus,species:Mayaheros%20urophthalmus,species:Oreochromis%20aureus,species:Astronotus%20ocellatus,species:Cichla%20ocellaris&m=none&controls=layers&v=-91,29.3,4.7&caption=The%20cichlids%20of%20the%20United%20States",
        name: "The cichlids of the United States", text: "The Rio Grande cichlid, Herichthys cyanoguttatus, the only cichlid native to the United States, with four that people brought: the Mayan cichlid, the blue tilapia, the oscar and the butterfly peacock bass.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=species:Herichthys%20cyanoguttatus,species:Mayaheros%20urophthalmus,species:Oreochromis%20aureus,species:Astronotus%20ocellatus,species:Cichla%20ocellaris&m=none&controls=layers&v=-91,29.3,4.7&caption=The%20cichlids%20of%20the%20United%20States" layout="responsive" title="The cichlids of the United States"]' },
      { id: "hobby-mahachai", title: "The fighting fish behind the factory: Betta mahachaiensis", tags: "Fill the width · taxon=…",
        view: "/?dataset=gouramis-snakeheads&taxon=species:Betta%20mahachaiensis&m=none&controls=layers&v=100.35,13.6,8.4&caption=The%20fighting%20fish%20behind%20the%20factory",
        name: "The fighting fish behind the factory", text: "Records of Betta mahachaiensis, a wild fighting fish of brackish palm swamps on the western edge of Bangkok, which got its scientific name in 2012.",
        wp: '[basinmap view="https://basinmap.org/?dataset=gouramis-snakeheads&taxon=species:Betta%20mahachaiensis&m=none&controls=layers&v=100.35,13.6,8.4&caption=The%20fighting%20fish%20behind%20the%20factory" layout="responsive" title="The fighting fish behind the factory"]' },
      { id: "hobby-whitecloud", title: "The fish that lost its mountain: Tanichthys albonubes", tags: "Fill the width · taxon=…",
        view: "/?dataset=cyprinidae&taxon=species:Tanichthys%20albonubes&m=none&controls=layers&v=113.4,23.2,6.5&caption=The%20fish%20that%20lost%20its%20mountain",
        name: "The fish that lost its mountain", text: "Records of the White Cloud Mountain minnow, Tanichthys albonubes, in its home in southern China and in the countries where aquarium fish were let go.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cyprinidae&taxon=species:Tanichthys%20albonubes&m=none&controls=layers&v=113.4,23.2,6.5&caption=The%20fish%20that%20lost%20its%20mountain" layout="responsive" title="The fish that lost its mountain"]' },
      { id: "hobby-shells", title: "The shell-dwellers of Lake Tanganyika", tags: "Fill the width · taxon=…",
        view: "/?dataset=cichlidae&taxon=species:Lamprologus%20callipterus,species:Neolamprologus%20multifasciatus,species:Neolamprologus%20brevis,species:Lamprologus%20ocellatus&m=none&controls=layers&v=29.9,-5.5,5.7&caption=A%20house%20made%20by%20a%20snail",
        name: "A house made by a snail", text: "Four small cichlids of Lake Tanganyika that breed in empty snail shells: Lamprologus callipterus, Neolamprologus multifasciatus, Neolamprologus brevis and Lamprologus ocellatus.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=species:Lamprologus%20callipterus,species:Neolamprologus%20multifasciatus,species:Neolamprologus%20brevis,species:Lamprologus%20ocellatus&m=none&controls=layers&v=29.9,-5.5,5.7&caption=A%20house%20made%20by%20a%20snail" layout="responsive" title="A house made by a snail"]' },
      { id: "hobby-address", title: "Fifty years without an address: Fundulopanchax spoorenbergi", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=species:Fundulopanchax%20ndianus&m=none&controls=layers&v=8.7,5.4,7&caption=A%20fish%20without%20an%20address",
        name: "A fish without an address", text: "Records of the killifish Fundulopanchax ndianus near the border of Nigeria and Cameroon. Played as a story, the map tells of its relative Fundulopanchax spoorenbergi, found in an Amsterdam shop in 1974 and not seen in nature until 2024.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Fundulopanchax%20ndianus&m=none&controls=layers&v=8.7,5.4,7&caption=A%20fish%20without%20an%20address" layout="responsive" title="A fish without an address"]' },
      { id: "hobby-tequila", title: "The tequila splitfin's return", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=species:Zoogoneticus%20tequila,species:Ameca%20splendens,species:Skiffia%20francesae&m=none&controls=layers&v=-103.2,20.4,7&caption=The%20tequila%20fish%20goes%20home",
        name: "The tequila fish goes home", text: "Three goodeids of one short river at Teuchitlán in western Mexico: the tequila splitfin, Zoogoneticus tequila, lost from it and brought back from aquariums, the butterfly splitfin, Ameca splendens, and the golden skiffia, Skiffia francesae, extinct in the wild.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Zoogoneticus%20tequila,species:Ameca%20splendens,species:Skiffia%20francesae&m=none&controls=layers&v=-103.2,20.4,7&caption=The%20tequila%20fish%20goes%20home" layout="responsive" title="The tequila fish goes home"]' },
      { id: "ich-goodeids", title: "Goodeids of Mexico and Nevada", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=family:Goodeidae&m=none&controls=layers&v=-108,31,3.7&caption=One%20family%2C%20two%20ways%20to%20be%20born",
        name: "One family, two ways to be born", text: "The family Goodeidae: live-bearing fishes of the Mexican highlands, and, 2,000 km to the north, the egg-laying springfishes, Crenichthys, and poolfishes, Empetrichthys, of Nevada's desert springs.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=family:Goodeidae&m=none&controls=layers&v=-108,31,3.7&caption=One%20family%2C%20two%20ways%20to%20be%20born" layout="responsive" title="One family, two ways to be born"]' },
      { id: "ich-molly", title: "The Amazon molly and the mollies it needs", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=species:Poecilia%20formosa,species:Poecilia%20latipinna,species:Poecilia%20mexicana&m=none&controls=layers&v=-97.6,27.3,5.2&caption=All%20daughters%3A%20the%20Amazon%20molly",
        name: "All daughters: the Amazon molly", text: "The Amazon molly, Poecilia formosa, a livebearer without males, with the two species whose males it needs and from which it came: the sailfin molly, Poecilia latipinna, and the Atlantic molly, Poecilia mexicana.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Poecilia%20formosa,species:Poecilia%20latipinna,species:Poecilia%20mexicana&m=none&controls=layers&v=-97.6,27.3,5.2&caption=All%20daughters%3A%20the%20Amazon%20molly" layout="responsive" title="All daughters: the Amazon molly"]' },
      { id: "cons-guppy", title: "The guppy's journey around the world", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=species:Poecilia%20reticulata&m=none&controls=layers&v=-62,9.6,6&caption=The%20journey%20of%20the%20guppy",
        name: "The journey of the guppy", text: "The guppy, Poecilia reticulata, native to Trinidad and Tobago and the coastal northeast of South America, and carried around the world to fight mosquitoes and in the aquarium trade.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Poecilia%20reticulata&m=none&controls=layers&v=-62,9.6,6&caption=The%20journey%20of%20the%20guppy" layout="responsive" title="The journey of the guppy"]' },
      { id: "hobby-natives", title: "North American native fishes for the aquarium", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=species:Jordanella%20floridae,species:Lucania%20goodei,species:Heterandria%20formosa&m=month_air_temp&mo=1&controls=layers&v=-86,34.5,4.2&caption=Native%20fishes%20for%20the%20aquarium",
        name: "Native fishes for the aquarium", text: "Three small fishes of the southeastern United States that live well in an unheated tank, the flagfish, Jordanella floridae, the bluefin killifish, Lucania goodei, and the least killifish, Heterandria formosa, over river basins colored by their January air temperature. Played as a story, the map also shows the rainbow shiner and the rainbow darter.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Jordanella%20floridae,species:Lucania%20goodei,species:Heterandria%20formosa&m=month_air_temp&mo=1&controls=layers&v=-86,34.5,4.2&caption=Native%20fishes%20for%20the%20aquarium" layout="responsive" title="Native fishes for the aquarium"]' },
      { id: "hobby-bettas", title: "Wild bettas of Southeast Asia", tags: "Fill the width · taxon=…",
        view: "/?dataset=gouramis-snakeheads&taxon=species:Betta%20splendens,species:Betta%20mahachaiensis,species:Betta%20imbellis,species:Betta%20coccina,species:Betta%20unimaculata,species:Betta%20pugnax&m=none&controls=layers&v=107.5,5,4.2&caption=Wild%20bettas%20of%20Southeast%20Asia",
        name: "Wild bettas of Southeast Asia", text: "Betta splendens, from which the shop betta was bred, with its close relatives Betta mahachaiensis and Betta imbellis, the small red Betta coccina of peat swamps, and two mouthbrooders of streams, Betta unimaculata and Betta pugnax.",
        wp: '[basinmap view="https://basinmap.org/?dataset=gouramis-snakeheads&taxon=species:Betta%20splendens,species:Betta%20mahachaiensis,species:Betta%20imbellis,species:Betta%20coccina,species:Betta%20unimaculata,species:Betta%20pugnax&m=none&controls=layers&v=107.5,5,4.2&caption=Wild%20bettas%20of%20Southeast%20Asia" layout="responsive" title="Wild bettas of Southeast Asia"]' },
      { id: "start-dot", title: "From a fish to a dot", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=species:Jordanella%20floridae&m=none&controls=layers&v=-82.3,28.4,6&caption=How%20a%20fish%20becomes%20a%20dot",
        name: "How a fish becomes a dot", text: "The flagfish of Florida, Jordanella floridae. Each dot is a record somebody made, on a museum label or in a photo, gathered by GBIF.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Jordanella%20floridae&m=none&controls=layers&v=-82.3,28.4,6&caption=How%20a%20fish%20becomes%20a%20dot" layout="responsive" title="How a fish becomes a dot"]' },
      { id: "hobby-codes", title: "Reading a killifish code", tags: "Fill the width · taxon=…",
        view: "/?dataset=default&taxon=species:Nothobranchius%20furzeri,species:Nothobranchius%20orthonotus&m=none&controls=layers&v=32.9,-22.3,6.4&caption=Reading%20MZM%2004%2F10",
        name: "Reading MZM 04/10", text: "The turquoise killifish, Nothobranchius furzeri, and Nothobranchius orthonotus in southern Mozambique. Played as a story, the map follows the numbered stops of a collecting trip in March 2004 that gave codes such as MZM 04/10.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Nothobranchius%20furzeri,species:Nothobranchius%20orthonotus&m=none&controls=layers&v=32.9,-22.3,6.4&caption=Reading%20MZM%2004%2F10" layout="responsive" title="Reading MZM 04/10"]' },
      { id: "ich-falls", title: "Above and below the Iguaçu Falls", tags: "Fill the width · taxon=…",
        view: "/?dataset=characiformes&taxon=species:Salminus%20brasiliensis,species:Psalidodon%20gymnodontus,species:Astyanax%20dissimilis,species:Oligosarcus%20longirostris&m=none&controls=layers&v=-54,-25.4,5.4&caption=Above%20and%20below%20the%20Igua%C3%A7u%20Falls",
        name: "Above and below the Iguaçu Falls", text: "The dorado, Salminus brasiliensis, of the Paraná below the Iguaçu Falls, and three tetras of the river above them, Psalidodon gymnodontus, Astyanax dissimilis and Oligosarcus longirostris.",
        wp: '[basinmap view="https://basinmap.org/?dataset=characiformes&taxon=species:Salminus%20brasiliensis,species:Psalidodon%20gymnodontus,species:Astyanax%20dissimilis,species:Oligosarcus%20longirostris&m=none&controls=layers&v=-54,-25.4,5.4&caption=Above%20and%20below%20the%20Igua%C3%A7u%20Falls" layout="responsive" title="Above and below the Iguaçu Falls"]' },
      { id: "hist-rafinesque", title: "Real and invented fishes of the Ohio", tags: "Fill the width · a story route",
        view: "/?dataset=ancient-fishes&m=none&controls=layers&v=-87.4,38.1,6&caption=The%20Ohio%20River%27s%20real%20giants",
        name: "The Ohio River's real giants", text: "Sturgeons, paddlefish, gars and the bowfin in the Ohio River and around it. Played as a story, the map sets them against the fishes that John James Audubon is said to have invented, and that Constantine Rafinesque described in 1820.",
        wp: '[basinmap view="https://basinmap.org/?dataset=ancient-fishes&m=none&controls=layers&v=-87.4,38.1,6&caption=The%20Ohio%20River%27s%20real%20giants" layout="responsive" title="The real giants of the Ohio River"]' },
      { id: "hist-bates", title: "One collector in the forest of Cameroon", tags: "Fill the width · a story route",
        view: "/?dataset=siluriformes&m=none&controls=layers&v=12.8,3,6.6&caption=Catfishes%20of%20the%20Dja%2C%20Cameroon",
        name: "Catfishes of the Dja, Cameroon", text: "Catfishes in and around the Dja River in southern Cameroon. Played as a story, the map follows George Latimer Bates, who sent hundreds of fishes from here to London between about 1900 and 1920, and shows what has been recorded in the same river basin since.",
        wp: '[basinmap view="https://basinmap.org/?dataset=siluriformes&m=none&controls=layers&v=12.8,3,6.6&caption=Catfishes%20of%20the%20Dja%2C%20Cameroon" layout="responsive" title="Catfishes of the Dja, Cameroon"]' },
      { id: "hist-day", title: "The cardinal tetra's home", tags: "Fill the width · taxon=…",
        view: "/?dataset=characiformes&taxon=species:Paracheirodon%20axelrodi&m=none&controls=layers&v=-65.5,0.8,5&caption=Where%20the%20cardinal%20tetra%20lives",
        name: "Where the cardinal tetra lives", text: "The cardinal tetra, Paracheirodon axelrodi, of the upper Rio Negro and the Orinoco. In 1956 it was named twice within two days.",
        wp: '[basinmap view="https://basinmap.org/?dataset=characiformes&taxon=species:Paracheirodon%20axelrodi&m=none&controls=layers&v=-65.5,0.8,5&caption=Where%20the%20cardinal%20tetra%20lives" layout="responsive" title="Where the cardinal tetra lives"]' },
      { id: "hist-bichir", title: "The bichir of the Nile", tags: "Fill the width · taxon=…",
        view: "/?dataset=ancient-fishes&taxon=species:Polypterus%20bichir&m=none&controls=layers&v=14,12,3.7&caption=The%20bichir%20of%20the%20Nile",
        name: "The bichir of the Nile", text: "The bichir, Polypterus bichir, first described from fishes that Étienne Geoffroy Saint-Hilaire bought in Cairo during the French expedition to Egypt, 1798 to 1801.",
        wp: '[basinmap view="https://basinmap.org/?dataset=ancient-fishes&taxon=species:Polypterus%20bichir&m=none&controls=layers&v=14,12,3.7&caption=The%20bichir%20of%20the%20Nile" layout="responsive" title="The bichir of the Nile"]' },
      { id: "hist-carp", title: "Common carp in the United States", tags: "Fill the width · taxon=…",
        view: "/?dataset=cyprinidae&taxon=species:Cyprinus%20carpio&m=none&controls=layers&v=-96,39,3.7&caption=Carp%20by%20rail",
        name: "Carp by rail", text: "The common carp, Cyprinus carpio, brought from Germany by the US Fish Commission in 1877 and sent around the country by train. Played as a story, the map shows the records from before 1900, then all of them.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cyprinidae&taxon=species:Cyprinus%20carpio&m=none&controls=layers&v=-96,39,3.7&caption=Carp%20by%20rail" layout="responsive" title="Carp by rail"]' },
      { id: "map-illinois", title: "The bigeye chub, gone and back again", tags: "Fill the width · taxon=…",
        view: "/?dataset=cyprinidae&taxon=species:Hybopsis%20amblops&m=none&controls=layers&v=-89.2,40.35,5&caption=The%20bigeye%20chub%20in%20Illinois",
        name: "The bigeye chub in Illinois", text: "Records of the bigeye chub, a small fish of clear streams, in Illinois and around it. Played as a story, the map lays the dots of a printed atlas of 1908 over today's records: one fish vanished and came back, another has spread north.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cyprinidae&taxon=species:Hybopsis%20amblops&m=none&controls=layers&v=-89.2,40.35,5&caption=The%20bigeye%20chub%20in%20Illinois" layout="responsive" title="The bigeye chub in Illinois"]' },
      { id: "hist-gatun", title: "A cichlid that crossed the Panama Canal", tags: "Fill the width · taxon=…",
        view: "/?dataset=cichlidae&taxon=species:Vieja%20maculicauda&m=none&controls=layers&v=-79.72,9.1,9&caption=The%20chogorro%20in%20Panama",
        name: "The chogorro in Panama", text: "Records of the chogorro, Vieja maculicauda, a cichlid of the Atlantic side of Central America, around the Panama Canal. Played as a story, the map lays a survey of 1911 and 1912 under the lake and the locks that came after it.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=species:Vieja%20maculicauda&m=none&controls=layers&v=-79.72,9.1,9&caption=The%20chogorro%20in%20Panama" layout="responsive" title="The chogorro in Panama"]' },
      { id: "ich-cameroon", title: "Cichlids in three small lakes of Cameroon", tags: "Fill the width · taxon=…",
        view: "/?dataset=cichlidae&taxon=genus:Coptodon&m=none&controls=layers&v=9.3,5.2,7&caption=Three%20small%20lakes%20in%20Cameroon",
        name: "Three small lakes in Cameroon", text: "Cichlids of western Cameroon, where three small lakes hold fishes found nowhere else: Coptodon in Bermin and Ejagham; Stomatepia, Konia, Pungu, Myaka and Sarotherodon in Barombi Mbo.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=genus:Coptodon&m=none&controls=layers&v=9.3,5.2,7&caption=Three%20small%20lakes%20in%20Cameroon" layout="responsive" title="Three small lakes in Cameroon"]' },
      { id: "map-divide", title: "Trout on both sides of the Continental Divide", tags: "Fill the width · taxon=…",
        view: "/?dataset=salmonidae&taxon=species:Oncorhynchus%20virginalis&m=none&controls=layers&v=-110.5,43.8,6.3&caption=The%20creek%20that%20runs%20to%20two%20oceans",
        name: "The creek that runs to two oceans", text: "The Yellowstone cutthroat trout, Oncorhynchus virginalis, on both sides of the Continental Divide. Played as a story, the map goes to Two Ocean Pass, where a creek splits and runs to two oceans.",
        wp: '[basinmap view="https://basinmap.org/?dataset=salmonidae&taxon=species:Oncorhynchus%20virginalis&m=none&controls=layers&v=-110.5,43.8,6.3&caption=The%20creek%20that%20runs%20to%20two%20oceans" layout="responsive" title="The creek that runs to two oceans"]' },
      { id: "map-rhine", title: "The barbel in Britain and on the continent", tags: "Fill the width · taxon=…",
        view: "/?dataset=cyprinidae&taxon=species:Barbus%20barbus&m=none&controls=layers&v=3.5,50.8,5&caption=The%20barbel%20and%20the%20drowned%20rivers",
        name: "The barbel and the drowned rivers", text: "The barbel, Barbus barbus, native on the continent and in English rivers that run east, which were joined to the Rhine by land in the ice ages, and introduced in rivers that run west.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cyprinidae&taxon=species:Barbus%20barbus&m=none&controls=layers&v=3.5,50.8,5&caption=The%20barbel%20and%20the%20drowned%20rivers" layout="responsive" title="The barbel and the drowned rivers"]' },
      { id: "data-newyear", title: "Dates that are not dates: the Oyapock, 1976", tags: "Fill the width · v=…",
        view: "/?dataset=characiformes&m=none&controls=layers&v=-52.2,3.2,7.4&caption=The%20fishes%20of%20the%20Oyapock",
        name: "The fishes of the Oyapock", text: "Tetras and their relatives in the Oyapock, the river between French Guiana and Brazil. Many records here are dated January 1, 1976, though they come from a journey in the autumn of that year.",
        wp: '[basinmap view="https://basinmap.org/?dataset=characiformes&m=none&controls=layers&v=-52.2,3.2,7.4&caption=The%20fishes%20of%20the%20Oyapock" layout="responsive" title="The fishes of the Oyapock"]' },
      { id: "sci-expedition", title: "Retracing a 2002 fish survey at Rabi, Gabon", tags: "Fill the width · v=… · caption=… · a story route", view: "/?dataset=default&v=9.916,-1.907,11.2&controls=layers&caption=Retracing%20a%202002%20fish%20survey%20at%20Rabi%2C%20Gabon",
        name: "A 2002 fish survey at Rabi, Gabon", text: "In July 2002 a museum team (the records name Lavoué, Mamonekene and Pauwels) collected fishes in small rivers around Rabi, in the coastal forest of southwest Gabon; the specimens are in the Muséum national d'Histoire naturelle in Paris, and their records are on GBIF. Played as a story, the map follows the survey stop by stop in date order, along a numbered route, showing only that team's records of that year, then shows every record in the same streams. A route like this works for any collecting trip whose records are on GBIF: the stops are the records' own places and dates.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&v=9.916,-1.907,11.2&controls=layers&caption=Retracing%20a%202002%20fish%20survey%20at%20Rabi%2C%20Gabon" layout="responsive" title="A 2002 fish survey at Rabi, Gabon"]' }
];

/** 2026-12-14: the How do I…? tours: the whole site with its tools (not embeds, so not on the embed resources page). */
export const HOW_EXAMPLES: StoryExample[] = [
  { id: "how-localities", title: "Put records from another source on the map", tags: "Your localities", full: true,
    view: "/?dataset=default&taxon=species:Lucania%20goodei&v=-97.6,30.2,5.6",
    name: "Your localities: USGS NAS records of the bluefin killifish in Texas",
    text: "Your localities reads a list of places from anywhere: pasted text, a CSV or spreadsheet, GeoJSON, GBIF search results or other JSON records. It finds the coordinate columns, checks every row, and puts the points on the map in their river basins, beside the GBIF records. The points stay in the visitor's browser." },
  { id: "how-checklist", title: "Check a species list", tags: "Paste a species list", full: true,
    view: "/?dataset=default&v=12,0,3.4",
    name: "Paste a species list: names matched to the Catalogue of Life",
    text: "Paste any text with species names, such as a paper's table, a club's auction list or a museum ledger. The names are found, matched to the Catalogue of Life (accepted names, synonyms, likely misspellings) and linked to the maps that have them." },
  { id: "how-trace", title: "Trace a river", tags: "Downstream, Upstream, River system", full: true,
    view: "/?dataset=invasive-watch&taxon=species:Channa%20argus&lvl=06&v=-77.4,39.2,7",
    name: "Trace a river: downstream, upstream and the whole system",
    text: "Open any river basin and trace where its water goes (downstream to the sea), where it comes from (every basin upstream), or the whole river system. With a level 6 basin open, the panel lists the species recorded up- and downstream." },
  { id: "how-compare", title: "Compare two basins", tags: "Pin as reference, Compare with pinned", full: true,
    view: "/?dataset=default&v=9.85,-1.9,6",
    name: "Compare two river basins side by side",
    text: "Pin one basin as the reference, open another, and Compare with pinned opens the basin report with the two side by side: species, records, climate and habitat." },
  { id: "how-seasons", title: "See a year of rain or temperature", tags: "Color basins by, month, Play", full: true,
    view: "/?dataset=default&v=25,2,3",
    name: "Monthly climate: color the basins by month and play the year",
    text: "Color basins by rainfall or temperature month by month, then press Play to run through the year: the wet and dry seasons that decide where annual killifishes live." },
  { id: "how-years", title: "Show only old or recent records", tags: "Years filter", full: true,
    view: "/?dataset=default&v=-81.2,27,6.2",
    name: "Filter the records by year",
    text: "The year boxes under the map's filters keep only the records of those years: the oldest records against the most recent, the same map read as history." },
  { id: "how-export", title: "Make a map picture for a talk or paper", tags: "Export map", full: true,
    view: "/?dataset=default&m=species_count&v=12,2,3.6",
    name: "Export the map as a picture with its legend and source",
    text: "Export map makes a picture of the view with a title, scale bar, legend, the data's source and DOI, and an optional QR code back to the live map, with a written description to go with it." },
  { id: "how-share", title: "Share this view or put it on a website", tags: "Share view", full: true,
    view: "/?dataset=default&m=species_count&v=12,2,3.6",
    name: "Share view: a link or code for another website",
    text: "Share view gives a link that opens exactly this view, and code that puts the live map on another website, with a size, its own caption and an optional tour." },
];
/** 2026-12-14: the Stories page: the stories grouped by the question they answer, each with a plain one-line lede. */
import type { StoryRoute } from "./storyroute.ts";

/**
 * 2026-12-14: a story's own script (the Stories page plays it instead of the general tour). Each step says what the
 * map shows and sets the map whole, so ‹ Back and Next land on the same picture every time:
 *   at: fly to [longitude, latitude, zoom] (no at: the story's opening view on the first step, else stay)
 *   only: show only these species or genera (no only: every dot)
 *   metric, month: the basin colouring for the step (none: the map's own); play: press Play on the months
 *   open: "record" opens the record nearest the centre, "basin" the basin at the centre
 *   find: a place the data picks in view, then opens it: "gap" (few records, records up- or downstream), "historic"
 *     (over 5 records, none in 25 years), "threatened" (a record of a species listed CR, EN or VU), "downstream"
 *     (the traced basin furthest downstream with no record yet). say may then use {here} {records} {year} {name}
 *     {iucn} {steps}; when nothing is found the step says otherwise instead.
 * Facts in the steps come from the story's text (checked when it was written) or from the map's own data.
 */
/** 2026-12-14 (How do I…? tours): the tour uses the site's own tools, as a visitor would. click: press the element
 * (CSS selector; it is outlined first so the viewer sees what is pressed); fill: put text in a box, written here or
 * read from one of the site's sample files (/samples/<file>); wait: a pause in ms. */
export type UiAction = { click: string } | { fill: string; text?: string; sample?: string } | { select: string; value: string }
  | { wait: number };

export interface ScriptStep {
  say: string;
  ui?: UiAction[];
  // 2026-12-14 (expedition stories): only the records of these years and of this collector (part of recordedBy,
  // any case); the story's route stops lit for this step (numbers from 1); the others dimmed
  years?: [number, number];
  collector?: string;
  stops?: number[];
  at?: [number, number, number];
  only?: string[];
  metric?: string;
  // 2026-12-24: ground: the land itself, satellite background and no basin colours (up close a basin colour is one flat
  // tint); picture: a dated satellite picture laid on its place (a name in storypictures.ts); spread: play the first
  // records from one year to another (views with sp=); fold: close the details panel
  ground?: boolean;
  picture?: string;
  spread?: [number, number];
  fold?: boolean;
  // 2026-12-25: trace: the whole river system around the step's place, coloured in (the map's own River system trace);
  // shade: outlines of a story's own laid over the map (a name in STORY_SHAPES)
  trace?: "system";
  shade?: string;
  level?: "03" | "06" | "08"; // 2026-12-25: the size of the basins drawn (the map's own choice under Layers)
  bare?: boolean; // 2026-12-25: the basins alone, without the dots (where their colours are the story)
  month?: number;
  play?: boolean;
  open?: "record" | "basin";
  find?: "gap" | "historic" | "threatened" | "downstream";
  otherwise?: string;
  ms?: number;
}

// 2026-12-14: reader: the story's text for the Stories page when the embed text cannot be trimmed to it (readerText);
// headline: the Stories page's title for it (the embed examples keep their plain titles); script: its own tour
// 2026-12-25: ask: the question on the story's card (the headline where there is none)
export interface StoryGroup { id: string; question: string; blurb: string;
  stories: { id: string; lede: string; reader?: string; headline?: string; script?: ScriptStep[]; route?: StoryRoute;
    full?: boolean; photo?: StoryPhoto; image?: string; ask?: string;
    // 2026-12-25: answer: the card's question answered in a sentence or two, under the map; turn: what to try when the tour
    // ends; bar: the name in the map's title bar (else the view's caption or the map's name)
    // check (2027-01-01): what the visitor should have found, behind a button, where the question at the end has one answer
    // go: a button after the answer, to the place on the site where the visitor does the same
    answer?: string; turn?: string; check?: string; bar?: string; go?: { href: string; label: string };
    // 2026-12-26: scan: a page or picture from an old book, a file of the site, with its source
    scan?: { src: string; width: number; height: number; alt: string; caption: string; href: string; credit: string; from: string;
      facing?: { src: string; width: number; height: number; alt: string } } }[] } // facing (2026-12-26): the next page, beside the first like an open book, below it on a phone; 2026-12-14: full: plays on the whole site (its tools), not the embed

/** 2026-12-15: a photo beside a story on the Stories page: one photo of one GBIF record, chosen once so its credit
 * stays the same; its licence is read from GBIF each time (photos.ts), and one that no longer allows showing it
 * becomes a link. Never in embeds or preview pictures. */
// 2026-12-27: own: a photo that is a file of this site, for a fish without a free photo at GBIF; occurrence is "" then
export interface StoryPhoto { occurrence: string; media?: number; caption?: string; whole?: boolean; own?: OwnPhoto } // whole: a long fish, not cropped on its card
export interface OwnPhoto { src: string; width: number; height: number; alt: string; creator: string; licence: string; licenceUrl: string; source: string; via: string }

/** 2026-12-25: outlines a story lays over the map. Countries: Natural Earth 1:50m (public domain), by way of the
 * world-atlas package. */
export const STORY_SHAPES: Record<string, { url: string; dots?: boolean; color?: string }> = {
  schraetzer: { url: "/stories-media/borders/schraetzer.json" },
  // the shore of the late 1950s: Natural Earth 1:10m historic lakes (public domain)
  aral: { url: "/stories-media/aral/sea-1950s.json", color: "#0369a1" },
  // every fish record of the 2002 survey at Rabi (n records a place; MNHN Paris, doi 10.15468/tm7whu, CC BY)
  rabi: { url: "/stories-media/rabi/places.json", dots: true },
  // where J. D. and R. Y. Black took the blackspotted topminnow in Arkansas, 1938 and 1939 (n records a place)
  black: { url: "/stories-media/topminnow/black.json", dots: true },
  // GBIF records named Cyprinodon nevadensis calidae, 1942 to 1980 (n records a place; 2026-12-25)
  tecopa: { url: "/stories-media/tecopa/calidae.json", dots: true },
  // GBIF places (2026-12-25): the shiner to 0.01 degree, the darter to 0.4, the bettas to 0.1 (many are threatened)
  // cichlid places around Lake Upemba: up to 1950 with de Witte's undated ones, and after 1950 (n records; GBIF, 2026-12-25)
  "upemba-old": { url: "/stories-media/upemba/to-1950.json", dots: true },
  "upemba-new": { url: "/stories-media/upemba/since-1951.json", dots: true, color: "#1d4ed8" },
  // fishes of the Oyapock dated 1 January 1976 and in autumn 1976, one collector; tetras dated 1 January of any year (GBIF, 2026-12-25)
  newyear: { url: "/stories-media/newyear/one-day.json", dots: true },
  autumn: { url: "/stories-media/newyear/autumn.json", dots: true, color: "#1d4ed8" },
  january: { url: "/stories-media/newyear/first-of-january.json", dots: true },
  // where Rafinesque (1820) said Audubon's diamond fish lived: the Ohio from its mouth to the falls (river: Natural Earth, public domain;
  // widened to be seen), and GBIF places of the black buffalo, CC0 records only (n records a place; 2026-12-26)
  diamondFish: { url: "/stories-media/ohio/diamond-fish.json", color: "#7c3aed" },
  blackBuffalo: { url: "/stories-media/ohio/black-buffalo.json", dots: true },
  // "Who drew this map?" (2026-12-26): GBIF records of 19 families, CC0 and CC BY, without copies (n records a place)
  whoCongoOld: { url: "/stories-media/who/congo-to-1960.json", dots: true, color: "#7c3aed" },
  whoCongoNew: { url: "/stories-media/who/congo-since-2000.json", dots: true, color: "#7c3aed" },
  whoWamuini: { url: "/stories-media/who/congo-wamuini.json", dots: true, color: "#0f766e" },
  whoUganda: { url: "/stories-media/who/uganda-own.json", dots: true, color: "#0f766e" },
  whoGabon: { url: "/stories-media/who/gabon-since-2000.json", dots: true },
  whoMyanmar: { url: "/stories-media/who/myanmar.json", dots: true },
  whoTeam: { url: "/stories-media/who/myanmar-team.json", dots: true, color: "#7c3aed" },
  // the Cross River's basin with the rivers of Calabar, which share its mouth (HydroBASINS, simplified; 2026-12-27)
  crossBasin: { url: "/stories-media/spoorenbergi/cross-basin.json", color: "#0d9488" },
  // Bates in Cameroon (2026-12-26): places by the village on the label (collectors.json); the Dja's basin (HydroBASINS,
  // simplified); later records in it, CC0 and CC BY, without FishBase's copies
  batesFishes: { url: "/stories-media/dja/bates.json", dots: true, color: "#7c3aed" },
  djaBasin: { url: "/stories-media/dja/basin.json", color: "#0d9488" },
  djaSince: { url: "/stories-media/dja/since-bates.json", dots: true },
  djaBoumba: { url: "/stories-media/dja/dja-and-boumba.json", dots: true }, // the same, with the Boumba basin (HydroBASINS 1061093980) and its records
  // Panama (2027-01-01): river fishes of 25 families taken by Meek and Hildebrand in 1911 and 1912, and their chogorros; the
  // chogorro from 1928 to 1937 (GBIF; CC0, one record CC BY); Gatún Lake (HydroLAKES, simplified)
  gatunSurvey: { url: "/stories-media/gatun/survey-1911.json", dots: true, color: "#7c3aed" },
  gatunLake: { url: "/stories-media/gatun/lake.json", color: "#0369a1" },
  chogorroOld: { url: "/stories-media/gatun/chogorro-1911.json", dots: true, color: "#7c3aed" },
  chogorroNew: { url: "/stories-media/gatun/chogorro-1930s.json", dots: true },
  // Bermin, Barombi Mbo and Ejagham (HydroLAKES): on satellite pictures the lakes lie under haze
  cameroonLakes: { url: "/stories-media/cameroon/lakes.json", color: "#0369a1" },
  // The atlas of Illinois fishes, 1908 (2026-12-26): dots read from the scans (data-pipeline/atlas_1908.py), and GBIF
  // records of the same fishes from 2000 on, CC0 and CC BY (n records a place)
  ilLooked: { url: "/stories-media/illinois/map-4.json", dots: true, color: "#dc2626" },
  ilShiner: { url: "/stories-media/illinois/common-shiner-1908.json", dots: true, color: "#1f2937" },
  ilChub1908: { url: "/stories-media/illinois/bigeye-chub-1908.json", dots: true, color: "#1f2937" },
  ilChubNow: { url: "/stories-media/illinois/bigeye-chub-since-2000.json", dots: true, color: "#0d9488" },
  ilMosq1908: { url: "/stories-media/illinois/mosquitofish-1908.json", dots: true, color: "#1f2937" },
  ilMosqNow: { url: "/stories-media/illinois/mosquitofish-since-2000.json", dots: true, color: "#0d9488" },
  ilLookedNow: { url: "/stories-media/illinois/places-since-2000.json", dots: true, color: "#0d9488" },
  // GBIF places of common carp in the United States, 1877 to 1899 (n records a place; 2026-12-25)
  carp: { url: "/stories-media/carp/before-1900.json", dots: true },
  // GBIF places of the flagfish in Florida to 0.01 degree (n records a place): dated up to 1970 (all of them specimens), and
  // observations since 2015 (2026-12-25)
  flagfishJars: { url: "/stories-media/flagfish/before-1971.json", dots: true },
  flagfishPhotos: { url: "/stories-media/flagfish/since-2015.json", dots: true },
  shiner: { url: "/stories-media/natives/rainbow-shiner.json", dots: true },
  darter: { url: "/stories-media/natives/rainbow-darter.json", dots: true },
  bettas: { url: "/stories-media/bettas/others.json", dots: true },
  redBettas: { url: "/stories-media/bettas/coccina.json", dots: true },
  // places in Lake Victoria with GBIF records of Nile perch (n records a place; 2026-12-25)
  perch: { url: "/stories-media/victoria/nile-perch.json", dots: true },
  // the same for its Haplochromis up to 1979 (193 records); a year filter would also show the undated ones
  furuBefore: { url: "/stories-media/victoria/cichlids-before-1980.json", dots: true },
  // the squares of 0.2 degrees in which iNaturalist blurs a place: the two with most Amargosa pupfish
  square: { url: "/stories-media/square/cells.json", color: "#475569" },
  // the places of the 1865 and 1866 records of tetras and their relatives, n records each (MCZ Harvard, doi 10.15468/p5rupv)
  thayer: { url: "/stories-media/thayer/places.json", dots: true },
};

/** 2026-12-25: a group is a kind of reader (Ken's seven): `question` is its name on the page. */
export const STORY_GROUPS: StoryGroup[] = [
  { id: "start", question: "Getting started", blurb: "New to the map? Begin here: what the colors and the dots say.", stories: [
    // 2026-12-25: how to read the map, on one river: every fish as colours, one river's land, one basin, one dot
    { id: "start-river", ask: "What lives in your river?",
      bar: "What lives in your river?",
      answer: "The basin around you has a list. Every colored patch is land that drains to one stretch of river; press it for the fishes people have recorded there. Every dot is one of those records.",
      turn: "Your turn: zoom to where you live and press the patch around you. Which fishes are your neighbors?",
      go: { href: "/river", label: "Find my river" },
      photo: { occurrence: "6952446369", caption: "A redbreast sunfish, Lepomis auritus, a native of the Potomac, from Maryland, 2026 (iNaturalist observation)." },
      lede: "How to read this map in a minute, on one river: the Potomac, which runs through Washington.",
      headline: "How to read a river on this map",
      reader: "A river is more than its water. All the land whose rain runs down to it is its basin, and a fish can swim from one part of a basin to another but not over the hills into the next. So this map is drawn in basins, not in counties or countries. Colors sum up a basin: here, the number of fish species recorded in it. Dots are the evidence: each is one record on GBIF, a fish that somebody saw, photographed or kept in a museum, with a place, usually a date, and a name to ask. Press a basin for its list of fishes, and a dot for its story. Two things to remember. A pale basin may hold many fishes that nobody has written down. And a record says that a fish was there on that day, not that it is there now.",
      script: [
        { bare: true, say: "Every patch on this map is a river basin: land whose rain runs down to one stretch of river. The color is the number of fish species recorded there." },
        { at: [-77.9, 39.1, 6.6], bare: true, metric: "none", trace: "system", say: "This is the Potomac's land. Rain that falls anywhere in it runs past Washington to the Chesapeake Bay. A fish can swim through it, but not over the hills into the next river." },
        { at: [-77.25, 39.05, 8.6], bare: true, open: "basin", say: "Press one patch for what people have found there. Here, the Potomac at Washington: how many records, from which years, of how many species. This map holds sunfishes and black basses." },
        { at: [-77.12, 38.95, 11.2], fold: true, metric: "none", open: "record", say: "Now the dots. Each is one record: one fish, with the place, the day and who found it. This is all the map knows, and it is a lot." },
        { at: [-96, 39, 3.6], fold: true, bare: true, say: "Two things to remember. A pale basin may be full of fishes nobody has written down. And a record tells you a fish was there that day, not that it is there now." },
      ]},
    { id: "club-species", ask: "What is a lyretail killifish's home like?",
      bar: "The lyretail killifish",
      answer: "Warm all year, but not hot. Even in July, the coolest month, the air stays warm over every basin with a record, and the shaded forest streams hold 21 to 24 °C.",
      turn: "Your turn: press Layers and choose rainfall by month. When do its streams get the least rain?",
      lede: "The lyretail killifish in the warm coastal forest of Gabon: a species of the month, placed on the map.",
      photo: { occurrence: "6469796133", caption: "Aphyosemion australe from Gabon, photographed in 2026 (iNaturalist research-grade observation)." },
      reader: "The lyretail killifish, Aphyosemion australe, also sold as the Cape Lopez lyretail after the coast of Gabon where it was described, lives in small streams and swamps of the coastal lowland forest of Gabon and Congo. Each basin is colored by its July air temperature, the coolest season there, on a scale whose warm colors begin at 16 °C: even then every basin with records is warm. That is the air, not the water. Streams under forest run cooler than the open country, and FishBase gives 21 to 24 °C for this fish: warm, not hot. Click a dot for who found the fish there and when, or a basin for the other species that share its water." ,
      headline: "The lyretail killifish: a stream fish that never meets winter",
      script: [
        { metric: "none", say: "The lyretail killifish, Aphyosemion australe, lives in small streams and swamps of the coastal lowland forest of Gabon and Congo. Each dot is a GBIF record." },
        { say: "The basins show the air in July, the coolest season here, on a scale whose warm colors begin at 16 °C. Every basin with records is warm even now. Under the trees the streams run cooler: FishBase gives 21 to 24 °C for this fish." },
        { at: [9.85, -1.9, 11], ground: true, open: "record", say: "Streams near Rabi, south of Cape Lopez, the coast that gave it its trade name: forest from above, and a record with who collected the fish and when." },
        { at: [9.85, -1.9, 9], open: "basin", say: "Its river basin: the other killifishes and their relatives recorded in the same water, and the climate month by month." },
      ]},
    // 2026-12-25: counts from GBIF that day (killifishes and their relatives, order Cyprinodontiformes; Jordanella floridae)
    { id: "start-dot", ask: "How does a fish become a dot?",
      bar: "From a fish to a dot",
      answer: "Somebody finds it, and writes down what, where and when. A museum or an app keeps that note, GBIF gathers the notes of the world, and this map draws one dot for each. A fish without a place gets no dot.",
      turn: "Your turn: click any dot. Who found this fish, in which year, and is it in a jar or in a photo?",
      photo: { occurrence: "6131178707", caption: "A flagfish, Jordanella floridae, on the hand of the person who recorded it, Florida, January 2026 (iNaturalist observation)." },
      lede: "There are millions of dots on these maps. Behind each one is a person with wet feet.",
      headline: "A dot is a note somebody made",
      reader: "A map like this one looks as if a machine had measured the rivers. It did nothing of the kind. Each dot began with a person who had a fish in a net, in a hand or in front of a camera, and who wrote down three things: what it is, where it was, and when. For two centuries the note went on a label and the fish into a jar, in a museum. Since then a photo with a date and a place can do the same: on iNaturalist, once others agree on the name, it can count as a record too. Museums and apps send their notes to GBIF, a public collection of such records from the whole world, and this map takes its dots from there. Follow the flagfish of Florida. Of its records from before 1971, every one is a jar in a museum. Of those made since 2015, nine in ten are somebody's observation. Something gets lost on the way. On December 25, 2026, GBIF had about 836,000 records of killifishes, guppies and their relatives, and 130,000 of them had no place on a map: an old label that says only “Florida”, or an aquarium fish. They have no dot here, though the fish was real. And a dot can be wrong, if the name or the place was. So read a map of dots as what it is, the notes people made, and click one now and then to see whose.",
      script: [
        { at: [-82.3, 28.4, 6], say: "Florida, and the dots of one small fish, the flagfish. No machine measured them. Each dot began with a person who had this fish in a net, a hand or a photo." },
        { at: [-81.3445, 26.079, 12], open: "record", say: "Open one, and there is the note: what it is, when it was found, by whom, and who keeps the proof. What, where, when: with these three a fish can become a dot." },
        { at: [-82.3, 28.4, 6], bare: true, shade: "flagfishJars", fold: true, say: "The old way. Every dated record from before 1971 is a jar in a museum, with a paper label. They reached this map only once somebody at the museum had typed the label into a computer." },
        { at: [-82.3, 28.4, 6], bare: true, shade: "flagfishPhotos", say: "The new way: observations since 2015, nine in ten of the records of those years. Somebody sends a photo from a phone, others check the name. GBIF gathers it with the jars, and it comes to this map." },
        { at: [-82.3, 28.4, 6], bare: true, metric: "species_count", say: "Next, the map asks into which river basin each dot falls. So notes made by strangers, a century apart, together say what lives in one river." },
        { at: [-82.3, 28.4, 6], say: "What has no dot? A fish whose label gives no exact place: about 130,000 of the 836,000 records of killifishes and their relatives. And every fish that nobody wrote down." },
      ] },
    { id: "start-cichlid", ask: "Which cichlid is native to the United States?",
      bar: "The cichlids of the United States",
      answer: "Only one: the Rio Grande cichlid, from the far south of Texas. All the others, and there are many in Florida, were brought by people.",
      turn: "Your turn: click a dot in Florida. Which fish is it, and on which continent is it at home?",
      check: "No cichlid there is at home in Florida. The box beside the dot names the fish: most come from Central or South America, the tilapias and the African jewelfish from Africa.",
      photo: { occurrence: "6131364242", caption: "Rio Grande cichlids, Herichthys cyanoguttatus, in Texas, 2026 (iNaturalist observation)." },
      lede: "Thousands of cichlid dots across the southern states, and one question to ask of each: did it come by itself?",
      headline: "One native, and all the rest",
      reader: "Cichlids are fishes of the tropics, and only one of them reached the United States without help: the Rio Grande cichlid, Herichthys cyanoguttatus, gray with blue spots, native to northeastern Mexico and the lower Rio Grande and Nueces in southern Texas. Even this one has been moved. From 1928 a government hatchery at San Marcos released it into the rivers of central Texas, where it is now common. It lives in the canals and bayous of New Orleans, and in Florida. So a species can be native to a country and still a stranger in the next river. Every other cichlid living wild in the country came from farms, aquariums or fishery projects: the Mayan cichlid from Central America, the blue tilapia from Africa and the Middle East, the oscar and the butterfly peacock bass from South America. On December 25, 2026, GBIF had about 12,000 cichlid records with a place in Florida, and not one of those species is native there. The winters decide how far north they get.",
      script: [
        { at: [-91, 29.3, 4.7], say: "Cichlids are fishes of the tropics. These are some that live wild in the southern United States. Only one came by itself. Which?" },
        { at: [-98.4, 27.1, 6.9], only: ["Herichthys cyanoguttatus"], say: "This one: the Rio Grande cichlid. The lower Rio Grande and the Nueces in southern Texas are the northern end of its home, which reaches down into Mexico." },
        { at: [-98.3, 29.8, 8], only: ["Herichthys cyanoguttatus"], say: "But not here. From 1928 a government hatchery at San Marcos released it into the rivers of central Texas. Native to the state, a stranger in this river." },
        { at: [-90.1, 29.98, 9.4], only: ["Herichthys cyanoguttatus"], say: "New Orleans: the same fish in canals and bayous, brought by people. The canals reach right into the city, and so does the fish." },
        { at: [-81, 27.2, 6.5], say: "And Florida. About 12,000 cichlid records, and not one of the species is native here. They came from farms and aquariums, and some, like the peacock bass, were released on purpose for anglers." },
      ] },
    { id: "cons-introduced", ask: "How did an African fish get to a lagoon on Java?",
      bar: "The fish of Pak Mudjair",
      answer: "Nobody knows. In 1939 a fisheries overseer on Java found a fish that belonged in southeast Africa, 8,000 km away. It was farmed, carried from island to island, and is now wild in much of the tropics, as are its relatives.",
      turn: "Your turn: zoom to a warm country you know. Which of the two tilapias has got there, or both?",
      photo: { occurrence: "6178741336", caption: "A Mozambique tilapia, Oreochromis mossambicus, in Jakarta, on Java, 2026 (iNaturalist observation)." },
      lede: "In 1939 a man on Java found a fish in a lagoon. It had no business being there.",
      headline: "The fish that nobody brought",
      reader: "The fish on the plate in much of tropical Asia has a mystery in it. In 1939 Pak Mudjair, an overseer of fisheries, found an unknown fish in a small lagoon at the mouth of the Serang river on the south coast of Java. It was a Mozambique tilapia, whose home is in the rivers of southeast Africa, more than 8,000 km away across the Indian Ocean. How it got there has never been cleared up. It was good to eat, it bred in any pond, and it stood salt water. Fish farmers carried young ones all over the island, and in the Second World War the Japanese army spread it further. By the end of the war it lived in much of Indonesia and beyond. Indonesians still call it by its finder's name: ikan mujair. Later came a larger relative that grows better in ponds, the Nile tilapia, today one of the most farmed fishes in the world. Tilapias feed very many people. They also get out. They guard their young, eat almost anything and live in water that few other fishes can stand, and where they arrive native fishes often have to give way. GBIF has records of tilapias from more than 140 countries and territories, though they are native only to Africa and the Middle East. Even inside Africa they have been moved from river to river. Once they are in a river, nobody has a good way to take them out again.",
      route: { loose: true, stops: [
        { at: [112.22, -8.33], label: "The lagoon of the Serang river (approximate)", date: "1939" },
        { at: [34.9, -19.8], label: "The Mozambique tilapia at home, southeast Africa" },
      ] },
      script: [
        { at: [112.2, -7.6, 7], metric: "none", bare: true, stops: [1], say: "Java, 1939. In a small lagoon on the south coast, near 1, a fisheries overseer named Pak Mudjair finds a fish that nobody there knows." },
        { at: [73, -14, 2.7], metric: "none", bare: true, stops: [1, 2], say: "It is a tilapia from the rivers of southeast Africa, near 2. That is more than 8,000 km away, over open ocean. Who brought it, and when? Nobody has ever found out." },
        { at: [115, 1, 3.7], metric: "none", only: ["Oreochromis mossambicus"], say: "It grew in any pond, so people carried it from village to village and island to island. In Indonesia it still has its finder's name: ikan mujair, Mujair's fish." },
        { at: [31.3, 27.5, 5], metric: "none", only: ["Oreochromis niloticus"], say: "Then farmers found a better one: the Nile tilapia. Here on the Nile it is at home. People ate it in ancient times, and carved it on the walls of tombs." },
        { at: [20, 10, 1.6], say: "Today the two live around the warm world. Tilapias have records from more than 140 countries. The darker a basin, the more cichlid records there are stated as introduced." },
        { at: [-81.4, 27.6, 6], metric: "none", say: "Florida, for example: every dot is a fish that people brought, or its descendant. Tilapias feed millions. But no one has a good way to take them out of a river again." },
      ]},
  ] },
  { id: "conservation", question: "Conservationist", blurb: "Threatened fishes, and what stands in their way.", stories: [
    // 2026-12-25: the old shore over today's satellite picture; no single sturgeon record is opened (critically endangered)
    // 2026-12-25: Deacon and others 2011 (69 countries, single females); GBIF countries counted that day
    { id: "cons-guppy", ask: "How did the guppy get around the world?",
      bar: "The guppy's journey",
      answer: "In buckets and in bags. About half of its known introductions were meant to fight mosquitoes, about half were aquarium fish let go. One female is often enough: she carries the next generations with her.",
      turn: "Your turn: zoom to a warm place you know. Has the guppy got there?",
      photo: { occurrence: "6352248766", caption: "A guppy, Poecilia reticulata, at home in Trinidad and Tobago, 2026 (iNaturalist observation)." },
      lede: "A fish of a few centimeters, from streams in the south of the Caribbean, now lives wild on every continent but one.",
      headline: "One female is enough",
      reader: "The guppy is at home in Trinidad and Tobago and in the coastal northeast of South America. On December 25, 2026, GBIF had records of it from 112 countries and territories, and a study in 2011 found it established in about 70 beyond its home. It traveled in two ways. People released it to eat the larvae of mosquitoes, and hobbyists let go fish they no longer wanted; where the reason is known, the two are about equal. What makes it so good at arriving is the way it is born. A female stores sperm for months and bears live young again and again, so one fish in a bag can be the start of a population. Scientists tested it: they put one wild female in each of 30 tanks outdoors and left them. Two years later 86 in 100 of the populations were still there. Whether guppies do much against malaria is less clear than their fame suggests; they work best in wells and tanks, while in streams they become one more stranger among small native fishes. The advice is short. Do not release them, not one, not even where it is warm and the pond looks empty.",
      script: [
        { at: [-62, 9.6, 6], say: "The guppy at home: the streams of Trinidad and Tobago and the coast of northeastern South America." },
        { at: [20, 8, 1.6], say: "And the guppy today, with records from 112 countries and territories. Some are only a fish or two, but it is established in about 70 countries beyond its home." },
        { at: [121, 24, 6], say: "Taiwan, for example, with more than a thousand records. People released guppies here and elsewhere to eat mosquito larvae, or let go fish they no longer wanted. The two reasons are about equally common." },
        { at: [35, -1, 5.4], say: "Kenya and its neighbors: the same fish again. How does it manage? A female stores sperm for months and bears live young. In a test, one wild female was put alone in each of 30 tanks." },
        { at: [20, 8, 1.6], say: "Two years later 86 in 100 of those tanks still had a population. So one guppy, let go in a warm pond, can be enough. Please never do it." },
      ] },
    { id: "cons-aral", ask: "What happened to the fishes of the Aral Sea?",
      bar: "The Aral Sea and its sturgeons",
      answer: "The rivers that fed the sea were turned onto cotton fields, and the sea and its fishes went. But not all: shovelnose sturgeons still live in the Amu Darya, and a dam has brought fish back to the northern part.",
      turn: "Your turn: press Layers, choose the satellite background and follow the Amu Darya to its end. Where does the water go?",
      check: "Into canals. You should see green fields on both sides, and a river that thins out before it reaches the old shore. The water that once filled the sea grows cotton.",
      photo: { occurrence: "6919457474", caption: "An Amu Darya shovelnose sturgeon, Pseudoscaphirhynchus kaufmanni, in Turkmenistan, 2026 (iNaturalist observation)." },
      lede: "One of the largest lakes on Earth dried out within a lifetime. Two of its sturgeons are still in the river.",
      headline: "The sea that went away, and the sturgeons that stayed",
      reader: "Around 1960 the Aral Sea covered some 68,000 square kilometers, and only three lakes on Earth were larger. Two rivers fed it from the mountains, the Amu Darya and the Syr Darya. From the 1960s their water was turned onto cotton fields in the desert. The sea shrank, grew saltier than the ocean and lost its fishes, and the catch fell from 48,000 metric tons in 1957 to nothing in 1987. Three small shovelnose sturgeons lived in the rivers, found nowhere else in the world. The one of the Syr Darya has not been seen since the 1960s; a survey in 2015 and 2016 found neither the fish nor a fisher who had met it lately. The two of the Amu Darya are critically endangered, but alive: most of their records with a place on GBIF are from 2012 and later, many posted by people who met them. In 2005 Kazakhstan finished a dam south of the mouth of the Syr Darya. The northern sea rose and freshened, freshwater fishes came back from the river, and so did the fishing boats: 7,106 metric tons were landed in 2016. The outline in this story is the shore of the late 1950s. The picture under it is a satellite mosaic of recent years; those of the northern sea in 2002 and 2014 are from Landsat, courtesy of the U.S. Geological Survey.",
      script: [
        { at: [60, 44.9, 5.8], ground: true, shade: "aral", say: "The blue shape is the Aral Sea in the late 1950s: 68,000 square kilometers, the fourth largest lake on Earth. Under it is the land as satellites see it now." },
        { at: [59.6, 44.1, 7], ground: true, say: "The same place without the old sea: salt and sand. The dot in the south is a sturgeon collected in 1978 at Muynak, once a fishing port. The shore is now many kilometers away." },
        { at: [60.7, 41.7, 7], ground: true, say: "Follow the Amu Darya upstream. The green is irrigated land. From the 1960s the water of the sea's two rivers was turned onto fields like these, most of them cotton." },
        { at: [61.6, 41, 6.2], metric: "none", say: "But look at the dots. Shovelnose sturgeons, found only in these rivers, still live in the Amu Darya. Most records with a place are from 2012 and later. Both species here are critically endangered." },
        { at: [65, 44.2, 5.6], metric: "none", say: "The other river, the Syr Darya, had a shovelnose of its own. Nobody has recorded it alive since the 1960s, and a search in 2015 and 2016 found none." },
        { at: [60.35, 46.25, 7], ground: true, picture: "sea-2002", say: "The north, in July 2002. The Syr Darya still reaches this last piece of the sea, but its water runs out through a gap on the right and is lost in the south." },
        { at: [60.35, 46.25, 7], ground: true, picture: "sea-2014", say: "The same place in 2014. In 2005 a dam closed the gap. The northern sea rose and lost its salt, and the fishes came back, and the boats with them: no catch in 1987, 7,106 metric tons in 2016." },
      ] },
    // 2026-12-25: Witte and others 2013 (500 species, about 200 lost, about 30% recovered); Nile perch dots are GBIF's
    { id: "cons-victoria", ask: "What happened to Lake Victoria's cichlids?",
      bar: "Lake Victoria, before and after the perch",
      answer: "About 500 kinds lived here, nearly all found nowhere else. After the Nile perch took over in the 1980s, around 200 of them may have died out. Dirty water and heavy fishing helped. Some kinds have come back.",
      turn: "Your turn: press Layers and choose a filter by year. Which of these places were visited in the last ten years?",
      photo: { occurrence: "6422210116", caption: "Haplochromis nubilus, one of the small cichlids of the Lake Victoria region, 2024 (iNaturalist observation)." },
      lede: "One big fish was put into Africa's largest lake to feed people. It fed them, and it ate a world.",
      headline: "The lake that lost its cichlids",
      reader: "Lake Victoria was home to about 500 kinds of small cichlids, called haplochromines or furu, nearly all found nowhere else. Some scraped algae, some crushed snails, some ate the scales or the young of others. In the 1950s the Nile perch, which can grow to nearly two meters, was put into the lake to make a bigger fishery. For more than twenty years little seemed to happen. Then, around 1980, its numbers exploded, first in the Kenyan part, then everywhere. Haplochromines had been more than four fifths of the fish caught near the bottom; within a few years they were nearly gone from many places, and about 200 kinds may have died out. The perch was not alone. Trawlers had already been catching the small fishes by the ton. Sewage and soil from the land made the water green and dim, and some depths ran out of oxygen; in dim water, where females cannot see the males' colors, kinds that had stayed apart began to mix. The perch also made an export industry that feeds many families. As fishing thinned the perch in the 1990s, some haplochromines returned, by one count about three kinds in ten. A warning about this map: it holds far more records from after the crash than from before it. That is not the lake's recovery. It is people counting.",
      script: [
        { at: [33, -0.5, 6.3], metric: "none", only: ["Haplochromis"], say: "Lake Victoria, the largest lake in Africa. About 500 kinds of small cichlids lived here, nearly all found nowhere else on Earth." },
        { at: [33, -0.5, 6.3], ground: true, only: ["Haplochromis"], say: "In the 1950s people put a new fish into this water: the Nile perch, a hunter that can grow to nearly two meters. For more than twenty years little seemed to happen." },
        { at: [33, -0.5, 6.3], metric: "none", bare: true, shade: "perch", say: "Then, around 1980, its numbers exploded. These are the places in the lake with Nile perch records on GBIF. Most are in Uganda and Kenya. The south has plenty of perch too, but few records." },
        { at: [32.85, -2.45, 7], metric: "none", only: ["Haplochromis"], say: "Biologists were already trawling here, in the Mwanza Gulf, and saw it happen. Within a few years the small cichlids were nearly gone from the open gulf. Around 200 kinds may have died out in the lake." },
        { at: [33, -0.5, 6.3], metric: "none", only: ["Haplochromis"], say: "The perch had help: trawlers, and water made green and dim by sewage and soil. When fishing thinned the perch in the 1990s, some cichlids came back, by one count about three kinds in ten." },
        { at: [33, -0.5, 6.3], metric: "none", bare: true, shade: "furuBefore", say: "One warning. These are the cichlid records dated before 1980: fewer than 200. From after the crash there are more than 4,000, because more people counted. More dots does not mean more fish." },
      ] },
    { id: "cons-dorado", ask: "What stops the longest journey in fresh water?",
      answer: "Two dams on the Madeira, on the evidence so far. Of 58 dorado caught above them in 2015, only 3 had made the journey, all before the river was closed. The firms that run the dams dispute that they caused the fall.",
      turn: "Your turn: follow another river from the Amazon up to the Andes. Are there dorado records on the way?",
      lede: "It swims from the mouth of the Amazon to the foot of the Andes to spawn. Now two dams stand across its route.",
      reader: "The dorado or gilded catfish makes the longest known migration of any fish that lives only in fresh water. The young drift from the foot of the Andes down to the Amazon estuary, grow up there, and years later swim thousands of kilometers back to spawn. On the Madeira, the Amazon's largest tributary, two dams now stand across the route: Santo Antônio, which began to fill its reservoir in September 2011, and Jirau, 100 km upstream, which closed the river in October 2012. Fish keep a chemical record of the waters they have lived in, in the stones of their ears. Of 84 dorado caught in the upper Madeira before the dams, 66 had hatched there, grown up near the Atlantic and come back. Of 58 caught above the dams in 2015, three had, and all three had returned before the river was closed; the others had never left. In Bolivia, some 1,500 km upstream, fishers on the Ichilo caught 0.78 kg of dorado a day each in 1998 to 2007, and under 0.13 kg in 2015 to 2017. The firms that run the dams dispute that the dams caused the fall. A fishway at Santo Antônio was built to let fish pass; the study found no sign that dorado had. The satellite pictures are from Landsat, courtesy of the U.S. Geological Survey.",
      headline: "The dorado: the longest migration in fresh water, and the two dams across it",
      // chosen for showing the whole fish and no people
      photo: { occurrence: "3860432830", caption: "A dorado, Brachyplatystoma rousseauxii, landed in Caquetá, Colombia, in 2022 (iNaturalist observation)." },
      image: "/stories-media/madeira/santo-2018.jpg",
      route: { stops: [
        { at: [-50.6, -0.6], label: "The Amazon estuary, the nursery" },
        { at: [-58.77, -3.37], label: "Where the Madeira joins the Amazon" },
        // the two dams are numbered just beside the dam, so the picture shows it
        { at: [-63.945, -8.772], label: "Santo Antônio dam" },
        { at: [-64.66, -9.232], label: "Jirau dam" },
        { at: [-64.79, -16.84], label: "The Ichilo at Puerto Villarroel, Bolivia" },
      ] },
      script: [
        { at: [-61.5, -8, 3.9], say: "The dorado, or gilded catfish. The numbers follow its journey: from the Amazon estuary, up the Madeira, to the foot of the Andes. The line is straight; the river is much longer. Basins are colored by elevation." },
        { at: [-50.6, -0.8, 6], stops: [1], say: "1, the Amazon estuary. The young drift here from the headwaters and grow up. Years later they turn round and swim back to spawn." },
        { at: [-64.03, -8.82, 9.9], ground: true, bare: true, stops: [3], picture: "santo-2009", say: "3, Santo Antônio on the Madeira, July 2009. Building has begun on the banks, but the river still runs free." },
        { at: [-64.03, -8.82, 9.9], ground: true, bare: true, stops: [3], picture: "santo-2018", say: "The same place in July 2018: a dam from bank to bank and a lake behind it. The river was closed in September 2011." },
        { at: [-64.72, -9.29, 10], ground: true, bare: true, stops: [4], picture: "jirau-2018", say: "4, Jirau, the second dam, 100 km further up. A fish on its way home has both to pass. Of 58 dorado caught above the dams in 2015, only 3 had made the journey, all of them before the river was closed." },
        { at: [-65.2, -15.6, 6.2], stops: [5], say: "5, the Ichilo in Bolivia, some 1,500 km above the dams. Fishers here caught 0.78 kg of dorado a day each in 1998 to 2007, and under 0.13 kg in 2015 to 2017." },
        { at: [-61.5, -8, 3.9], say: "Before the dams, 66 of 84 dorado caught in the upper Madeira had made the full journey. The firms that run the dams dispute that the dams caused the fall. Each dot is a GBIF record: which other rivers still run open to the Andes?" },
      ] },
    { id: "cons-pupfish", ask: "Who shares the desert pupfish's last streams?",
      answer: "Mollies, porthole livebearers and mosquitofish, all brought by people. In the irrigation drains only about 1 fish in 100 was a pupfish; in ponds where few introduced fish got in, more than 9 in 10 were.",
      turn: "Your turn: click the names in the key to see which creeks pupfish share, and with whom.",
      photo: { occurrence: "6170829648", caption: "A desert pupfish, Cyprinodon macularius, in California, 2026 (iNaturalist observation)." },
      lede: "It survives heat, salt and drought. What it does not survive so well is company." ,
      headline: "The pupfish and its uninvited neighbors",
      script: [
        { say: "The Salton Sea in the Californian desert. One of the fishes on this map belongs here: the desert pupfish, listed as endangered under United States law (the IUCN Red List says Vulnerable). The four others were brought by people. Can you see which is which?" },
        { only: ["Cyprinodon macularius"], say: "The pupfish alone. It stands more heat and salt than almost any other fish. Yet only two natural streams are left to it here, Salt Creek and San Felipe Creek, besides pools on the shore and drains." },
        { only: ["Poecilia latipinna", "Poecilia mexicana", "Poeciliopsis gracilis", "Gambusia affinis"], say: "And the others alone: two mollies, the porthole livebearer and the mosquitofish. They are in the same pools and drains. Salty, warm water keeps most fishes out, but not these." },
        { at: [-115.85, 33.4, 7], ground: true, say: "From above: desert, green fields and the sea between them. Salt Creek, one of the two streams, comes in from the northeast. The map stays this far out on purpose, because so few places are left to the fish." },
        { at: [-115.85, 33.4, 7], ground: true, fold: true, say: "Traps showed what company does. In the drains, 1 fish in 100 was a pupfish. In ponds with a screen, where few strangers got in, it was more than 9 in 10. A screen can save a fish." },
      ]},
    // 2026-12-25: rebuilt. US Fish and Wildlife Service news release of 18 November 1981 (110 F, the 1965 channel, 40 places);
    // the names on the jars are GBIF's: calidae 1942 to 1980, amargosae at the same springs in 1968
    { id: "cons-tecopa", ask: "How do you kill a fish that lives in hot water?",
      bar: "The Tecopa pupfish: lost at a hot spring",
      answer: "By moving the water. The Tecopa pupfish stood 43 °C in the outflow of a desert spring. When the outflows were joined for bathhouses in 1965, hotter water ran further and faster. By 1981 the fish was declared extinct.",
      turn: "Your turn: click a blue dot. Which spring or river does that relative live in, and in which year was it seen?",
      photo: { occurrence: "6163394598", caption: "A living relative: the Amargosa pupfish, Cyprinodon nevadensis, in California, 2026 (iNaturalist observation)." },
      lede: "It was hardly longer than a paper clip and could live in water too hot for your hand. It did not survive a bathhouse.",
      headline: "The Tecopa pupfish: lost at a desert hot spring",
      reader: "The Tecopa pupfish, about four centimeters long, lived in one place on Earth: the outflows of two hot springs in the Mojave Desert, east of Death Valley. It could stand water of 43 °C and grazed on the algae that grow there. Robert Rush Miller collected it in 1942 with family members helping, and in 1948 described it as a subspecies of the Amargosa pupfish. A hot stream cools as it runs, and a fish in it can choose its warmth by moving up or down. That choice is what it lost. Bathers came to the springs, bathhouses went up, and in 1965 the two outflows were joined into one swift channel, which carried hotter water further down. Its cousin from the Amargosa River could now swim up and breed with it. Bluegill and mosquitofish were let in as well. In 1968 collectors at the springs were already writing the cousin's name on their jars. After searches in more than 40 places the government declared the fish extinct in November 1981, the first ever taken off the US endangered list for that reason. One loose end is left. On GBIF two lots of fish still carry its name with later dates, 1973 and 1980. Survivors, hybrids, or an old name on a new jar? The jars are in museums in Michigan and Los Angeles, and somebody could look.",
      script: [
        { at: [-116.23, 35.9, 7], only: ["Cyprinodon nevadensis"], say: "The Mojave Desert, east of Death Valley. Every blue dot is a pupfish, a small fish of springs and salty streams. One kind among them is gone. It lived in the hottest water." },
        { at: [-116.232, 35.875, 13.4], bare: true, ground: true, shade: "tecopa", say: "Here: the outflows of Tecopa Hot Springs, its only home. It was about 4 cm long and could stand 43 °C, hotter than any bath you would sit in. These dots are all the records under its name." },
        { at: [-116.232, 35.875, 13.4], ground: true, years: [1942, 1942], only: ["Cyprinodon nevadensis"], open: "record", say: "1942: Robert Rush Miller collects it in the ditch below the bathhouse, with family members helping. He names it in 1948. A hot stream cools as it runs, so a fish can choose its own warmth. Remember that." },
        { at: [-116.232, 35.875, 13.4], ground: true, fold: true, years: [1900, 1981], only: ["Cyprinodon nevadensis"], say: "1965: for the bathhouses, the two outflows are joined into one swift channel. Hotter water now runs further down, and the choice is gone. A cousin from the Amargosa River swims up and breeds with it." },
        { at: [-116.232, 35.875, 13.4], ground: true, only: ["Gambusia affinis"], say: "Strangers were let in too: bluegill, and the western mosquitofish. These dots are the mosquitofish. In 1968, collectors at the springs already wrote the river cousin's name on their jars." },
        { at: [-116.232, 35.875, 13.4], bare: true, ground: true, shade: "tecopa", say: "After searches in more than 40 places it was declared extinct in 1981. Yet two of these records carry its name with the dates 1973 and 1980. Survivors, hybrids, or an old name on a new jar? Somebody could look." },
        { at: [-116.23, 35.9, 7], only: ["Cyprinodon nevadensis"], say: "Its relatives are still here, each in its own springs and stretches of river. Some of those springs are tiny. What happens to the water happens to the fish." },
      ] },
    { id: "cons-threatened", ask: "How small can a fish's whole world be?",
      bar: "Africa's threatened killifishes",
      answer: "As small as one river basin. Of the 106 threatened African killifishes on this map, 44 have records in only one, and 28 more in only two.",
      turn: "Your turn: tick “Fade species that are not threatened” in the key. Where are the ones that remain?",
      photo: { occurrence: "4597461975", caption: "Aphyosemion lugens, an endangered killifish, from southern Cameroon, 1987 (iNaturalist observation)." },
      lede: "Africa's threatened killifishes, many confined to a few small forest streams." ,
      headline: "Africa's threatened killifishes: small streams, high stakes",
      script: [
        { say: "Africa's own killifishes, over basins colored by records of species listed as threatened (IUCN Critically Endangered, Endangered or Vulnerable)." },
        { at: [10.05, 2.39, 7], ground: true, find: "threatened", say: "{name}, listed as {iucn}, in the forest of southern Cameroon near the coast. The map comes no closer than this by itself, because many of these fishes live in only a few streams.", otherwise: "The forest of southern Cameroon near the coast: some of Africa's threatened killifishes are recorded from only a few small streams." },
        { at: [10.05, 2.39, 7], open: "basin", say: "The basin of the lower Campo River, among the darkest on this map: many records of threatened species, and the others that share their water. When a fish lives in so few streams, a single road, farm or logging site can reach much of its world." },
        { at: [12, 1.5, 3.5], fold: true, say: "Of 106 threatened killifishes on this map, 44 have records in only one river basin, and 28 more in only two. For fishes like these, losing one basin can mean losing the species." },
      ]},
    { id: "cons-risk", ask: "Where could the Nile tilapia turn up next?",
      bar: "Nile tilapia in the Zambezi",
      answer: "Straight downstream. On the Zambezi itself the lower river, from Tete toward the sea, has no record on this map yet, and its water comes from a lake that does.",
      turn: "Your turn: click a red basin. Has anyone recorded other fishes there?",
      photo: { occurrence: "6184813998", caption: "A Nile tilapia, Oreochromis niloticus, in Kenya, 2026 (iNaturalist observation)." },
      lede: "A farm fish got into the Zambezi. A river has only one direction, so the map can say where it may go next.",
      headline: "One way: the Nile tilapia in the Zambezi",
      reader: "The Nile tilapia is at home in the Nile and in West Africa. It grows fast, so farms all over Africa keep it, and farm ponds flood. In Zambia it escaped at Mazabuka on the Kafue river, probably in 1987; by 1992 it was found along 75 km of the river, mostly below the farm. On Lake Kariba it has been farmed since the 1990s. The middle Zambezi had a tilapia of its own, the Kariba tilapia, Oreochromis mortimeri, which lives nowhere else. In 2007 it was listed as critically endangered: its numbers had fallen by an estimated 80 percent within ten years. The newcomer grows faster and wins most fights, and where the species meet they can also interbreed, as has been seen with other native tilapias in the Kafue. Water carries fish down a river at no cost. So this map starts from every basin with a record of introduced Nile tilapia and follows the water downstream. What it colors red is within reach and has no record yet. That is not a forecast. It leaves out fish that swim up, fish that people carry, and places where the fish already lives and nobody has written it down. It is a list of where to look first.",
      script: [
        { at: [29.5, -15.8, 5.4], say: "The Zambezi in southern Africa. The dots are Nile tilapia, a farm fish from far to the north. Dark and gray basins have it already. Red ones lie downstream of those, and have no record yet." },
        { at: [27.9, -15.8, 7], fold: true, say: "One way in: a fish farm at Mazabuka on the Kafue river. Fish got out, probably in 1987. By 1992 they lived along 75 km of the river, most of it below the farm." },
        { at: [28.3, -16.9, 6.6], say: "Lake Kariba had a tilapia of its own, found only in this part of the Zambezi. The newcomer grows faster and wins the fights. In 2007 the Kariba tilapia was listed as critically endangered." },
        { at: [33.9, -17, 6.6], say: "What next? Water runs one way. Lake Cahora Bassa has it already. Below the dam, from Tete toward the sea, this map has no record of Nile tilapia yet, though the water comes straight from where it lives." },
        { at: [31.5, -16.2, 5.2], fold: true, say: "This is no forecast. Fish also swim up, and people carry them. But whoever wants to find the next arrival early can start with the red basins." },
      ]},
    { id: "cons-spread", ask: "Who let the snakehead out?",
      bar: "The snakehead's way out of a pond",
      answer: "In one case we know: a man who had bought two for soup. That pond in Maryland was poisoned in 2002. But others had been let go elsewhere, and the snakehead now has dated records in 42 river basins of North America, against 12 in 2005.",
      turn: "Your turn: find a basin colored red, the newest. Is it next to an older one, or far from any?",
      photo: { occurrence: "6195241425", caption: "A northern snakehead, Channa argus, in Virginia, 2026 (iNaturalist observation)." },
      lede: "It began with a soup that was never cooked.",
      headline: "Two fish, one pond, and 42 rivers",
      reader: "In May 2002 a man fishing a pond behind the post office of Crofton, Maryland, caught a fish he did not know, took its picture and let it go. It was a northern snakehead, a hunter from the rivers of China, Korea and Russia that can breathe air. The police work that followed found its story: a man had bought two live ones in New York to make soup for his sister. She did not want it. He kept the fish in his aquarium until they grew too big, and then put them in the pond. By that summer there were young ones, more than a thousand. The state poisoned the pond and counted six adults. The newspapers wrote of a monster fish that walks from pond to pond; in truth it does not get far on land. Two years later, in May 2004, anglers began to catch snakeheads in the Potomac, some 45 km away. Their DNA was different from that of the Crofton fish, so somebody else had let those go. This time there was no pond to poison. They bred, followed the tidal river, moved up its streams after heavy rain, and were carried further by people. The colors of the map show the year of the first record in each basin. Two cautions go with them: a late year can mean a late search, and the purple basin near Philadelphia rests on one record dated 1880, almost certainly a wrong date. What snakeheads do to other fishes is less clear than was feared. In the Potomac bass and snakeheads live side by side; in the marshes of the Blackwater refuge catches of other fishes have fallen since they came.",
      script: [
        { at: [-76.68, 39.01, 12.6], metric: "none", ground: true, say: "Crofton, Maryland, May 2002. An angler at a pond behind the post office pulls out a fish that nobody knows. It is a snakehead, a hunter from East Asia that can breathe air." },
        { at: [-76.68, 39.01, 12.6], metric: "none", ground: true, say: "A man had bought two in New York for his sister's soup. She did not want them, so he let them go here. The state poisoned the pond: six adults, and more than a thousand young." },
        { at: [-77.08, 38.71, 11], ground: true, say: "Over? In May 2004 one is caught in Little Hunting Creek on the Potomac. By its DNA it is not from Crofton. Somebody else had let one go too, and this was no pond." },
        { at: [-78, 38.8, 5.8], fold: true, spread: [2000, 2025], ms: 18000, say: "The years pass. Each basin takes its color in the year of the first record there." },
        { at: [-78, 38.8, 5.8], say: "12 basins in North America by 2005, 42 now. Some lie along rivers, where the fish swam. Others are far from any: there it was carried. (The purple one rests on a wrong date.)" },
      ]},
  ] },
  { id: "hobby", question: "Aquarium hobbyist", blurb: "The home waters behind the fish room, and why fish stay in the tank.", stories: [
    { id: "club-lagoon", lede: "A dry stream in Mozambique, a year of satellite pictures, and the killifish whose whole life fits in between two dry seasons.",
      photo: { occurrence: "6184719314", media: 1, caption: "A turquoise killifish, Nothobranchius furzeri, from Gaza Province, Mozambique (iNaturalist observation)." },
      headline: "The fish that lives in a puddle and waits in the dust",
      image: "/stories-media/lagoon/20230319.jpg",
      script: [
        { say: "The turquoise killifish, Nothobranchius furzeri, lives in savanna pools of southern Mozambique and Zimbabwe. The basins are colored by the number of dry months a year." },
        { at: [33.2889, -22.594, 13.4], ground: true, fold: true, picture: "lagoon-20220930", say: "September 30, 2022, the end of the dry season. The pale band is the bed of a stream. The small dark hollow in the middle is a lagoon where the fish was caught in June 2005. It lies dry now, and killifish wait out such months as eggs in the clay." },
        { at: [33.2889, -22.594, 13.4], ground: true, picture: "lagoon-20230202", say: "February 2, 2023. The savanna has turned green, and a few clouds pass. But the bed is still dry, and the eggs are still waiting." },
        { at: [33.2889, -22.594, 13.4], ground: true, picture: "lagoon-20230319", say: "March 19, 2023: about 72 hectares of open water. When water floods the clay, the eggs hatch." },
        { at: [33.2889, -22.594, 13.4], ground: true, picture: "lagoon-20230403", say: "April 3, 2023. The flood draws back and leaves small lagoons beside the stream. The record says it was in one like this: “off channel lagoon”." },
        { at: [33.2889, -22.594, 13.4], ground: true, picture: "lagoon-20230528", say: "May 28, 2023. The stream is gone. A killifish can breed two weeks after hatching; most wild fish live only 3 to 10 weeks. When the water goes, only eggs in the clay are left." },
        { at: [33.2889, -22.594, 13.4], ground: true, picture: "lagoon-20231005", say: "October 5, 2023: bare red ground again. In between there was time for a whole generation. Aquarists keep these eggs in damp peat for months to copy this clay." },
      ]},
    { id: "club-annuals", ask: "Why do some fish eggs wait months in dry mud?",
      answer: "Because their pools dry out every year. The adults die, and the eggs wait in the mud until the next rains flood it. Damp peat stands in for that mud in a hobbyist's fish room.",
      turn: "Your turn: click a dot in the savanna, then its basin. How many months of rain does that pool get?",
      photo: { occurrence: "4904113609", caption: "Nothobranchius derhami, a killifish of seasonal pools, from Kisumu, Kenya, 2024 (iNaturalist observation)." },
      lede: "Annual killifishes of drying pools against stream killifishes of the rainforest, and why hobbyists keep some eggs in peat." ,
      headline: "Why some killifish eggs spend months in peat",
      script: [
        { say: "Nothobranchius, the annual killifishes, and Aphyosemion, killifishes of forest streams. The basins are colored by the number of dry months a year." },
        { only: ["Nothobranchius"], say: "Nothobranchius live where the colors are strong: savannas where pools fill in the rains and dry out." },
        // 2026-12-15: the seasons in East Africa, sub-basin by sub-basin (the colour scale then spans East Africa's months)
        { at: [36.5, -6, 4.8], only: ["Nothobranchius"], metric: "month_precip", month: 3, say: "East Africa in April, the long rains: rainfall month by month, sub-basin by sub-basin. The savanna pools fill and the eggs in their beds hatch." },
        { only: ["Nothobranchius"], metric: "month_precip", month: 7, say: "The same basins in August, the dry season: little or no rain for months. The pools dry out, the adults die, and only the eggs in the mud survive." },
        { only: ["Nothobranchius"], metric: "month_precip", month: 0, play: true, ms: 24000, say: "The whole year, January to December: the rains come and go, and the pools with them." },
        { at: [38.98, -7.86, 7], ground: true, only: ["Nothobranchius"], say: "The Rufiji lowlands of coastal Tanzania from above: a flood plain whose pools fill in the rains and dry out each year, home to several Nothobranchius." },
        { at: [22, -3, 3.4], fold: true, only: ["Aphyosemion"], say: "Aphyosemion live where the map is pale: rainforest streams that flow all year, so their eggs never have to survive drying." },
        { say: "The ecology behind the husbandry: hobbyists store Nothobranchius eggs for months in barely damp peat, standing in for that soil, while most Aphyosemion eggs are hatched in water." },
      ]},
    // 2026-12-25: annual killifishes on two continents (Furness and others 2015; pool dates from Villa Soriano, Uruguay)
    { id: "club-austro", ask: "Who else waits in the mud?",
      bar: "Two continents, one trick",
      answer: "Austrolebias, in the grasslands of southern South America. Like Africa's Nothobranchius they live fast in pools that dry out and leave their eggs in the mud. The two came to it separately, and by different clocks: rain rules one, summer heat the other.",
      turn: "Your turn: press Layers and step through the months for both. When would you wet the eggs?",
      photo: { occurrence: "6520005658", caption: "Austrolebias bellottii from Buenos Aires Province, Argentina, August 2026 (iNaturalist observation)." },
      lede: "Two groups of killifishes, an ocean apart, bury their eggs in drying pools. Only one of them wants a warm tank.",
      headline: "Austrolebias and Nothobranchius: the same life, invented twice",
      reader: "Nothobranchius in Africa and Austrolebias in South America live the same way. A pool fills, the eggs in its bed hatch, the fish grow and breed within weeks, the pool dries, the adults die, and the next generation waits as eggs in the mud. They are not close relatives, and studies of the killifish family tree find that eggs able to wait like this arose separately in Africa and in South America. The clocks differ. In East Africa rain decides: pools fill in the rainy season and dry when it ends. In Uruguay and southern Brazil rain can fall in any month, and heat decides: pools fill in autumn, around April, and dry in late spring, around November. So Austrolebias swim through the southern winter. In pools studied in western Uruguay the water fell below 10 °C, and warmed again to 20 °C and more in spring. That is why people who keep them do not give them a tropical tank. A species can depend on a few pools, on land that is wanted for fields and pasture, and some are listed as threatened. Wild ones should stay in their pools.",
      script: [
        { at: [-8, -14, 2.2], say: "Two groups of killifishes that leave their eggs in drying mud: Austrolebias in South America, Nothobranchius in Africa. An ocean apart, and not close relatives: they came to this life separately." },
        { at: [37, -8, 4.4], only: ["Nothobranchius"], metric: "month_precip", month: 0, play: true, ms: 14000, say: "Africa's clock is rain. Watch a year in the southeast: the pools fill when the rains come and dry out when they end." },
        { at: [-55, -31.5, 5], only: ["Austrolebias"], metric: "month_precip", month: 0, play: true, ms: 14000, say: "Now the same year in Uruguay and southern Brazil. There is no dry season to wait for: rain can fall in any month. So what dries these pools?" },
        { at: [-55, -31.5, 5], only: ["Austrolebias"], metric: "month_air_temp", month: 0, say: "Heat. This is January, high summer. The sun takes the water faster than rain brings it. The pools are dry, and the eggs wait in the mud." },
        { at: [-55, -31.5, 5], only: ["Austrolebias"], metric: "month_air_temp", month: 6, say: "July, winter. The pools filled around April, and the fish are swimming. In western Uruguay their water was measured below 10 °C. By November the pools dry again." },
        { at: [-8, -14, 2.2], metric: "none", say: "One trick, two clocks. For a fish room it means two rooms: warm for Nothobranchius, cool for Austrolebias. A tropical tank is no home for a fish that swims through winter." },
      ] },
    // 2026-12-25: Terzibasi and others 2008, PLoS ONE (code, trip of March 2004, lifespans in the laboratory); sites and dates: SAIAB, on GBIF
    { id: "hobby-codes", ask: "What does the code on a killifish bag mean?",
      bar: "Reading MZM 04/10",
      answer: "Country, year, stop. MZM 04/10 is Mozambique, 2004, the tenth place of that trip. It is the fish's address. Without it nobody can say again which water the line came from.",
      turn: "Your turn: do you have a bag or a label with a code? Open Tools, then “What's behind the name on the bag?”, and type the name on it.",
      photo: { occurrence: "6185447915", caption: "A female turquoise killifish, Nothobranchius furzeri, in Mozambique, 2026 (iNaturalist observation)." },
      lede: "It looks like the number of a spare part. For a killifish it is the most valuable thing on the bag.",
      headline: "The address on the bag",
      reader: "Killifish people write strange things on bags: the name of a fish, and then something like MZM 04/10. It is an address. MZM stands for Mozambique, 04 for the year 2004, and 10 for the tenth place where that party stopped and put a net in the water. In March 2004 a party of collectors traveled in southern Mozambique, from the Limpopo north to the Save, and numbered its stops as it went. Fishes from that trip are now in a museum in South Africa, and their labels, on GBIF, still give the numbers with the dates, so the map can follow the trip. Why bother? Because two pools of one species need not hold the same fish. The turquoise killifish of the dry uplands has a few weeks of water in a year; further down, the rains are better. When fish from different stops were raised in a laboratory under the same conditions, those descended from a dry pool in Zimbabwe, caught around 1968, had half died by nine weeks. Those from stop 3, near the Limpopo, reached 23 weeks. This difference made the species famous in the study of aging, and it could be seen only because someone had kept the lines apart, and the code with them. So copy the code onto every bag, and do not cross two codes, even if the fish look alike. Not all codes are built this way. Some start with the collectors' initials, some with a village. If you cannot read one, ask whoever sold you the fish.",
      route: { stops: [
        { at: [32.6, -23.983], mark: "3", label: "MZM-3, near Mabalane", date: "March 15, 2004" },
        { at: [32.698, -22.363], mark: "8", label: "MZM-8, on a floodplain", date: "March 17, 2004" },
        { at: [34.0, -21.33], mark: "12", label: "MZM-12, by the gate of the Zinave park", date: "March 30, 2004" },
        { at: [32.583, -21.5], mark: "14", label: "MZM-14, near Massangena", date: "March 31, 2004" },
        { at: [32.8, -21.9], mark: "16", label: "MZM-16, between Massangena and Machaila", date: "April 1, 2004" },
      ] },
      script: [
        { at: [32.9, -22.3, 6.4], metric: "none", bare: true, say: "A bag of killifish says “Nothobranchius furzeri MZM 04/10”. MZM is Mozambique. 04 is the year, 2004. And 10? Follow the numbers on the map." },
        { at: [32.65, -22.95, 7.2], metric: "none", bare: true, stops: [1, 2], say: "They are stops. In March 2004 a party of collectors went north from the Limpopo and gave each collecting place a number. Stop 3 was on March 15, stop 8 two days later." },
        { at: [33, -21.6, 7.4], metric: "none", bare: true, stops: [3, 4, 5], say: "Stops 12, 14 and 16, two weeks on. These fishes went to a museum, and their labels on GBIF still carry the numbers. A bag marked 04/10 comes from a stop between 8 and 12." },
        { at: [32.6, -22.6, 6.2], metric: "env_precip_mm", fold: true, only: ["Nothobranchius furzeri"], say: "Why keep the number? The colors show rain in a year: less inland, more toward the coast. The same species, the turquoise killifish, lives in pools that last longer or shorter." },
        { at: [32.4, -23.1, 6.6], metric: "env_precip_mm", only: ["Nothobranchius furzeri"], stops: [1], say: "In one laboratory, fish descended from a dry pool in Zimbabwe had half died by 9 weeks. Those from stop 3 reached 23 weeks. Same species, same tanks. Only the code told them apart." },
        { at: [32.9, -22.3, 6.4], metric: "none", only: ["Nothobranchius furzeri"], say: "So copy the code onto every bag, and never cross two codes, even if the fish look alike. A lost code cannot be found again by looking at the fish." },
      ] },
    // 2026-12-27: Popoola and van der Zee 2024 (Zootaxa 5501(4): 596-600: title, figure captions and the passages quoted with
    // them; the paper itself is behind a paywall): never imported again, first seen in nature on 3 and 4 February 2024, the
    // anal fins. ETYFish and FishBase: the shop in Amsterdam, the tankmate. March 1974 and "vermutlich": the types' label
    // (Tervuren, on GBIF). The stream is left out on purpose: small range, and wanted by collectors
    { id: "hobby-address", ask: "Which aquarium fish had no river for fifty years?",
      bar: "A fish without an address",
      answer: "Fundulopanchax spoorenbergi. An aquarist found it in a shop in Amsterdam in 1974, and nobody could say where it was caught. Aquarists kept it going until a Nigerian zoologist found it in the wild in February 2024.",
      go: { href: "/bag", label: "What's behind the name on your bag?" },
      turn: "Your turn: click a dot of the tankmate, Fundulopanchax ndianus. Who caught it, and how exactly do they say where?",
      photo: { occurrence: "", caption: "A male Fundulopanchax spoorenbergi in an aquarium in Stockholm, 2022.",
        own: { src: "/stories-media/spoorenbergi/male-2022.jpg", width: 560, height: 420, alt: "A slender killifish against a dark background, pale with red bars and bright yellow tips on its dark tail",
          creator: "Tommy Kronkvist", licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
          source: "https://commons.wikimedia.org/wiki/File:Fundulopanchax_spoorenbergi,_pair.jpg", via: "Wikimedia Commons, cropped" } },
      lede: "It had a name, a place in museums and a following among aquarists. The one thing nobody knew was where it lived.",
      headline: "Fifty years without an address",
      reader: "In March 1974 the Dutch aquarist Frank Spoorenberg found a killifish in an Amsterdam aquarium shop that nobody could name. It had been imported with another killifish, Fundulopanchax ndianus. Two years later Heinz Otto Berkenkamp described it as a new species and named it after Spoorenberg: Aphyosemion spoorenbergi, today Fundulopanchax spoorenbergi. A description needs a place, and here there was none. The label of the type specimens, now in the museum in Tervuren, says in German: border area of East Nigeria and West Cameroon, presumably from the area between Calabar and Mamfe. That was a guess, and the tankmate was the clue, because Fundulopanchax ndianus lives in that border country. The trade never imported the fish again, and no biologist found it in nature. But aquarists kept breeding it. In 2019 the Red List had to call it Data Deficient. Then, on February 3 and 4, 2024, Michael Olaoluwa Popoola, a zoologist at Obafemi Awolowo University in Nigeria, found it in a stream in the lower Cross River basin. Popoola and Jouke van der Zee, who works with the museum in Tervuren, published the find that September. Their title is careful: Discovering the likely type locality. Likely, because nobody can prove where the fish of 1974 were caught. The males from the stream also have another pattern on the anal fin than most of the aquarium fish; the authors think that this simply varies within the species. The lesson for a fish room is short: write the place on the bag, and keep it there. There is one for maps, too. It took fifty years to find the likely home of this fish, and the world's shared map still cannot show it: GBIF holds 13 records, and none of them has a position. A find becomes part of that map only when someone shares the record. Sharing does not mean giving the stream away. A record rounded to the river basin is open, and still safe for a rare fish that collectors want. That is why you see the basin here, and not the stream.",
      route: { loose: true, stops: [
        { at: [4.9, 52.37], label: "Amsterdam: found in a shop", date: "March 1974" },
        { at: [8.32, 4.95], label: "Calabar, Nigeria" },
        { at: [9.31, 5.75], label: "Mamfe, Cameroon" },
      ] },
      script: [
        { at: [4.9, 52.37, 6.5], metric: "none", bare: true, stops: [1], say: "Amsterdam, March 1974. In an aquarium shop Frank Spoorenberg finds a killifish that nobody can name. And nobody can say where it was caught." },
        { at: [8, 40, 2.1], metric: "none", bare: true, stops: [1, 2], say: "Its one clue is a tankmate, Fundulopanchax ndianus, from West Africa. In 1976 Heinz Otto Berkenkamp names the new fish after Spoorenberg. Now it has a name, but still no river." },
        { at: [8.7, 5.6, 7.2], metric: "none", only: ["Fundulopanchax ndianus"], say: "These dots are the tankmate. It lives here, in the southeast of Nigeria near the border with Cameroon. So perhaps the new fish came from here too." },
        { at: [8.8, 5.6, 7.4], metric: "none", bare: true, stops: [2, 3], say: "The label in the museum guesses: “presumably from the area between Calabar and Mamfe”. On the map: from 2 to 3, some 140 km, with many streams in between." },
        { at: [8.8, 5.6, 7.4], metric: "none", bare: true, stops: [2, 3], say: "That is why it has no dot here. GBIF lists 13 records of it, and not one has a position. The trade never brings it in again. For fifty years it is seen only in aquariums." },
        { at: [8.7, 6.2, 6.8], metric: "none", bare: true, shade: "crossBasin", say: "February 2024. Michael Olaoluwa Popoola, a zoologist in Nigeria, finds it in a stream in the lower part of the Cross River's basin. It is the first time a biologist sees it in nature." },
        { at: [8.7, 6.2, 6.8], metric: "none", bare: true, shade: "crossBasin", say: "Popoola and Jouke van der Zee call this the “likely” home of the fish of 1974. We show the basin and not the stream, to protect a rare fish. One line on a bag would have saved fifty years." },
      ] },
    // 2026-12-27: Kowasupat and others 2012 (Zootaxa 3522: 49-60; its text is on GBIF, dataset 521b84d5): sites, salinity,
    // palm bracts, "some quite heavily polluted". Animals 2025, 15(19): 2820: 81 fish, 10 populations, built-up land 46.19 to
    // 56.61% (2013 to 2023), Samut Prakan. Labels: the 37 lots of the type series on GBIF, counted 2026-12-27 (8 name a factory,
    // 11 a temple). No temple or firm is named on purpose: wild fish are collected to order. "Hobbyists for ten years": the breeder in the paper
    { id: "hobby-mahachai", ask: "Which wild fighting fish hides behind factories?",
      bar: "The fighting fish behind the factory",
      answer: "Betta mahachaiensis. It lives in brackish palm swamps where Bangkok meets the sea, and nearly all its known places are in one province. Breeders knew it for years, but it got its scientific name only in 2012, from a fish caught behind a food factory.",
      go: { href: "/stories#hobby-bettas", label: "Meet the other wild bettas" },
      turn: "Your turn: click a dot from 2011 and read where the fish was caught. Is it a swamp, a temple or a factory?",
      photo: { occurrence: "6451927782", whole: true, caption: "A male Betta mahachaiensis from Samut Sakhon, 2026 (iNaturalist observation)." },
      lede: "You would look for a wild fighting fish in a quiet rice field. This one lives between factories, temples and housing estates, in water that is partly sea.",
      headline: "The fighting fish behind the factory",
      reader: "Drive southwest out of Bangkok and the city hardly stops. Factories, housing estates and shrimp ponds follow each other to the Gulf of Thailand. In the ditches between them grows the nipa palm, whose trunk lies hidden in the mud, so that the leaves seem to rise straight from the water. At the foot of its leaves small pockets hold water, and in them a dark fish with shining green scales builds its nest of bubbles, courts and raises its young. The water is brackish, up to nearly a third as salty as the sea. Thai breeders had long known the fish as the wild fighter of Maha Chai, and one of them had bred it for more than ten years. But was it a species, or a cross made by people? Between 2007 and 2012 Chanon Kowasupat, Bhinyo Panijpan and their colleagues in Bangkok searched for it and compared its genes. About one letter in ten of a gene used to tell species apart was different from Betta splendens, the ancestor of the shop betta. In 2012 they named it Betta mahachaiensis. They had found it at 30 places: 28 in the province of Samut Sakhon and two just across the border in Bangkok. The labels of the fish they kept, now on GBIF, read like a walk through a suburb. Of 37 labels, eight name a factory, eleven a temple and two a housing estate. The fish that carries the name for all others, the holotype, was caught behind a food factory. The authors wrote that some of the water was heavily polluted, and that the species was a likely candidate for extinction. In 2025 another team looked at the genes of 81 fish from ten places, one of them east of the city in Samut Prakan. The groups are cut off from each other, and their models expect a severe loss of variety within 13 to 38 years. In the ten years to 2023, built-up land in the three provinces grew from 46 to 57 percent. The Red List of the IUCN has not judged the species yet. A word on the numbers: GBIF has 235 records, but 79 samples of DNA are in there twice, because two databases hold them. Two of the samples are placed 570 km further south, at Nakhon Si Thammarat, and we do not know why. If you keep this fish, buy it tank-bred, and do not cross it with a shop betta.",
      script: [
        { at: [100.45, 13.72, 8.8], ground: true, bare: true, say: "Bangkok from above: more than ten million people, and gray roofs down to the Gulf of Thailand. Would you look for a wild fighting fish here?" },
        { at: [100.33, 13.62, 9.2], ground: true, say: "Here it is: Betta mahachaiensis. Nearly all its dots lie in one province, Samut Sakhon, which begins where Bangkok ends. No wild place outside Thailand is known." },
        { at: [100.33, 13.62, 9.2], ground: true, say: "It lives in swamps of nipa palm, in water up to nearly a third as salty as the sea. At the foot of the palm's leaves are small pockets of water. There the male builds his nest of bubbles." },
        { at: [100.26, 13.6, 10.2], ground: true, say: "Read the labels of the 37 lots of fish behind the name: eight say a factory, eleven a temple, two a housing estate. The one fish that stands for the species was caught behind a food factory." },
        { at: [100.26, 13.6, 10.2], ground: true, say: "That was in 2011, and the name came in 2012. Breeders had kept the fish for years. Genes settled it: this was no cross made by people but a species of its own." },
        { at: [100.4, 13.65, 9.2], ground: true, say: "In the ten years to 2023, built-up land in these provinces grew from 46 to 57 percent. The groups of fish are cut off from each other, and a study of 2025 expects them to lose much of their variety within 13 to 38 years." },
        { at: [100.33, 13.62, 9.2], ground: true, say: "GBIF lists 235 records, but counts 79 DNA samples twice. Why do some dots lie in the sea? Those are sightings since 2022. iNaturalist blurs their places on purpose, to protect the fish, and we leave them blurred." },
      ] },
    // 2026-12-27: Lin 1932; ETYFish (Tan Kam Fei). Paratypes USNM 94886, March 1932 (GBIF 1321266425). Not recorded 1980 to 2001: Seriously
    // Fish, USGS. Extinct in the wild 1998, Conghua 2003, 80,000 (2023) and the 2,000 of 16 May 2025: New Express (xkb.com.cn) and
    // Tencent News. Species of 2022: Li and others; Jin and others (two of their six are synonyms, so six new ones). Fish near
    // Baiyun from hatcheries: the 2017 study cited with Chan and Chen 2009. Dots with a place on 2026-12-27, without
    // FishBase's copy and two country midpoints: 32 abroad, 17 in China. Stops are county or district towns on purpose, no creeks
    { id: "hobby-whitecloud", ask: "Which aquarium fish lost its mountain and won the world?",
      bar: "The fish that lost its mountain",
      answer: "The White Cloud Mountain minnow, Tanichthys albonubes. It was named in 1932 from a mountain in Guangzhou, vanished there, and was thought extinct in the wild. Meanwhile aquarium fish that people let go settled in creeks from Australia to Réunion.",
      go: { href: "/stories#cons-introduced", label: "More fishes far from home" },
      turn: "Your turn: zoom out, find a dot far from China and click it. Who saw the fish there, and in which year?",
      photo: { occurrence: "5830495375", whole: true, caption: "Tanichthys albonubes in Baiyun, the district of White Cloud Mountain, 2021 (iNaturalist observation)." },
      lede: "It swims in aquariums all over the world, and in a few creeks near Sydney. From the mountain that gave it its name, it was gone.",
      headline: "The fish that lost its mountain",
      reader: "Baiyun means white cloud. It is the name of a mountain on the northern edge of Guangzhou, and in its streams a scout named Tan Kam Fei found a small bright fish. In 1932 the ichthyologist Lin Shu-yen named it Tanichthys albonubes: Tan's fish, of the white cloud. Two of the fish Lin had before him, caught in March 1932, are in the Smithsonian and on GBIF today. A few years later the species was in aquariums abroad. It is hardy, cheerful and easy to breed, and it needs no heater. At home things went the other way. The city grew around the mountain, and after 1980 nobody could find the fish in nature. China's Red Data Book of 1998 called it extinct in the wild. Then, in 2003, a researcher from Guangzhou found it alive in a mountain stream in Conghua, in the north of the city's territory. A reserve was made for it, with more than 80,000 of them by 2023. More places turned up along the coast, in Guangxi and on the island of Hainan. And here the story takes a turn. When scientists compared these fish, they were not all the same. In 2022 two teams split the old species, and six new names remain, each known from very few streams. One familiar aquarium fish had been hiding six relatives, and the old name now covers fewer wild places than before. Meanwhile the fish had traveled. On GBIF 32 dots lie abroad and only 17 in China: in eastern Australia, on Hawaii, Réunion and Okinawa, in Brazil and in Canada. Lists of introduced species add Colombia, Mexico, the Philippines and Madagascar. In Pearl Beach, north of Sydney, it was collected in 2002 and seen again in 2026. Not every record is a wild fish in its place. The dot in the middle of Australia only says “Australia”. Two from South Africa died in a shop, and 55 labeled “aquarium raised” carry the year 1860, long before the species had a name. In May 2025 about 2,000 fish bred from the Conghua stock were set free in a restored stream on White Cloud Mountain. Fish from the hatcheries had been let go near there before. That is not a job for fish from a shop: they are inbred, and they could carry their weak genes, or the genes of the wrong species, into the last wild streams.",
      route: { loose: true, stops: [
        { at: [113.295, 23.19], label: "White Cloud Mountain", date: "1932" },
        { at: [113.587, 23.545], label: "Conghua", date: "2003" },
        { at: [151.3, -33.54], label: "Pearl Beach", date: "2002 to 2026" },
        { at: [114.06, 22.55], label: "Shenzhen" },
        { at: [114.72, 22.98], label: "Huidong" },
        { at: [115.65, 23.3], label: "Luhe" },
        { at: [110.08, 23.4], label: "Guiping" },
        { at: [107.97, 21.55], label: "Dongxing" },
        { at: [110.47, 19.25], label: "Qionghai, Hainan" },
      ] },
      script: [
        { at: [113.32, 23.2, 9.6], ground: true, bare: true, stops: [1], say: "White Cloud Mountain, at the edge of Guangzhou. Even the satellite picture has a white cloud on it. In a stream here a scout named Tan found a little fish. In 1932 it became Tanichthys albonubes, “Tan's fish of the white cloud”." },
        { at: [113.32, 23.2, 9.6], ground: true, bare: true, stops: [1], say: "It was soon in aquariums around the world. But the city closed in on the mountain. After 1980 nobody could find the fish in nature, and in 1998 China listed it as extinct in the wild." },
        { at: [113.45, 23.5, 8.6], ground: true, bare: true, stops: [1, 2], say: "Then, in 2003, it was found alive in Conghua, 50 km to the northeast. A reserve was made for it. In 2023 more than 80,000 lived there." },
        { at: [175, 12, 1.4], only: ["Tanichthys albonubes"], stops: [1, 3], say: "Meanwhile people had let aquarium fish go. GBIF now has about twice as many dots abroad as in China: in Australia, Brazil and Canada, on Hawaii, Réunion and Okinawa." },
        { at: [151.2, -33.4, 7.6], only: ["Tanichthys albonubes"], stops: [3], say: "Pearl Beach, north of Sydney: collected in 2002, seen again in 2026. The fish that could not stay on its own mountain has held out here for more than twenty years." },
        { at: [111.8, 22, 5.6], bare: true, stops: [1, 4, 5, 6, 7, 8, 9], say: "At home came a surprise. More places had been found, but in 2022 many of the fish there turned out to belong to six other species, each known from very few streams. We name the county, not the stream." },
        { at: [113.32, 23.2, 9.6], ground: true, bare: true, stops: [1], say: "In May 2025 about 2,000 fish, bred from the Conghua stock, went back to the mountain. Leave that to those who know the stock: a shop fish let go here could spoil the last wild ones." },
      ] },
    // 2026-12-25: Koblmueller and others 2007; University of Bern 2023 (12 times)
    { id: "hobby-shells", ask: "Who lives in an empty snail shell?",
      bar: "The shell-dwellers of Lake Tanganyika",
      answer: "Several cichlids of Lake Tanganyika. They hide, court and raise their young in the empty shells of a large snail. The smallest is about 3.5 cm long, and in one species only the female fits inside.",
      turn: "Your turn: click a name in the key to show one species alone. Does it live all around the lake?",
      photo: { occurrence: "2580270123", caption: "Lamprologus callipterus in Lake Tanganyika, 2018 (iNaturalist observation)." },
      lede: "On the sandy floor of an African lake lie beds of empty snail shells. Look closer: they are inhabited.",
      headline: "A house made by a snail",
      reader: "On sandy floors in Lake Tanganyika the shells of a big snail, Neothauma, pile up in beds after the snails die. For small fishes this is a town of ready-made houses. Several cichlids have taken to living there, and studies of their DNA suggest that breeding in shells arose more than once. Neolamprologus multifasciatus, about 3.5 cm long, is among the smallest cichlids in the world; it digs shells free of the sand and lives in colonies. In Lamprologus callipterus the sexes solve the size problem in opposite ways. The male has to be big, because he carries shells in his mouth to build a nest of them. The female has to be small, because she lays her eggs inside. He is about 12 times as heavy as she is. A second kind of male stays tiny and slips in past her. For keepers these are among the easiest cichlids to house: a small tank with sand, a heap of snail shells, and hard, alkaline water of 24 to 27 °C. The records on this map are few, and most were made where scientists and divers go.",
      script: [
        { at: [29.9, -5.5, 5.7], say: "Lake Tanganyika, more than 600 km long. These dots are four small cichlids with one habit: they breed in the empty shells of a large snail." },
        { at: [30.9, -8.6, 8.6], only: ["Neolamprologus multifasciatus"], say: "The southern end. Neolamprologus multifasciatus, about 3.5 cm long, one of the smallest cichlids in the world. It digs shells out of the sand and lives among them in colonies." },
        { at: [29.9, -5.5, 5.7], only: ["Lamprologus callipterus"], say: "Lamprologus callipterus lives all around the lake. The male carries shells in his mouth to build a nest. The female lays her eggs inside one. So he must be big and she small: he is 12 times as heavy." },
        { at: [31.1, -8.7, 9.6], ground: true, say: "The shore in the south, in Zambia. The shell beds are out of sight, under the water beside it. Clear lakes like this one are where fish watching began to replace the net." },
        { at: [29.9, -5.5, 5.7], say: "For a fish room: sand, a heap of snail shells, and hard, alkaline water at 24 to 27 °C. A small tank will do. The fish will rearrange it by themselves." },
      ] },
    // 2026-12-25: threatened fishes; no single record opened. Dates from the project's partners (Chester Zoo, AFP January 2022)
    { id: "hobby-tequila", ask: "How did an aquarium fish find its way home?",
      bar: "The fishes of Teuchitlán",
      answer: "People kept it alive. The tequila splitfin vanished from its only river in the 1990s, but lived on in tanks. Fish bred from a few pairs were released there in 2017, and they stayed.",
      turn: "Your turn: click a name in the key. Which of the three has records far from Teuchitlán, and who put it there?",
      photo: { occurrence: "6952510446", caption: "A tequila splitfin, Zoogoneticus tequila, in Jalisco, Mexico, 2026 (iNaturalist observation)." },
      lede: "One spring-fed river below a volcano had three little fishes that hobbyists loved. Two were lost from it. One has come back.",
      headline: "The tequila fish goes home",
      reader: "Goodeids are small fishes of the Mexican highlands that bear live young, and some have a range so small that one bad decade can end them. At Teuchitlán in Jalisco, near the Tequila volcano, springs feed a short river that was home to several. The butterfly splitfin, Ameca splendens, is still found there. The golden skiffia, Skiffia francesae, is extinct in the wild. The tequila splitfin, Zoogoneticus tequila, was gone from the river in the 1990s, pushed out by dirty water and introduced fishes; later fewer than 50 adults were found in one small spring pool. But hobbyists and zoos had kept both alive. In 1998 the university in Morelia received a few pairs from Europe. In 2012 forty pairs went into a pond, to learn again about predators, parasites and seasons, and in about two years they had become some 10,000. Marked fish were released into the river in late 2017. After six months their number had grown by more than half, and at the end of 2021 the return was announced as a success. The golden skiffia is next. There is a lesson for a fish room in this. Know where your line comes from, write it down, and never release fish yourself: a return is years of work with the people who live by the river.",
      script: [
        { at: [-103.2, 20.4, 7], say: "The highlands of western Mexico. Three small goodeids, fishes that bear live young: the tequila splitfin, the butterfly splitfin and the golden skiffia." },
        { at: [-103.85, 20.74, 7], ground: true, say: "This was home to all three: the springs and the short river at Teuchitlán, west of Guadalajara. Fishes like these can have a whole world of a few kilometers." },
        { at: [-103.85, 20.74, 7], metric: "none", years: [1900, 1995], say: "Dated records up to 1995, and a few without a year. Then two of the three were lost from the river. The water had grown dirty, and people had brought in other fishes." },
        { at: [-101.4, 19.8, 7], metric: "none", say: "But they lived on in the tanks of hobbyists and zoos. A few pairs came back to a university in Morelia in 1998. In 2012 forty pairs went into a pond there. Two years later there were about 10,000." },
        { at: [-103.85, 20.74, 7], metric: "none", years: [2012, 2026], say: "Late 2017: marked tequila splitfins went back into the river at Teuchitlán. In six months their number grew by more than half. The golden skiffia is meant to follow." },
      ] },
    // 2026-12-25: bluefin killifish: US Fish and Wildlife Service, risk screening (upper 40s to high 80s F); rainbow shiner:
    // Practical Fishkeeping (to 10 C); winter for northern fishes: Conservation Fisheries, aquarist questions
    { id: "hobby-natives", ask: "Which North American fish suits your tank?",
      bar: "Native fishes for the aquarium",
      answer: "One whose winter you can copy. Fishes from Florida do well in a tank at room temperature. Darters and shiners from further north need cool water, and most need a real winter before they will breed.",
      turn: "Your turn: zoom in on your own state. Which of these fishes lives nearest to you, and how cold is its January?",
      photo: { occurrence: "5938597740", caption: "A male rainbow darter, Etheostoma caeruleum, in spring colors, 2026 (iNaturalist observation)." },
      lede: "Some of the most colorful aquarium fishes in the world never crossed an ocean. They live in a creek down the road.",
      headline: "Tropical colors from the creek next door",
      reader: "Most aquarium fishes come from the tropics, and most tanks have a heater. The rivers of North America hold fishes just as bright, and they put a different question to the keeper: not how warm, but how cold, and for how long. In Florida the answer is easy. The flagfish, Jordanella floridae, striped like a flag, grazes algae, and its male guards the eggs. The bluefin killifish, Lucania goodei, lives in weedy springs and ditches and has been found in water from about 9 to 30 °C. The least killifish, Heterandria formosa, is not a killifish but a livebearer, one of the smallest in the world. All three live well without a heater in a normal room. Further north it gets harder. The rainbow shiner of Alabama and Georgia turns pink and violet in early summer, and keepers have it in water down to 10 °C. The rainbow darter lives among stones in fast, clean, cold streams from the Great Lakes to northern Alabama. Give such fishes the same warm water all year and they may live, but they will hardly breed: a cold spell with short days is their signal. Two rules come before all this. Ask your state's wildlife agency first, because what you may catch, keep or carry differs from state to state, and many of the rarest fishes are protected. And never let one go in another water. The bluefin killifish already lives in Texas and California, where it does not belong. Buying from a breeder is often the simplest way to begin.",
      script: [
        { at: [-86, 34.5, 4.2], metric: "month_air_temp", month: 0, say: "A tropical fish needs a heater. A fish from this map needs something else: the right winter. The colors show how cold the air is in January." },
        { at: [-82.4, 28.3, 6], metric: "month_air_temp", month: 0, only: ["Jordanella floridae"], say: "Start in Florida, where winter is mild. The flagfish, striped like a flag, grazes algae, and the male guards the eggs. A tank in a normal room, without a heater, suits it." },
        { at: [-83.4, 29.6, 5.7], metric: "month_air_temp", month: 0, only: ["Lucania goodei", "Heterandria formosa"], say: "Two more for a small tank. The bluefin killifish stands water from about 9 to 30 °C. The least killifish is really a livebearer, one of the smallest in the world." },
        { at: [-86.2, 34, 6.2], metric: "month_air_temp", month: 0, bare: true, shade: "shiner", say: "Up the hills into Alabama and Georgia: the rainbow shiner. It lives in cool streams, and in early summer it turns pink and violet. Keepers have it in water down to 10 °C." },
        { at: [-85, 39.8, 4.7], metric: "month_air_temp", month: 0, bare: true, shade: "darter", say: "Further north, the rainbow darter. It lives among stones in fast, clean, cold streams. For fishes like this, months of cold water and short days are the signal to breed. That is hard to give at home." },
        { at: [-100, 32.5, 4.1], metric: "month_air_temp", month: 0, only: ["Lucania goodei"], say: "Two rules. Ask your state what you may catch and keep: it differs, and many fishes are protected. And never let one go. These bluefin killifish in Texas and California were brought by people." },
      ] },
    // 2026-12-25: domestication and 28 of 37 ornamentals: Kwon and others 2022; coccina group: Ding and others 2025; groups and
    // sizes: Seriously Fish. Wild places are rounded to 0.1 degree and nothing is opened: collectors have emptied sites
    { id: "hobby-bettas", ask: "Which bettas never made it to the shop?",
      bar: "Wild bettas of Southeast Asia",
      answer: "Nearly all of them. The shop betta was bred from one species, Betta splendens. More than 70 have been named: some red and 3 cm long in sour swamp water, some 11 cm long in hill streams, some with fathers that carry the eggs in their mouths.",
      turn: "Your turn: click names in the key to hide them. Which of these bettas live side by side, and which are alone on an island?",
      photo: { occurrence: "6952336436", caption: "A wine-red betta, Betta coccina, in Indonesia, 2026 (iNaturalist observation)." },
      lede: "Everybody knows one betta, with long fins, alone in a glass. It has more than 70 relatives, and they are nothing like it.",
      headline: "Seventy bettas, one in the shop",
      reader: "The betta in the shop is a made fish. People in and around Thailand have bred Betta splendens for some 400 years, by an estimate from its genes that could also be a thousand, first to fight and later to show. The long fins, the white, the marbled and the solid blue are their work. The wild fish is small, short-finned and mostly dark, with red and green that show when it is excited. Nor is the shop fish pure: when 37 ornamental fish had their genomes read, 28 carried pieces of other species, mainly Betta imbellis and Betta mahachaiensis. And beyond these near relatives lies a genus that few people ever see. Around ten small red species, Betta coccina and its kin, live in peat swamps, in water the color of tea and sometimes as sour as orange juice; they grow to 3 or 4 cm. In the streams of Borneo lives Betta unimaculata, long, strong and up to 11 cm, a fish that looks more like a snakehead than like its cousin in the glass. It builds no nest of bubbles. The male takes the eggs into his mouth and carries them until the young can swim, as many other bettas do. A keeper should know this before buying: one wants a covered, still, very acid tank, another a long one with moving water. Many have tiny ranges. Of 66 species with places on GBIF on December 25, 2026, 35 were listed as threatened, mostly as swamp forests are drained and cleared. Buy tank-bred fish, ask where the line comes from, and do not cross the species: a line without a name is lost to everyone.",
      script: [
        { at: [103, 14, 4.4], only: ["Betta splendens"], say: "The betta of the shops comes from here: Thailand and its neighbors. The wild Betta splendens is small, dark and short-finned. People have bred it for some 400 years. The long fins are their work." },
        { at: [100.5, 13.6, 7], only: ["Betta splendens", "Betta mahachaiensis"], say: "Around Bangkok it has a close relative with green-blue scales, Betta mahachaiensis. It can live in brackish ditches by the sea, and got its name only in 2012. Many shop bettas carry pieces of its genes." },
        { at: [107.5, 5, 4.2], bare: true, shade: "bettas", say: "Now all the others. More than 70 species have been named, on the mainland, on Sumatra, Java and Borneo, and on small islands between. Most never got a place in a shop. Meet two kinds." },
        { at: [107, 1.6, 5], bare: true, shade: "redBettas", say: "The red ones: Betta coccina and its kin, 3 to 4 cm long. They live in peat swamps, in water the color of tea, sometimes as sour as orange juice, and hide under dead leaves when it dries." },
        { at: [116, 3, 5.8], ground: true, only: ["Betta unimaculata"], say: "And the long ones: Betta unimaculata, up to 11 cm, in the forest streams of Borneo. No nest of bubbles here. The male carries the eggs in his mouth until the young can swim." },
        { at: [107.5, 5, 4.2], bare: true, shade: "bettas", say: "Of 66 species with places on GBIF, 35 are listed as threatened. Swamp forest is drained and cleared, and some live in a single swamp. If you keep them, buy tank-bred, and keep the species apart." },
      ] },
    { id: "club-wafrica", ask: "Which part of Africa is home to which killifish?",
      answer: "From west to east: Callopanchax and Scriptaphyosemion in Upper Guinea, Fundulopanchax around the Gulf of Guinea, Aphyosemion in the rainforest to the Congo, Nothobranchius in the eastern savannas, Pachypanchax on Madagascar and the Seychelles. Only Epiplatys is at home from Senegal to the Congo basin.",
      turn: "Your turn: click a genus in the key to hide it, and see who is left in your corner of Africa.",
      photo: { occurrence: "1315054310", caption: "Fundulopanchax mirabilis from southwest Cameroon, 2015 (iNaturalist observation)." },
      lede: "Most of Africa's killifish genera keep to a region of their own, from the Upper Guinea forests to the savannas of the east." ,
      headline: "Africa's killifishes: every region its own genera",
      script: [
        { say: "Africa's killifishes. Each color is a genus, a group of close relatives. The darker the blue, the more rain in a year. Do they share the continent, or divide it?" },
        { at: [-11.5, 8.5, 5.3], only: ["Callopanchax", "Scriptaphyosemion"], say: "They divide it. In the far west, in the very wet forests of Guinea, Sierra Leone and Liberia, live Callopanchax and Scriptaphyosemion, and nowhere else." },
        { at: [9.5, 5.5, 5.3], only: ["Fundulopanchax"], say: "Further along the coast comes a dry gap, and behind it other fishes: Fundulopanchax, mostly in Nigeria and Cameroon. The blue gularis of the fish rooms is one of them." },
        { at: [12.5, 0, 5], only: ["Aphyosemion"], say: "Then the great rainforest, and Aphyosemion: more than a hundred species in small streams, from Cameroon to Gabon and the Congo. Often the next river has the next species." },
        { at: [9, 5, 3.9], only: ["Epiplatys"], say: "Epiplatys is the exception: one genus from Senegal to the Congo basin, in the same waters as several of the others." },
        // 2026-12-15: East Africa in sub-basins, coloured by dry months a year: the wet and dry seasons behind their pools
        { at: [35.5, -5, 4.6], only: ["Nothobranchius"], metric: "season_dry", say: "Nothobranchius, the annual killifishes, in East Africa's savannas. Now the color is dry months a year: where the rains stop for months, their pools dry out every year." },
        { at: [51, -12, 4], only: ["Pachypanchax"], say: "Pachypanchax, the one African genus of a family otherwise of Asia, lives off the mainland: on Madagascar and the Seychelles." },
        { at: [19, -4, 3.4], say: "All together: rainforest genera in the west, savanna genera in the east, and an island genus on its own." },
      ]},
    { id: "club-biotope", ask: "Who are the cardinal tetra's neighbors?",
      answer: "Within about 40 km of Barcelos the records hold pencilfishes, hatchetfishes and small tetras, the same size as a cardinal, and cichlids from dwarf Apistogramma to peacock basses that would eat it.",
      turn: "Your turn: click a ring for the fish recorded there, or another basin to compare its list.",
      photo: { occurrence: "4458474089", caption: "Cardinal tetras, Paracheirodon axelrodi, over leaf litter in Amazonas, Brazil, 2023 (iNaturalist observation)." },
      lede: "Everything recorded in one stretch of the Rio Negro: the starting point for a biotope aquarium." ,
      headline: "A biotope tank from the records: the Rio Negro at Barcelos",
      reader: "Barcelos, on the middle Rio Negro, is the heart of the Amazon's ornamental fish trade: cardinal tetras and discus are caught in the blackwater streams around it. For a biotope aquarium the question is which fishes actually live together in one stretch of river, and the records are the place to begin. The map opens on a basin beside Barcelos with every cichlid recorded there, tetras and their relatives as rings, and the basin's climate month by month. It is a starting list, not a stocking list: it names everything recorded, and some of it, such as the peacock basses, grows far too big for a home aquarium and eats the rest. The water matters as much as the names: the Rio Negro is a blackwater river, very soft and acid and stained brown by the forest's leaves. The list grows as new records reach GBIF. For a biotope from another river, open the full map and click its basin.",
      script: [
        { open: "basin", say: "Barcelos, on the middle Rio Negro: the heart of the Amazon's ornamental fish trade, where cardinal tetras and discus are caught. The panel lists the cichlids recorded in one basin beside the town; rings are tetras and their relatives." },
        { at: [-62.93, -0.98, 9.6], fold: true, say: "Neighbors of the cardinal tetra within about 40 km of the town: the brown and one-lined pencilfishes (Nannostomus eques, N. unifasciatus), the black-winged hatchetfish (Carnegiella marthae), and dwarf cichlids such as Apistogramma pertensis." },
        { open: "basin", say: "A starting list, not a stocking list. It names everything recorded here, peacock basses included (Cichla), which grow far too big for a home aquarium and eat smaller fish. Look up each one's adult size first." },
        { at: [-62.8, -1, 9.3], ground: true, fold: true, say: "The water matters as much as the names. The Rio Negro is a blackwater river, dark even from above: very soft and acid, and stained like tea by leaves from the forest it floods." },
        { say: "A biotope tank starts with fishes recorded in the same stretch of river, small enough to live in yours, and with their water. For your own river, open the full map and click its basin." },
      ]},
    { id: "cons-texas", ask: "Why are Florida fish living in Texas?",
      answer: "People brought them. The bluefin killifish was first found in Texas in 1998, in a wetland planted with water plants from a Florida nursery. The flagfish has records there since 2019.",
      turn: "Your turn: click a Texas dot. Who found the fish, and in what kind of water?",
      photo: { occurrence: "6130360660", caption: "A bluefin killifish, Lucania goodei, at home in Florida, 2026 (iNaturalist observation)." },
      lede: "Two Florida killifishes now living in Texas: introduced without crossing a border." ,
      headline: "How two Florida killifishes reached Texas",
      script: [
        { say: "The bluefin killifish and the flagfish, both native to Florida, with river basins colored by the year either was first recorded there." },
        { spread: [1860, 2025], ms: 22000, say: "The years pass, from the first records in 1860: Florida and the Southeast fill first, over a century. Then, from 1998, Texas." },
        { at: [-96.955, 28.665, 10], only: ["Lucania goodei"], open: "record", say: "Near Victoria, Texas: the bluefin killifish was first collected here in 1998, in a wetland planted with aquatic plants from a Florida nursery." },
        { at: [-95.64, 29.77, 9.3], fold: true, only: ["Lucania goodei"], say: "By 2006 it was in Buffalo Bayou on the west side of Houston, and GBIF now has records from as far inland as the Dallas area." },
        { at: [-97.17, 27.96, 9.8], only: ["Jordanella floridae"], say: "The flagfish has records since 2019 from roadside ditches and creeks around Port Bay near Rockport." },
        { at: [-89, 30, 4.9], say: "A fish does not have to cross a border to be introduced: moved a few states west, outside its native range, it is as much a non-native species as one from another continent." },
      ]},
    { id: "club-release", ask: "What decides where an aquarium fish survives in the wild?",
      answer: "Mostly winter. Where the January air averages 16 °C or more, tropical fish usually get through. Further north they depend on warm places, such as springs that stay near 22 °C.",
      turn: "Your turn: press Layers and step through the months. Which basins turn blue first?",
      photo: { occurrence: "5938475142", caption: "A suckermouth armored catfish (Loricariidae) living wild in Florida, 2026 (iNaturalist observation)." },
      lede: "Aquarium fishes living wild in Florida, against the winter temperatures that decide where they survive." ,
      headline: "Never release: where aquarium fish survive Florida's winters",
      reader: "Sailfin plecos in the canals around Miami, oscars and other cichlids in its ponds and ditches: South Florida is home to dozens of tropical fishes that escaped or were released from home aquariums and ornamental fish farms. What decides where they can live is winter. The map colors each river basin by its average January air temperature, split at 16 °C: warm colors where tropical fish can usually get through the winter, blues where a cold spell can kill them. Plecos are the dots; cichlids, gouramis, snakeheads and tetras are the rings. Play steps through the year: the warm band shrinks south in winter and spreads north in summer, and the records crowd into the mildest corner of the peninsula. The 16 °C line is a rough guide, not a hard limit: springs, canals and deep ponds stay warmer than the air on a cold night. Blue Spring, on the St. Johns River about 350 km north of Miami, shows how: its spring run stays near 22 °C (72 °F) all year, warm enough that hundreds of manatees shelter there in winter, and it has some of the most recorded sailfin plecos in central Florida. None of these groups is native to Florida, so every mark is an introduced fish. Never release aquarium fish or plants; a club or a shop can rehome them. (Florida's native catfishes and livebearers are left off this map.)",
      script: [
        { say: "Released plecos are the dots; cichlids, gouramis, snakeheads and tetras are the rings. Basins are colored by January air temperature, split at 16 °C." },
        { play: true, month: 0, ms: 14000, say: "Play steps through the year: the warm band shrinks south in winter and spreads north in summer. 16 °C is a rough guide to where tropical fish get through the winter, not a lethal limit." },
        { at: [-80.45, 25.75, 9], open: "record", say: "The canals around Miami: the mildest winters on the mainland, and some of the densest records of released tropical fish." },
        { at: [-81.34, 28.945, 10], open: "record", say: "Blue Spring on the St. Johns River, 350 km further north: the spring run stays near 22 °C all winter, a refuge for manatees and for sailfin plecos alike. Springs are why the 16 °C line is only a rough guide." },
        { at: [-83.3, 27.8, 6.2], fold: true, say: "None of these groups is native to Florida, so every dot is an introduced fish; many came from home aquariums and ornamental fish farms. Never release aquarium fish or plants." },
      ]},
  ] },
  { id: "ichthyology", question: "Ichthyologist", blurb: "Where species arise, and how well their rivers are known.", stories: [
    // 2026-12-25: the Casiquiare (Winemiller and others 2008; Willis and others on the same survey)
    { id: "ich-casiquiare", ask: "Which river flows into two rivers?",
      bar: "The river that joins the Orinoco and the Amazon",
      answer: "The Orinoco. Part of its water leaves by the Casiquiare and ends in the Amazon. Some fishes live on both sides. Others, like two red-bellied piranhas, keep to one, because the water changes on the way.",
      turn: "Your turn: click a name in the key to show one fish alone. Which side is it on?",
      photo: { occurrence: "6235173118", caption: "A piranha of the Orinoco, Pygocentrus cariba, from Casanare, Colombia, 2026 (iNaturalist observation)." },
      lede: "In southern Venezuela a natural channel joins South America's two great river systems. Not every fish uses it.",
      headline: "The Casiquiare: a door between the Orinoco and the Amazon",
      reader: "Rivers are supposed to join, not to part. In southern Venezuela the Orinoco parts: some of its water leaves through a natural channel, the Casiquiare, and runs to the Rio Negro and so to the Amazon. Alexander von Humboldt traveled it in 1800. For fishes it is a door between the two greatest river systems of northern South America, so one might expect the same fishes on both sides. Some are: the cardinal tetra has records in the Orinoco, along the Casiquiare and in the Rio Negro. Others are not. The red-bellied piranha of the Amazon, Pygocentrus nattereri, is replaced in the Orinoco by a close relative with a dark spot on its shoulder, Pygocentrus cariba. The two are easily confused, so some records from the other side may be mistaken names. A team that studied 452 fish species at 269 places looked to the water for the reason. The channel starts clear and ends black, stained and acid like the Rio Negro, and different fishes live along it. They called it a filter: a door that lets some fishes through and stops others. It is also a warning for a map like this one. Basins are drawn as if every drop of water had one way to the sea, so a basin map has to put the Casiquiare on one side.",
      script: [
        { at: [-64, 0.5, 4.2], only: ["Pygocentrus cariba", "Pygocentrus nattereri"], say: "Two red-bellied piranhas, close relatives. Pygocentrus cariba lives in the north, Pygocentrus nattereri in the south. Between them runs a line you cannot see yet." },
        { at: [-66.8, 7, 5], trace: "system", only: ["Pygocentrus cariba", "Pygocentrus nattereri"], say: "The Orinoco's land, home of Pygocentrus cariba. Dots of the other species in it may be mistaken names: the two look very much alike." },
        { at: [-61, -4.5, 4.3], trace: "system", only: ["Pygocentrus cariba", "Pygocentrus nattereri"], say: "The Amazon's land, home of Pygocentrus nattereri. Two river systems, two piranhas. It looks like a closed border. It is not." },
        { at: [-65.86, 3.12, 11.5], ground: true, say: "Here, in southern Venezuela, the Orinoco does what rivers hardly ever do: it splits. The thin arm that leaves to the south is the Casiquiare. Its water runs to the Rio Negro, and so to the Amazon." },
        { at: [-66.6, 2.6, 6.6], trace: "system", only: ["Paracheirodon axelrodi"], say: "The map must choose, and gives the Casiquiare to the Amazon, colored here. The cardinal tetra need not choose: it lives on both sides and along the channel. So why do the piranhas not cross?" },
        { at: [-66.6, 2.6, 6.6], say: "The water changes on the way, from clear to black and acid. A study of 452 fish species at 269 places called the Casiquiare a filter: it lets some fishes through and stops others." },
      ] },
    // 2026-12-25: Friedman and others 2013; Matschiner and others 2020; Storey and others 1995 (Madagascar and India, 88 million years)
    { id: "ich-gondwana", ask: "How did cichlids get to both Madagascar and India?",
      bar: "Cousins across an ocean",
      answer: "Nobody knows for certain. Either the land carried them apart when India left Madagascar, or their ancestors crossed the sea. Dates from fossils and DNA now make a crossing look more likely for the family as a whole.",
      turn: "Your turn: click a dot on the coast of India. Is the place a river, or a lagoon with salt in it?",
      photo: { occurrence: "6353254601", caption: "A pearlspot, Etroplus suratensis, in India, 2026 (iNaturalist observation)." },
      lede: "The closest relatives of India's cichlids do not live in Asia. They live in Madagascar, 4,000 km away over open ocean.",
      headline: "Cousins across an ocean",
      reader: "Asia has very few native cichlids, and most of those live in India and Sri Lanka. Their closest relatives are not in the rivers next door but in Madagascar: Paretroplus there and Etroplus in India belong to one branch of the family. How can fishes of fresh water have cousins across 4,000 km of ocean? There are two answers. The first is that the land did the traveling. Madagascar and India were one block until about 88 million years ago; when India broke away and drifted north, it took its fishes along. The second is that the fishes did. The pearlspot of India lives in brackish lagoons as well as in rivers, and an ancestor like it may have crossed a sea that was narrower then. The test is time. If the land carried them, the family must be older than the break. A study of fossils in 2013 put the origin of all cichlids at 57 to 65 million years ago, one of DNA in 2020 at about 87 million. Both are far too young for cichlids to have ridden the older break-up of Africa and South America, so their kind must have crossed salt water at least once. For Madagascar and India the dates come closer, and the argument goes on.",
      script: [
        { at: [62, 2, 3], say: "Two groups of cichlids, Paretroplus in Madagascar and Etroplus in India and Sri Lanka. They are each other's closest relatives, with 4,000 km of open ocean between them." },
        { at: [47.3, -17, 4.6], only: ["Paretroplus", "Ptychochromis"], say: "Madagascar. Besides Paretroplus it has a second old branch of the family, Ptychochromis, found nowhere else. Many of these fishes are threatened, and some live in a single river." },
        { at: [77.6, 11.5, 5], only: ["Etroplus"], say: "India and Sri Lanka. Many of the dots follow the coast: the pearlspot, Etroplus suratensis, lives in lagoons where the river meets the sea. Keep that in mind." },
        { at: [62, 2, 3], say: "Answer one: the land moved. Madagascar and India were one block until about 88 million years ago. When India broke away and drifted north, it could have taken its cichlids along." },
        { at: [62, 2, 3], say: "Answer two: the fish moved. Fossils and DNA put the start of the whole family between 57 and 97 million years ago. That is close to the break, or after it. And a fish of the lagoons can stand some salt." },
      ] },
    // 2026-12-25: Barluenga and others 2006 (Apoyo); Elmer and others 2010 (Apoyeque, about 100 years)
    { id: "ich-crater", ask: "Can one small lake make its own species?",
      bar: "Midas cichlids in the crater lakes",
      go: { href: "/lake?id=bl-0030", label: "See the crater of Lake Apoyo cut open" },
      answer: "Yes. In Lake Apoyo, a flooded volcano in Nicaragua, one kind of cichlid arrived, and in less than about 10,000 years it had given rise to a second one. Next door, a younger crater shows how such a story may begin.",
      turn: "Your turn: click a name in the key to show one species alone. In how many lakes do you find it?",
      photo: { occurrence: "6352784513", caption: "A Midas cichlid, Amphilophus citrinellus, in Nicaragua, 2026 (iNaturalist observation)." },
      lede: "Volcanoes in Nicaragua blew holes in the ground, rain filled them, and a cichlid got in. Then it became something new.",
      headline: "Species made in a crater",
      reader: "New species are thought to arise most easily when something, a mountain or a sea, keeps two populations apart. Can it also happen inside one small lake, where every fish can meet every other? Western Nicaragua is a good place to ask. Its volcanoes left at least eight crater lakes, round, deep and without a river to the outside. Midas cichlids from the great lakes, Nicaragua and Managua, got into them; how, nobody saw. In Lake Apoyo, the oldest, a study in 2006 found that all the Midas cichlids go back to a single arrival. From that one deep-bodied fish of the lake floor came a slender one that lives in open water, the arrow cichlid Amphilophus zaliosus, in less than about 10,000 years, and it lives nowhere else. More species have been named from the lake since. In Lake Xiloá, to the north, it seems to have happened again: another slender fish, Amphilophus sagittae. And in tiny Apoyeque, reached only about 100 years ago, the fish already come with thick lips or thin ones, which feed differently but are not yet separate species. Barombi Mbo in Cameroon, a crater lake about 2.3 km across, has 11 cichlids of its own; there, DNA suggests that fishes arrived more than once.",
      script: [
        { at: [-86, 12.0, 8], say: "Nicaragua. The Midas cichlid and its relatives live in the two great lakes, and in small round ones beside them. Those are the craters of volcanoes, filled with water." },
        { at: [-86.033, 11.92, 11.6], ground: true, say: "Lake Apoyo, a crater with no river to the outside. By their DNA, all the Midas cichlids in it go back to one arrival: a deep-bodied fish that feeds near the bottom." },
        { at: [-86.033, 11.92, 11.6], ground: true, only: ["Amphilophus zaliosus"], say: "And from it came this one, the arrow cichlid, slender and at home in open water. It took less than about 10,000 years, and it lives nowhere else." },
        { at: [-86.33, 12.23, 11.6], ground: true, say: "Two more craters near Managua. In Xiloá, the lower one, it seems to have happened again: a slender species of its own, Amphilophus sagittae." },
        { at: [-86.342, 12.247, 13], ground: true, say: "The upper one, Apoyeque, is reached only over a steep rim. The cichlids came about 100 years ago. Some have thick lips, some thin, and they feed differently. Not two species. Perhaps not yet." },
      ] },
    // 2027-01-01: Martin and others 2015 (Evolution 69: 1406; sizes, species, gene flow into all the lakes); Poelstra and others 2018
    // (Molecular Ecology; Ejagham's age, splits and catfish); Ramsar sheet 1643 (Barombi Mbo); IUCN categories as in lake_registry's pages
    { id: "ich-cameroon", ask: "How did a lake 700 meters wide get nine fishes of its own?",
      bar: "Three small lakes in Cameroon",
      answer: "River cichlids got in, and their descendants grew apart inside the lake. DNA adds a twist: now and then more fishes came in from the rivers, and their genes may have helped.",
      go: { href: "/lake?id=bl-0005", label: "See the crater of Barombi Mbo cut open" },
      turn: "Your turn: click a dot outside the lakes. Which cichlids live in the rivers around them?",
      photo: { occurrence: "1457588346", caption: "Pungu maclareni from Barombi Mbo, Cameroon, 2015 (iNaturalist observation). It lives in this one lake." },
      lede: "You can walk around each of these lakes in a morning. Together they hold more than twenty cichlids that live nowhere else.",
      headline: "Twenty-six cichlids in three small lakes",
      reader: "In the forest of western Cameroon lie three small round lakes. Bermin, in an old crater, is about 700 meters wide and has nine cichlids of its own, all of them Coptodon. Barombi Mbo, a larger crater near the town of Kumba, is 2.3 kilometers wide and up to 111 meters deep. Eleven cichlids live there and nowhere else, in five genera, and so does a catfish. Lake Ejagham, farther north, is not in a volcano; its hollow may have been made by a meteorite. It has Coptodon and Sarotherodon of its own. The lakes are bowls without bays or islands that could keep fishes apart. So for a long time they were the best example that one species can become several in one place, where all can meet. Then, in 2015, Christopher Martin and others compared the DNA of the fishes of all three lakes with that of the cichlids in the rivers around. In every lake, river fishes had added their genes again after the first arrival. The species may still have split inside the lakes, but the lakes were never quite closed. Ejagham shows how it may have gone. The lake is about 9,000 years old, and its Coptodon arrived when it was new. For some 8,000 years they seem to have stayed one species. About 2,500 years ago genes came in from a river fish, among them genes for smelling. About 1,200 years ago came the first split, and then another. Whether the new genes helped the fishes to choose their mates by smell is a good guess, not yet a proof. Compare Lake Apoyo in Nicaragua, on the other side of the Atlantic: another crater, other cichlids, and much the same result. A lake this small is also easily harmed. All of Barombi Mbo's own cichlids are listed as Critically Endangered, and in Ejagham a river catfish, brought in around the year 2000, now lives in large numbers.",
      route: { loose: true, stops: [
        { at: [9.6345, 5.159], label: "Lake Bermin" },
        { at: [9.4025, 4.662], label: "Barombi Mbo" },
        { at: [8.9865, 5.75], label: "Lake Ejagham" },
      ] },
      script: [
        { at: [9.3, 5.2, 7], stops: [1, 2, 3], say: "Western Cameroon. At the numbers are three lakes so small that you hardly see them at this scale. More than twenty cichlids live in them and nowhere else." },
        { at: [9.6345, 5.159, 13], bare: true, shade: "cameroonLakes", say: "Lake Bermin, in an old crater, is about 700 meters wide. Nine kinds of Coptodon live here, and only here. No bay, no island, nothing that could keep them apart." },
        { at: [9.4025, 4.662, 12.4], bare: true, shade: "cameroonLakes", say: "Barombi Mbo, a crater 2.3 km wide and up to 111 m deep. Eleven cichlids of its own, of five genera." },
        { at: [9.3, 5.2, 7], only: ["Coptodon", "Sarotherodon"], stops: [1, 2, 3], say: "Did they all come from one arrival? In 2015 their DNA was compared with that of the river cichlids around. In every lake, river fishes had added genes again later. The lakes were never quite closed." },
        { at: [8.9865, 5.75, 13], bare: true, shade: "cameroonLakes", say: "Lake Ejagham, about 9,000 years old. Its Coptodon came early and seem to have stayed one species for some 8,000 years. Then genes came in from a river fish, and the split into several began." },
        { at: [-86.033, 11.92, 11.6], ground: true, bare: true, say: "Another continent: Lake Apoyo in Nicaragua. Another crater, other cichlids, and again several species that live only here. Small lakes like these are where we can watch how species begin." },
      ] },
    { id: "club-riftlakes", ask: "Which lakes hold hundreds of fishes found nowhere else?",
      answer: "Lakes Tanganyika, Malawi and Victoria in East Africa. Most of their cichlids live in one lake and nowhere else, so a species lost there is lost everywhere.",
      turn: "Your turn: click a basin beside one of the lakes. How many cichlid species does its panel list?",
      photo: { occurrence: "5837821339", caption: "Tropheus moorii in Lake Tanganyika, Tanzania, 2025 (iNaturalist observation)." },
      lede: "Lakes Tanganyika, Malawi and Victoria: three flocks of cichlids found nowhere else, one of them hit hard by an introduced predator.",
      reader: "The African Great Lakes each hold their own flock of cichlids, most of them found in one lake and nowhere else. By one count Lake Tanganyika has at least 241 cichlid species, all but two endemic to its basin; Lake Malawi has the most, several hundred; Lake Victoria had hundreds before Nile perch, introduced in the 1950s, helped drive around 200 of them to extinction. Tropheus graze algae on Tanganyika's rocky shores, Maylandia are among the rock-dwelling mbuna of Lake Malawi, and most of Lake Victoria's species were described as Haplochromis.",
      headline: "Three lakes, three cichlid flocks",
      script: [
        { say: "The African Great Lakes, with basins colored by the number of cichlid species recorded. Most of each lake's cichlids live in that lake and nowhere else." },
        { at: [29.8, -6.3, 6.2], only: ["Tropheus"], say: "Lake Tanganyika: by one count at least 241 cichlid species, all but two found only in its basin. Tropheus graze algae on its rocky shores." },
        { at: [34.6, -12, 6.2], only: ["Maylandia"], say: "Lake Malawi has the most cichlids of the three, several hundred species. Maylandia are among the mbuna, the rock-dwelling cichlids of its shores." },
        { at: [34.38, -11.6, 6.8], only: ["Maylandia"], open: "basin", say: "One stretch of Lake Malawi with the land that drains into it: more than 250 cichlid species recorded, the most of any basin on this map." },
        { at: [33, -1.2, 6.2], fold: true, only: ["Haplochromis"], say: "Lake Victoria had hundreds of cichlid species, most described as Haplochromis. After Nile perch were introduced in the 1950s, around 200 of them were lost." },
        { at: [32, -5, 4.4], say: "Three lakes, three flocks. Most of these fishes live in one lake and nowhere else, so a species lost there is lost everywhere." },
      ] },
    // 2026-12-25: Yusuf and others 2024 (split about 24.5 million years ago, 36 live-bearing species in 16 genera in Mexico)
    { id: "ich-goodeids", ask: "Which fish feeds its young through ribbons?",
      bar: "Goodeids, one family in two worlds",
      answer: "The goodeids of Mexico. Their young grow inside the mother and take up food through ribbon-like threads. Their cousins, 2,000 km to the north in Nevada's desert springs, simply lay eggs.",
      turn: "Your turn: zoom in on the Mexican highlands. How many river basins have goodeids, and how many do they have to themselves?",
      photo: { occurrence: "6551237074", caption: "A White River springfish, Crenichthys baileyi, a goodeid of Nevada, 2026 (iNaturalist observation)." },
      lede: "One family, split in two for some 25 million years: half in the highlands of Mexico, half in the hot springs of Nevada.",
      headline: "One family, two ways to be born",
      reader: "The goodeids are a small family with a strange map. Some 40 kinds live in the highlands of central Mexico, most of them around the Lerma river and its lakes. A handful live in Nevada, in springs in the desert, with nothing in between. DNA puts the split between the two at about 25 million years ago, and since then they have gone different ways. The northern ones, the springfishes and poolfishes, lay eggs, as the ancestors of both must have done. The Mexican ones bear live young, and feed them before birth. From the embryo's belly grow ribbons called trophotaeniae, which take up food from the mother's fluid, much as a placenta does, though it is built from other parts. One Mexican species, the bulldog goodeid, seems to have lost its ribbons again. Both halves are in trouble for the same reason: they live in springs and small streams in dry country, where people need the water. In Nevada the Ash Meadows poolfish is extinct, and the Pahrump poolfish has lost its only native spring and lives in places where people have put it. In Mexico several kinds are nearly gone, and at least one is left only in captivity.",
      script: [
        { at: [-108, 31, 3.7], say: "The goodeids, a small family with a strange map. Many live in the highlands of Mexico, a few in Nevada, some 2,000 km apart. Nothing in between." },
        { at: [-102, 20.6, 6.5], say: "Mexico: some 40 kinds, most of them around the Lerma river and its lakes. They bear live young. Before birth the young take up food from the mother through ribbons that grow from their bellies." },
        { at: [-115.4, 37.9, 6.4], say: "Nevada: springfishes and poolfishes, in springs in the desert, some of them hot. Same family, but they lay eggs. The two halves parted about 25 million years ago." },
        { at: [-115.6, 36.3, 7], only: ["Empetrichthys"], say: "Life in one spring is risky. The poolfish of Ash Meadows is extinct. The one of the Pahrump valley lost its last native spring when the water was pumped away. It survives where people moved it." },
        { at: [-108, 31, 3.7], say: "One family, two ways to be born, and one problem: both live in springs and small streams in dry country, where everybody wants the water." },
      ] },
    // 2026-12-25: 22 million years and the fishes that are missing: Freshwater Ecoregions of the World 346; 61 to 70% endemic: the same and
    // PMC8192404; counts from GBIF, east of the falls (54.43 W) and between 25.25 and 26.7 S
    { id: "ich-falls", ask: "What does a waterfall do to the fishes of a river?",
      bar: "Above and below the Iguaçu Falls",
      answer: "It makes two rivers of one. The Iguaçu Falls have shut off the river above for millions of years. Most fishes up there live nowhere else, and many common fishes of the river below never got up.",
      turn: "Your turn: click a dot above the falls and one below. Does either species have dots on both sides?",
      check: "Only the dorado. It has about 1,650 records below the falls and six above them, probably of fishes that people brought. The three small tetras hardly have a record below.",
      photo: { occurrence: "6130965849", caption: "A pike cichlid of the upper river, Crenicichla iguassuensis, photographed at the Iguaçu Falls, Argentina, 2025 (iNaturalist observation)." },
      lede: "Tourists see 80 meters of falling water. A fish at the bottom sees the end of the world.",
      headline: "The wall in the river",
      reader: "The Iguaçu rises near the Atlantic coast of Brazil, runs west for over a thousand kilometers, away from the sea, and a few kilometers before it meets the Paraná it falls over the edge of a lava field. The falls are up to 82 meters high. Fish can go down, dead or alive; none can come up. By one estimate the river above has been shut off for some 22 million years. Look at the dots. The dorado, a big golden hunter that swims hundreds of kilometers to spawn, is everywhere in the Paraná and has about 1,650 records on GBIF. Above the falls there are six, and there the likeliest explanation is people, who have stocked fishes and built ponds along the river. Many other fishes that are common in the Paraná are missing up there as well. That left room. Small tetras, pike cichlids and catfishes that were cut off up there had the river to themselves, and changed in it. Of the fishes known from the Iguaçu, by common estimates 60 to 70 in 100 are found nowhere else. A wall makes species, then, by keeping fishes apart, and it also protects them from newcomers. That second part is failing. Tilapia, carp and catfish from farms are now above the falls, and dams have turned long stretches of the fast river, to which its fishes are fitted, into still lakes.",
      script: [
        { at: [-54, -25.4, 5.4], say: "The dorado, Salminus brasiliensis, a big golden hunter of the Paraná, and three small tetras. They share a map. Do they share a river?" },
        { at: [-54.444, -25.687, 12.6], ground: true, say: "This stands between them: the Iguaçu Falls, up to 82 meters high. A fish can be washed down. None can swim up. By one estimate it has been so for 22 million years." },
        { at: [-57, -27, 4.7], only: ["Salminus brasiliensis"], say: "The dorado alone. It swims hundreds of kilometers to spawn, and it is all over the Paraná and its rivers: about 1,650 records on GBIF. Only six of them lie on the Iguaçu above the falls, probably brought by people." },
        { at: [-52.3, -25.8, 6.5], only: ["Psalidodon gymnodontus", "Astyanax dissimilis", "Oligosarcus longirostris"], say: "And above the falls: three tetras that hardly have a record anywhere else. Cut off up here, small fishes had the river to themselves, and became species of their own." },
        { at: [-52.3, -25.8, 6.5], bare: true, trace: "system", say: "So one river on the map is two for a fish. Of the fishes known from the Iguaçu, by common estimates 60 to 70 in 100 live nowhere else." },
        { at: [-52.3, -25.8, 6.5], say: "The wall also kept strangers out. Now tilapia and carp have come from farms above it, and dams have made lakes of the fast river its fishes are made for." },
      ] },
    // 2026-12-25: Hubbs and Hubbs 1932; Warren and others 2018 (genome, about 100,000 years)
    { id: "ich-molly", ask: "Which fish has no males?",
      bar: "The Amazon molly and the two it needs",
      answer: "The Amazon molly. Every one is a female, and her daughters are copies of her. But she still needs a male of another species: his sperm starts the egg, and his genes are almost always thrown away.",
      turn: "Your turn: hide the sailfin molly in the key. Is there an Amazon molly without another molly nearby?",
      photo: { occurrence: "5938312008", caption: "Amazon mollies, Poecilia formosa, 2026 (iNaturalist observation)." },
      lede: "A livebearer made up of daughters only, for 100,000 years. The map shows what she cannot do without.",
      headline: "All daughters: the Amazon molly",
      reader: "In 1932 Carl and Laura Hubbs reported a fish from the Gulf coast of Mexico and Texas that had no males. It was the first animal with a backbone known to live like that. The Amazon molly, Poecilia formosa, is named after the women warriors of the Greek myths, not after the river. She goes back to a rare event about 100,000 years ago or more, when an Atlantic molly, Poecilia mexicana, was fertilized by a sailfin molly, Poecilia latipinna. Her line has made copies of itself ever since. Yet it cannot do so alone. An egg starts to grow only when sperm touches it, so she mates with males of other mollies, and nearly always their genes are discarded. That ties her to the map: she can live only where a male of the right kind lives too, in the north the sailfin molly, in the south the Atlantic one. In theory such a line should wear out, as copying mistakes pile up with no way to mend them. When her genome was read in 2018 it looked surprisingly healthy. In central Texas she lives outside her native range, brought by people, together with sailfin mollies that were brought there too.",
      script: [
        { at: [-97.6, 27.3, 5.2], only: ["Poecilia formosa"], say: "The Amazon molly, a livebearer of Texas and northeastern Mexico. Every fish behind these dots is female. The name comes from the women warriors of the Greek myths, not from the river." },
        { at: [-97.6, 27.3, 5.2], only: ["Poecilia formosa", "Poecilia latipinna"], say: "She bears copies of herself, but not alone. An egg starts to grow only when sperm touches it. In the north she borrows a male of the sailfin molly, Poecilia latipinna." },
        { at: [-98, 23, 6.2], only: ["Poecilia formosa", "Poecilia mexicana"], say: "In the south the donor is mostly the Atlantic molly, Poecilia mexicana. His genes are almost always thrown away. He is a father of nobody." },
        { at: [-97.6, 24.5, 5.4], say: "These two are also where she came from: some 100,000 years ago an Atlantic molly was fertilized by a sailfin molly, and the daughter founded a line that has copied itself since." },
        { at: [-98, 29.8, 8.2], say: "So her map has a rule: no Amazon without another molly. Even here in central Texas, where people brought both." },
      ] },
    { id: "sci-oldnew", ask: "Is the fish gone, or did nobody go back?",
      bar: "The last look at Lake Upemba",
      answer: "Often, nobody went back. Lake Upemba in the Congo has hundreds of cichlid records, and none dated later than 1949. Until someone looks again, a fish missing from recent records there may still be swimming.",
      turn: "Your turn: click a purple basin. When was its last record, and what lived there then?",
      photo: { occurrence: "6579823422", caption: "Congochromis sabinae, a cichlid of the Congo basin, from the Democratic Republic of the Congo, 2025 (iNaturalist observation)." },
      lede: "A river in the Congo has hundreds of fish records, and then silence. What does the silence mean?",
      headline: "The last look was in 1949",
      reader: "On the upper Lualaba in the south of the Congo lies a chain of lakes and swamps around Lake Upemba. Gaston-François de Witte, a Belgian zoologist, collected there in 1925, and came back with a large party to explore the new Upemba National Park in 1947, 1948 and 1949. The labels on the jars name the places: Nyonga, Mabwe on the eastern shore of the lake, Bukama. Most of the cichlid records on GBIF from this stretch of river are his. From the lakes GBIF has no dated cichlid record after 1949; the few later ones around them are from rivers at the edges. (Some 300 records have no year; nearly all of those with a collector are from these same journeys.) It would be easy to read the map wrongly here, and to report that the fishes have disappeared. But the fishes did not stop; the visits did. A species is only missing when someone has looked for it and not found it. On this map purple marks the basins with more than five records and none in the last 25 years. There are many in the Congo, because so much of what is known comes from museum journeys of the first half of the last century. Of the 313 basins, 111 have no cichlid record at all. For anyone planning a survey the purple basins are the best places to start: there is a list from before, with dates and places, so whoever goes back has something to compare with. (Newer collections may exist that are not yet on GBIF.)",
      script: [
        { at: [26.1, -8.7, 7.4], metric: "none", bare: true, ground: true, say: "Lakes and swamps on the upper Lualaba, in the south of the Congo. Hundreds of cichlids in museum jars come from here. Who put them there, and when?" },
        { at: [26.1, -8.7, 7.4], metric: "none", bare: true, shade: "upemba-old", say: "Mostly one man: Gaston-François de Witte, a Belgian zoologist. He was here in 1925, and again with a large party from 1947 to 1949, when the national park was new." },
        { at: [26.1, -8.7, 7.4], metric: "none", bare: true, shade: "upemba-new", say: "And after 1950? These are all the dated records. There are a few at the edges, and at the lakes not one. Have the fishes gone, or the visitors?" },
        { at: [22, -2, 4.6], bare: true, say: "Nobody can say until somebody looks. Purple basins are like that: more than five records, none in the last 25 years. In blue ones someone has been lately." },
        { at: [22, -2, 4.6], bare: true, say: "Of 313 basins in the Congo, 111 have no cichlid record at all. But a purple one is the best place to go: there is an old list, and so something to compare with." },
      ]},
  ] },
  { id: "history", question: "Historian", blurb: "Old journeys, read from the labels on the jars.", stories: [
    // 2026-12-25: the Thayer Expedition, from the Museum of Comparative Zoology's records (counts read from GBIF that day)
    { id: "hist-thayer", ask: "Which fishes did an emperor send to Harvard?",
      bar: "The Thayer Expedition, 1865 to 1866",
      answer: "Fishes from a river near Rio: 14 records of tetras and their relatives name Dom Pedro II, Emperor of Brazil, as collector. They are part of the Thayer Expedition's catch, more than 2,100 records of these fishes alone, still at Harvard.",
      turn: "Your turn: zoom to a stop and click a dot. Is the fish from 1865, or did someone come back later?",
      go: { href: "https://www.gbif.org/occurrence/search?recorded_by=Thayer%20Expedition%20to%20Brazil%2C%20Dom%20Pedro%20II", label: "The emperor's records on GBIF" },
      photo: { occurrence: "863128358", whole: true, caption: "Hemigrammus hyanuary, one of the fish its species was named from, taken near Manaus on January 10, 1866, by the Thayer Expedition." },
      lede: "In 1865 a famous naturalist, an emperor and a young William James collected the fishes of Brazil. The jars are still on the shelf.",
      headline: "The emperor, the professor and the fishes of the Amazon",
      reader: "In April 1865, as the American Civil War was ending, Louis Agassiz of Harvard sailed to Brazil with his wife Elizabeth, an artist, assistants and student volunteers. The banker Nathaniel Thayer paid. Emperor Dom Pedro II had collections made for them on his order, and he stands in the museum's records as a collector himself. For more than a year the parties fished from Rio to the border of Peru. Agassiz hoped that the fishes would show Darwin to be wrong: that each river had been given its own species, which had not changed. They showed no such thing, but the collection outlived the argument, and new species were still being described from it half a century later. There is a darker side too. In Manaus Agassiz had people photographed to support his belief that human races should not mix. One of the volunteers, William James, 23 years old and a medical student, was at first charmed by Agassiz and came to doubt him; he went home, gave up on collecting and became a founder of American psychology. The dates and places here are the museum's own, read from its records on GBIF; some places were worked out long afterward from the old labels.",
      route: { stops: [
        { at: [-43.21, -22.94], label: "The Rio Grande near Rio de Janeiro: Dom Pedro II", date: "April 1865" },
        { at: [-48.49, -1.46], label: "Belém", date: "August 1865" },
        { at: [-55.51, -1.88], label: "Óbidos", date: "August 1865" },
        { at: [-60.01, -3.11], label: "Manaus and its lakes", date: "September 1865" },
        { at: [-67.97, -3.12], label: "The Içá: William James", date: "September 1865" },
        { at: [-64.76, -3.41], label: "Tefé", date: "October 1865" },
      ] },
      script: [
        { years: [1865, 1866], collector: "thayer", shade: "thayer", say: "Brazil, 1865. Louis Agassiz of Harvard has come with a party to collect its river fishes. Each dot is a place whose tetras and their relatives still stand in Harvard's museum; the bigger the dot, the more jars." },
        { at: [-43.21, -22.7, 8], stops: [1], years: [1865, 1866], collector: "thayer", shade: "thayer", say: "1, a river near Rio, April 1865. Fourteen of these records name an unusual collector: Dom Pedro II, Emperor of Brazil. He had fishes collected for the expedition on his own order." },
        { at: [-54.5, -2.4, 5.2], stops: [2, 3], fold: true, years: [1865, 1866], collector: "thayer", shade: "thayer", say: "2 and 3: in August the party reaches the Amazon at Belém and steams upriver by Santarém and Óbidos, filling jars at every stop." },
        { at: [-60.06, -3.17, 10], stops: [4], ground: true, years: [1865, 1866], collector: "thayer", say: "4, Manaus. In a lake near the town, written “Hyanuary” in the records, they take a small tetra. In 1918 it was named after the lake: Hemigrammus hyanuary." },
        { at: [-67.97, -3.12, 11.6], stops: [5], years: [1865, 1866], collector: "william james", open: "record", say: "5, the Içá, far to the west. The collector is a 23-year-old medical student, sent up this river without Agassiz: William James, later a founder of American psychology." },
        { at: [-56, -6, 3.6], fold: true, years: [1865, 1866], collector: "thayer", shade: "thayer", say: "Agassiz hoped these fishes would prove Darwin wrong. They did not. But new species were still being described from his jars half a century later." },
        { at: [-56, -6, 3.6], say: "And every tetra record on this map from Brazil since then. The jars of 1865 are the oldest layer: what lived in these rivers before the dams, the farms and the cities." },
      ] },
    // 2026-12-26: Rafinesque, Ichthyologia Ohiensis (Lexington 1820; archive.org ichthyologiaohie00rafi = BHL item 30031): read in full
    // for "Audubon", which names the source of eleven species: 17, 19, 20, 54, 56, 62, 65, 80, 91, 100, 101. The joke: Jordan, Popular
    // Science Monthly 29 (1886), from Kirtland, from Bachman. Black buffalo places: 414 GBIF records under CC0, to 0.1 degree
    { id: "hist-rafinesque", ask: "Which fishes of the Ohio never existed?",
      bar: "The fishes that never existed",
      answer: "The bulletproof diamond fish, for one. Constantine Rafinesque's book of 1820 credits eleven of its fishes to John James Audubon, who is said to have made them up as a joke. One of the eleven names is still in use, for a real fish: the black buffalo.",
      go: { href: "/ichthyologists?who=rafinesque", label: "Who was Rafinesque?" },
      turn: "Your turn: click a dot on the Ohio. Which of these giants is it, and when was it last seen there?",
      photo: { occurrence: "6334678026", caption: "A black buffalo, Ictiobus niger, in the state of Ohio, May 2026 (iNaturalist observation). A real fish, with a name that goes back to what Audubon told Rafinesque." },
      scan: { src: "/stories-media/ohio/diamond-fish-1820-p76.jpg", width: 1000, height: 823, href: "https://www.biodiversitylibrary.org/page/6340364",
        alt: "Printed text of 1820: 91st Species. Devil-Jack Diamond-fish. Litholepis adamantinus. This may be reckoned the wonder of the Ohio. It is only found as far up as the falls, and probably lives also in the Mississippi. I have seen it, but only at a distance, and have been shown some of its singular scales. I have principally relied upon the description and figure given me by Mr. Audubon. Its length is from 4 to 10 feet. One was caught which weighed 400 lbs. It lies sometimes asleep or motionless on the surface of the water, and may be mistaken for a log or a snag. It is",
        facing: { src: "/stories-media/ohio/diamond-fish-1820-p77.jpg", width: 1000, height: 823,
          alt: "Page 77: impossible to take it in any other way than with the seine or a very strong hook, the prongs of the gig cannot pierce the scales which are as hard as flint, and even proof against lead balls! Its flesh is not good to eat. The whole body covered with large stone scales: they strike fire with steel! and are ball proof!" },
        caption: "An invented fish, described in earnest: Rafinesque, Ichthyologia Ohiensis, 1820, pages 76–77. The best comes last.", credit: "Read it in the Biodiversity Heritage Library", from: "Copy: Harvard University, Museum of Comparative Zoology, Ernst Mayr Library. Public domain." },
      lede: "Ten feet long, 400 pounds, and proof against bullets. It has a scientific name and a place in a famous book. It never lived.",
      headline: "The fishes that never existed",
      reader: "In 1818 the naturalist Constantine Rafinesque traveled down the Ohio to describe its fishes, which hardly anyone had studied. At Henderson, Kentucky, he visited John James Audubon, a shopkeeper who drew birds and was not yet famous. Audubon gave him drawings and descriptions of fishes. Rafinesque put them in his book, Ichthyologia Ohiensis, in 1820. It has 111 species, and for eleven of them he names Audubon as his source. The best is the devil-jack diamond fish, Litholepis adamantinus, the wonder of the Ohio: 4 to 10 feet long, lying on the water like a log, with scales that strike fire with steel and are ball proof. Rafinesque relied mostly on Audubon, but he also wrote: I have seen it, but only at a distance. Another was the flatnose doublefin, taken near Henderson in the spring of 1818 by Mr. Audubon. Even Rafinesque had doubts there, and asked whether it was only a sturgeon wrongly drawn. For decades naturalists searched for these fishes. In 1886 David Starr Jordan told the reason in print: a practical joke. He had it from Jared Kirtland, who had it from John Bachman, who worked with Audubon. So we know it at third hand. The joke has hidden how good Rafinesque was. Many of his names for real fishes of these rivers still stand, among them the channel catfish, the freshwater drum, the shovelnose sturgeon and the shortnose gar. And one of the eleven came true. Audubon had told him of a buffalo-fish, entirely black, larger than the common one. Rafinesque never saw it, and named it anyway. Today the black buffalo, Ictiobus niger, carries that name, a real fish with records from the Ohio to Texas. Whether Audubon meant this fish or made one up and was right by luck, the book does not tell. The dots of the black buffalo are GBIF records in the public domain (CC0), by place.",
      route: { loose: true, stops: [
        { at: [-87.59, 37.84], label: "Henderson, Kentucky: Audubon's home", date: "1818" },
        { at: [-85.77, 38.27], label: "The Falls of the Ohio, at Louisville" },
      ] },
      script: [
        { at: [-87.4, 38.1, 6], bare: true, stops: [1], say: "1, Henderson on the Ohio, 1818. The naturalist Constantine Rafinesque comes down the river to describe its fishes. He visits John James Audubon, who draws birds and is not yet famous. Audubon has fishes for him, too." },
        { at: [-87.4, 37.8, 6.4], bare: true, shade: "diamondFish", stops: [2], say: "INVENTED: the devil-jack diamond fish. 10 feet long, with scales that stop bullets, from the river's mouth up to the falls, 2. That is the colored stretch. Rafinesque even wrote that he had seen one, “but only at a distance”." },
        { at: [-87.59, 37.85, 11.5], ground: true, bare: true, stops: [1], say: "INVENTED: the flatnose doublefin, “taken with the seine near Hendersonville in the spring of 1818 by Mr. Audubon”. Here Rafinesque had doubts: is it only a sturgeon, wrongly drawn? He printed it all the same." },
        { at: [-87.4, 38.1, 6], bare: true, shade: "diamondFish", stops: [1], say: "His book of 1820 credits eleven fishes to Audubon. Naturalists looked for them for decades. In 1886 one of them told why nobody could find them: it was said to have been a joke." },
        { at: [-87.4, 38.1, 6], say: "REAL: sturgeons, paddlefish and gars, the true giants of the river. Rafinesque gave the shovelnose sturgeon and the shortnose gar their names, in that same book, and they still stand." },
        { at: [-91, 37.6, 4.3], bare: true, shade: "blackBuffalo", say: "REAL, and a surprise. One of the eleven was a buffalo-fish, “entirely black”. Rafinesque never saw it. Today a real fish carries that name: the black buffalo, Ictiobus niger. These are its records." },
      ] },
    // 2026-12-26: Boulenger 1903 (Proc. Zool. Soc. London, p. 21; bhl part 70061); Bates 1909 and 1911 (Ibis: archive.org
    // biostor-285255 and biostor-285197): Efulen, Bitye, the fish-hooks and the "constant help" stand there, about birds.
    // Records: collectors.json (bates) and GBIF in the Dja basin (HydroBASINS above 1061094560), CC0 and CC BY, without
    // FishBase's copies. Places of Bates's records come from the village on the label, not from a measured point
    { id: "hist-bates", ask: "Who sent the fishes of the Dja to London?",
      bar: "Bates on the Dja",
      answer: "George Latimer Bates, who lived near this river in Cameroon, with constant help from people whose names were not written down. Bates's records from the Dja hold 57 species; 47 of them have been recorded in the basin again since.",
      go: { href: "/collector?who=bates", label: "See every fish Bates sent" },
      turn: "Your turn: click a dot near the Dja. Who collected that fish, and how long ago?",
      photo: { occurrence: "5176394808", caption: "Enteromius jae at Somalomo on the Dja, May 2025 (iNaturalist observation). Boulenger named the fish after the river, then written Ja, from what Bates sent." },
      scan: { src: "/stories-media/dja/register-1904.jpg", width: 1100, height: 519, href: "https://www.gbif.org/occurrence/1055445935",
        alt: "Handwritten museum register, October 26, 1904: a list of frogs, reptiles and fishes in spirit, among them Microsynodontis batesii and Chiloglanis batesii, from Efulen and the Ja River, Cameroon, collected by Mr. G. L. Bates.",
        caption: "Fishes from the “Ja R.” reach the museum in London: a page of its register, October 26, 1904. Two of the catfishes already carry Bates's name.", credit: "See the record at GBIF", from: "Copy: The Trustees of the Natural History Museum, London (CC BY 4.0), cut to the lines about Bates." },
      lede: "“Ja River” is all that most of the labels say. Behind those two words are one collector, many unnamed helpers, and a river that is still seldom visited.",
      headline: "One collector, many hands",
      reader: "George Latimer Bates, born in Illinois in 1863, went to West Africa in 1895 and lived for years in the forest of southern Cameroon. George Boulenger, who studied fishes at the museum in London, asked for fishes of the rivers there. In 1903 Boulenger described the first large collection, with nine new species. Most came from the Kribi River and from streams near the village of Efulen. Bates had by then made short trips to the Dja, a river that runs east and south to the Congo and was then written Ja. From December 1905 Bates's headquarters was Bitye, a village near the river's western bend. GBIF has 519 records of fishes from Bates, of 169 species, and 152 of them are from the Dja. Bates did not work alone. All my work has been done with constant help from the natives, Bates wrote in 1911 in a paper on birds. Hunters shot birds for Bates, and others caught them; Bates paid them with fish-hooks, which served as a kind of money. Who caught the fishes, and how, those papers do not say, and the helpers are not named. The labels say little too. Of the 152 records from the Dja only 43 can be put on a map, and only by the village on the label: the fish may have been caught some miles away, as Bitye itself is ten or fifteen miles from the river. And later? The orange-brown dots are 1,815 records from the Dja's basin after Bates, from museums that share them freely (CC0 or CC BY). They hold 118 species. More than half, 1,040, were collected by one person, I. Forbin, in the mid-1990s, and are kept in the museum in Tervuren in Belgium; most of the others come from the 1970s and from a team from the United States in 2011. So a few visits have drawn the map of this river. Next door is the basin of the Boumba, about four fifths as large. It has 131 such records, from six places. Nothing says that it has fewer fishes; fewer people have looked, or shared what they found. Of the 57 species in Bates's records from the Dja, 47 are there again. The other ten are not proved lost: some names have changed or were given by mistake, and nobody may have looked in the right stream. After 2011 the open records from the Dja are only a handful, many of them photographs by visitors. That does not mean that the fishes are gone. It means that hardly anyone has shared a look.",
      route: { loose: true, stops: [
        { at: [10.7, 2.77], label: "Efulen", date: "from 1901" },
        { at: [12.37, 3.02], label: "Bitye, near the Dja: Bates's headquarters", date: "from December 1905" },
      ] },
      script: [
        { at: [10.6, 2.95, 7.6], bare: true, shade: "batesFishes", stops: [1], say: "1, Efulen in Cameroon, about 1901. George Latimer Bates lives in the forest here. The museum in London asks for fishes, and Bates sends them. The first large collection has nine species new to science." },
        { at: [13.4, 2.9, 7], bare: true, shade: "djaBasin", stops: [2], say: "2, Bitye, from December 1905. The colored land drains to the Dja, a river on its way to the Congo. Bates wrote “Ja”, and so a small fish of this river is called Enteromius jae." },
        { at: [12.45, 3.12, 9.6], ground: true, bare: true, stops: [2], say: "“All my work has been done with constant help from the natives,” Bates wrote in 1911, about collecting birds. Bates paid them in fish-hooks. Their names, and who caught the fishes, are not in those papers." },
        { at: [12.35, 3.35, 8], bare: true, shade: "batesFishes", stops: [2], say: "152 of Bates's records are from the Dja. Only 43 can be mapped, most of them under the 2, and only by the village on the label. So these dots are approximate. Most labels just say “Ja River”." },
        { at: [13.2, 2.95, 7.1], bare: true, shade: "djaSince", say: "Who drew today's map, then? 1,815 freely shared records after Bates, 1,040 of them by one collector, I. Forbin, in the mid-1990s. Of the 57 species that Bates sent from the Dja, 47 are here again." },
        { at: [13.7, 2.95, 6.9], bare: true, shade: "djaBoumba", say: "Next door, colored: the basin of the Boumba, about four fifths as large. It has 131 records, from six places. That does not mean fewer fishes: as far as the records tell, nobody has collected there for long." },
      ] },
    // 2027-01-01: Hildebrand 1939 (Zoologica 24: 15-45; the locks, the chogorro, the tarpon, Roeboides); Smith, Bell & Bermingham 2004
    // (Proc. R. Soc. B 271: 1889; the numbers of species: Smithsonian release of August 2004); IGB 2025 on the sea fishes; Sharpe
    // and others on the peacock bass; the dam's dates: Isthmian Canal Commission (lake_registry.json, bl-0032)
    { id: "hist-gatun", ask: "How did a fish cross from the Atlantic side to the Pacific?",
      bar: "The fish in the locks",
      answer: "Through the Panama Canal. Before it was built, two scientists listed the fishes of the rivers on both sides. So when a cichlid of the Atlantic side turned up in a drained lock on the Pacific side in 1937, one of them knew what it meant.",
      go: { href: "/lake?id=bl-0032", label: "See all fishes of Gatún Lake" },
      turn: "Your turn: click the dots around the lake. Which are older than 1914, when the canal opened?",
      photo: { occurrence: "6479980806", caption: "A chogorro, Vieja maculicauda, in Costa Rica, 2024 (iNaturalist observation). It lives in rivers of the Atlantic side, from Mexico to Panama." },
      lede: "A river valley became a lake, and the lake became a door between two sides of a continent. Somebody had counted the fishes first.",
      headline: "The fish in the locks",
      reader: "In January 1911 Seth Meek and Samuel Hildebrand began to collect fishes in Panama. The canal was still being dug, and the Chagres still ran to the Caribbean. They fished the rivers on both sides of the low divide, and the jars went to the museum in Chicago. Of the river fishes of 25 families, 837 records from 1911 and 1912 are on GBIF with a place, and anyone may use them. Then the dam at Gatún was closed. The water rose over the valley, and in October 1913 it joined the long cut through the divide. The canal opened in August 1914, and from then on a fish could swim from the rivers of one side to those of the other. Did any? Hildebrand came back to find out. The locks are emptied now and then for repairs, and in 1935 and 1937 Hildebrand was there and listed what was left in them. In the uppermost chamber of the Miraflores Locks, on the Pacific side, lay six chogorros, Vieja maculicauda, a cichlid that the first survey had met only on the Atlantic side. It was already common in the small lake above. In the lower chamber were four tarpon, big fish of the Atlantic, one gate away from the Pacific. Not every fish went. Two kinds of Roeboides, one from each side, had stayed on their own sides, although both were common in the lakes at either end of the cut. In 2002 researchers of the Smithsonian fished the same two rivers again. Three species had settled in the Chagres from the other side, and five in the Rio Grande on the Pacific side. None of the first species was missing. That is the surprise of this story, but it is not the end. People brought peacock bass to Panama for sport in the 1960s, and it got into the lake. In one arm of the lake, where 12 native fishes were recorded in 1972, much netting some 45 years later brought up only 3 of them. And since larger locks opened in 2016, the lake has filled with fishes of the sea: they were 26 percent of the catch by weight before, and 76 percent in the years 2019 to 2023. We know all this because someone made a list before the water came.",
      route: { loose: true, stops: [
        { at: [-79.922, 9.264], label: "Gatún Dam", date: "closed 1913" },
        { at: [-79.648, 9.048], label: "The cut through the divide" },
        { at: [-79.5919, 8.9969], label: "Miraflores Locks", date: "emptied 1937" },
      ] },
      script: [
        { at: [-79.72, 9.1, 9], bare: true, shade: "gatunSurvey", say: "Panama, 1911. The canal is not finished. Seth Meek and Samuel Hildebrand catch fishes in the rivers on both sides of the divide: 837 records of river fishes, from 44 places. It is a list from before." },
        { at: [-79.85, 9.18, 9.3], bare: true, shade: "gatunLake", stops: [1], say: "1, the dam at Gatún. In 1913 it holds back the Chagres for good, and a river valley turns into a lake of more than 300 square kilometers." },
        { at: [-79.65, 9.05, 11], ground: true, bare: true, stops: [2], say: "2, the cut through the continental divide. In October 1913 the lake's water runs into it. Rivers from two sides of a continent now share their water. Will the fishes use the door?" },
        { at: [-79.72, 9.1, 9], bare: true, shade: "chogorroOld", say: "Take one fish, the chogorro, Vieja maculicauda. These are its places in the survey of 1911 and 1912. All of them lie on the Atlantic side." },
        { at: [-79.72, 9.08, 9.2], bare: true, shade: "chogorroNew", stops: [3], say: "From 1928 to 1937: the chogorro in the new lake, and at 3, on the Pacific side. Hildebrand had come back. When the Miraflores Locks were emptied in 1937, six chogorros lay on the floor of the uppermost chamber." },
        { at: [-79.5919, 8.9969, 13], ground: true, bare: true, stops: [3], say: "In the lowest chamber, the last one before the Pacific, were four tarpon from the Atlantic. Other fishes stayed: two kinds of Roeboides, one from each side, had not crossed." },
        { at: [-79.72, 9.1, 9], bare: true, shade: "gatunLake", say: "By 2002, three river fishes had settled in the Chagres from the other side, and five in the Rio Grande. None had died out. Then came larger locks, in 2016. Sea fishes went from 26 to 76 percent of the catch in the lake, by weight." },
      ] },
    // 2026-12-25: dates, mailing and the vote: ICZN Opinion 485 (1957); the place: Catalog of Fishes (stream near Tomar) and Seriously Fish
    { id: "hist-day", ask: "How did one day decide the name of a fish?",
      bar: "The cardinal tetra's two names",
      answer: "In February 1956 two papers named the cardinal tetra, one on the 20th, one on the 21st. The older name counts, so the fish is called Paracheirodon axelrodi, after the publisher of the magazine that won by a day.",
      turn: "Your turn: zoom out and look for dots far from the others. A mistake, or a fish that somebody let go?",
      photo: { occurrence: "4458689978", caption: "Cardinal tetras, Paracheirodon axelrodi, among fallen leaves in Amazonas, Brazil, 2023 (iNaturalist observation)." },
      lede: "The best-loved aquarium fish of its time got two names in two days. And at first nobody would say where it came from.",
      headline: "Named by a day",
      reader: "Early in 1956 a new fish reached dealers in the United States, like the neon tetra but redder. Two teams hurried to name it. At Stanford, George Myers and Stanley Weitzman called it Hyphessobrycon cardinalis; their paper is dated February 21, 1956, and was mailed that day. In Washington, Leonard Schultz of the national museum named it Cheirodon axelrodi, after Herbert Axelrod, who published the paper in his own hobby magazine. That issue says April on the cover and February 20 inside. In zoology the older name counts, even by a day. The case went to the International Commission on Zoological Nomenclature, some doubted that date in the magazine, and in 1957 the commission voted: 19 for axelrodi, 5 against. The second riddle was the place. The dealers kept it to themselves. Axelrod had been told Porto Velho, on the Madeira; Myers had heard Manaus. A catalog of fishes now gives a stream near Tomar on the Rio Negro, hundreds of kilometers from both. The map settles it better than the papers did: the cardinal tetra lives in the dark, acid waters of the upper Rio Negro and the Orinoco, and has no record in the Madeira. Its name today is Paracheirodon axelrodi, since it was later moved to the genus of the neon tetra. The day still stands.",
      script: [
        { at: [-65.5, 0.8, 5], say: "The cardinal tetra, red and blue, one of the best-loved aquarium fishes. It lives in the dark waters of the upper Rio Negro and the Orinoco. In 1956 hardly anyone knew that." },
        { at: [-63.9, -8.0, 6.2], say: "The fish had just reached dealers in the United States, and they kept its home a secret. One man was told: Porto Velho, on the Madeira. Here it is. The map has no cardinal tetra." },
        { at: [-63.9, -0.5, 7.2], say: "Another heard Manaus. A catalog of fishes now gives a stream near Tomar, here on the Rio Negro. That fits the dots." },
        { at: [-63.2, -2.2, 4.4], say: "Two teams hurried to name it. One paper came out on February 20, 1956, in a hobby magazine whose cover said April: Cheirodon axelrodi, after the magazine's publisher." },
        { at: [-65.5, 0.8, 5], say: "The other was mailed from Stanford on February 21: Hyphessobrycon cardinalis. In zoology the older name counts, even by a day. A commission had to vote: 19 to 5 for axelrodi." },
      ] },
    // 2026-12-25: E. Geoffroy, Histoire naturelle ... d'un nouveau genre de poisson du Nil, nommé Polyptère, Annales du Muséum 1 (1802);
    // specimens: MNHN 0000-5761 and 0000-5806 (GBIF 583618518, 583618499); Catalog of Fishes: Polypterus bichir Lacepède 1803
    { id: "hist-bichir", ask: "Which fish did Napoleon's scholars bring from the Nile?",
      bar: "The bichir of 1799",
      answer: "The bichir, a fish in armor with a row of little fins, and a kind of lungs. Étienne Geoffroy Saint-Hilaire bought it on the market in Cairo, a few each year. Two of his fishes from 1799 are still in the museum in Paris.",
      turn: "Your turn: click a dot in West Africa. Which river is it in, and does that river reach the Nile?",
      check: "No. The Niger, the Volta, the Gambia and the Senegal all run to the Atlantic, and the rivers of Lake Chad end in that lake.",
      photo: { occurrence: "583618518", whole: true, caption: "The bichir from which the species was described, brought from Egypt by Geoffroy Saint-Hilaire, 1799. Muséum national d'Histoire naturelle, Paris, MNHN 0000-5761." },
      lede: "An army went to Egypt to conquer it, and took scholars along. The army lost. One of the scholars came home with a fish.",
      headline: "The fish at the bottom of the Nile",
      reader: "When Napoleon sailed for Egypt in 1798, more than 150 scholars and artists went with his soldiers. One was Étienne Geoffroy Saint-Hilaire, 26 years old and already a professor of zoology in Paris. In Cairo he went to the fish market. Among perch and catfish he found something that belonged to no group he knew: a long green fish in an armor of hard, shiny scales, with a whole row of small fins along its back. The fishermen called it bichir. It was very rare. Geoffroy paid high prices and still got no more than three or four in a year, and several fishermen told him that the only ones they had ever seen were his. It lives, he wrote, in the deepest parts of the river, always in the mud. He cut three open, and found their stomachs empty. The army gave up in 1801, and Geoffroy brought his collections home. In 1802 he described the fish as a new genus, Polypterus, many fins. Later it turned out to be stranger still: bichirs have lungs and can breathe air, and their line parted from that of nearly all other living ray-finned fishes hundreds of millions of years ago. Two fishes collected by Geoffroy in 1799 are still in the museum in Paris. They are on GBIF, with a photo, but not on this map: their labels give no place that could be mapped. Today the bichir has records from the Gambia to Ethiopia. From Egypt GBIF has no dated find later than the 1850s, and only a few undated fishes that reached London around 1900.",
      route: { loose: true, stops: [{ at: [31.24, 30.05], label: "Cairo, where Geoffroy bought his bichirs", date: "1799" }] },
      script: [
        { at: [31.1, 29.2, 6.4], stops: [1], say: "Cairo, 1799. Napoleon's army holds the city, and scholars have come with it. One of them, the zoologist Étienne Geoffroy Saint-Hilaire, goes to the fish market." },
        { at: [31.23, 30.02, 11], ground: true, stops: [1], say: "There he finds a green fish in an armor of hard scales, with a row of little fins on its back. The fishermen call it bichir. Several say they have never seen another one." },
        { at: [31.23, 30.02, 11], ground: true, stops: [1], say: "He pays well, and still gets only three or four a year. It lives at the bottom, he writes, in the deepest mud. Two of his fishes from 1799 are still in Paris." },
        { at: [31.1, 29.2, 6.4], stops: [1], say: "Those two have no dot: their labels name no place to map. Three later fishes from Cairo do have one, here under the 1. GBIF has no dated find from Egypt that is newer than the 1850s." },
        { at: [14, 12, 3.7], say: "But the bichir lives on, from the Gambia to Ethiopia. It breathes air, and its line is one of the oldest among living fishes. Geoffroy had found a relic, on a market stall." },
      ] },
    // 2026-12-25: NEMESIS (Smithsonian), Cyprinus carpio: 345 fish in 1877, 260,000 by rail in 1882 to 298 of 301 districts, Troutdale 1880
    { id: "hist-carp", ask: "How did the carp cross America by train?",
      bar: "Carp by rail",
      answer: "As a present from the government. In 1877 the US Fish Commission brought 345 carp from Germany. By 1882 it was sending out 260,000 young ones a year by rail, to 298 of the 301 congressional districts.",
      turn: "Your turn: zoom to a river you know. Are there carp, and who recorded the first one?",
      photo: { occurrence: "6129830488", caption: "A common carp, Cyprinus carpio, in Texas, January 2026 (iNaturalist observation)." },
      lede: "Once, Americans wrote to their congressman to ask for this fish. Twenty years later they were trying to get rid of it.",
      headline: "A fish by order of Congress",
      reader: "In the 1870s many American rivers had been fished empty, and millions of immigrants from Europe missed the fish of their Sundays. The new US Fish Commission had an answer: the common carp, which had been kept in European ponds for centuries. In 1877 it brought 345 of them from Germany to ponds in Druid Hill Park in Baltimore. The next year some moved to ponds beside the unfinished Washington Monument. They bred well. Citizens who wanted some applied, and in 1882 the commission sent about 260,000 young carp by rail to 298 of the 301 congressional districts. It was not the first time. Someone had put French carp into ponds by the Hudson in the 1830s, and a farmer in California had German ones from 1872. But this was the government, with trains. Ponds flood. In 1880 some 3,000 carp got out of a pond at Troutdale, Oregon, into the Columbia. By 1883 they were caught in the Great Lakes and the Mississippi. In California in 1884 there were so many that the price fell to a cent and a half a pound. Carp dig in the bottom for food and make clear water muddy, and people found that they liked them less than they had thought. The commission stopped in 1896. This map shows the records from 1877 to 1899 that have a place, 139 of them from about 35 states; many are placed only roughly, some in the middle of a state. Then it shows all the others.",
      route: { stops: [
        { at: [-76.64, 39.32], label: "Druid Hill Park, Baltimore: 345 carp from Germany", date: "1877" },
        { at: [-77.04, 38.888], label: "The carp ponds by the Washington Monument", date: "1878" },
        { at: [-122.39, 45.54], label: "Troutdale, Oregon: a pond floods", date: "1880" },
      ], loose: true },
      script: [
        { at: [-76.85, 39.25, 8.2], bare: true, stops: [1, 2], say: "1, Baltimore, 1877. The US Fish Commission puts 345 carp from Germany into ponds in a park. The rivers are fished empty, and this fish is meant to feed the country." },
        { at: [-77.04, 38.892, 13], ground: true, bare: true, stops: [2], say: "2, Washington, 1878. Some move to ponds here, beside the Washington Monument, which was still being built. They breed very well. Now everybody can apply for some." },
        { at: [-96, 39, 3.7], bare: true, shade: "carp", say: "In 1882 trains carry 260,000 young carp to 298 of the 301 congressional districts. These are records from before 1900. Some are placed only roughly, in the middle of a state." },
        { at: [-122.39, 45.6, 9], bare: true, shade: "carp", stops: [3], say: "3, Oregon, 1880. A pond at Troutdale floods, and 3,000 carp are in the Columbia. That is how it went in many places: ponds do not hold fish for ever." },
        { at: [-96, 39, 3.7], say: "And today. Carp dig in the bottom and cloud the water, and few Americans eat them. The trains stopped in 1896. By then nobody could have stopped the carp." },
      ] },
    // 2026-12-25: Cappaert v. United States, 426 U.S. 128; counts from the National Park Service and the Fish and Wildlife Service
    { id: "hist-devils", ask: "Which fish went to the Supreme Court?",
      bar: "The fish of Devils Hole",
      answer: "The Devils Hole pupfish. In 1976 the court ruled that nearby wells may not drain the one pool where it lives. There were 137 of them at the last count, in October 2026.",
      turn: "Your turn: click a dot that lies away from the pool. How exact does its record say the place is?",
      photo: { occurrence: "4606936555", media: 1, caption: "Devils Hole pupfish over their shelf, with the deep water behind, Nevada, 2024 (iNaturalist observation)." },
      lede: "A fish the length of a thumb joint, a crack in the desert, and a court case that changed American water law.",
      headline: "The pupfish that won in the Supreme Court",
      reader: "Devils Hole is a flooded crack in the Nevada desert, more than 130 meters deep, and a detached part of Death Valley National Park. Its water stays near 33 °C all year. The Devils Hole pupfish, Cyprinodon diabolis, lives here and nowhere else in the wild, which may be the smallest natural range of any animal with a backbone. It depends on one shallow shelf of about 20 square meters to feed and spawn. In 1952 President Truman made the pool part of the national monument, naming “a peculiar race of desert fish” as one of the reasons. In 1968 a ranch about four kilometers away began to pump groundwater. By 1972 the pool had dropped by more than 80 centimeters and part of the shelf was at risk of falling dry. The government sued, and on June 7, 1976, in Cappaert v. United States, the Supreme Court decided that by protecting the pool in 1952 the United States had also reserved the water it needs. Later a town was planned on the land around it; in 1984 that land became Ash Meadows National Wildlife Refuge. The fish is still in danger. Earthquakes far away can slosh the pool and sweep the food off its shelf. After two of them divers saw only about 20 fish in March 2025. Captive-raised fish were added and food was given, and in October 2026 they counted 137.",
      script: [
        { at: [-116.29, 36.43, 8.8], say: "Ash Meadows, in the Nevada desert east of Death Valley. The Devils Hole pupfish lives here in a single pool, and nowhere else in the wild. The dots scattered around it are the same fish: some observers have their exact place blurred." },
        { at: [-116.2914, 36.4253, 13], ground: true, say: "The pool is a crack in this hillside: 22 meters long, 3.5 wide, and more than 130 deep. The water is 33 °C all year. The fish feed and spawn on one shallow shelf, about as big as a living room." },
        { at: [-116.2914, 36.4253, 11.5], years: [1880, 1952], say: "Records up to 1952, the year President Truman put the pool under protection. His proclamation speaks of “a peculiar race of desert fish” found nowhere else in the world." },
        { at: [-116.3, 36.4, 11.4], ground: true, say: "In 1968 a ranch about 4 km from the pool began to pump groundwater. In four years the pool dropped by more than 80 cm. A little more, and the shelf would lie dry." },
        { at: [-116.3, 36.42, 10], say: "The case went to the Supreme Court. On June 7, 1976, it decided: whoever protects a pool also reserves the water it needs. The pumping was limited, and in 1984 the land around became a wildlife refuge." },
        { at: [-116.29, 36.43, 8.8], say: "It is still a close thing. In March 2025, after two earthquakes had swept the food off the shelf, divers saw about 20 fish. In October 2026 they counted 137." },
      ] },
    { id: "sci-expedition", ask: "What swims in the streams of an oil field?",
      bar: "A fish survey at Rabi, July 2002",
      answer: "At least 45 kinds of fish, from electric catfishes to killifishes the length of a finger. A museum team caught them in 19 days of July 2002 around the wells of Rabi, in Gabon's coastal forest.",
      turn: "Your turn: click a dot near a stop. Was it found by this team, or by someone before or after?",
      go: { href: "https://www.gbif.org/occurrence/search?dataset_key=f58922e2-93ed-4703-ba22-12a0674d1b54&country=GA&year=2002&month=7", label: "The survey's catch on GBIF" },
      photo: { occurrence: "5133210511", caption: "Aphyosemion australe from Ogooué-Maritime, Gabon, the province of the survey, 2022 (iNaturalist observation)." },
      lede: "Forest, pipelines and small brown streams. In 2002 a museum team wrote down what lives in them, before anyone could forget.",
      headline: "The fishes between the oil wells",
      reader: "Oil was found at Rabi, in the coastal forest of southwest Gabon, in 1985, and has been pumped there since 1989. In July 2002 a museum team, named in the records as Lavoué, Mamonekene and Pauwels, fished the streams between the wells. Their catch is in the Muséum national d'Histoire naturelle in Paris, and its 254 records are on GBIF, each with its place and date: 21 places between July 7 and 25. They name 45 species, and more that were identified only to the genus. Among them are electric catfishes, elephantfishes that find their way with weak electric signals, spiny eels, climbing perches, cichlids, barbs, a freshwater pipefish, and visitors from the sea such as the giant African threadfin. The killifishes on this map are only a small part of it; the story's own dots show the whole catch. Nobody can say from this list what the oil field changed, because there is no such list from before it. That is the point of a survey like this: whoever goes back to the same streams now has something to compare with.",
      route: { loose: true, stops: [
        { at: [9.867, -1.818], label: "The first stream, in the north", date: "July 7, 2002" },
        { at: [9.853, -1.897], label: "Near the water pumping station bridge", date: "July 11, 2002" },
        { at: [9.94, -2.141], label: "The last stream, in the south", date: "July 25, 2002" },
      ] },
      script: [
        { at: [9.9, -1.9, 9.4], metric: "none", years: [2002, 2002], collector: "lavou", shade: "rabi", say: "Rabi, in the coastal forest of Gabon, July 2002. Oil has been pumped here since 1989. A museum team is fishing the streams between the wells: 21 places in 19 days, the first at 1, the last at 3. Bigger dots: more records." },
        { at: [9.865, -1.92, 12], stops: [2], ground: true, years: [2002, 2002], collector: "lavou", say: "From above: forest, cut by the roads and clearings of the oil field. The team used the roads too. Several stops lie beside a bridge or along a track." },
        { at: [9.853, -1.897, 13], stops: [2], metric: "none", years: [2002, 2002], collector: "lavou", open: "record", say: "2, a stream near the bridge of the water pumping station, 11 July: 24 records from one stop. Barbs, a cichlid, a spiny eel, a climbing perch, and this killifish." },
        { at: [9.9, -1.9, 9.4], fold: true, metric: "none", years: [2002, 2002], collector: "lavou", shade: "rabi", say: "The whole catch: 254 records of at least 45 species. Electric catfishes, elephantfishes that sense their way with weak currents, a freshwater pipefish, and visitors from the sea." },
        { at: [9.9, -1.9, 9.4], metric: "none", say: "The filter off: the killifishes that anyone, in any year, has recorded here. No list from before the oil exists on this map. But whoever returns to these streams can now compare." },
      ]},
  ] },
  { id: "data", question: "Data nerd", blurb: "What a dot on a map can and cannot tell you.", stories: [
    // 2026-12-25: records at 0,0; counts from GBIF that day (cichlids 130, all life 1.43 million flagged ZERO_COORDINATE)
    { id: "data-null", ask: "Why are there lake fishes in the middle of the ocean?",
      bar: "The fishes at zero, zero",
      answer: "Nobody caught them there. Their places were missing, and a missing number was stored as 0. Latitude 0, longitude 0 is a real point, in the Atlantic, so that is where a map puts them.",
      turn: "Your turn: open a record from your own field on GBIF. Does its place match its words?",
      photo: { occurrence: "1457588327", caption: "Stomatepia mariae, a cichlid of Lake Barombi Mbo, Cameroon, 2015 (iNaturalist observation)." },
      lede: "130 cichlids, from lakes on two continents, share one spot in the Atlantic. The labels still know where they came from.",
      headline: "Null Island: the place where lost records go",
      reader: "Null Island is a joke among map makers: the island at latitude 0, longitude 0, where there is only water. Records end up there when a location is missing and a database writes a zero instead of leaving a blank. On December 25, 2026, GBIF held 1.4 million records of all kinds of life with these coordinates, 130 of them cichlids, which live in fresh and brackish water. The words on the labels are often still right. Forty-three of the cichlids say Barombi Mbo, a crater lake in Cameroon; most of the others that name a place were taken in Lake Tanganyika in 1947 by the Belgian ichthyologist Max Poll. Twenty-one have two mistakes: their coordinates are zero and their country is given as Costa Rica, but where a place is written on them, such as a lagoon at Villahermosa in Tabasco, it is in Mexico. GBIF marks such records with the flag “zero coordinate”, so they are easy to leave out before counting, as this map does. Better still is to read the label and put them back. Some mistakes are harder to see: a dot can sit on the wrong river and look perfectly at home.",
      route: { loose: true, stops: [
        { at: [0, 0], label: "Latitude 0, longitude 0" },
        { at: [9.388, 4.652], label: "Lake Barombi Mbo, Cameroon" },
        { at: [29.58, -4.35], label: "Nyanza, Lake Tanganyika, Burundi" },
        { at: [-92.93, 17.99], label: "Villahermosa, Tabasco, Mexico" },
      ] },
      script: [
        { at: [2, 2, 4.2], stops: [1], say: "1: latitude 0, longitude 0, open ocean off West Africa. On GBIF, 130 records of cichlids, fishes of rivers and lakes, have exactly this position." },
        { at: [0, 0, 9], stops: [1], ground: true, say: "Nobody caught them here. When a place is missing, some databases write 0 instead of a blank. Map makers call the spot Null Island. GBIF has 1.4 million records here, of every kind of life." },
        { at: [9.4025, 4.6614, 12.8], stops: [2], say: "But read the labels. 43 of the cichlids say Barombi Mbo: this crater lake in Cameroon, about 2 km across. Eleven cichlids live here and nowhere else on Earth." },
        { at: [29.5, -4.6, 7.2], stops: [3], say: "47 say Burundi. A Belgian survey led by Max Poll caught them in Lake Tanganyika in 1947, most of them off Nyanza." },
        { at: [-92.93, 17.99, 7], stops: [4], say: "21 say Costa Rica. But where a place is written on them, it is in Mexico, like a lagoon at Villahermosa. Two mistakes on one label." },
        { at: [-15, 6, 2.2], say: "One spot in the ocean, lakes on two continents. This map leaves zero positions out. The next time a dot looks odd, read its label before you believe it." },
      ] },
    // 2026-12-25: GBIF, CardObs (MNHN), a1d21898-1f56-4e38-8f71-e2b821187790: 1,840 records of 1976-01-01 at 39 places on the
    // Oyapock and 396 with days, September to November 1976; tetras (X2) with coordinates on 1 January 6,701, on 2 January 961
    { id: "data-newyear", ask: "Who caught 1,840 fishes on New Year's Day?",
      bar: "New Year's Day on the Oyapock",
      answer: "Nobody. They come from a long river, the Oyapock, and from the year 1976; the day, it seems, was never handed on. Many databases cannot store a year alone, so they write January 1. GBIF is full of such New Year's catches.",
      turn: "Your turn: click a few dots and look at the dates. How many fall on the first of a month?",
      photo: { occurrence: "6186023699", caption: "Hypomasticus despaxi, one of the fishes of the Oyapock, in French Guiana, 2023 (iNaturalist observation)." },
      lede: "39 places on a wild river, 260 km from end to end, all in one day. It must have been quite a party.",
      headline: "The busiest New Year's Day in fish science",
      reader: "The Oyapock is the river between French Guiana and Brazil. It is full of rapids; in the names of places on it saut means a rapid, and Trois Sauts, three rapids, is a village near its upper end. On GBIF 1,840 records of fishes from this river carry one collector, F. d'Aubanton of the museum in Paris, and one date: January 1, 1976. They come from 39 places between the mouth and Trois Sauts, about 260 km apart in a straight line and much further by canoe. Nobody can do that in a day. The same data set holds a clue. Another 396 records by the same collector from the same river do have days, and they run from September to November 1976. So there was an expedition in the autumn. Most likely the other fishes are from it too, or from another trip that year, and only the year reached the database. A date field often wants a day and a month. Where they are missing, a program puts in the first of each. It happens all over the world. Among tetras and their relatives GBIF has 6,701 mapped records from January 1, and 961 from January 2. The first days of the other months are too full as well: there a month was known, and no day. For a map this does no harm. But whoever wants to know when a fish breeds, when it migrates or in which season it was caught should leave out the first of January, and look twice at the first of any month. A good database can write 1976 and leave it at that. The date is then less exact, and more true.",
      script: [
        { at: [-52.2, 3.2, 7.4], bare: true, shade: "newyear", say: "The Oyapock, the river between French Guiana and Brazil. 1,840 fishes were recorded here at 39 places by one collector, on one day: January 1, 1976. What a day!" },
        { at: [-52.34, 3.1, 10], ground: true, bare: true, shade: "newyear", say: "Look at the river. There is forest on both sides and one rapid after the other. From the first place to the last it is 260 km as the crow flies. Nobody does that in a day." },
        { at: [-52.2, 3.2, 7.4], bare: true, shade: "autumn", say: "Here is a clue: more fishes, same river, same collector, but with real dates, from September to November 1976. So there was a long journey, and it was in the autumn." },
        { at: [-52.2, 3.2, 7.4], bare: true, shade: "newyear", say: "For the 1,840, it seems, only the year was handed on. A database that wants a day and a month then writes the first of January. Nobody lied. A blank was filled in." },
        { at: [-62, -8, 2.7], bare: true, shade: "january", say: "It happens everywhere. These tetras and their relatives were all caught on January 1, it says: 6,701 records. For January 2 there are 961." },
        { at: [-52.2, 3.2, 7.4], say: "On a map this does no harm. But if you ask when a fish breeds or migrates, leave the first of January out, and look twice at the first of any month." },
      ] },
    // 2026-12-25: GBIF 4990160130 and 4990147728 (ARMS-MBON, doi 10.14284/620, CC BY); that the name is wrong is our reading
    { id: "data-sweden", ask: "How did a desert fish turn up in Sweden?",
      bar: "The pupfish of the Skagerrak",
      answer: "It almost certainly did not. A computer matched seven scraps of DNA from the sea floor to the nearest name it knew, and the name was a pupfish that lives in one warm pool in Nevada.",
      turn: "Your turn: look up a fish you know on GBIF. Is there a dot where it cannot live? Open it and read how it got its name.",
      go: { href: "https://www.gbif.org/occurrence/4990160130", label: "The Swedish record on GBIF" },
      photo: { occurrence: "4596956459", caption: "A Devils Hole pupfish at home in Nevada, 2024 (iNaturalist observation)." },
      lede: "One of the rarest fishes on Earth has records from the coasts of Sweden and Slovenia. Read how they were made.",
      headline: "The pupfish that never went to Sweden",
      reader: "The Devils Hole pupfish lives in one warm pool in the Nevada desert. Yet GBIF has a record of it from the west coast of Sweden, 22 meters down, and another from the sea off Slovenia. Nobody saw a fish. In 2018 stacks of plates were left on the sea floor for months, as part of a European network that watches life on hard bottoms, and then everything that had settled on them was turned into DNA sequences. A computer compared each sequence with a library of known ones and gave it the best name it could find. In each of the two samples seven sequences, out of some 45,000 in one and 53,000 in the other, came back as Cyprinodon diabolis. The most likely explanation is that the real owner of that DNA is not in the library, or that the scrap was too odd to place, so the nearest name won. This is no reason to distrust DNA, which finds animals that no net or camera will. It is a reason to read how a record was made. These two say it openly: basis of record “material sample”, seven DNA sequence reads, and the name of the program that chose.",
      route: { loose: true, stops: [
        { at: [-116.2914, 36.4253], label: "Devils Hole, Nevada" },
        { at: [11.1119, 58.8763], label: "Off the west coast of Sweden, 22 m deep", date: "April to September 2018" },
        { at: [13.5673, 45.5188], label: "Off Slovenia, 9 m deep", date: "August to November 2018" },
      ] },
      script: [
        { at: [-51, 58, 1.6], stops: [1, 2, 3], say: "Three places where GBIF has the Devils Hole pupfish. 1 is Nevada. 2 is Sweden. 3 is Slovenia. Two of them are in the sea, and this map leaves those out, so the numbers mark them." },
        { at: [-116.2914, 36.4253, 13], stops: [1], ground: true, say: "1 is right. This fish lives in one flooded crack in the Nevada desert, in water of 33 °C, and nowhere else in the wild." },
        { at: [11.1119, 58.8763, 8.5], stops: [2], ground: true, say: "2 is 22 meters down off the Swedish coast. Nobody saw a fish. Stacks of plates stood on the sea floor from April to September 2018, and all that settled on them was read as DNA." },
        { at: [13.5673, 45.5188, 8.5], stops: [3], ground: true, say: "3 was made the same way. A computer compares each scrap of DNA with a library and gives it the best name it finds. In both samples, seven scraps out of about 50,000 came back as this pupfish." },
        { at: [-51, 58, 1.6], stops: [1, 2, 3], say: "Probably the true owner is missing from the library, so the nearest name won. The records say all this themselves: “material sample”, seven reads, the program's name. Read how a dot was made before you believe it." },
      ] },
    // 2026-12-25: counted from basin-richness.json and basin-study.json that day (level 6 basins with a fish record: 10,041)
    // 2026-12-26: counted at GBIF for the 19 families of emptynote.ts, with a date and a position, without copies (FishBase; the
    // second copy of Tervuren's records). The dots are the CC0 and CC BY records among them. Sources: the Royal Museum for
    // Central Africa on its fish collection; Wamuini Lunkayilakio and others 2010 (Cybium 34); GBIF dataset 90b6055a (Uganda);
    // Kullander and Fang 2008. "Published by" is not "collected by": step 4 is there for that reason
    { id: "data-who", ask: "Who drew this map?",
      bar: "Whose nets, whose map",
      answer: "The people who collected, and the museums that shared. Of the mapped fish records from DR Congo up to 1960, 97% come from one museum in Belgium. In Uganda, four in five records since 2000 come from the country's own scientists.",
      turn: "Your turn: go to a river you know and click a dot. Who collected that fish, and when?",
      go: { href: "/ichthyologists?who=kullander", label: "Who is Sven Kullander?" },
      photo: { occurrence: "5153375863", caption: "Somebody's hand is behind every dot: Distichodus lusosso in DR Congo, April 2025 (iNaturalist observation)." },
      lede: "Every dot is a fish that somebody caught, labeled, kept and shared. Follow the hands behind the dots, and the map looks different.",
      headline: "Whose nets drew the map",
      reader: "A map of fish records looks like a map of fishes. It is also a map of people: who had a net, who was sent where, and who later typed the labels into a computer. For this story we counted the records of 19 mostly freshwater fish families at GBIF, on December 26, 2026, leaving out records that are there twice. DR Congo was a Belgian colony until June 30, 1960. Up to that year 13,904 dated records have a position on the map, and 97% of them were published in Belgium, nearly all by the museum in Tervuren. Officials in the colony were instructed to send fishes there, and expeditions added more. The museum's own history of the collection names no local helpers. Since 2000 Belgium still publishes 60% of the country's records, but the country of the museum does not tell who stood in the river. The name written most often on these newer labels is that of Soleil Wamuini Lunkayilakio, of the teachers' college at Mbanza-Ngungu in DR Congo, who surveyed the Inkisi River between 2005 and 2008 and reported 61 species. Most of those records reach GBIF through Belgium too. Next door it is different. Uganda has 16,294 records since 2000, and 81% were published in Uganda. Many come from old survey files on the computers of its fisheries scientists, which Laban Musinguzi and others gathered and put online. In Gabon only 18 mapped records are from before 1961, and 4,848 are from 2000 or later. So one history does not explain all of Africa. Nor is it only about colonies. In Myanmar 60% of the mapped and freely shared records carry the name of Sven Kullander, Fang Fang or Ralf Britz, all from between 1993 and 2015. In Brazil 83% of the mapped records up to 1960 are in museums in the United States; of those since 2000, 91% were published in Brazil. Some care is needed. Many records have no date, and some of them are old. Many old ones have no position: of 140 dated records from Gabon up to 1960, only 18 can be mapped. And what nobody has put online is missing here, however good it is.",
      script: [
        { at: [23, -1.6, 4.1], bare: true, shade: "whoCongoOld", say: "DR Congo, up to 1960. Each dot is a place where somebody caught fishes. 97% of these 13,431 records come from one museum: Tervuren, in Belgium, which ruled the Congo until that year." },
        { at: [18.5, -4, 5.4], bare: true, shade: "whoCongoOld", say: "Who sent them? Officials in the colony were instructed to send fishes to Tervuren, and expeditions added more. The museum's history of the collection names no local helpers." },
        { at: [23, -1.6, 4.1], bare: true, shade: "whoCongoNew", say: "The same country since 2000: 8,288 records. Belgium still publishes most of them. But where a museum stands does not tell you who stood in the river." },
        { at: [15.1, -5.3, 7.6], bare: true, shade: "whoWamuini", say: "These 1,158 carry the name of Soleil Wamuini Lunkayilakio, of the college at Mbanza-Ngungu in DR Congo, who surveyed the Inkisi River. Most of them, too, reach the map through Belgium." },
        { at: [32.4, 2, 5.8], bare: true, shade: "whoUganda", say: "Next door, Uganda since 2000. These 11,145 records were shared by Uganda itself. Many had been sitting in survey files on its fisheries scientists' computers, until they were gathered and put online." },
        { at: [11.7, 0.1, 5.9], bare: true, shade: "whoGabon", say: "Gabon since 2000: 4,532 records. Up to 1960 only 18 can be mapped. So the Congo's history is not everyone's history. Each country's map has its own." },
        { at: [96.5, 22, 4.5], bare: true, shade: "whoMyanmar", say: "Myanmar, every year: 3,323 records, about half of them from the land of the Irrawaddy. Now keep only the ones collected by three people and those who traveled with them." },
        { at: [96.5, 22, 4.5], bare: true, shade: "whoTeam", say: "1,989 are left. Sven Kullander, Fang Fang and Ralf Britz stand behind 60% of this map. For danios in the northern Irrawaddy it is 86 of 99. A small team can draw a country." },
      ] },
    { id: "data-pale", ask: "Is a pale river empty, or has nobody looked?",
      bar: "Few fishes, or few people?",
      answer: "Mostly nobody has looked. Of 6,231 basins with fewer than 25 recorded species, 5,014 have too few records to tell. In only 338 has the search been thorough enough to say: few fishes live here.",
      turn: "Your turn: press Layers and switch between “Fish species, all maps” and “How well studied, all fishes” over your own country.",
      photo: { occurrence: "6413041154", caption: "An Arctic char, Salvelinus alpinus, from Iceland, a land of few freshwater fishes, 2026 (iNaturalist observation)." },
      lede: "Two maps from the same records. One counts the fishes, the other asks whether anyone has searched.",
      headline: "Few fishes, or few people looking?",
      reader: "A map of species counts looks like a map of nature. It is also a map of roads, universities and museums. This story lays two maps from the same GBIF records over each other. The first colors each river basin by the number of fish species recorded in it. The second asks how complete that list is likely to be: if the next hundred records would hardly add a species, the basin counts as well studied; if almost every new record is a new species, nobody can tell yet. On December 25, 2026, there were 10,041 medium-sized basins with at least one fish record. In 6,231 of them fewer than 25 species were recorded, and those are the pale ones. For 5,014 of these the second map says: too few records to tell. Only 338 are well studied and still have a short list, many of them in the north of Europe and North America, where the ice left few fishes. So two basins of the same pale color can mean opposite things. The method is sample coverage (Chao and Jost, 2012).",
      script: [
        { say: "Fish species recorded in each river basin, over all the maps of this site. Dark means many. It looks like a map of nature. Is it?" },
        { at: [18, 64.5, 4.2], say: "Northern Scandinavia: light green. Few species are recorded in these rivers, fewer than 50 in nearly all of them." },
        { at: [18, 64.5, 4.2], metric: "fish_studied", say: "The same place, another question: how well has anyone searched? Where it is dark green, the short list can be trusted. The ice left few fishes here." },
        { at: [20, -9, 4.2], say: "Angola and the south of the Congo basin: light green too, in many places. The same color, so the same story?" },
        { at: [20, -9, 4.2], metric: "fish_studied", say: "No. Here most basins have too few records to tell. Pale means that hardly anyone has looked, or that the finds are not on GBIF." },
        { at: [10, 25, 1.8], metric: "fish_studied", say: "The world. In four of every five basins with a short list, there are too few records to tell. Before you call a river poor, ask who has been there." },
      ] },
    { id: "sci-firstyear", ask: "Who found this fish in 177 rivers?",
      bar: "The blackspotted topminnow, first records",
      answer: "People with nets, most of them between 1925 and 1950. In 1925, 19 of its 177 river basins had a record; by 1950, 97 did. The fish did not spread: people went and looked.",
      turn: "Your turn: find a green, orange or red basin. Is it at the edge of the range, or a gap in the middle?",
      photo: { occurrence: "6130703577", caption: "A blackspotted topminnow, Fundulus olivaceus, from Louisiana, 2026 (iNaturalist observation)." },
      lede: "A native fish seems to spread across a map for 180 years. It never moved. Follow the people who did." ,
      headline: "A century of collecting the blackspotted topminnow",
      reader: "Color each river basin by the year in which a fish was first recorded there, and a native species looks like an invader: one basin, then a few, then a wave. The blackspotted topminnow, Fundulus olivaceus, did no such thing. It lived in these streams all along, and the map shows when somebody came with a net. The first was Charles A. Hentz, who took one in Alabama, probably near Florence, in 1844. David Storer in Boston named the species from that single fish the year after, and it is still in Harvard's museum. For eighty years little followed. Then came the surveys. The labels name an expedition of the University of Oklahoma's museum in 1927, and the initials TVA and WPA, two agencies of the New Deal, in the 1930s. In the summers of 1938 and 1939 J. D. and R. Y. Black went from stream to stream through Arkansas and took this fish at 54 places. The same catch now has records from two collections, in Michigan and in Texas, a reminder to count places and not only records. To tell a spreading fish from spreading collectors you need more than first dates: old searches that found nothing, or a fish that suddenly turns up in streams which had been fished for years.",
      script: [
        { say: "The blackspotted topminnow, a killifish of the southeastern United States. Each basin is colored by the year of its first record there. It looks like an invasion. It is not." },
        { at: [-87.66, 34.83, 9.8], open: "record", say: "It begins with one fish, taken by Charles A. Hentz in 1844, probably near Florence, Alabama. The species was named from this very specimen, and it is still in Harvard's museum." },
        { at: [-88.5, 34, 5], fold: true, spread: [1880, 2025], ms: 22000, say: "The years from 1880: each basin takes its color in the year of its first record there. Watch the 1930s." },
        { at: [-92.4, 34.9, 6.8], bare: true, shade: "black", say: "Behind that wave are people. In the summers of 1938 and 1939 J. D. and R. Y. Black went from stream to stream through Arkansas and found this fish at 54 places." },
        { at: [-88.5, 34, 5], say: "19 basins by 1925, 97 by 1950, 177 today. The fish was there all along; people went and looked. Before you call a fish an invader, ask who was looking, and when." },
      ]},
  ] },
  { id: "maps", question: "Cartographer", blurb: "The lines we draw, and the blank spaces.", stories: [
    // 2026-12-25: one fish on countries, then on its river's land
    { id: "map-borders", ask: "Why draw fishes by river instead of by country?",
      bar: "One fish, 11 countries, one river",
      answer: "Because fishes follow water. The schraetzer has records in 11 countries, but shading those puts it on the Baltic coast. Shade one river's land, the Danube's, and it fits.",
      turn: "Your turn: click any basin and press River system. How many countries share it?",
      photo: { occurrence: "5760969805", caption: "A schraetzer, Gymnocephalus schraetser, from Upper Austria, 2025 (iNaturalist observation)." },
      lede: "A striped perch of the Danube, drawn twice: once with the lines people made, once with the lines water made.",
      headline: "One fish, eleven countries, one river",
      reader: "Many books and checklists say where a fish lives by naming countries. For a freshwater fish that is a blunt tool. The schraetzer, a striped relative of the ruffe and the perch, lives in the Danube and its tributaries. GBIF has records from eleven countries, and a map that shades them reaches from the North Sea to the Donets, over rivers the fish has never been recorded in. Shade the land that drains into the Danube instead and the picture is simple: one river system, one fish. Nineteen countries share that land, which makes it the most international river basin in the world. Its edge, the divide, is a line nobody drew. In southern Germany it runs a few kilometers from the upper Danube: rain on one side goes to the North Sea, rain on the other to the Black Sea. People have cut through it, though. Since 1992 a canal has joined the Main, which flows to the Rhine, to the Danube, and other fishes, among them the tubenose goby, have used it to cross from one side of Europe to the other. One dot shows how records go wrong: the westernmost, at the Danube's source, holds a dozen museum fishes whose labels name the Timiș, a river in Romania. Basins have their own limits as a way to draw life: they say nothing about warmth, depth or dams, and an old divide can hold a fish long after the river has changed.",
      script: [
        { at: [20, 49, 4], metric: "none", shade: "schraetzer", say: "The schraetzer, a striped perch with records in 11 countries. Shade them all, as many books do, and it seems to live from the North Sea to eastern Ukraine." },
        { at: [18.6, 46.3, 4.7], metric: "none", trace: "system", say: "Now the same dots on the land that drains to one river, the Danube. The fish lives in this river and its tributaries. One shape explains every country on the list." },
        { at: [9.2, 48.35, 7.4], metric: "none", trace: "system", say: "The edge of that shape is the divide. Rain on one side of these German hills ends in the North Sea, on the other in the Black Sea. Beware the last dot in the west: its fishes came from Romania, by their labels, and were placed at the Danube's source." },
        { at: [11.35, 49.1, 8], metric: "none", trace: "system", say: "People can redraw it. Since 1992 a canal here has joined the Rhine's side to the Danube's, and other fishes, such as the tubenose goby, have crossed." },
        { at: [18.6, 46.3, 4.7], metric: "none", trace: "system", say: "19 countries share this land, more than any other river basin in the world. A fish knows none of them. That is why this map is drawn in rivers." },
      ] },
    // 2026-12-25: counted from basin-richness.json that day: basin 622 (level 3) and the 371 level 6 basins inside it
    { id: "map-size", ask: "How big should a river basin be?",
      bar: "One river, 371 rivers",
      answer: "As big as your question. Drawn as one basin the Amazon has 3,264 recorded fish species. Cut into 371 pieces, the middle one has 79. Both numbers are right, and they make two different maps.",
      turn: "Your turn: press Layers and change the size of the basins over a river you know. Which size tells you something new?",
      photo: { occurrence: "6163124570", caption: "An oscar, Astronotus ocellatus, from Brazil, 2026 (iNaturalist observation)." },
      lede: "The same records of the same fishes, on basins of two sizes. The map changes, and so does what you would say about it.",
      headline: "One Amazon, or 371?",
      reader: "Where does one river end? Every stream has a basin of its own, and that basin is part of a bigger one, up to the sea. So whoever draws a map of basins has to choose a size, and the choice changes the picture. Drawn as a single basin, the Amazon is the richest patch on Earth: on December 25, 2026, this site's maps held records of 3,264 fish species in it. Cut the same land into 371 medium-sized basins and the dark patch falls apart. The richest piece has 826 species, the middle one 79, and most of the dark ones lie along the big rivers and near the towns, where people have collected. Nothing in the data has changed. Geographers call this the modifiable areal unit problem: the answer depends on the shapes in which you count. Neither map is wrong. Large basins are good for asking which fishes a whole river system shares. Small ones show where the records come from and where they are missing. But never compare a count from a large basin with one from a small basin: the bigger patch nearly always wins.",
      script: [
        { level: "03", say: "The world in large river basins, colored by the number of fish species recorded in each. The Amazon is one dark patch: 3,264 species, more than any other." },
        { at: [-62, -5, 4.2], level: "03", say: "Seen like this, every corner of the Amazon looks as rich as the next." },
        { at: [-62, -5, 4.2], level: "06", say: "Now the same records on smaller basins, 371 in place of one. The dark patch falls apart. The richest piece has 826 species. The middle one has 79." },
        { at: [-60.2, -3.1, 6.2], level: "06", say: "Dark along the big rivers and around Manaus, where people have collected for two centuries. Paler away from them. The large basin hid this." },
        { at: [20, -2, 4.2], level: "03", say: "The Congo in large basins: dark again, and again it looks well known." },
        { at: [20, -2, 4.2], level: "06", say: "And in smaller ones. Neither map is wrong. Large basins show what a river system shares, small ones show where the records come from. Just never compare a large basin's count with a small one's." },
      ] },
    // 2026-12-25: GBIF that day: 1,194 records with a place, 700 from iNaturalist, 699 of them blurred, 521 in one square. The
    // museum places are not opened or named (some of these pupfishes are threatened)
    { id: "map-square", ask: "Why do these fishes live in a perfect square?",
      bar: "The square pupfish",
      answer: "They do not. They live in a few springs. iNaturalist hides the exact place of threatened species by moving each dot to a random point in a square of 0.2 degrees, about 18 by 22 km here.",
      turn: "Your turn: click a dot inside the square. What does its record say about how exact the place is?",
      photo: { occurrence: "6178856915", caption: "An Amargosa pupfish, Cyprinodon nevadensis, 2026 (iNaturalist observation, its place blurred)." },
      lede: "Hundreds of pupfishes in the Nevada desert, spread evenly over dry land, with edges as straight as a ruler. Something is wrong, on purpose.",
      headline: "The square in the desert: a map that hides on purpose",
      reader: "The Amargosa pupfish lives in warm springs and short streams east of Death Valley. On this map it seems to live in a square, on dry hills as much as in water. The square is real, but it is not the fish's doing. When a species is threatened, or when an observer asks for it, iNaturalist does not publish the exact place. It publishes a random point somewhere in a cell of 0.2 by 0.2 degrees, and says so: “coordinate uncertainty increased to protect threatened taxon”. On December 25, 2026, GBIF held 700 records of this fish with a place from iNaturalist. All but one were blurred, and 521 of them fell into the same cell, enough to draw its edges. This is a good thing for the fish, which can be harmed by too many visitors or by collectors. For a map it means that a dot may be up to 28 km from the truth. Here the blur stays small beside a large river basin, but it can move a fish into the wrong small one. So before you measure anything from a dot, look at the uncertainty its record states.",
      script: [
        { at: [-116.3, 36.5, 9.6], shade: "square", say: "Amargosa pupfish in the Nevada desert. Hundreds of dots, spread evenly, with edges as straight as a ruler. No fish lives like that." },
        { at: [-116.3, 36.5, 10.2], ground: true, say: "Look at the ground. Most of the dots lie on dry hills and gravel. The fish lives in the warm springs and short streams between them." },
        { at: [-116.3, 36.5, 9.6], years: [1880, 2000], say: "Only records up to the year 2000, nearly all from museums. The square is gone. What is left are the places where people did find the fish." },
        { at: [-116.3, 36.5, 9.6], shade: "square", say: "The square is iNaturalist's. It hides the exact place of threatened species: each dot goes to a random point in a cell of 0.2 degrees. Of its 700 records of this fish, 699 are blurred." },
        { at: [-116.3, 35.9, 9.6], shade: "square", say: "Further south, a second square. Blurring protects the fish. But a dot can be up to 28 km from the truth, so read its uncertainty before you measure anything from it." },
      ] },
    // 2026-12-26: Forbes & Richardson 1908 (The Fishes of Illinois, and its atlas, BHL item 51920); bigeye chub: Warren & Burr
    // 1988 (Ohio J. Sci. 88: 181), Tiemann and others 2022 (doi 10.1080/02705060.2022.2085199); mosquitofish: Smith 1965
    // (Biological Notes 54, Illinois Natural History Survey). Records: GBIF, 2000 on, CC0 and CC BY, one with a wrong
    // longitude left out (White River at Azalia is in Indiana)
    { id: "map-illinois", ask: "What did the fish maps of 1908 already know?",
      bar: "The fish maps of 1908",
      answer: "That a map of a fish is also a map of where people looked. Stephen Forbes and Robert Richardson printed every place they had searched in Illinois, and asked readers to compare each fish with it. That is why their dots can still be set beside today's.",
      turn: "Your turn: zoom in on eastern Illinois and click the dots. Which bigeye chubs are old, and which are from after the return?",
      photo: { occurrence: "5840170262", caption: "A bigeye chub, Hybopsis amblops, in eastern Illinois, 2025 (iNaturalist observation). For thirty years nobody had found one in the state." },
      scan: { src: "/stories-media/illinois/map-4-1908.jpg", width: 900, height: 1550, href: "https://www.biodiversitylibrary.org/page/14992352",
        alt: "Printed map of the rivers of Illinois, titled IV, Water Courses and Distribution of Collections, with several hundred red dots along the streams.",
        caption: "Map IV of the atlas of 1908. Every red dot is a place where they had looked for fishes.", credit: "See the page in the Biodiversity Heritage Library", from: "Copy: University of Illinois Urbana-Champaign. Public domain." },
      lede: "More than a century ago, two naturalists drew 98 maps of fishes. The most important one shows no fish at all.",
      headline: "The map to read first",
      reader: "In 1908 the state of Illinois published a book on its fishes, by Stephen Forbes and Robert Richardson, with an atlas. It has 98 maps of fishes, one for each kind, with a dot for every place where it was found. Before them stands Map IV, with red dots for all the places where anyone on the survey had fished. The atlas says why: For an accurate idea of the significance of these species maps, each should be compared with Map IV. Without it, nobody can tell a place without the fish from a place where nobody looked. The collecting had taken from 1876 to 1903, with more than 200,000 fishes from more than 450 places. High-school teachers fished the streams near them for the survey, and got a named set of specimens for their school in return. Then the authors put the maps to work. They saw that many fishes, such as the common shiner, were nearly missing in the flat south of the state, although people had looked there. They compared the maps with a map of the glaciers and found a match: on the land left by an older glacier, fine clay keeps the streams muddy. We read the dots of four of the maps from the scanned pages and placed them by the county lines, to within a few kilometers. For the common shiner we found 159; the book says 161 places. Where dots are printed over each other, a few are missed. Beside them are records from 2000 on, from GBIF, shared freely (CC0 or CC BY). The bigeye chub was on 53 dots in 1908. It needs clear water and clean gravel. By the late 1950s it had gone from most streams, mostly because of silt from farmland, and after 1961 nobody found it in Illinois. In the 1990s it turned up again in the Little Vermilion River, and it has spread since in the streams of the Vermilion and its neighbors. In the other rivers where it lived in 1908, the Kaskaskia, the Embarras, the Little Wabash and the Big Muddy, there is no record from this century, although other fishes of the carp and sucker order were recorded there at more than 300 places. So there the empty space means something. The mosquitofish went the other way. In 1908 it had 14 dots, 11 of them in the far south. A list of 1965 says that it was found elsewhere only because people had released it. Now it is recorded from the south to the Chicago area. The last map of the story is a Map IV for our own time: 3,373 places with records of the carp and sucker order from 2000 on. Read it first.",
      script: [
        { at: [-89.2, 40.35, 5], bare: true, shade: "ilLooked", say: "Illinois, 1908. Stephen Forbes and Robert Richardson print 98 maps of fishes. But first they print this one, with no fish on it: every place where they had looked." },
        { at: [-89.2, 40.35, 5], bare: true, shade: "ilShiner", say: "“Each should be compared with Map IV”, says the atlas. Here is the common shiner. The south is nearly empty, though they had looked there. Their reason: an old glacier left fine clay, and muddy streams." },
        { at: [-88.7, 40, 5.5], bare: true, shade: "ilChub1908", say: "1908: the bigeye chub, a small fish that needs clear water. 53 places. Then silt from the fields filled the streams. After 1961 nobody found it in Illinois." },
        { at: [-88.7, 40, 5.5], bare: true, shade: "ilChubNow", say: "It came back. In the 1990s it turned up in the Little Vermilion River, and these are its records from 2000 on. In the rivers farther south, people have recorded other fishes at more than 300 places, but no bigeye chub." },
        { at: [-89.2, 40.35, 5], bare: true, shade: "ilMosq1908", say: "1908: the mosquitofish, 14 places, most of them in the far south." },
        { at: [-89.2, 40.35, 5], bare: true, shade: "ilMosqNow", say: "From 2000 on: the mosquitofish up to Chicago. People had carried it north and released it. The same old map shows one fish that shrank back and one that spread." },
        { at: [-89.2, 40.35, 5], bare: true, shade: "ilLookedNow", say: "And a Map IV for our time: where fishes of the carp and sucker order were recorded from 2000 on. Read it before you believe any empty space. That rule is from 1908, and it still holds." },
      ] },
    // 2026-12-25: USGS, Two Ocean Pass (Koel and others 2020, Water 12:1629); distances as on the sign there
    { id: "map-divide", ask: "How did a trout swim over the Rocky Mountains?",
      bar: "The trout and the Continental Divide",
      answer: "Through a wet meadow. At Two Ocean Pass in Wyoming one creek splits in two: half runs to the Pacific, half to the Atlantic. When the meadow floods in spring, a fish can cross from one side of the continent to the other.",
      turn: "Your turn: press Layers, choose the satellite background, and follow each half of the creek. Which rivers do they reach?",
      check: "Pacific Creek reaches the Snake, then the Columbia and the Pacific. Atlantic Creek reaches the Yellowstone, then the Missouri, the Mississippi and the Gulf of Mexico.",
      photo: { occurrence: "6333896685", caption: "A Yellowstone cutthroat trout, Oncorhynchus virginalis, held by an angler in Wyoming, 2026 (iNaturalist observation)." },
      lede: "The line that parts a continent has a hole in it. It is wide enough for a fish.",
      headline: "The creek that runs to two oceans",
      reader: "The Continental Divide is the most famous line on the map of North America. Rain on one side of it goes to the Pacific, rain on the other to the Atlantic, and no river crosses it. For a fish it should be a wall. Yet the cutthroat trout of Yellowstone lives on both sides, in the Snake river, which runs to the Pacific, and in Yellowstone Lake, whose water ends in the Gulf of Mexico. And it cannot have come up to the lake from below: there the river drops over the Lower Falls, 94 meters high. The answer lies in a meadow south of Yellowstone National Park. At Two Ocean Pass, about 2,480 meters above the sea, a small stream comes down to the divide and splits. One half, Pacific Creek, runs to the Snake; the other, Atlantic Creek, to the Yellowstone. An old sign there gives the way that is left: 1,353 miles to the Pacific, 3,488 to the Atlantic. The pass is so flat that the meadow floods in wet springs, and a fish can swim across. The trout probably did so after the ice of the last glaciation had melted, some 14,000 years ago. Two things follow for a map of river basins. The lines on it are where water parts, and nearly always they part fishes too. But a line is only as good as the ground under it. This door may still be in use: lake trout, brought by people to lakes on the Pacific side, turned up in Yellowstone Lake in 1994, and researchers have shown that they could have come this way, though they may also have been carried.",
      route: { loose: true, stops: [{ at: [-110.175, 44.0425], label: "Two Ocean Pass" }, { at: [-110.496, 44.718], label: "The Lower Falls of the Yellowstone" }] },
      script: [
        { at: [-110.5, 43.8, 6.3], say: "Trout around Yellowstone, one species, on two sides of a line. Rain on the west side runs to the Pacific, rain on the east side to the Atlantic." },
        { at: [-110.75, 43.5, 6], trace: "system", say: "The Pacific side: the Snake, and all the land whose water reaches the Columbia. The edge of the color is the Continental Divide. No river crosses it. So how did a trout?" },
        { at: [-110.496, 44.718, 12.5], ground: true, stops: [2], say: "Not from below. Under Yellowstone Lake the river drops 94 meters over the Lower Falls. No fish comes up here. And yet the lake above has always had this trout." },
        { at: [-110.175, 44.0425, 12.8], ground: true, stops: [1], say: "Here is the door: Two Ocean Pass. A creek comes down to this meadow and splits. One half runs 2,200 km to the Pacific, the other 5,600 km to the Atlantic." },
        { at: [-110.3, 44.2, 7.6], stops: [1, 2], say: "In a wet spring the whole meadow is under water, and a fish can swim over. After the last ice age the trout did. A line on a map is only as good as the ground under it." },
      ] },
    // 2026-12-25: Antognazza and others 2016, Ecology and Evolution (native rivers; 509 fish from the Kennet into the Severn in 1956)
    { id: "map-rhine", ask: "What does a fish in the Thames know about the Rhine?",
      bar: "The barbel and the drowned rivers",
      answer: "That the two were once joined by land. The barbel cannot cross the sea, yet it is native to a few English rivers, all of them running east. They are what is left of a country that is now under the North Sea.",
      turn: "Your turn: look at Ireland and the west of Scotland. Any barbel there? What would it have taken?",
      check: "No native ones. It would have taken a river that joined the Rhine before the North Sea rose, as the rivers of eastern England did, or people: in 1956 barbel were moved from the Kennet to the Severn.",
      photo: { occurrence: "6906754636", caption: "A barbel, Barbus barbus, in a landing net in England, November 2026 (iNaturalist observation)." },
      lede: "Some maps are drawn on paper. This one is drawn in fish, and it shows a land that is no longer there.",
      headline: "A fish that remembers dry land",
      reader: "The barbel is a strong fish of fast rivers, with four feelers at its mouth. It dies in salt water. It lives in the Rhine, the Meuse and the Elbe, and it lives in England. How did it get over the sea? It did not have to. During the ice ages so much water was locked up in ice that the sea stood far lower, and the southern North Sea was land. The Thames and the Rhine flowed over it, and at times met in one great river that ran out through what is now the Channel. When the ice melted the sea rose, and cut Britain off for good. Fishes that had come across stayed in the rivers they were in. You can still see which those were. The barbel is native only to rivers that run to the east: the Thames, the Trent, the Yorkshire Ouse and their tributaries. In the west and the south it was missing, until people carried it. From the 1890s it was put into the Hampshire Avon. In 1956 anglers moved 509 barbel from the Kennet, which belongs to the Thames, to the Severn, which runs to the west. They did very well, and today the Severn is one of the best known barbel rivers in the country. The records on this map tell of it: the oldest from the Severn that has a place and a date is from 1964. So a dot in the east and a dot in the west can look the same and mean different things. One is a trace of a lost river. The other is the work of a few people with a tank on a lorry.",
      route: { loose: true, stops: [{ at: [-0.6, 51.6], label: "The Thames" }, { at: [-1.1, 53.3], label: "The Trent and the Yorkshire Ouse" }, { at: [-2.4, 52.4], label: "The Severn", date: "1956" }] },
      script: [
        { at: [3.5, 50.8, 5], say: "The barbel, a strong fish of fast rivers. It has thousands of dots in France and Germany, and some in England. But it dies in salt water. How did it get across?" },
        { at: [2.6, 52.6, 5.7], stops: [1, 2], say: "It did not cross. In the ice ages the sea stood so low that this was land. The Thames and the Rhine ran over it, and at times they joined. Fishes could move from one to the other." },
        { at: [-1, 52.6, 6.4], stops: [1, 2], say: "Then the sea came back. The barbel stayed in the rivers it had reached: 1, the Thames, 2, the Trent and the Yorkshire Ouse. All of them run to the east, toward the lost land." },
        { at: [-2.4, 52.4, 7.4], stops: [3], say: "3, the Severn, runs to the west. It never had barbel, until people brought 509 of them in tanks in 1956. The oldest dated record from it on this map is from 1964." },
        { at: [-1, 52.6, 5.9], stops: [1, 2, 3], say: "So two dots can look the same and mean different things. One in the west is somebody's work. One in the east is a memory of dry land where the North Sea is now." },
      ] },
    { id: "sci-gaps", ask: "Where has almost nobody looked?",
      bar: "Where to survey next",
      answer: "In 8 of these 119 basins there is no characin record at all, and 17 more have 20 or fewer, while the rivers around them are well recorded.",
      turn: "Your turn: click a dashed basin. What has been found just up- or downstream of it?",
      photo: { occurrence: "6185408947", caption: "Serrasalmus elongatus, a piranha, from Amazonas, Brazil, 2026 (iNaturalist observation)." },
      lede: "Between rivers with thousands of records lie some with none. They are the best places left to look." ,
      headline: "The holes in the map of the Amazon",
      script: [
        { bare: true, say: "The lowlands of three great rivers in the Amazon, the Madeira, the Purus and the Juruá. In blue basins people have recorded many tetras and piranhas. In gray ones, not one." },
        { bare: true, find: "gap", say: "Here is one: {here} records, but {records} in the basins just up and down the same rivers. The fishes will not have left a hole. Nobody has looked, or nobody has published it.", otherwise: "Dashed outlines mark basins with few records but records up- or downstream on the same rivers." },
        { at: [-63, -8, 5.2], fold: true, say: "The dots follow the rivers that boats can travel. So an empty basin does not mean no fish. It means: start here, if you want to find something that nobody has written down." },
      ]},
  ] },
  { id: "how", question: "How do I…?", blurb: "The site's tools, each shown working in under a minute, then left open for you.", stories: [
    { id: "how-localities", full: true, lede: "Records that are not on GBIF, from a survey, a paper or another database, put on the map beside the GBIF records.",
      headline: "Put records from another source on the map",
      reader: "Not every record is on GBIF. The US Geological Survey keeps its own database of fishes found outside their native range (Nonindigenous Aquatic Species, NAS), and its records can be downloaded as a file. Your localities reads a list like that: pasted text, a CSV or spreadsheet, GeoJSON, GBIF search results or JSON records such as NAS's. It finds the latitude and longitude columns, checks every row (impossible values, swapped coordinates, points at sea) and puts the points on the map in their river basins, beside the GBIF records. Here: the NAS records of the bluefin killifish, Lucania goodei, a Florida fish now living in Texas. Your points stay in your browser; download them with their basins, print a page, or save the list to open again. NAS records: U.S. Geological Survey, Nonindigenous Aquatic Species Database, Gainesville, Florida (copy of December 14, 2026).",
      script: [
        { say: "The bluefin killifish, a Florida fish now living in Texas: the dots are its GBIF records. Records from other sources can join them.", ui: [{ wait: 1500 }, { click: "#btn-localities" }] },
        { say: "Your localities takes a list of places from anywhere. Here, the USGS Nonindigenous Aquatic Species (NAS) records for Lucania goodei in Texas, as NAS sends them (copy of December 14, 2026).",
          ui: [{ fill: "#loc-text", sample: "nas-lucania-goodei-tx.json" }, { wait: 1800 }, { click: "#loc-read" }] },
        { say: "It finds the coordinate columns by itself and checks every row: accepted, accepted with a note, or rejected, with the reason.", ms: 9000 },
        { say: "The points go on the map in their river basins, beside the GBIF dots: places where NAS has the fish and GBIF does not stand out.", ms: 9000 },
        { say: "Your points stay in this browser. Download them with their basins, print a page, or save the list to open again. Try your own: paste a list or open a file." },
      ]},
    { id: "how-checklist", full: true, lede: "A species list from a paper, a club's auction or a museum ledger, checked against the Catalogue of Life and found on the maps.",
      headline: "Check a species list",
      reader: "Species lists come from everywhere: a table in a paper, a club's auction list, a museum ledger, an old stock list. Check a paper or species list, under Search, finds the names in any text, even written with an abbreviated genus, and matches each to the Catalogue of Life: accepted names, old names that are now synonyms, and likely misspellings, with a one-click correction. Each name links to the maps that have it, with its records and basins, and the table can be copied. Here: a killifish auction list with an old genus name and a common misspelling.",
      script: [
        { say: "A species list from anywhere: a table in a paper, a club's auction list, a museum ledger. Check a paper or species list is under Search.", ui: [{ wait: 1200 }, { click: "#checklist-open" }] },
        { say: "Paste the text as it is. This one is a killifish auction list, with an old genus name and a common misspelling.",
          ui: [{ fill: "#checklist-text", text: "Spring auction, killifish: Aphyosemion australe (pair); Fundulopanchax gardneri; A. striatum; Roloffia ogoensis Radda, 1971; Nothobranchius rachowi; Nothobranchius guentheri; Epiplatys annulatus; Aplocheilus lineatus" },
            { wait: 1800 }, { click: "#checklist-find" }] },
        { say: "Every name is matched to the Catalogue of Life: accepted names, old names now synonyms, and likely misspellings with a correction to accept.", ms: 10000 },
        { say: "Each name links to the maps that have it, with its records and basins; copy the table for your own list. Try your own list now." },
      ]},
    { id: "how-trace", full: true, lede: "Where a river's water goes, where it comes from, and the whole river system, from any basin.",
      headline: "Trace a river",
      reader: "Every river basin on the map knows where its water flows. Open a basin and the details panel offers three traces: Downstream lights each basin the water passes through on its way to the sea; Upstream lights every basin that drains into it; River system shows the whole catchment, from the headwaters to the mouth. With a level 6 basin open, the panel also lists the species recorded up- and downstream. Here: the Potomac above Washington, on the invasive watch list map, where the northern snakehead was first found in the river.",
      script: [
        { at: [-77.25, 39.15, 7.2], open: "basin", say: "Open any river basin: here the Potomac above Washington, on the invasive watch list map." },
        { say: "Downstream: every basin the water passes through on its way to the sea.", ui: [{ wait: 1200 }, { click: "[data-trace=\"down\"]" }], ms: 8000 },
        { say: "Upstream: every basin that drains into this one.", ui: [{ wait: 800 }, { click: "[data-trace=\"up\"]" }], ms: 8000 },
        { say: "River system: the whole catchment, from the headwaters to the mouth.", ui: [{ wait: 800 }, { click: "[data-trace=\"system\"]" }], ms: 8000 },
        { say: "With a level 6 basin open, the panel also lists the species recorded up- and downstream: what could arrive, and what could spread. Try another basin." },
      ]},
    { id: "how-compare", full: true, lede: "Two river basins side by side: their species, records, climate and habitat.",
      headline: "Compare two basins",
      reader: "Is one river warmer, wetter or richer in species than another? Open a basin and press Pin as reference: it stays as the reference while you look elsewhere. Open a second basin and press Compare with pinned: the basin report opens with the two side by side, from species and records to climate month by month and habitat, and it can be printed. Here: the coastal forest of Gabon, home of the lyretail killifish, against the Everglades in Florida.",
      script: [
        { at: [9.85, -1.9, 8], open: "basin", say: "Open a river basin: the coastal forest of Gabon, home of the lyretail killifish." },
        { say: "Pin as reference keeps it while you look elsewhere.", ui: [{ wait: 1000 }, { click: "#btn-pin-basin" }], ms: 7000 },
        { at: [-80.8, 25.76, 8], open: "basin", say: "Now another basin: the Everglades in Florida." },
        { say: "Compare with pinned opens the basin report with the two side by side.", ui: [{ wait: 1000 }, { click: "#btn-pin-basin" }], ms: 9000 },
        { say: "Species, records, climate month by month and habitat, side by side; print the report or copy its link. Try two basins of your own." },
      ]},
    { id: "how-seasons", full: true, lede: "River basins colored by rainfall month by month, played through the year.",
      headline: "See a year of rain or temperature",
      reader: "Annual averages hide the seasons. Color basins by, in Map layers, offers rainfall and air temperature month by month; Play then runs through the year. In Africa the rain belt moves north in the northern summer and south in the northern winter, and the savanna pools that annual killifishes need fill and dry with it. Any monthly coloring can be played, and a month can be chosen with the slider.",
      script: [
        { say: "Africa, with its killifish records. Color basins by, in Map layers, can show rainfall month by month.", ui: [{ wait: 1000 }, { select: "#select-metric", value: "month_precip" }], ms: 8000 },
        { say: "Play runs through the year: watch the rain belt move north in the northern summer and back south in winter.", ui: [{ click: "#month-play" }], ms: 16000 },
        { say: "The savanna pools that annual killifishes live in fill with the rains and dry with them. Pick any month with the slider, or try temperature." },
      ]},
    { id: "how-years", full: true, lede: "The same map read as history: the oldest records against the most recent.",
      headline: "Show only old or recent records",
      reader: "Every record has a year. The year boxes, under the map's filters, keep only the records of those years: the oldest collections against the most recent surveys. Basins with old records and none since are where nobody has looked lately; recent records far from old ones can mean a fish has moved, or that someone new is looking. Here: killifishes and livebearers in South Florida.",
      script: [
        { say: "Killifishes and livebearers in South Florida: every record, whatever its year." },
        { say: "Records up to 1950 only: where the early collectors went.", ui: [{ fill: "#filter-year-min", text: "1800" }, { fill: "#filter-year-max", text: "1950" }], ms: 8000 },
        { say: "Records since 2010 only: where people record fish now.", ui: [{ fill: "#filter-year-min", text: "2010" }, { fill: "#filter-year-max", text: "2026" }], ms: 8000 },
        { say: "Clear the boxes to see every year again. Old records with nothing since mark places worth a new look." },
      ]},
    { id: "how-export", full: true, lede: "A picture of the map with its title, scale, legend and source, for a talk, a poster or a paper.",
      headline: "Make a map picture for a talk or paper",
      reader: "Export map makes a picture of the view on screen: with a title, a scale bar, the legend, the data's source and GBIF DOI, and, if wanted, a QR code that opens the live map. It also writes a description of the map to paste under the picture as a caption or alt text. Here: killifish species richness in West and Central Africa.",
      script: [
        { say: "Killifish species richness in West and Central Africa. Export map makes a picture of this view.", ui: [{ wait: 1000 }, { click: "#btn-export" }] },
        { say: "Give it a title. The scale bar, legend and the data's source and DOI go on the picture.", ui: [{ fill: "#export-map-title", text: "Killifish species per river basin, West and Central Africa" }], ms: 9000 },
        { say: "A QR code can open the live map from a printed page, and the description can go under the picture as a caption or alt text. Choose the size and save it." },
      ]},
    { id: "how-share", full: true, lede: "A link that opens exactly this view, or the live map on another website.",
      headline: "Share this view or put it on a website",
      reader: "Share view gives a link that opens exactly what is on screen, with its place, coloring, species and filters. Below it is code that puts the live map on another website or blog: choose a size, a caption, the Layers button and a tour, and preview it before copying. WordPress sites can use the basinmap plugin instead. Here: killifish species richness in West and Central Africa.",
      script: [
        { say: "Any view can be shared: its place, coloring, species and filters.", ui: [{ wait: 1000 }, { click: "#btn-share-view" }] },
        { say: "The link opens exactly this view. Below it, code that puts the live map on another website.", ms: 9000 },
        { say: "Choose the size, a caption, the Layers button and a tour, preview it, and copy the code. WordPress sites can use the basinmap plugin." },
      ]},
  ] },
];

/**
 * 2026-12-14: a story's text for readers (the Stories page): the embed example's text without the parts about
 * building the link (parameters such as v= or taxon=, the WordPress shortcode, links between examples). The embed
 * page keeps the full text.
 */
export function readerText(text: string): string {
  const t = String(text || "").replace(/\s*\([^()]*(?:=|example)[^()]*\)/g, "");
  const sentences = t.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) || [t];
  return sentences.filter((x) => !/[a-z]=|\[basinmap|%20|WordPress|\blink\b|\bembed|Pair it with|newsletter/i.test(x))
    .join("").replace(/\s+/g, " ").trim();
}

/** The reader's text of a story on the Stories page. */
export function storyReaderText(id: string): string {
  for (const g of STORY_GROUPS) {
    const s = g.stories.find((x) => x.id === id);
    if (s && s.reader) return s.reader;
  }
  const ex = storyById(id);
  return ex ? readerText(ex.text) : "";
}

/** Every story example by id (all lists). */
export function storyById(id: string): StoryExample | null {
  for (const list of [CLUB_EXAMPLES, CONS_EXAMPLES, SCI_EXAMPLES, HOW_EXAMPLES, EXAMPLES]) {
    const hit = list.find((e) => e.id === id);
    if (hit) return hit;
  }
  return null;
}

/** 2026-12-31 (owner's choice): a story on a threatened or traded fish stays at zoom 7 (sensitive.ts), as the map does. Only these
 * come closer, each for the reason given. A close view of the land without the fish's dots (`bare`) is free. tests/stories.test.mts. */
export const CLOSE_STORIES: Record<string, string> = {
  "hist-devils": "Devils Hole is famous and guarded, part of a national park",
  "data-sweden": "Devils Hole again, and two places in the sea where the fish never was",
  "map-square": "Ash Meadows is a national wildlife refuge, and the story shows how iNaturalist blurs its places",
  "ich-crater": "whole crater lakes, inside nature reserves; the view shows a lake, not a hidden spot",
  "cons-tecopa": "the fish has been extinct since 1981; its living relatives are shown from zoom 7",
};

/** 2026-12-25: a step's zoom on a map this many pixels wide. The scripts are written for a wide map; on a phone a view of
 * several states or countries lost its sides (Florida and Texas both), so it is seen from further out. Close views stay. */
export function storyZoom(zoom: number, width: number): number {
  if (!(width > 0) || width >= 800 || zoom >= 8) return zoom;
  return Math.max(Math.min(zoom, 1), zoom - Math.min(1.3, Math.log2(900 / width)));
}

/** 2026-12-25: a story as the Stories page lists it. */
export function storyItem(id: string): StoryGroup["stories"][number] | undefined {
  return STORY_GROUPS.flatMap((g) => g.stories).find((x) => x.id === id);
}

/** The link that plays a story: the embed view, full window, with its tour starting by itself. */
export function storyPlayUrl(view: string, id = ""): string {
  let v = view.replace(/[?&](demo|embed|story)=[^&#]*/g, (m) => (m[0] === "?" ? "?" : "")).replace("?&", "?");
  const bar = storyItem(id)?.bar;
  if (bar) v = `${v.replace(/&caption=[^&#]*/, "")}&caption=${encodeURIComponent(bar)}`;
  // 2026-12-14: the story's own tour (demo.ts story); story= names its script (storyScript); a How do I…? tour plays on
  // the whole site, whose tools it uses
  const embed = storyIsFull(id) ? "" : "embed=1&";
  return `${v}${v.includes("?") ? "&" : "?"}${embed}demo=story${id && /^[a-z0-9-]+$/.test(id) ? `&story=${id}` : ""}`;
}

/** 2026-12-14: a story's own address: opens the Stories page at it and plays it; shared, it shows the story's own
 * title, summary and picture (the Worker's /stories/<id> preview). */
export function storyShareUrl(origin: string, id: string): string {
  return `${String(origin || "https://basinmap.org").replace(/\/+$/, "")}/stories/${encodeURIComponent(id)}`;
}

/** The view an embed of a story uses: its map, with its own tour played from the start. */
export function storyEmbedView(view: string, id: string): string {
  const v = view.replace(/[?&](demo|embed|story)=[^&#]*/g, (m) => (m[0] === "?" ? "?" : "")).replace("?&", "?");
  return `${v}${v.includes("?") ? "&" : "?"}demo=story&story=${encodeURIComponent(id)}`;
}

/** An email with the story's title, summary and address (mailto: opens the reader's own email program). */
export function storyMailto(headline: string, lede: string, url: string): string {
  const body = `${lede}\n\n${url}\n\nA map story from basinmap.org, made from GBIF records.`;
  return `mailto:?subject=${encodeURIComponent(headline)}&body=${encodeURIComponent(body)}`;
}

/** The story id in a /stories/<id> address, else "". */
export function storyIdFromPath(pathname: string): string {
  const m = /^\/stories\/([a-z0-9][a-z0-9-]{0,63})\/?$/.exec(String(pathname || ""));
  return m ? m[1] : "";
}

/** 2026-12-14: a story that plays on the whole site (a How do I…? tour). */
export function storyIsFull(id: string): boolean {
  return STORY_GROUPS.some((g) => g.stories.some((x) => x.id === id && x.full));
}

/** 2026-12-14: a story's script for its tour ([] when it has none: the general story tour plays). */
export function storyScript(id: string): ScriptStep[] {
  for (const g of STORY_GROUPS) {
    const s = g.stories.find((x) => x.id === id);
    if (s && s.script) return s.script;
  }
  return [];
}

/** 2026-12-14: an expedition story's route (none for most stories). */
export function storyRoute(id: string): StoryRoute | null {
  for (const g of STORY_GROUPS) {
    const s = g.stories.find((x) => x.id === id);
    if (s && s.route) return s.route;
  }
  return null;
}

/** 2026-12-14: the story's title on the Stories page. */
export function storyHeadline(id: string): string {
  for (const g of STORY_GROUPS) {
    const s = g.stories.find((x) => x.id === id);
    if (s && s.headline) return s.headline;
  }
  const ex = storyById(id);
  return ex ? ex.title : "";
}

/** 2026-12-14: a step's words with the values the data found ({name} and the like); "" when one is missing. */
export function fillStep(text: string, vals: Record<string, string | number | undefined>): string {
  let missing = false;
  const out = text.replace(/\{([a-z]+)\}/g, (_m, k) => {
    const v = vals[k];
    if (v === undefined || v === "") { missing = true; return ""; }
    return String(v);
  });
  return missing ? "" : out;
}

/** The same view on the full site (no embed, no tour). */
export function storyFullUrl(view: string): string {
  return view.replace(/[?&](demo|embed|controls|caption|tb|tt)=[^&#]*/g, (m) => (m[0] === "?" ? "?" : "")).replace("?&", "?").replace(/\?$/, "");
}

/** 2026-12-25: the page a story is on: How do I…? tours have their own. */
export function storyPage(id: string): string {
  return storyIsFull(id) ? "/how-to.html" : "/stories.html";
}

/** 2026-12-24: the story that opens the Stories page, above the questions, as its own picture strip. */
export const LEAD_STORY = "club-lagoon";

/** 2026-12-14: the stories offered in the full site's Featured views (one per question). */
export const FEATURED_STORIES = ["cons-pupfish", "cons-texas", "club-annuals", "sci-oldnew"];

/** The plain one-line summary of a story (Stories page groups). */
export function storyLede(id: string): string {
  for (const g of STORY_GROUPS) {
    const hit = g.stories.find((s) => s.id === id);
    if (hit) return hit.lede;
  }
  return "";
}
