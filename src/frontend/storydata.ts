// 2026-12-14: the map stories, shared by the embed resources page (with their code) and the Stories page.
// Moved from embed.html unchanged; each is a link (view), a title and the story (text).
/* eslint-disable */

export interface StoryExample { id: string; title: string; tags: string; view: string; name: string; text: string; wp?: string; tall?: boolean; compact?: boolean; full?: boolean; fixed?: number; [k: string]: any }

export const EXAMPLES: StoryExample[] = [
      { id: "demo", title: "Autoplay demo: what a visitor can do", tags: "Fill the width · demo=1 or demo=genus:…",
        view: "/?dataset=cichlidae&demo=genus:Apistogramma&controls=layers",
        name: "basinmap.org demo: Apistogramma", text: "The map shows itself, step by step with a caption: river basins coloured by climate (with the Layers panel), a genus picked (here the dwarf cichlids, Apistogramma), a zoom to single records with one opened, a river basin's species list and a change of background. Any click or key press hands the map to the visitor; Replay starts again. demo=1 picks the map's most recorded genus; demo=genus:…, family:… or species:… picks one. It works on the full site too, for a talk or a stand at a show. Every other embed has the same tour behind its ▶ Tour button.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&demo=genus:Apistogramma&controls=layers" layout="responsive" title="basinmap.org demo"]' },
      { id: "whole", title: "A whole map", tags: "Fill the width · controls=layers", view: "/?dataset=cichlidae&m=none&controls=layers&v=20,0,2.6", tall: true,
        name: "Cichlids", text: "Every record of one map, opening on Africa, where most cichlid species live. The key in the corner names the dot colours (here genera; click one to hide or show it). Click a dot for the species recorded there, with links to their species pages; click a river basin for its species list. The Layers button lets visitors colour the basins and change the background. The dataset, the GBIF download DOI and a link to the full map stay in the frame.",
        wp: '[basinmap view="https://basinmap.org/?m=none&controls=layers&v=20,0,2.6" dataset="cichlidae" height="900" title="Cichlids"]' },
      { id: "genus", title: "One genus", tags: "Fill the width · taxon=genus:…", view: "/?dataset=cichlidae&taxon=genus:Apistogramma&controls=layers",
        name: "Apistogramma (dwarf cichlids)", text: "Only one genus, zoomed to its records, with the river basins coloured by annual air temperature. Use taxon=genus:…, taxon=family:… or taxon=species:… with any map; a genus or family link without a map picks the map with most of it.",
        wp: '[basinmap view="https://basinmap.org/?controls=layers" dataset="cichlidae" genus="Apistogramma" title="Apistogramma"]' },
      { id: "layers", title: "A genus map visitors can re-colour", tags: "Fill the width · controls=layers", view: "/?dataset=cichlidae&taxon=genus:Apistogramma&m=env_forest_pc&controls=layers",
        name: "Apistogramma and forest cover", text: "A Layers button in the map lets visitors choose how river basins are coloured (records, species, rainfall, temperature, forest cover, elevation, human footprint and the other basin layers, with month controls for monthly climate) and change the background map (terrain, streets, satellite or none). Add controls=layers to any embed, or tick the box in Share view. This one opens on forest cover; m= sets the first colouring.",
        wp: '[basinmap view="https://basinmap.org/?m=env_forest_pc&controls=layers" dataset="cichlidae" genus="Apistogramma" title="Apistogramma and forest cover"]' },
      { id: "richness", title: "Basins coloured by species richness", tags: "Fill the width · m=species_count", view: "/?dataset=default&m=species_count&controls=layers&v=12,2,3.6",
        name: "Killifish species richness in West and Central Africa", text: "River basins shaded by the number of species recorded, with the colour key in the frame. Other colourings: m=occurrence_count (records), m=threatened_count, m=introduced_species, and the basin environment layers (for example m=env_forest_pc).",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&m=species_count&controls=layers&v=12,2,3.6" layout="responsive" title="Killifish species richness"]' },
      { id: "region", title: "One region at a set height", tags: "Fixed height · v=lng,lat,zoom", view: "/?dataset=invasive-watch&m=none&controls=layers&v=-157.98,21.47,9.6", fixed: 500,
        name: "Watch-list fishes on Oʻahu", text: "A fixed 500-pixel frame opening on one region: the invasive watch list (carp, tilapias, snakeheads, mosquitofishes) on Oʻahu, where none of them is native. v= sets the centre (longitude, latitude) and zoom; share a view and its link carries it. The watch list also holds records from these fishes' native ranges, so pick a place where they are introduced, or read the native and introduced flags.",
        wp: '[basinmap view="https://basinmap.org/?dataset=invasive-watch&m=none&controls=layers&v=-157.98,21.47,9.6" height="500" title="Watch-list fishes on Oʻahu"]' },
      { id: "place", title: "The river basin at a place", tags: "Fill the width · lat=…&lon=…", view: "/?dataset=default&lat=25.76&lon=-80.8&controls=layers",
        name: "Killifishes and livebearers in the Everglades", text: "lat= and lon= open the river basin at that point, with its species list in the details panel (Hide folds the panel, Close shuts it). This one is in the Florida Everglades, where GBIF has around a hundred records of 11 killifish and livebearer species within a few kilometres. Handy next to a locality in an article or a field guide.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&lat=25.76&lon=-80.8&controls=layers" layout="responsive" title="Killifishes in the Everglades"]' },
      { id: "compact", title: "Compact, for a side panel", tags: "380 × 420 pixels · compact=1", view: "/?dataset=siluriformes&taxon=genus:Pterygoplichthys&m=none", compact: true,
        name: "Sailfin catfishes (Pterygoplichthys)", text: "For a narrow column or a browser extension: the map with its key to the dots, a link to the full map and the data credit, without the title bar or the details panel.",
        wp: '[basinmap view="https://basinmap.org/?dataset=siluriformes&taxon=genus:Pterygoplichthys&m=none" height="420" title="Sailfin catfishes"]' },
      { id: "full", title: "The full site, with all its panels and tools", tags: "Wide pages only · no embed=1", view: "/?dataset=cichlidae", full: true,
        name: "Cichlids (full site)", text: "Leave out embed=1 to frame the whole site: the layer panel, search, filters, reports and tools, as on basinmap.org. It needs a wide page (at least about 1,100 pixels) and a tall frame; on phones the panels fold away. For most pages the map alone (the examples above) reads better." }
];

export const CLUB_EXAMPLES: StoryExample[] = [
      // 2026-12-24: the Stories page leads with this story as its own picture strip (storyfilm.ts); here, in the map
      { id: "club-pool", title: "A killifish pool from space: one year in Mozambique", tags: "Fill the width · taxon=species:… · m=season_dry · demo=story&story=club-pool",
        view: "/?dataset=default&taxon=species:Nothobranchius%20furzeri&m=season_dry&lvl=06&controls=layers&v=32.2,-22.2,5.6&caption=A%20killifish%20pool%20from%20space",
        name: "A killifish pool from space", text: "One savanna pan in southern Mozambique through a year of satellite pictures: dry clay in September 2020, about 24 hectares of open water on 28 January 2021, and dust again by the next September. The turquoise killifish, Nothobranchius furzeri, has been collected here. It hatches when the rains flood the clay, can breed in as little as two weeks, and dies when the pool dries; only its eggs last out the dry season, buried in the clay. The pictures show the pool, not the fish: the timing of its life comes from Reichard and Polačik (2019, eLife). Water under plants cannot be seen from above, and clouds hid the ground between 29 December and 28 January, so the day the pan filled is not known. The pictures contain modified Copernicus Sentinel data 2020–2021.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Nothobranchius%20furzeri&m=season_dry&lvl=06&controls=layers&v=32.2,-22.2,5.6&caption=A%20killifish%20pool%20from%20space&demo=story&story=club-pool" layout="responsive" title="A killifish pool from space"]' },
      { id: "club-species", title: "Species of the month", tags: "tb=, tt= (tour) · Fill the width · taxon=species:… · caption=…",
        view: "/?dataset=default&taxon=species:Aphyosemion%20australe&m=month_air_temp&mo=7&ms=tropical&controls=layers&caption=Our%20species%20of%20the%20month&v=11.6,-2.2,5.4&tb=9.85,-1.9&tt=Streams%20near%20Rabi%20in%20the%20coastal%20forest%20of%20Gabon%2C%20south%20of%20Cape%20Lopez%2C%20which%20gave%20the%20lyretail%20its%20trade%20name%3A%20small%20streams%20and%20swamps%20in%20warm%20forest.",
        name: "Aphyosemion australe, our species of the month", text: "Put the fish your newsletter features in its home waters. The lyretail killifish, Aphyosemion australe, also sold as the Cape Lopez lyretail after the coast of Gabon where it was described, lives in small streams and swamps of the coastal lowland forest of Gabon and Congo. Each basin is coloured by its July air temperature (m=month_air_temp&mo=7), the coolest season there, on a fixed scale (ms=tropical): even then every basin with records is warm. That is air, not water: a stream shaded by forest runs cooler, and FishBase gives 21 to 24 °C for this fish, not a hot tank. Pair it with the article: readers click a dot for who found the fish there and when, or a basin for the other species that share its water. Click a dot for the records there, or a basin for its other species. v= opens the map on its range (without it, the map fits every record, and one far-off specimen record can pull it out to the whole continent). Change the species by changing the name after taxon=species: (use %20 for the space), or use any species link from Share view. In WordPress: [basinmap species=\"…\"].",
        wp: '[basinmap view="https://basinmap.org/?m=month_air_temp&mo=7&ms=tropical&controls=layers&caption=Our%20species%20of%20the%20month&v=11.6,-2.2,5.4&tb=9.85,-1.9&tt=Streams%20near%20Rabi%20in%20the%20coastal%20forest%20of%20Gabon%2C%20south%20of%20Cape%20Lopez%2C%20which%20gave%20the%20lyretail%20its%20trade%20name%3A%20small%20streams%20and%20swamps%20in%20warm%20forest." dataset="default" species="Aphyosemion australe" title="Aphyosemion australe"]' },
      { id: "club-wafrica", title: "African killifishes, by genus", tags: "Fill the width · taxon=family:…,genus:… · m=env_precip_mm",
        view: "/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=env_precip_mm&lvl=06&op=basins:55&controls=layers&v=19,-4,3.6&caption=African%20killifishes%2C%20by%20genus",
        name: "African killifishes, by genus", text: "The African killifish family Nothobranchiidae across tropical Africa, from Senegal to Kenya and down to the Congo basin, plus Pachypanchax, which belongs to a different family, Aplocheilidae (the link names both groups: taxon= takes several, comma-separated). Its dots are coloured by genus (the key names them, for the genera in view; click one to show it alone), over river basins coloured by annual rainfall. The genera keep to their own regions: Callopanchax and Scriptaphyosemion in the wet Upper Guinea forests of Guinea, Sierra Leone and Liberia, Fundulopanchax mostly around Nigeria and Cameroon, Aphyosemion in the rainforests from Cameroon to Gabon and Congo, and Nothobranchius, the annual killifishes of seasonal pools, in the drier savannas of the Sahel and East Africa. Pachypanchax is the one African genus of Aplocheilidae, a family otherwise of Asia (Aplocheilus, the panchaxes of India, Sri Lanka and Southeast Asia); it lives on Madagascar and the Seychelles, off the mainland. Epiplatys is the exception, at home from Senegal to the Congo basin. Zoom in on a region to see its genera in the key; Layers switches the rainfall to temperature or forest cover. Use it for a club talk on why each region has its own killifishes: genera that do not travel far between drainages, so a region's forests and seasonal pools each hold their own; or set the wet-forest genera against Nothobranchius of the dry savannas (see the next example).",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=env_precip_mm&lvl=06&op=basins:55&controls=layers&v=19,-4,3.6&caption=African%20killifishes%2C%20by%20genus" layout="responsive" title="African killifishes, by genus"]' },
      { id: "club-annuals", title: "Seasonal-pool or forest-stream killifish: why hobbyists keep some eggs in peat", tags: "tb=, tt= (tour) · Fill the width · taxon=genus:…,genus:… · m=season_dry · caption=…", view: "/?dataset=default&taxon=genus:Nothobranchius,genus:Aphyosemion&m=season_dry&lvl=06&controls=layers&v=22,-3,3.4&caption=Seasonal%20pools%20or%20forest%20streams&tb=38.8,-7.95&tt=The%20Rufiji%20lowlands%20of%20coastal%20Tanzania%3A%20savanna%20pools%20that%20fill%20in%20the%20rains%20and%20dry%20out%20each%20year%2C%20home%20to%20several%20Nothobranchius.",
        name: "Seasonal-pool or forest-stream killifish: why hobbyists keep some eggs in peat", text: "Nothobranchius, the annual killifishes, against Aphyosemion, killifishes of forest streams, with river basins coloured by the number of dry months a year (m=season_dry: months with 50 mm of rain or less). Nothobranchius live where the colours are strong: savannas of East Africa and the Sahel where pools fill in the rains and dry out, so the adults die each year and the eggs wait out the dry season buried in the pool bed, in particular kinds of soil that hold some moisture and let air in through the cracks that open as they dry. Aphyosemion live where the map is pale: rainforest streams that flow all year, so their eggs never have to survive drying. That is the ecology behind the husbandry: hobbyists store Nothobranchius eggs for months in barely damp peat, standing in for that soil, before wetting them to hatch, while most Aphyosemion eggs are hatched in water or after a short time on peat. For a club workshop, add Layers' rainfall by month and press Play to watch the wet season arrive. South American annuals (Austrolebias, Simpsonichthys and their relatives) are in the same map: change the genus names in taxon= to show them against stream-dwelling rivulids.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=genus:Nothobranchius,genus:Aphyosemion&m=season_dry&lvl=06&controls=layers&v=22,-3,3.4&caption=Seasonal%20pools%20or%20forest%20streams&tb=38.8,-7.95&tt=The%20Rufiji%20lowlands%20of%20coastal%20Tanzania%3A%20savanna%20pools%20that%20fill%20in%20the%20rains%20and%20dry%20out%20each%20year%2C%20home%20to%20several%20Nothobranchius." layout="responsive" title="Seasonal-pool or forest-stream killifish: why hobbyists keep some eggs in peat"]' },
      { id: "club-biotope", title: "Biotope tank: the Rio Negro at Barcelos", tags: "Fill the width · lat=…&lon=… · ov=…",
        view: "/?dataset=cichlidae&ov=characiformes&lat=-0.97&lon=-62.93&m=none&controls=layers&caption=Biotope%3A%20Rio%20Negro%20at%20Barcelos",
        name: "Rio Negro at Barcelos (biotope)", text: "The river basin around Barcelos on the Rio Negro opens with its cichlid species in the details panel; tetras and their relatives from the Characiformes map are shown too (ov=characiformes), and the panel lists what other maps have in this basin. The counts in the panel are for the one basin opened, read from the live data, so they grow as GBIF does; the middle Rio Negro is also the home of the Amazon's ornamental fish trade (cardinal tetras and discus among them). It is a starting list, not a stocking list: peacock basses are on it too, and grow far too big for a home aquarium. Change lat= and lon= to the river your biotope is based on.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&ov=characiformes&lat=-0.97&lon=-62.93&m=none&controls=layers&caption=Biotope%3A%20Rio%20Negro%20at%20Barcelos" layout="responsive" title="Rio Negro at Barcelos"]' },
      { id: "club-release", title: "Never release: tropical aquarium fish in the wild in Florida", tags: "tb=, tt= (tour) · Fill the width · m=month_air_temp&mo=1&ms=tropical · ov=… · caption=…",
        view: "/?dataset=siluriformes&taxon=family:Loricariidae&ov=cichlidae,gouramis-snakeheads,characiformes&m=month_air_temp&mo=1&ms=tropical&lvl=06&op=basins:80&controls=layers&v=-83.3,27.8,6.2&caption=Never%20release%20aquarium%20fish&tb=-80.45,25.75&tt=The%20canals%20around%20Miami%3A%20the%20mildest%20winters%20on%20the%20mainland%2C%20and%20some%20of%20the%20densest%20records%20of%20released%20tropical%20fish.",
        tall: true, name: "Tropical aquarium fish in the wild in Florida", text: "Plecos (suckermouth armoured catfishes, family Loricariidae) from the catfish map, with every cichlid, gourami, snakehead and characin record overlaid (ov=, up to four maps, each in its own ring colour), over river basins coloured by their January air temperature (m=month_air_temp&mo=1), on a fixed scale split at 16 °C (ms=tropical): blues where the average January is below 16 °C, warm colours above it. The split is a rough guide to where tropical fish can get through the winter, not a lethal limit: water in springs, canals and deep ponds stays warmer than the air on a cold night, and some species tolerate less. The scale stays the same in every month, so Play shows the warm band shrinking south in winter and spreading north in summer. None of these groups is native to Florida, so every dot is an introduced fish; many came from home aquariums and from the ornamental fish farms of South Florida. Compare the dots with the winter colours: tropical fish released where winters are mild can survive and spread. Florida's native catfishes and livebearers are left out on purpose. Visitors can step through the months with Layers. For your own area, change v= (longitude, latitude, zoom) and check which groups are native there.",
        wp: '[basinmap view="https://basinmap.org/?dataset=siluriformes&taxon=family:Loricariidae&ov=cichlidae,gouramis-snakeheads,characiformes&m=month_air_temp&mo=1&ms=tropical&lvl=06&op=basins:80&controls=layers&v=-83.3,27.8,6.2&caption=Never%20release%20aquarium%20fish&tb=-80.45,25.75&tt=The%20canals%20around%20Miami%3A%20the%20mildest%20winters%20on%20the%20mainland%2C%20and%20some%20of%20the%20densest%20records%20of%20released%20tropical%20fish." height="900" title="Tropical aquarium fish in the wild in Florida"]' },
      { id: "club-riftlakes", title: "Three lakes, three cichlid flocks", tags: "Fill the width · taxon=genus:…,genus:…,genus:… · m=species_count · caption=…", view: "/?dataset=cichlidae&taxon=genus:Tropheus,genus:Maylandia,genus:Haplochromis&m=species_count&lvl=06&controls=layers&v=32,-6,4.6&caption=Three%20lakes%2C%20three%20cichlid%20flocks",
        name: "Cichlids of the African Great Lakes", text: "The African Great Lakes each hold their own flock of cichlids, most of them found in one lake and nowhere else. By one count Lake Tanganyika has at least 241 cichlid species, all but two endemic to its basin; Lake Malawi has the most, several hundred; Lake Victoria had hundreds before Nile perch, introduced in the 1950s, helped drive around 200 of them to extinction. Three genera stand for the three lakes: Tropheus, algae grazers of Tanganyika's rocky shores; Maylandia, among the mbuna, the rock-dwelling cichlids of Lake Malawi; and Haplochromis, the genus most of Lake Victoria's species were described in. The basins are coloured by the number of cichlid species recorded in each (m=species_count); the link names the three genera (taxon=genus:…,genus:…), so the key shows them alone and the tour can show each lake's genus by itself. Swap in other genera, such as Tropheops for Malawi or Julidochromis for Tanganyika.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=genus:Tropheus,genus:Maylandia,genus:Haplochromis&m=species_count&lvl=06&controls=layers&v=32,-6,4.6&caption=Three%20lakes%2C%20three%20cichlid%20flocks" layout="responsive" title="Cichlids of the African Great Lakes"]' },
];

export const CONS_EXAMPLES: StoryExample[] = [
      { id: "cons-threatened", title: "Threatened killifishes of tropical Africa", tags: "Fill the width · taxon=… · m=threatened_count", view: "/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=threatened_count&lvl=06&controls=layers&v=12,1.5,3.5",
        name: "Threatened killifishes of tropical Africa", text: "Africa's own killifishes (the family Nothobranchiidae, and Pachypanchax of Madagascar and the Seychelles, the one African genus of the mostly Asian family Aplocheilidae) over river basins coloured by records of species listed as threatened (IUCN Critically Endangered, Endangered or Vulnerable). Many killifishes live in a handful of small forest streams, so a single basin can hold most of a species' records. The link names the families so that livebearers such as guppies and mosquitofish, New World fishes introduced in Africa and on its islands, are left out of the dots. The tour zooms to a threatened species and explains how to read the colours. Pair it with the tilapia map below: one shows what is at risk, the other what is being added.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=family:Nothobranchiidae,genus:Pachypanchax&m=threatened_count&lvl=06&controls=layers&v=12,1.5,3.5" layout="responsive" title="Threatened killifishes of tropical Africa"]' },
      { id: "cons-spread", title: "Northern snakehead in the eastern United States: first records by year", tags: "tb=, tt= (tour) · Fill the width · taxon=species:… · sp=all", view: "/?dataset=invasive-watch&taxon=species:Channa%20argus&sp=all&controls=layers&v=-80,38.5,5.2&tb=-77.08,38.71&tt=Little%20Hunting%20Creek%20on%20the%20Potomac%20in%20Virginia%2C%20where%20a%20northern%20snakehead%20was%20caught%20in%20May%202004%3B%20they%20soon%20turned%20up%20along%20the%20tidal%20river.",
        name: "Northern snakehead in the eastern United States: first records by year", text: "The northern snakehead (Channa argus) is native to East Asia and introduced in the United States. Basins are coloured by the year it was first recorded in each (sp=all), so the colours show where it was found first and where since; a late year can be a late survey rather than a late arrival.",
        wp: '[basinmap view="https://basinmap.org/?dataset=invasive-watch&taxon=species:Channa%20argus&sp=all&controls=layers&v=-80,38.5,5.2&tb=-77.08,38.71&tt=Little%20Hunting%20Creek%20on%20the%20Potomac%20in%20Virginia%2C%20where%20a%20northern%20snakehead%20was%20caught%20in%20May%202004%3B%20they%20soon%20turned%20up%20along%20the%20tidal%20river." layout="responsive" title="Northern snakehead in the eastern United States: first records by year"]' },
      { id: "cons-risk", title: "Nile tilapia in the Zambezi: the rivers downstream", tags: "Fill the width · taxon=species:… · rk=intro · lvl=06", view: "/?dataset=invasive-watch&taxon=species:Oreochromis%20niloticus&rk=intro&lvl=06&controls=layers&v=29.5,-15.8,5.4",
        name: "Nile tilapia in the Zambezi: the rivers downstream", text: "The Nile tilapia (Oreochromis niloticus), native to the Nile basin and West Africa and farmed across the continent, in the middle Zambezi, with the basins downstream of its records stated as introduced traced along the rivers (rk=intro): the waters it could reach next without being moved by people. In Zambia it escaped from a fish farm at Mazabuka on the Kafue, probably in 1987, and by 1992 was found along 75 km of the river, mainly downstream of the farm; fish of mixed Nile, three-spotted and longfin tilapia ancestry have since been found in the Kafue, and on Lake Kariba its spread has been linked with the decline of the native Kariba tilapia. rk=all traces downstream of every record. The trace is worked out on the map's own river basins (level 6), so lvl=06 keeps those basins at every zoom; without it, zooming in switches to smaller basins and the trace drops out of sight.",
        wp: '[basinmap view="https://basinmap.org/?dataset=invasive-watch&taxon=species:Oreochromis%20niloticus&rk=intro&lvl=06&controls=layers&v=29.5,-15.8,5.4" layout="responsive" title="Nile tilapia in the Zambezi: the rivers downstream"]' },
{ id: "cons-texas", title: "Florida killifishes in Texas: introduced within one country", tags: "tb=, tt= (tour) · Fill the width · taxon=species:…,species:… · sp=all · caption=…", view: "/?dataset=default&taxon=species:Lucania%20goodei,species:Jordanella%20floridae&sp=all&controls=layers&v=-89,30,4.9&caption=Florida%20killifishes%20in%20Texas&tb=-96.96,28.66&tt=Near%20Victoria%2C%20Texas%3A%20the%20bluefin%20killifish%20was%20first%20collected%20here%20in%201998%2C%20in%20a%20wetland%20planted%20with%20aquatic%20plants%20from%20a%20Florida%20nursery.",
        name: "Florida killifishes in Texas: introduced within one country", text: "Two killifishes native to Florida, the bluefin killifish (Lucania goodei) and the flagfish (Jordanella floridae), with river basins coloured by the year either was first recorded there (sp=all): early years across their native range in Florida and the Southeast, recent ones in Texas. The bluefin killifish was first collected in Texas in 1998, in an artificial wetland near Victoria planted with aquatic plants from a Florida nursery, the likely way it arrived. By 2009 it was in canals near the mouth of the Guadalupe River and by 2011 in Buffalo Bayou in Houston, and GBIF now has records from as far inland as the Dallas area. The flagfish has records since 2019 from roadside ditches and creeks around Port Bay near Rockport. A fish does not have to cross a border to be introduced: moved a few states west, outside its native range, it is as much a non-native species as one from another continent. Both are sold for aquariums and ponds, and the bluefin killifish has also turned up in California. Two species in one link: taxon= takes several, comma-separated.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Lucania%20goodei,species:Jordanella%20floridae&sp=all&controls=layers&v=-89,30,4.9&caption=Florida%20killifishes%20in%20Texas&tb=-96.96,28.66&tt=Near%20Victoria%2C%20Texas%3A%20the%20bluefin%20killifish%20was%20first%20collected%20here%20in%201998%2C%20in%20a%20wetland%20planted%20with%20aquatic%20plants%20from%20a%20Florida%20nursery." layout="responsive" title="Florida killifishes in Texas: introduced within one country"]' },
{ id: "cons-pupfish", title: "Desert pupfish, introduced mollies and mosquitofish at the Salton Sea", tags: "tb=, tt= (tour) · Fill the width · taxon= with five species · caption=…", view: "/?dataset=default&taxon=species:Cyprinodon%20macularius,species:Poecilia%20latipinna,species:Poecilia%20mexicana,species:Gambusia%20affinis,species:Poeciliopsis%20gracilis&m=none&controls=layers&v=-115.85,33.3,8.3&caption=Desert%20pupfish%20and%20introduced%20livebearers&tb=-115.83,33.5&tt=Salt%20Creek%20on%20the%20north%20shore%20of%20the%20Salton%20Sea%3A%20with%20San%20Felipe%20Creek%2C%20one%20of%20the%20two%20natural%20streams%20where%20desert%20pupfish%20still%20live.",
        name: "Desert pupfish, introduced mollies and mosquitofish at the Salton Sea", text: "The endangered desert pupfish (Cyprinodon macularius), native to the Salton Sea basin, with four livebearers from elsewhere: the sailfin molly (Poecilia latipinna) of the Atlantic and Gulf coasts, the shortfin molly (Poecilia mexicana) and the porthole livebearer (Poeciliopsis gracilis), both of Mexico and Central America, and the western mosquitofish (Gambusia affinis), native from the Mississippi basin to the Gulf coast. Mosquitofish were brought from Texas to California for mosquito control in 1922 and have been stocked by mosquito-control districts ever since, so they are now the most widespread of the four across the state. The dots are coloured by species, so you can see where they share the same shoreline pools, irrigation drains and creeks. Mollies have been recorded around the Salton Sea since the 1950s and 1960s, and both tolerate the salty, warm water that pupfish rely on to keep other fishes out. US Geological Survey studies in Salt Creek and the drains (1999 to 2001) found pupfish only about 1% of the catch, the only native fish caught, beside mollies, porthole livebearers, mosquitofish, tilapias and other introduced fishes. The evidence differs by species: pupfish were fewer where porthole livebearers and tilapias were common, and more common where mosquitofish were; fish remains turned up in the guts of tilapias, longjaw mudsuckers, mosquitofish, mollies and porthole livebearers, and pupfish remains in a mudsucker, so the researchers suspect predation and competition by the introduced fishes; in screened ponds where few introduced fish got in, pupfish made up over nine tenths of the catch. The California Department of Fish and Wildlife notes that desert pupfish do not tolerate large numbers of introduced fishes. The pupfish records shown are those GBIF already publishes. Mollies are kept in aquariums and ponds: never release them; and in California releasing mosquitofish into natural waters without a permit is against state rules; mosquito-control districts such as Ventura County's avoid stocking them where sensitive native fishes live.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Cyprinodon%20macularius,species:Poecilia%20latipinna,species:Poecilia%20mexicana,species:Gambusia%20affinis,species:Poeciliopsis%20gracilis&m=none&controls=layers&v=-115.85,33.3,8.3&caption=Desert%20pupfish%20and%20introduced%20livebearers&tb=-115.83,33.5&tt=Salt%20Creek%20on%20the%20north%20shore%20of%20the%20Salton%20Sea%3A%20with%20San%20Felipe%20Creek%2C%20one%20of%20the%20two%20natural%20streams%20where%20desert%20pupfish%20still%20live." layout="responsive" title="Desert pupfish, introduced mollies and mosquitofish at the Salton Sea"]' },
      { id: "cons-tecopa", title: "The Tecopa pupfish: lost at a desert hot spring", tags: "tb=, tt= (tour) · Fill the width · taxon= with two species · caption=…", view: "/?dataset=default&taxon=species:Cyprinodon%20nevadensis,species:Gambusia%20affinis&m=none&controls=layers&v=-116.23,35.87,10&caption=The%20Tecopa%20pupfish&tb=-116.232,35.871&tt=Tecopa%20Hot%20Springs%2C%20east%20of%20Death%20Valley%3A%20the%20home%20of%20the%20Tecopa%20pupfish%2C%20declared%20extinct%20in%201981.",
        name: "The Tecopa pupfish: lost at a desert hot spring", text: "The Amargosa pupfish (Cyprinodon nevadensis, all its subspecies together) and the western mosquitofish (Gambusia affinis) around Tecopa in the Mojave Desert, east of Death Valley. The Tecopa pupfish (Cyprinodon nevadensis calidae), a subspecies Robert Rush Miller described in 1948, lived in the outflows of Tecopa Hot Springs, about 3 km north of the town; GBIF has museum specimens of it from 1942 and 1948, from the hot springs' outflow ditch and Tecopa Springs Creek. In the 1950s and 1960s the springs became popular for bathing: building the bathhouses enlarged the pools and diverted the outflows, and in 1965 the northern and southern outflows were re-channelled and merged. Bluegill and western mosquitofish were introduced, and it interbred with the related Amargosa River pupfish. Surveys in 1972 and 1977 found no Tecopa pupfish, and in 1981 it became the first animal removed from the US endangered species list because it was extinct. Mosquitofish are still recorded at the hot springs today, and the Amargosa River and Shoshone pupfish nearby. Recent iNaturalist records of these protected pupfish have their places blurred by about 30 km, so their dots are only approximate. The year boxes show the old collections on their own (1940 to 1950).",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Cyprinodon%20nevadensis,species:Gambusia%20affinis&m=none&controls=layers&v=-116.23,35.87,10&caption=The%20Tecopa%20pupfish&tb=-116.232,35.871&tt=Tecopa%20Hot%20Springs%2C%20east%20of%20Death%20Valley%3A%20the%20home%20of%20the%20Tecopa%20pupfish%2C%20declared%20extinct%20in%201981." layout="responsive" title="The Tecopa pupfish: lost at a desert hot spring"]' },
      { id: "cons-introduced", title: "Tilapias: from African rivers to fish farms worldwide", tags: "Fill the width · taxon=genus:… · m=introduced_count · caption=…", view: "/?dataset=cichlidae&taxon=genus:Oreochromis&m=introduced_count&controls=layers&v=20,10,1.6&caption=Tilapias%3A%20from%20African%20rivers%20to%20fish%20farms%20worldwide",
        name: "Tilapias: from African rivers to fish farms worldwide", text: "Tilapias (the genus Oreochromis) are cichlids native to the rivers and lakes of Africa and the Middle East. Because they grow fast on almost any food, they became one of the world's most farmed fishes, and farms in the Americas, Asia and Australia have let them escape. The dots show every tilapia record; the basins are coloured by cichlid records their publishers state as introduced, tilapias prominent among them, with aquarium cichlids too in places such as Florida. So the colour lights up the escapes far from home, while across much of Africa the dots stand on uncoloured basins: the native range (though tilapias moved between African lakes, such as the Nile tilapia in Lake Victoria, are introduced there too). Zoom to a region you know to see which basins they have reached. Pale does not always mean native: many records do not say either way. Pair it with the threatened-killifish map above: introduced fishes are one of the pressures on narrow-range natives.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&taxon=genus:Oreochromis&m=introduced_count&controls=layers&v=20,10,1.6&caption=Tilapias%3A%20from%20African%20rivers%20to%20fish%20farms%20worldwide" layout="responsive" title="Tilapias: from African rivers to fish farms worldwide"]' },
      { id: "cons-dorado", title: "The dorado: the longest migration in fresh water", tags: "Fill the width · taxon=species:… · m=env_elevation_m · caption=…", view: "/?dataset=siluriformes&taxon=species:Brachyplatystoma%20rousseauxii&m=env_elevation_m&lvl=06&controls=layers&v=-62,-5,4.2&caption=The%20dorado%3A%20the%20longest%20migration%20in%20fresh%20water",
        name: "The dorado, a migratory Amazon catfish", text: "The dorado or gilded catfish (Brachyplatystoma rousseauxii) makes the longest known migration of any fish that lives only in fresh water. Adults swim from the Amazon estuary, where the young grow up, thousands of kilometres upriver to spawn in or near the Andes, and the young drift back down to the estuary: a life cycle spanning nearly the width of South America. On the Madeira, the Amazon's largest tributary, two dams, Santo Antônio and Jirau, now stand across the route, and fishers in Bolivia about 1,500 km upstream have caught far fewer gilded catfish since the river was closed; of 58 caught above the dams in 2015, only 3 had made the full journey, all before the closure (Hauser and others 2024). The basins are coloured by elevation (m=env_elevation_m), so the Andes, where it spawns, stand out from the lowlands it crosses.",
        wp: '[basinmap view="https://basinmap.org/?dataset=siluriformes&taxon=species:Brachyplatystoma%20rousseauxii&m=env_elevation_m&lvl=06&controls=layers&v=-62,-5,4.2&caption=The%20dorado%3A%20the%20longest%20migration%20in%20fresh%20water" layout="responsive" title="The dorado, a migratory Amazon catfish"]' },
];

export const SCI_EXAMPLES: StoryExample[] = [
      { id: "sci-gaps", title: "Where to survey next: characins of the southwestern Amazon", tags: "Fill the width · m=sparse_records · lvl=06", view: "/?dataset=characiformes&m=sparse_records&lvl=06&controls=layers&v=-63,-8,5.2",
        name: "Where to survey next: characins of the southwestern Amazon", text: "Small river basins (level 6) of the Madeira, Purus and Juruá lowlands, banded by how many GBIF records of characins (tetras, piranhas and their relatives) each holds, with basins that have few records but records up- or downstream outlined as gaps. A regional view keeps the fine basins where the gaps show; a whole-continent view mostly shows big basins that are all well recorded, and draws the eye to the high Andes, where few characins live at all. A starting point for planning fieldwork or a grant: the tour explains that an empty basin means not sampled, not absent.",
        wp: '[basinmap view="https://basinmap.org/?dataset=characiformes&m=sparse_records&lvl=06&controls=layers&v=-63,-8,5.2" layout="responsive" title="Where to survey next: characins of the southwestern Amazon"]' },
      { id: "sci-oldnew", title: "Old records or recent surveys: what a quiet basin means", tags: "Fill the width · m=sparse_records · y=… to compare periods", view: "/?dataset=cichlidae&m=sparse_records&lvl=06&controls=layers&v=22,-2,4.6&caption=Old%20records%20or%20recent%20surveys",
        name: "Old records or recent surveys: what a quiet basin means", text: "Before calling a species lost from a basin, check when anyone last looked. Cichlids of the Congo basin, with river basins banded by their records (m=sparse_records): purple marks basins with more than five records but none in the last 25 years, a historic baseline with no recent survey; blue marks basins with recent records; orange and grey, few or none at all. Much of the region's record comes from museum collections made decades ago, so purple basins are where a species' absence from recent data says more about who has been there than about the fish. To compare periods directly, add a year range to the link: y=1900-1979 for the historic records, y=2000-2026 for recent ones. The dots then show only that period's records (the basin colours stay those of all years), so the same basin seen both ways shows whether a species is missing from recent surveys or was simply not looked for. For a paper or a grant, the purple basins are the case for resurveys.",
        wp: '[basinmap view="https://basinmap.org/?dataset=cichlidae&m=sparse_records&lvl=06&controls=layers&v=22,-2,4.6&caption=Old%20records%20or%20recent%20surveys" layout="responsive" title="Old records or recent surveys: what a quiet basin means"]' },
      { id: "sci-firstyear", title: "When each basin first recorded a species: the blackspotted topminnow", tags: "Fill the width · taxon=species:… · sp=all", view: "/?dataset=default&taxon=species:Fundulus%20olivaceus&sp=all&controls=layers&v=-88.5,34,5",
        name: "When each basin first recorded a species: the blackspotted topminnow", text: "Fundulus olivaceus, a native killifish of the southeastern United States, with each basin coloured by the year of its first record there. For a native species this shows the history of sampling rather than spread: where collecting began, and which basins were only reached recently.",
        wp: '[basinmap view="https://basinmap.org/?dataset=default&taxon=species:Fundulus%20olivaceus&sp=all&controls=layers&v=-88.5,34,5" layout="responsive" title="When each basin first recorded a species: the blackspotted topminnow"]' },
      { id: "sci-expedition", title: "Retracing a 2002 fish survey at Rabi, Gabon", tags: "Fill the width · v=… · caption=… · a story route", view: "/?dataset=default&v=9.916,-1.907,11.2&controls=layers&caption=Retracing%20a%202002%20fish%20survey%20at%20Rabi%2C%20Gabon",
        name: "A 2002 fish survey at Rabi, Gabon", text: "In July 2002 a museum team (the records name Lavoué, Mamonekene and Pauwels) collected fishes in small rivers around Rabi, in the coastal forest of south-west Gabon; the specimens are in the Muséum national d'Histoire naturelle in Paris, and their records are on GBIF. Played as a story, the map follows the survey stop by stop in date order, along a numbered route, showing only that team's records of that year, then shows every record in the same streams. A route like this works for any collecting trip whose records are on GBIF: the stops are the records' own places and dates.",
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
  { id: "how-seasons", title: "See a year of rain or temperature", tags: "Colour basins by, month, Play", full: true,
    view: "/?dataset=default&v=25,2,3",
    name: "Monthly climate: colour the basins by month and play the year",
    text: "Colour basins by rainfall or temperature month by month, then press Play to run through the year: the wet and dry seasons that decide where annual killifishes live." },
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
    answer?: string; turn?: string; bar?: string }[] } // 2026-12-14: full: plays on the whole site (its tools), not the embed

/** 2026-12-15: a photo beside a story on the Stories page: one photo of one GBIF record, chosen once so its credit
 * stays the same; its licence is read from GBIF each time (photos.ts), and one that no longer allows showing it
 * becomes a link. Never in embeds or preview pictures. */
export interface StoryPhoto { occurrence: string; media?: number; caption?: string }

export const STORY_GROUPS: StoryGroup[] = [
  { id: "where", question: "Where does it live?", blurb: "A fish in its home waters, and what those waters are like.", stories: [
    // 2026-12-24: leads the page, above the questions (stories.ts, LEAD_STORY)
    { id: "club-pool", lede: "One pool in Mozambique through a year of satellite pictures: from dust to water and back, and the killifish whose whole life fits in between.",
      photo: { occurrence: "6184719314", media: 1, caption: "A turquoise killifish, Nothobranchius furzeri, from Gaza Province, Mozambique (iNaturalist observation)." },
      headline: "The fish that lives in a puddle and waits in the dust",
      image: "/stories-media/pool/20210128.jpg",
      script: [
        { say: "The turquoise killifish, Nothobranchius furzeri, lives in savanna pools of southern Mozambique and Zimbabwe. The basins are coloured by the number of dry months a year." },
        { at: [32.0985, -22.7375, 13.4], ground: true, fold: true, picture: "20200920", say: "20 September 2020, the end of the dry season. The grey patch is the clay floor of an empty pan, 3 km of savanna around it. The killifish are here: as eggs, buried in the clay." },
        { at: [32.0985, -22.7375, 13.4], ground: true, picture: "20201229", say: "29 December 2020. The first rains have fallen and the savanna has turned green. The pan has darkened, but no open water shows yet." },
        { at: [32.0985, -22.7375, 13.4], ground: true, picture: "20210128", say: "28 January 2021: about 24 hectares of open water. When water floods the clay, the eggs hatch." },
        { at: [32.0985, -22.7375, 13.4], ground: true, picture: "20210309", say: "9 March 2021. Water plants spread over the pan. A killifish can go from hatching to breeding in as little as two weeks; most wild fish live only 3 to 10 weeks." },
        { at: [32.0985, -22.7375, 13.4], ground: true, picture: "20210428", say: "28 April 2021. No open water can be seen. The adults die when the pool dries, but their eggs are already in the clay." },
        { at: [32.0985, -22.7375, 13.4], ground: true, picture: "20210920", say: "20 September 2021: dust again. In between, a pool filled and dried, time enough for a whole generation. Aquarists keep these eggs in damp peat for months to copy this clay." },
      ]},
    { id: "club-species", ask: "What is a lyretail killifish's home like?",
      bar: "The lyretail killifish",
      answer: "Warm all year, but not hot. Even in July, the coolest month, the air stays warm over every basin with a record, and the shaded forest streams hold 21 to 24 °C.",
      turn: "Your turn: press Layers and choose rainfall by month. When do its streams get the least rain?",
      lede: "The lyretail killifish in the warm coastal forest of Gabon: a species of the month, placed on the map.",
      photo: { occurrence: "6469796133", caption: "Aphyosemion australe from Gabon, photographed in 2026 (iNaturalist research-grade observation)." },
      reader: "The lyretail killifish, Aphyosemion australe, also sold as the Cape Lopez lyretail after the coast of Gabon where it was described, lives in small streams and swamps of the coastal lowland forest of Gabon and Congo. Each basin is coloured by its July air temperature, the coolest season there, on a scale whose warm colours begin at 16 °C: even then every basin with records is warm. That is the air, not the water. Streams under forest run cooler than the open country, and FishBase gives 21 to 24 °C for this fish: warm, not hot. Click a dot for who found the fish there and when, or a basin for the other species that share its water." ,
      headline: "The lyretail killifish: a stream fish that never meets winter",
      script: [
        { metric: "none", say: "The lyretail killifish, Aphyosemion australe, lives in small streams and swamps of the coastal lowland forest of Gabon and Congo. Each dot is a GBIF record." },
        { say: "The basins show the air in July, the coolest season here, on a scale whose warm colours begin at 16 °C. Every basin with records is warm even now. Under the trees the streams run cooler: FishBase gives 21 to 24 °C for this fish." },
        { at: [9.85, -1.9, 11], ground: true, open: "record", say: "Streams near Rabi, south of Cape Lopez, the coast that gave it its trade name: forest from above, and a record with who collected the fish and when." },
        { at: [9.85, -1.9, 9], open: "basin", say: "Its river basin: the other killifishes and their relatives recorded in the same water, and the climate month by month." },
      ]},
    { id: "club-wafrica", ask: "Which part of Africa is home to which killifish?",
      answer: "From west to east: Callopanchax and Scriptaphyosemion in Upper Guinea, Fundulopanchax around the Gulf of Guinea, Aphyosemion in the rainforest to the Congo, Nothobranchius in the eastern savannas, Pachypanchax on Madagascar and the Seychelles. Only Epiplatys is at home from Senegal to the Congo basin.",
      turn: "Your turn: click a genus in the key to hide it, and see who is left in your corner of Africa.",
      photo: { occurrence: "1315054310", caption: "Fundulopanchax mirabilis from southwest Cameroon, 2015 (iNaturalist observation)." },
      lede: "Most of Africa's killifish genera keep to a region of their own, from the Upper Guinea forests to the savannas of the east." ,
      headline: "Africa's killifishes: every region its own genera",
      script: [
        { say: "Africa's killifishes, coloured by genus, over river basins coloured by annual rainfall. Most genera keep to a region of their own." },
        { at: [-11.5, 8.5, 5.3], only: ["Callopanchax", "Scriptaphyosemion"], say: "Callopanchax and Scriptaphyosemion: the wet Upper Guinea forests of Guinea, Sierra Leone and Liberia." },
        { at: [9.5, 5.5, 5.3], only: ["Fundulopanchax"], say: "Fundulopanchax, mostly around Nigeria and Cameroon." },
        { at: [12.5, 0, 5], only: ["Aphyosemion"], say: "Aphyosemion, in the rainforests from Cameroon to Gabon and Congo." },
        { at: [9, 5, 3.9], only: ["Epiplatys"], say: "Epiplatys is the exception: one genus from Senegal to the Congo basin, in the same waters as several of the others." },
        // 2026-12-15: East Africa in sub-basins, coloured by dry months a year: the wet and dry seasons behind their pools
        { at: [35.5, -5, 4.6], only: ["Nothobranchius"], metric: "season_dry", say: "Nothobranchius, the annual killifishes, in East Africa's savannas. Now the colour is dry months a year: where the rains stop for months, their pools dry out every year." },
        { at: [51, -12, 4], only: ["Pachypanchax"], say: "Pachypanchax, the one African genus of a family otherwise of Asia, lives off the mainland: on Madagascar and the Seychelles." },
        { at: [19, -4, 3.4], say: "All together: rainforest genera in the west, savanna genera in the east, and an island genus on its own." },
      ]},
    { id: "club-annuals", ask: "Why do some fish eggs wait months in dry mud?",
      answer: "Because their pools dry out every year. The adults die, and the eggs wait in the mud until the next rains flood it. Damp peat stands in for that mud in a hobbyist's fish room.",
      turn: "Your turn: click a dot in the savanna, then its basin. How many months of rain does that pool get?",
      photo: { occurrence: "4904113609", caption: "Nothobranchius derhami, a killifish of seasonal pools, from Kisumu, Kenya, 2024 (iNaturalist observation)." },
      lede: "Annual killifishes of drying pools against stream killifishes of the rainforest, and why hobbyists keep some eggs in peat." ,
      headline: "Why some killifish eggs spend months in peat",
      script: [
        { say: "Nothobranchius, the annual killifishes, and Aphyosemion, killifishes of forest streams. The basins are coloured by the number of dry months a year." },
        { only: ["Nothobranchius"], say: "Nothobranchius live where the colours are strong: savannas where pools fill in the rains and dry out." },
        // 2026-12-15: the seasons in East Africa, sub-basin by sub-basin (the colour scale then spans East Africa's months)
        { at: [36.5, -6, 4.8], only: ["Nothobranchius"], metric: "month_precip", month: 3, say: "East Africa in April, the long rains: rainfall month by month, sub-basin by sub-basin. The savanna pools fill and the eggs in their beds hatch." },
        { only: ["Nothobranchius"], metric: "month_precip", month: 7, say: "The same basins in August, the dry season: little or no rain for months. The pools dry out, the adults die, and only the eggs in the mud survive." },
        { only: ["Nothobranchius"], metric: "month_precip", month: 0, play: true, ms: 24000, say: "The whole year, January to December: the rains come and go, and the pools with them." },
        { at: [38.98, -7.86, 11], ground: true, only: ["Nothobranchius"], open: "record", say: "The Rufiji lowlands of coastal Tanzania from above: a flood plain whose pools fill in the rains and dry out each year, home to several Nothobranchius." },
        { at: [22, -3, 3.4], fold: true, only: ["Aphyosemion"], say: "Aphyosemion live where the map is pale: rainforest streams that flow all year, so their eggs never have to survive drying." },
        { say: "The ecology behind the husbandry: hobbyists store Nothobranchius eggs for months in barely damp peat, standing in for that soil, while most Aphyosemion eggs are hatched in water." },
      ]},
    { id: "club-riftlakes", ask: "Which lakes hold hundreds of fishes found nowhere else?",
      answer: "Lakes Tanganyika, Malawi and Victoria in East Africa. Most of their cichlids live in one lake and nowhere else, so a species lost there is lost everywhere.",
      turn: "Your turn: click a basin beside one of the lakes. How many cichlid species does its panel list?",
      photo: { occurrence: "5837821339", caption: "Tropheus moorii in Lake Tanganyika, Tanzania, 2025 (iNaturalist observation)." },
      lede: "Lakes Tanganyika, Malawi and Victoria: three flocks of cichlids found nowhere else, one of them hit hard by an introduced predator.",
      reader: "The African Great Lakes each hold their own flock of cichlids, most of them found in one lake and nowhere else. By one count Lake Tanganyika has at least 241 cichlid species, all but two endemic to its basin; Lake Malawi has the most, several hundred; Lake Victoria had hundreds before Nile perch, introduced in the 1950s, helped drive around 200 of them to extinction. Tropheus graze algae on Tanganyika's rocky shores, Maylandia are among the rock-dwelling mbuna of Lake Malawi, and most of Lake Victoria's species were described as Haplochromis.",
      headline: "Three lakes, three cichlid flocks",
      script: [
        { say: "The African Great Lakes, with basins coloured by the number of cichlid species recorded. Most of each lake's cichlids live in that lake and nowhere else." },
        { at: [29.8, -6.3, 6.2], only: ["Tropheus"], say: "Lake Tanganyika: by one count at least 241 cichlid species, all but two found only in its basin. Tropheus graze algae on its rocky shores." },
        { at: [34.6, -12, 6.2], only: ["Maylandia"], say: "Lake Malawi has the most cichlids of the three, several hundred species. Maylandia are among the mbuna, the rock-dwelling cichlids of its shores." },
        { at: [34.38, -11.6, 6.8], only: ["Maylandia"], open: "basin", say: "One stretch of Lake Malawi with the land that drains into it: more than 250 cichlid species recorded, the most of any basin on this map." },
        { at: [33, -1.2, 6.2], fold: true, only: ["Haplochromis"], say: "Lake Victoria had hundreds of cichlid species, most described as Haplochromis. After Nile perch were introduced in the 1950s, around 200 of them were lost." },
        { at: [32, -5, 4.4], say: "Three lakes, three flocks. Most of these fishes live in one lake and nowhere else, so a species lost there is lost everywhere." },
      ] },
    { id: "club-biotope", ask: "Who are the cardinal tetra's neighbours?",
      answer: "Within about 40 km of Barcelos the records hold pencilfishes, hatchetfishes and small tetras, the same size as a cardinal, and cichlids from dwarf Apistogramma to peacock basses that would eat it.",
      turn: "Your turn: click a ring for the fish recorded there, or another basin to compare its list.",
      photo: { occurrence: "4458474089", caption: "Cardinal tetras, Paracheirodon axelrodi, over leaf litter in Amazonas, Brazil, 2023 (iNaturalist observation)." },
      lede: "Everything recorded in one stretch of the Rio Negro: the starting point for a biotope aquarium." ,
      headline: "A biotope tank from the records: the Rio Negro at Barcelos",
      reader: "Barcelos, on the middle Rio Negro, is the heart of the Amazon's ornamental fish trade: cardinal tetras and discus are caught in the blackwater streams around it. For a biotope aquarium the question is which fishes actually live together in one stretch of river, and the records are the place to begin. The map opens on a basin beside Barcelos with every cichlid recorded there, tetras and their relatives as rings, and the basin's climate month by month. It is a starting list, not a stocking list: it names everything recorded, and some of it, such as the peacock basses, grows far too big for a home aquarium and eats the rest. The water matters as much as the names: the Rio Negro is a blackwater river, very soft and acid and stained brown by the forest's leaves. The list grows as new records reach GBIF. For a biotope from another river, open the full map and click its basin.",
      script: [
        { open: "basin", say: "Barcelos, on the middle Rio Negro: the heart of the Amazon's ornamental fish trade, where cardinal tetras and discus are caught. The panel lists the cichlids recorded in one basin beside the town; rings are tetras and their relatives." },
        { at: [-62.93, -0.98, 9.6], fold: true, say: "Neighbours of the cardinal tetra within about 40 km of the town: the brown and one-lined pencilfishes (Nannostomus eques, N. unifasciatus), the black-winged hatchetfish (Carnegiella marthae), and dwarf cichlids such as Apistogramma pertensis." },
        { open: "basin", say: "A starting list, not a stocking list. It names everything recorded here, peacock basses included (Cichla), which grow far too big for a home aquarium and eat smaller fish. Look up each one's adult size first." },
        { at: [-62.8, -1, 9.3], ground: true, fold: true, say: "The water matters as much as the names. The Rio Negro is a blackwater river, dark even from above: very soft and acid, and stained like tea by leaves from the forest it floods." },
        { say: "A biotope tank starts with fishes recorded in the same stretch of river, small enough to live in yours, and with their water. For your own river, open the full map and click its basin." },
      ]},
  ] },
  { id: "came", question: "Where did it come from?", blurb: "Fishes moved by people, and where they turned up.", stories: [
    { id: "cons-texas", ask: "Why are Florida fish living in Texas?",
      answer: "People brought them. The bluefin killifish was first found in Texas in 1998, in a wetland planted with water plants from a Florida nursery. The flagfish has records there since 2019.",
      turn: "Your turn: click a Texas dot. Who found the fish, and in what kind of water?",
      photo: { occurrence: "6130360660", caption: "A bluefin killifish, Lucania goodei, at home in Florida, 2026 (iNaturalist observation)." },
      lede: "Two Florida killifishes now living in Texas: introduced without crossing a border." ,
      headline: "How two Florida killifishes reached Texas",
      script: [
        { say: "The bluefin killifish and the flagfish, both native to Florida, with river basins coloured by the year either was first recorded there." },
        { spread: [1860, 2025], ms: 22000, say: "The years pass, from the first records in 1860: Florida and the Southeast fill first, over a century. Then, from 1998, Texas." },
        { at: [-96.955, 28.665, 10], only: ["Lucania goodei"], open: "record", say: "Near Victoria, Texas: the bluefin killifish was first collected here in 1998, in a wetland planted with aquatic plants from a Florida nursery." },
        { at: [-95.64, 29.77, 9.3], fold: true, only: ["Lucania goodei"], say: "By 2006 it was in Buffalo Bayou on the west side of Houston, and GBIF now has records from as far inland as the Dallas area." },
        { at: [-97.17, 27.96, 9.8], only: ["Jordanella floridae"], say: "The flagfish has records since 2019 from roadside ditches and creeks around Port Bay near Rockport." },
        { at: [-89, 30, 4.9], say: "A fish does not have to cross a border to be introduced: moved a few states west, outside its native range, it is as much a non-native species as one from another continent." },
      ]},
    { id: "cons-introduced", ask: "Where have farmed tilapias escaped?",
      answer: "Across the warm parts of the world. GBIF has tilapia records from more than 140 countries and territories, though the fishes are native only to Africa and the Middle East.",
      turn: "Your turn: zoom to a region you know. Which basins have tilapias reached?",
      photo: { occurrence: "6130270081", caption: "A Nile tilapia, Oreochromis niloticus, caught in Florida in 2026 (iNaturalist observation)." },
      lede: "Tilapias, African fishes farmed worldwide, and the escapes that followed." ,
      headline: "Tilapias: native to Africa, escaped worldwide",
      script: [
        { say: "Tilapias are native to the rivers and lakes of Africa and the Middle East, and one of the world's most farmed fishes. Basins are coloured by cichlid records their publishers state as introduced." },
        { at: [31.3, 27.5, 5], metric: "none", say: "The Nile in Egypt: tilapias at home. People caught them here in ancient times, and carved them on tomb walls." },
        { at: [-81.4, 27.6, 6], metric: "none", say: "Florida: no tilapia is native to the Americas, so every dot is a fish that people brought, or its descendant. They escaped from farms and aquariums, or were released." },
        { at: [121.5, 13, 5.2], metric: "none", say: "The Philippines: again, every dot is outside the native range. Tilapias are farmed here, and live wild in lakes and rivers." },
        { at: [20, 10, 1.6], say: "The world again: more than 140 countries and territories have tilapia records on GBIF. Basins are coloured by records stated as introduced; pale does not always mean native, because many records do not say." },
      ]},
    { id: "cons-spread", ask: "How fast did the snakehead spread?",
      bar: "Northern snakehead, year by year",
      answer: "By 2005 it had dated records in 12 river basins of North America; now it has them in 42. Some were reached along rivers, others by fish that people moved.",
      turn: "Your turn: find a basin coloured red, the newest. Is it next to an older one, or far from any?",
      photo: { occurrence: "6195241425", caption: "A northern snakehead, Channa argus, in Virginia, 2026 (iNaturalist observation)." },
      lede: "The northern snakehead in the eastern United States, year by year since it was first found." ,
      headline: "The northern snakehead's spread, year by year",
      script: [
        { say: "The northern snakehead is native to East Asia and introduced in the United States. Basins are coloured by the year it was first recorded in each." },
        { spread: [2000, 2025], ms: 20000, say: "The years from 2000 to 2025: each basin takes its colour in the year of the first record there." },
        { at: [-77.08, 38.71, 9], open: "record", say: "Little Hunting Creek on the Potomac in Virginia, where a northern snakehead was caught in May 2004; they soon turned up along the tidal river." },
        { at: [-80, 38.5, 5.2], fold: true, say: "By 2005, 12 basins in North America; now 42. A late year can be a late survey rather than a late arrival, and one odd record can mislead: the purple basin near Philadelphia rests on a single record dated 1880, almost certainly a wrong date." },
      ]},
    { id: "club-release", ask: "What decides where an aquarium fish survives in the wild?",
      answer: "Mostly winter. Where the January air averages 16 °C or more, tropical fish usually get through. Further north they depend on warm places, such as springs that stay near 22 °C.",
      turn: "Your turn: press Layers and step through the months. Which basins turn blue first?",
      photo: { occurrence: "5938475142", caption: "A suckermouth armoured catfish (Loricariidae) living wild in Florida, 2026 (iNaturalist observation)." },
      lede: "Aquarium fishes living wild in Florida, against the winter temperatures that decide where they survive." ,
      headline: "Never release: where aquarium fish survive Florida's winters",
      reader: "Sailfin plecos in the canals around Miami, oscars and other cichlids in its ponds and ditches: South Florida is home to dozens of tropical fishes that escaped or were released from home aquariums and ornamental fish farms. What decides where they can live is winter. The map colours each river basin by its average January air temperature, split at 16 °C: warm colours where tropical fish can usually get through the winter, blues where a cold spell can kill them. Plecos are the dots; cichlids, gouramis, snakeheads and tetras are the rings. Play steps through the year: the warm band shrinks south in winter and spreads north in summer, and the records crowd into the mildest corner of the peninsula. The 16 °C line is a rough guide, not a hard limit: springs, canals and deep ponds stay warmer than the air on a cold night. Blue Spring, on the St. Johns River about 350 km north of Miami, shows how: its spring run stays near 22 °C (72 °F) all year, warm enough that hundreds of manatees shelter there in winter, and it has some of the most recorded sailfin plecos in central Florida. None of these groups is native to Florida, so every mark is an introduced fish. Never release aquarium fish or plants; a club or a shop can rehome them. (Florida's native catfishes and livebearers are left off this map.)",
      script: [
        { say: "Released plecos are the dots; cichlids, gouramis, snakeheads and tetras are the rings. Basins are coloured by January air temperature, split at 16 °C." },
        { play: true, month: 0, ms: 14000, say: "Play steps through the year: the warm band shrinks south in winter and spreads north in summer. 16 °C is a rough guide to where tropical fish get through the winter, not a lethal limit." },
        { at: [-80.45, 25.75, 9], open: "record", say: "The canals around Miami: the mildest winters on the mainland, and some of the densest records of released tropical fish." },
        { at: [-81.34, 28.945, 10], open: "record", say: "Blue Spring on the St. Johns River, 350 km further north: the spring run stays near 22 °C all winter, a refuge for manatees and for sailfin plecos alike. Springs are why the 16 °C line is only a rough guide." },
        { at: [-83.3, 27.8, 6.2], fold: true, say: "None of these groups is native to Florida, so every dot is an introduced fish; many came from home aquariums and ornamental fish farms. Never release aquarium fish or plants." },
      ]},
  ] },
  { id: "risk", question: "What is at risk?", blurb: "Threatened natives and the pressures on them.", stories: [
    { id: "cons-pupfish", ask: "Who shares the desert pupfish's last streams?",
      answer: "Mollies, porthole livebearers and mosquitofish, all brought by people. In the irrigation drains only about 1 fish in 100 was a pupfish; in ponds where few introduced fish got in, more than 9 in 10 were.",
      turn: "Your turn: click the names in the key to see which creeks pupfish share, and with whom.",
      photo: { occurrence: "6170829648", caption: "A desert pupfish, Cyprinodon macularius, in California, 2026 (iNaturalist observation)." },
      lede: "The endangered desert pupfish and the introduced livebearers that share its last waters at the Salton Sea." ,
      headline: "Desert pupfish and the livebearers in its last streams",
      script: [
        { say: "The endangered desert pupfish, native to the Salton Sea basin, with four livebearers from elsewhere: the sailfin and shortfin mollies, the porthole livebearer and the western mosquitofish." },
        { only: ["Cyprinodon macularius"], say: "The pupfish alone. Salt Creek and San Felipe Creek are the two natural streams where it still lives, beside shoreline pools and irrigation drains." },
        { only: ["Poecilia latipinna", "Poecilia mexicana", "Poeciliopsis gracilis", "Gambusia affinis"], say: "The livebearers alone, in the same pools, drains and creeks. Mollies have been recorded here since the 1950s and 1960s, and tolerate the salty, warm water that kept other fishes out." },
        { at: [-115.83, 33.5, 11], ground: true, open: "record", say: "Salt Creek on the north shore of the Salton Sea, one of the pupfish's two natural streams." },
        { at: [-115.83, 33.5, 11], ground: true, fold: true, say: "Trapped in the irrigation drains, about 1 fish in 100 was a pupfish. Where few introduced fish got in, in screened ponds, more than 9 in 10 were. Pupfish were fewer where porthole livebearers and tilapias were common." },
      ]},
    { id: "cons-tecopa", ask: "What became of the fish of a hot spring?",
      answer: "It is gone. Bathhouses remade the springs it lived in, mosquitofish and bluegill were introduced, and it interbred with a relative. In 1981 it was declared extinct.",
      turn: "Your turn: click a blue dot. Which spring or river does that relative live in?",
      photo: { occurrence: "6163394598", caption: "A living relative: the Amargosa pupfish, Cyprinodon nevadensis, in California, 2026 (iNaturalist observation)." },
      lede: "A pupfish that lived only in the outflow of a desert hot spring, and the bathhouses, mosquitofish and relatives that ended it." ,
      headline: "The Tecopa pupfish: lost at a desert hot spring",
      script: [
        { say: "Around Tecopa in the Mojave Desert, east of Death Valley: the Amargosa pupfish and its subspecies, with the introduced western mosquitofish." },
        { at: [-116.232, 35.871, 13], ground: true, years: [1940, 1950], only: ["Cyprinodon nevadensis"], open: "record", say: "The 1940s: museum collections from the outflow of Tecopa Hot Springs, some catalogued as the Tecopa pupfish, a subspecies described in 1948 that lived in the springs' warm outflows." },
        { ground: true, fold: true, say: "In the 1950s and 1960s the springs drew bathers. Building the bathhouses enlarged the pools and diverted the outflows; in 1965 the northern and southern outflows were merged into one channel." },
        { ground: true, only: ["Gambusia affinis"], say: "Bluegill and western mosquitofish were introduced, and the Tecopa pupfish interbred with the related Amargosa River pupfish. Mosquitofish are still recorded at the springs." },
        { at: [-116.23, 35.87, 10], say: "Surveys in 1972 and 1977 found none. In 1981 it became the first animal removed from the US endangered species list because it was extinct. Its relatives, the Amargosa River and Shoshone pupfish, are still recorded nearby." },
      ]},
    { id: "cons-threatened", ask: "How small can a fish's whole world be?",
      bar: "Africa's threatened killifishes",
      answer: "As small as one river basin. Of the 106 threatened African killifishes on this map, 44 have records in only one, and 28 more in only two.",
      turn: "Your turn: tick “Fade species that are not threatened” in the key. Where are the ones that remain?",
      photo: { occurrence: "4597461975", caption: "Aphyosemion lugens, an endangered killifish, from southern Cameroon, 1987 (iNaturalist observation)." },
      lede: "Africa's threatened killifishes, many confined to a few small forest streams." ,
      headline: "Africa's threatened killifishes: small streams, high stakes",
      script: [
        { say: "Africa's own killifishes, over basins coloured by records of species listed as threatened (IUCN Critically Endangered, Endangered or Vulnerable)." },
        { at: [10.05, 2.39, 9.7], ground: true, find: "threatened", say: "{name}, listed as {iucn}, in the forest of southern Cameroon near the coast. Zoomed in this far, you can see how small its part of the forest is.", otherwise: "The forest of southern Cameroon near the coast: some of Africa's threatened killifishes are recorded from only a few small streams." },
        { at: [10.05, 2.39, 8], open: "basin", say: "The basin of the lower Campo River, among the darkest on this map: many records of threatened species, and the others that share their water. When a fish lives in so few streams, a single road, farm or logging site can reach much of its world." },
        { at: [12, 1.5, 3.5], fold: true, say: "Of 106 threatened killifishes on this map, 44 have records in only one river basin, and 28 more in only two. For fishes like these, losing one basin can mean losing the species." },
      ]},
    { id: "cons-dorado", ask: "What stops the longest journey in fresh water?",
      answer: "Two dams on the Madeira, on the evidence so far. Of 58 dorado caught above them in 2015, only 3 had made the journey, all before the river was closed. The firms that run the dams dispute that they caused the fall.",
      turn: "Your turn: follow another river from the Amazon up to the Andes. Are there dorado records on the way?",
      lede: "It swims from the mouth of the Amazon to the foot of the Andes to spawn. Now two dams stand across its route.",
      reader: "The dorado or gilded catfish makes the longest known migration of any fish that lives only in fresh water. The young drift from the foot of the Andes down to the Amazon estuary, grow up there, and years later swim thousands of kilometres back to spawn. On the Madeira, the Amazon's largest tributary, two dams now stand across the route: Santo Antônio, which began to fill its reservoir in September 2011, and Jirau, 100 km upstream, which closed the river in October 2012. Fish keep a chemical record of the waters they have lived in, in the stones of their ears. Of 84 dorado caught in the upper Madeira before the dams, 66 had hatched there, grown up near the Atlantic and come back. Of 58 caught above the dams in 2015, three had, and all three had returned before the river was closed; the others had never left. In Bolivia, some 1,500 km upstream, fishers on the Ichilo caught 0.78 kg of dorado a day each in 1998 to 2007, and under 0.13 kg in 2015 to 2017. The firms that run the dams dispute that the dams caused the fall. A fishway at Santo Antônio was built to let fish pass; the study found no sign that dorado had. The satellite pictures are from Landsat, courtesy of the U.S. Geological Survey.",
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
        { at: [-61.5, -8, 3.9], say: "The dorado, or gilded catfish. The numbers follow its journey: from the Amazon estuary, up the Madeira, to the foot of the Andes. The line is straight; the river is much longer. Basins are coloured by elevation." },
        { at: [-50.6, -0.8, 6], stops: [1], say: "1, the Amazon estuary. The young drift here from the headwaters and grow up. Years later they turn round and swim back to spawn." },
        { at: [-64.03, -8.82, 9.9], ground: true, stops: [3], picture: "santo-2009", say: "3, Santo Antônio on the Madeira, July 2009. Building has begun on the banks, but the river still runs free." },
        { at: [-64.03, -8.82, 9.9], ground: true, stops: [3], picture: "santo-2018", say: "The same place in July 2018: a dam from bank to bank and a lake behind it. The river was closed in September 2011." },
        { at: [-64.72, -9.29, 10], ground: true, stops: [4], picture: "jirau-2018", say: "4, Jirau, the second dam, 100 km further up. A fish on its way home has both to pass. Of 58 dorado caught above the dams in 2015, only 3 had made the journey, all of them before the river was closed." },
        { at: [-65.2, -15.6, 6.2], stops: [5], say: "5, the Ichilo in Bolivia, some 1,500 km above the dams. Fishers here caught 0.78 kg of dorado a day each in 1998 to 2007, and under 0.13 kg in 2015 to 2017." },
        { at: [-61.5, -8, 3.9], say: "Before the dams, 66 of 84 dorado caught in the upper Madeira had made the full journey. The firms that run the dams dispute that the dams caused the fall. Each dot is a GBIF record: which other rivers still run open to the Andes?" },
      ] },
    { id: "cons-risk", ask: "Where could the Nile tilapia turn up next?",
      bar: "Nile tilapia in the Zambezi",
      answer: "Straight downstream. On the Zambezi itself, the stretch around the Luangwa confluence and the lower river towards the sea have no record on this map yet, and the water reaches both from basins that do.",
      turn: "Your turn: click a red basin. Has anyone recorded other fishes there?",
      photo: { occurrence: "6184813998", caption: "A Nile tilapia, Oreochromis niloticus, in Kenya, 2026 (iNaturalist observation)." },
      lede: "Nile tilapia escaped from fish farms into the Zambezi: the rivers downstream it could reach next without help." ,
      headline: "Nile tilapia in the Zambezi: where it could reach next",
      script: [
        { say: "The Nile tilapia, a fish of the Nile and West Africa farmed across the continent, in the middle Zambezi. Basins downstream of its records stated as introduced are traced along the rivers." },
        { at: [27.9, -15.8, 7], fold: true, say: "The Kafue in Zambia: Nile tilapia escaped from a fish farm at Mazabuka, probably in 1987, and by 1992 was found along 75 km of the river, mainly downstream of the farm." },
        { at: [28.3, -16.9, 6.6], say: "In the Kafue, fish of mixed Nile, three-spotted and longfin tilapia ancestry have been found; on Lake Kariba, its spread has been linked with the decline of the native Kariba tilapia." },
        { at: [31.35, -15.55, 7], say: "Below Kariba, around the Luangwa confluence and on towards Tete in Mozambique: basins on the Zambezi with no Nile tilapia record yet, downstream of basins that have them." },
        { at: [31.5, -16.2, 5.2], fold: true, say: "The trace follows the rivers downstream only: a network fact, not a prediction. Upstream spread, fish moved by people and basins nobody has surveyed are left out." },
      ]},
  ] },
  { id: "look", question: "Where should we look?", blurb: "What the records say about sampling, not only about the fish.", stories: [
    { id: "sci-gaps", ask: "Where has almost nobody looked?",
      bar: "Where to survey next",
      answer: "In 8 of these 119 basins there is no characin record at all, and 17 more have 20 or fewer, while the rivers around them are well recorded.",
      turn: "Your turn: click a dashed basin. What has been found just up- or downstream of it?",
      photo: { occurrence: "6185408947", caption: "Serrasalmus elongatus, a piranha, from Amazonas, Brazil, 2026 (iNaturalist observation)." },
      lede: "Basins with few characin records beside well-recorded ones: where to survey next in the Amazon." ,
      headline: "Where to survey next: gaps along Amazon rivers",
      script: [
        { bare: true, say: "Tetras, piranhas and their relatives in the lowlands of the Madeira, Purus and Juruá. Blue basins are well recorded. Grey ones have no record, orange ones five or fewer; dashed outlines mark gaps on recorded rivers." },
        { bare: true, find: "gap", say: "A gap in space: {here} records here, but {records} in basins up- or downstream on the same rivers. Little sampling, or records not yet published.", otherwise: "Dashed outlines mark basins with few records but records up- or downstream on the same rivers." },
        { at: [-63, -8, 5.2], fold: true, say: "An empty basin means not sampled, not absent. The gaps are a starting point for planning fieldwork or a grant." },
      ]},
    { id: "sci-oldnew", ask: "Is the fish gone, or did nobody go back?",
      answer: "Often, nobody went back. The Lualaba at Bukama has more than 400 cichlid records and none since 1949. Until someone looks again, a fish missing from recent records there may still be swimming.",
      turn: "Your turn: click a purple basin. When was its last record, and what lived there then?",
      photo: { occurrence: "6579823422", caption: "Congochromis sabinae, a cichlid of the Congo basin, from the Democratic Republic of the Congo, 2025 (iNaturalist observation)." },
      lede: "Old records or recent surveys: when a quiet basin means nobody has looked lately.",
      reader: "Before calling a species lost from a basin, check when anyone last looked. Cichlids of the Congo basin, with river basins banded by their records: purple marks basins with more than five records but none in the last 25 years, a historic baseline with no recent survey; blue marks basins with recent records; orange and grey, few or none at all. Much of the region's record comes from museum collections made decades ago, so purple basins are where a species' absence from recent data says more about who has been there than about the fish. On the full map, the year filter shows the historic and the recent records apart, so the same basin seen both ways shows whether a species is missing from recent surveys or was simply not looked for. For a paper or a grant, the purple basins are the case for resurveys." ,
      headline: "Old records, no recent surveys: Congo basin cichlids",
      script: [
        { bare: true, say: "Cichlids of the Congo basin. Purple marks basins with more than five records but none in the last 25 years; blue, basins with recent records." },
        { bare: true, find: "historic", say: "A gap in time: {records} records here, the last in {year}. Before calling a species lost from this basin, check when anyone last looked.", otherwise: "Purple basins hold a historic baseline with no recent survey. Before calling a species lost from one, check when anyone last looked." },
        { at: [22, -2, 4.6], fold: true, bare: true, say: "Of 313 basins in the Congo, 111 have no cichlid record at all. Much of the rest comes from museum collections made decades ago: the purple basins are the case for going back." },
      ]},
    { id: "sci-expedition", ask: "Can you retrace a fish survey from 2002?",
      answer: "Yes, stop by stop. The records keep the place, the date and the collectors: six streams between 11 and 19 July 2002.",
      turn: "Your turn: click a dot near a stop. Was it found by this team, or by someone before or after?",
      photo: { occurrence: "5133210511", caption: "Aphyosemion australe from Ogooué-Maritime, Gabon, the province of the survey, 2022 (iNaturalist observation)." },
      lede: "Six stops in nine days of July 2002: a museum fish survey in Gabon's coastal forest, retraced from its GBIF records.",
      headline: "Retracing a 2002 fish survey in Gabon's coastal forest",
      reader: "In July 2002 a museum team, named in the records as Lavoué, Mamonekene and Pauwels, collected fishes in small rivers around Rabi, in the coastal forest of south-west Gabon. Their specimens are in the Muséum national d'Histoire naturelle in Paris and their records are on GBIF, each with its place, date and field notes. Retraced stop by stop, the records show the survey's route: a pumping-station bridge, the Echira, streams along the oil-field roads and the M'bari, over nine days. Filtered to that team and that year, the map shows what they found; unfiltered, every record in the same streams, from before and since.",
      route: { stops: [
        { at: [9.853, -1.897], label: "Near the water pumping station bridge", date: "11 July 2002" },
        { at: [9.988, -1.941], label: "The Echira", date: "12 July 2002" },
        { at: [9.875, -1.947], label: "A small river along the main north-south road", date: "16 July 2002" },
        { at: [9.844, -1.932], label: "A small river along a road between oil-field sites", date: "18 July 2002" },
        { at: [9.845, -1.879], label: "A small river near another oil-field road", date: "18 July 2002" },
        { at: [9.85, -1.868], label: "The M'bari", date: "19 July 2002" },
      ] },
      script: [
        { years: [2002, 2002], collector: "lavou", say: "July 2002: a museum fish survey around Rabi in Gabon's coastal forest. The numbered route follows its records in date order; only that team's 2002 records are shown." },
        { at: [9.853, -1.897, 13], stops: [1], years: [2002, 2002], collector: "lavou", open: "record", say: "Stop 1, 11 July: a stream near the bridge of the water pumping station. Each record names the collectors and links to the specimen's page on GBIF." },
        { at: [9.988, -1.941, 13], stops: [2], years: [2002, 2002], collector: "lavou", open: "record", say: "Stop 2, 12 July: the Echira, on the eastern edge of the survey." },
        { at: [9.875, -1.947, 13], stops: [3], years: [2002, 2002], collector: "lavou", say: "Stop 3, 16 July: a small river beside the main north-south road." },
        { at: [9.845, -1.905, 12.3], stops: [4, 5], years: [2002, 2002], collector: "lavou", say: "Stops 4 and 5, 18 July: two small rivers along the oil-field roads, sampled the same day." },
        { at: [9.85, -1.868, 13], stops: [6], years: [2002, 2002], collector: "lavou", open: "record", say: "Stop 6, 19 July: the M'bari, the last stream of the survey." },
        { say: "The filter off: every record in these streams, from every collector and year, to set the survey beside what came before and since." },
      ] },
    { id: "sci-firstyear", ask: "When was this fish first found in each river?",
      bar: "The blackspotted topminnow, first records",
      answer: "Mostly between 1925 and 1950. In 1925, 19 of its 177 river basins had a record; by 1950, 97 did. The fish did not spread: people went and looked.",
      turn: "Your turn: find a green, orange or red basin. Is it at the edge of the range, or a gap in the middle?",
      photo: { occurrence: "6130703577", caption: "A blackspotted topminnow, Fundulus olivaceus, from Louisiana, 2026 (iNaturalist observation)." },
      lede: "When each basin first recorded a native killifish: the history of collecting, drawn on a map." ,
      headline: "A century of collecting the blackspotted topminnow",
      script: [
        { say: "Fundulus olivaceus, a native killifish of the southeastern United States, with each basin coloured by the year of its first record there." },
        { at: [-87.66, 34.83, 9.8], open: "record", say: "The oldest: a specimen from around Florence, Alabama, dated 1844, the year before the species was described." },
        { at: [-88.5, 34, 5], fold: true, spread: [1880, 2025], ms: 22000, say: "The years from 1880: each basin takes its colour in the year of its first record there." },
        { say: "19 basins by 1925, 97 by 1950, 177 today. The fish did not spread in those 25 years: people went and looked. For a native species, this map is a history of collecting." },
      ]},
  ] },
  { id: "how", question: "How do I…?", blurb: "The site's tools, each shown working in under a minute, then left open for you.", stories: [
    { id: "how-localities", full: true, lede: "Records that are not on GBIF, from a survey, a paper or another database, put on the map beside the GBIF records.",
      headline: "Put records from another source on the map",
      reader: "Not every record is on GBIF. The US Geological Survey keeps its own database of fishes found outside their native range (Nonindigenous Aquatic Species, NAS), and its records can be downloaded as a file. Your localities reads a list like that: pasted text, a CSV or spreadsheet, GeoJSON, GBIF search results or JSON records such as NAS's. It finds the latitude and longitude columns, checks every row (impossible values, swapped coordinates, points at sea) and puts the points on the map in their river basins, beside the GBIF records. Here: the NAS records of the bluefin killifish, Lucania goodei, a Florida fish now living in Texas. Your points stay in your browser; download them with their basins, print a page, or save the list to open again. NAS records: U.S. Geological Survey, Nonindigenous Aquatic Species Database, Gainesville, Florida (copy of 14 December 2026).",
      script: [
        { say: "The bluefin killifish, a Florida fish now living in Texas: the dots are its GBIF records. Records from other sources can join them.", ui: [{ wait: 1500 }, { click: "#btn-localities" }] },
        { say: "Your localities takes a list of places from anywhere. Here, the USGS Nonindigenous Aquatic Species (NAS) records for Lucania goodei in Texas, as NAS sends them (copy of 14 December 2026).",
          ui: [{ fill: "#loc-text", sample: "nas-lucania-goodei-tx.json" }, { wait: 1800 }, { click: "#loc-read" }] },
        { say: "It finds the coordinate columns by itself and checks every row: accepted, accepted with a note, or rejected, with the reason.", ms: 9000 },
        { say: "The points go on the map in their river basins, beside the GBIF dots: places where NAS has the fish and GBIF does not stand out.", ms: 9000 },
        { say: "Your points stay in this browser. Download them with their basins, print a page, or save the list to open again. Try your own: paste a list or open a file." },
      ]},
    { id: "how-checklist", full: true, lede: "A species list from a paper, a club's auction or a museum ledger, checked against the Catalogue of Life and found on the maps.",
      headline: "Check a species list",
      reader: "Species lists come from everywhere: a table in a paper, a club's auction list, a museum ledger, an old stock list. Paste a species list, under Search, finds the names in any text, even written with an abbreviated genus, and matches each to the Catalogue of Life: accepted names, old names that are now synonyms, and likely misspellings, with a one-click correction. Each name links to the maps that have it, with its records and basins, and the table can be copied. Here: a killifish auction list with an old genus name and a common misspelling.",
      script: [
        { say: "A species list from anywhere: a table in a paper, a club's auction list, a museum ledger. Paste a species list is under Search.", ui: [{ wait: 1200 }, { click: "#checklist-open" }] },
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
    { id: "how-seasons", full: true, lede: "River basins coloured by rainfall month by month, played through the year.",
      headline: "See a year of rain or temperature",
      reader: "Annual averages hide the seasons. Colour basins by, in Map layers, offers rainfall and air temperature month by month; Play then runs through the year. In Africa the rain belt moves north in the northern summer and south in the northern winter, and the savanna pools that annual killifishes need fill and dry with it. Any monthly colouring can be played, and a month can be chosen with the slider.",
      script: [
        { say: "Africa, with its killifish records. Colour basins by, in Map layers, can show rainfall month by month.", ui: [{ wait: 1000 }, { select: "#select-metric", value: "month_precip" }], ms: 8000 },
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
      reader: "Share view gives a link that opens exactly what is on screen, with its place, colouring, species and filters. Below it is code that puts the live map on another website or blog: choose a size, a caption, the Layers button and a tour, and preview it before copying. WordPress sites can use the basinmap plugin instead. Here: killifish species richness in West and Central Africa.",
      script: [
        { say: "Any view can be shared: its place, colouring, species and filters.", ui: [{ wait: 1000 }, { click: "#btn-share-view" }] },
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
export const LEAD_STORY = "club-pool";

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
