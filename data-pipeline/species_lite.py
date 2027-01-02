#!/usr/bin/env python3
"""One small file with what a river's species list needs to say about every species on any map: its everyday name, its
group, the countries whose GRIIS checklist lists it as introduced, and the parts of the world where it is only a stray. src/frontend/data/species-lite.json.

    python3 data-pipeline/species_lite.py --data https://staging.basinmap.org/api/r2 --out src/frontend/data/species-lite.json

Reads only files the site already publishes (datasets.json, each map's species_index.json and griis.json). Run it again
after new maps or releases; a species missing here still shows, under its scientific name.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from exclusions import FOSSIL_KEYS, is_fossil_taxon
from guessed_places import by_basin, placed, sound

# The Catalogue of Life's first everyday name is often a local or rare one ("Lake trout" for the brown trout): the
# usual English names of much recorded, much fished, much kept and much introduced species.
USUAL = {
    # 2027-01-01: misspelled, or of another fish, in the Catalogue of Life
    "Aphyosemion bitaeniatum": "Two-striped aphyosemion",
    "Gephyrocharax atracaudatus": "Platinum tetra",
    "Heterotis niloticus": "African arowana",
    "Lamprichthys tanganicanus": "Tanganyika killifish",
    "Mormyrops anguilloides": "Cornish jack",
    "Nothobranchius rachovii": "Rainbow killifish",
    "Phalloptychus januarius": "Barred mosquitofish",
    "Pseudopungtungia tenuicorpus": "Slender shiner",
    "Serrasalmus spilopleura": "Speckled piranha",
    "Spinachia spinachia": "Fifteen-spined stickleback",
    "Taenioides esquivel": "Bulldog eelgoby",
    "Paratya curvirostris": "New Zealand freshwater shrimp",
    "Atya gabonensis": "Vampire shrimp",
    "Caridina dennerli": "Cardinal shrimp",
    "Caridina mariae": "Tiger shrimp",
    "Caridina logemanni": "Bee shrimp",
    "Atya scabra": "Camacuto shrimp",
    "Alligator mississippiensis": "American alligator",
    "Alligator sinensis": "Chinese alligator",
    "Caiman crocodilus": "Spectacled caiman",
    "Caiman latirostris": "Broad-snouted caiman",
    "Caiman yacare": "Yacare caiman",
    "Melanosuchus niger": "Black caiman",
    "Paleosuchus palpebrosus": "Cuvier's dwarf caiman",
    "Paleosuchus trigonatus": "Smooth-fronted caiman",
    "Crocodylus acutus": "American crocodile",
    "Crocodylus intermedius": "Orinoco crocodile",
    "Crocodylus johnstoni": "Australian freshwater crocodile",
    "Crocodylus mindorensis": "Philippine crocodile",
    "Crocodylus moreletii": "Morelet's crocodile",
    "Crocodylus niloticus": "Nile crocodile",
    "Crocodylus novaeguineae": "New Guinea crocodile",
    "Crocodylus halli": "Hall's New Guinea crocodile",
    "Crocodylus palustris": "Mugger crocodile",
    "Crocodylus porosus": "Saltwater crocodile",
    "Crocodylus rhombifer": "Cuban crocodile",
    "Crocodylus siamensis": "Siamese crocodile",
    "Crocodylus suchus": "West African crocodile",
    "Mecistops cataphractus": "West African slender-snouted crocodile",
    "Mecistops leptorhynchus": "Central African slender-snouted crocodile",
    "Osteolaemus tetraspis": "Dwarf crocodile",
    "Osteolaemus osborni": "Osborn's dwarf crocodile",
    "Gavialis gangeticus": "Gharial",
    "Tomistoma schlegelii": "False gharial",
    "Neocaridina davidi": "Cherry shrimp",
    "Caridina multidentata": "Amano shrimp",
    "Halocaridina rubra": "Hawaiian red shrimp",
    "Atyopsis moluccensis": "Bamboo shrimp",
    "Syncaris pacifica": "California freshwater shrimp",
    "Palaemonias ganteri": "Kentucky cave shrimp",
    "Palaemonias alabamae": "Alabama cave shrimp",
    "Callopanchax occidentalis": "Golden pheasant panchax",  # the Catalogue of Life also calls it "blue gularis" ...
    "Fundulopanchax sjostedti": "Blue gularis",  # ... and this one "golden pheasant gularis" first (owner, 2027-01-01; so FishBase)
    "Stokellia anisodon": "Stokell's smelt",
    "Toxotes lorentzi": "Lorentz's archerfish",
    "Protoxotes lorentzi": "Lorentz's archerfish",
    "Adrianichthys oophorus": "Egg-carrying ricefish",
    "Adrianichthys poptae": "Popta's ricefish",
    "Adrianichthys kruyti": "Duckbilled ricefish",
    "Oryzias sarasinorum": "Sarasins' ricefish",
    "Oryzias nigrimas": "Black ricefish",
    "Oryzias orthognathus": "Sharp-jawed ricefish",
    "Pseudomugil signifer": "Pacific blue-eye",
    "Tetraodon lineatus": "Fahaka puffer",
    "Tetraodon mbu": "Mbu puffer",
    "Gyrinocheilus aymonieri": "Chinese algae eater",
    "Botia almorhae": "Yoyo loach",
    "Botia lohachata": "Yoyo loach",
    "Oryzias latipes": "Japanese rice fish",
    "Oryzias sinensis": "Chinese rice fish",
    "Bedotia madagascariensis": "Madagascar rainbowfish",
    "Bhavania australis": "Western Ghats loach",
    "Protopterus annectens": "West African lungfish",
    "Protopterus amphibius": "Gilled lungfish",
    "Datnioides polota": "Silver tigerfish",
    "Yasuhikotakia lecontei": "Silver loach",
    "Yasuhikotakia morleti": "Skunk loach",
    "Zacco platypus": "Pale chub",
    "Carinotetraodon travancoricus": "Pea puffer",
    "Tenualosa toli": "Toli shad",
    "Morone mississippiensis": "Yellow bass",
    "Dormitator maculatus": "Fat sleeper",
    "Hypseleotris compressa": "Empire gudgeon",
    "Eleotris pisonis": "Spinycheek sleeper",
    "Pseudogobius melanosticta": "Black-spotted snubnose goby",
    "Bryaninops isis": "Isis goby",
    "Acipenser huso": "Beluga",
    "Huso huso": "Beluga",
    "Poecilia reticulata": "Guppy",
    "Paratrygon aiereba": "Discus ray",
    "Potamotrygon histrix": "Porcupine river stingray",
    "Potamotrygon scobina": "Raspy river stingray",
    "Potamotrygon garmani": "Garman's freshwater stingray",
    "Sicydium plumieri": "Sirajo goby",
    "Sicydium punctatum": "Spotted algae-eating goby",
    "Sicyopterus lagocephalus": "Red-tailed goby",
    "Bathygobius soporator": "Frillfin goby",
    "Cottus reinii": "Kajika sculpin",
    "Cottus gobio": "European bullhead",
    "Cottus poecilopus": "Alpine bullhead",
    "Cottus bairdii": "Mottled sculpin",
    "Cottus cognatus": "Slimy sculpin",
    "Cottus asper": "Prickly sculpin",
    "Cottus caeruleomentum": "Blue Ridge sculpin",
    "Cottus girardi": "Potomac sculpin",
    "Cottus carolinae": "Banded sculpin",
    "Cottus rhotheus": "Torrent sculpin",
    "Cottus beldingii": "Paiute sculpin",
    "Cottus confusus": "Shorthead sculpin",
    "Cottus gulosus": "Riffle sculpin",
    "Cottus aleuticus": "Coastrange sculpin",
    "Cottus klamathensis": "Marbled sculpin",
    "Cottus ricei": "Spoonhead sculpin",
    "Cottus hypselurus": "Ozark sculpin",
    "Cottus pollux": "Japanese fluvial sculpin",
    "Leptocottus armatus": "Pacific staghorn sculpin",
    "Myoxocephalus thompsonii": "Deepwater sculpin",
    "Myoxocephalus quadricornis": "Fourhorn sculpin",
    "Trachidermus fasciatus": "Roughskin sculpin",
    "Neogobius fluviatilis": "Monkey goby",
    "Ponticola kessleri": "Bighead goby",
    "Babka gymnotrachelus": "Racer goby",
    "Proterorhinus semilunaris": "Western tubenose goby",
    "Proterorhinus marmoratus": "Tubenose goby",
    "Acanthogobius flavimanus": "Yellowfin goby",
    "Tridentiger bifasciatus": "Shimofuri goby",
    "Tridentiger trigonocephalus": "Chameleon goby",
    "Gobius niger": "Black goby",
    "Pomatoschistus minutus": "Sand goby",
    "Pomatoschistus microps": "Common goby",
    "Eucyclogobius newberryi": "Tidewater goby",
    "Gillichthys mirabilis": "Longjaw mudsucker",
    "Ctenogobius shufeldti": "American freshwater goby",
    "Gobiosoma bosc": "Naked goby",
    "Awaous banana": "River goby",
    "Glossogobius giuris": "Tank goby",
    "Knipowitschia caucasica": "Caucasian dwarf goby",
    "Harengula clupeola": "False pilchard",
    "Nematalosa nasus": "Bloch's gizzard shad",
    "Opisthonema libertate": "Pacific thread herring",
    "Alosa pseudoharengus": "Alewife",
    "Alosa sapidissima": "American shad",
    "Alosa aestivalis": "Blueback herring",
    "Alosa mediocris": "Hickory shad",
    "Alosa chrysochloris": "Skipjack herring",
    "Alosa alabamae": "Alabama shad",
    "Alosa fallax": "Twaite shad",
    "Alosa alosa": "Allis shad",
    "Alosa agone": "Agone",
    "Alosa immaculata": "Pontic shad",
    "Dorosoma cepedianum": "Gizzard shad",
    "Sardinops sagax": "Pacific sardine",
    "Sardina pilchardus": "European pilchard",
    "Brevoortia patronus": "Gulf menhaden",
    "Brevoortia tyrannus": "Atlantic menhaden",
    "Brevoortia smithi": "Yellowfin menhaden",
    "Nematalosa erebi": "Bony bream",
    "Sardinella aurita": "Round sardinella",
    "Sardinella maderensis": "Madeiran sardinella",
    "Sardinella gibbosa": "Goldstripe sardinella",
    "Harengula jaguana": "Scaled sardine",
    "Hilsa kelee": "Kelee shad",
    "Tenualosa reevesii": "Reeves' shad",
    "Konosirus punctatus": "Dotted gizzard shad",
    "Lile stolifera": "Pacific piquitinga",
    "Harengula thrissina": "Flatiron herring",
    "Sardinella lemuru": "Bali sardinella",
    "Herklotsichthys castelnaui": "Southern herring",
    "Salmo trutta": "Brown trout",
    "Salmo salar": "Atlantic salmon",
    "Anguilla anguilla": "European eel",
    "Anguilla rostrata": "American eel",
    "Phoxinus phoxinus": "Eurasian minnow",
    "Gobio gobio": "Gudgeon",
    "Squalius cephalus": "Chub",
    "Barbatula barbatula": "Stone loach",
    "Perca fluviatilis": "European perch",
    "Cyprinus carpio": "Common carp",
    "Barbus barbus": "Barbel",
    "Abramis brama": "Common bream",
    "Oncorhynchus mykiss": "Rainbow trout",
    "Lepomis gibbosus": "Pumpkinseed",
    "Lepomis macrochirus": "Bluegill",
    "Leuciscus leuciscus": "Dace",
    "Scardinius erythrophthalmus": "Rudd",
    "Oncorhynchus gilae": "Gila trout",
    "Oncorhynchus nerka": "Sockeye salmon",
    "Oncorhynchus keta": "Chum salmon",
    "Oncorhynchus gorbuscha": "Pink salmon",
    "Micropterus salmoides": "Florida or largemouth bass",  # 2027-01-02: until 2023 the largemouth had this name too, so a record can be either
    "Scaphirhynchus albus": "Pallid sturgeon",
    "Micropterus nigricans": "Largemouth bass",
    "Micropterus dolomieu": "Smallmouth bass",
    "Morone saxatilis": "Striped bass",
    "Morone americana": "White perch",
    "Morone chrysops": "White bass",
    "Blicca bjoerkna": "Silver bream",
    "Lampetra planeri": "European brook lamprey",
    "Lampetra fluviatilis": "River lamprey",
    "Petromyzon marinus": "Sea lamprey",
    "Tinca tinca": "Tench",
    "Telestes souffia": "Vairone",
    "Pungitius pungitius": "Ninespine stickleback",
    "Culaea inconstans": "Brook stickleback",
    "Apeltes quadracus": "Fourspine stickleback",
    "Gymnocephalus cernua": "Ruffe",
    "Salvelinus fontinalis": "Brook trout",
    "Salvelinus namaycush": "Lake trout",
    "Sander lucioperca": "Zander (pikeperch)",
    "Sander vitreus": "Walleye",
    "Oreochromis niloticus": "Nile tilapia",
    "Oreochromis mossambicus": "Mozambique tilapia",
    "Coptodon zillii": "Redbelly tilapia",
    "Procambarus clarkii": "Red swamp crayfish",
    "Procambarus acutus": "White River crayfish",
    "Lota lota": "Burbot",
    "Lucania goodei": "Bluefin killifish",
    "Gambusia affinis": "Western mosquitofish",
    "Osmerus eperlanus": "European smelt",
    "Carassius auratus": "Goldfish",
    "Carassius carassius": "Crucian carp",
    "Carassius gibelio": "Prussian carp",
    "Acipenser oxyrinchus": "Atlantic sturgeon",
    "Ictalurus punctatus": "Channel catfish",
    "Austropotamobius pallipes": "White-clawed crayfish",
    "Astacus astacus": "Noble crayfish",
    "Thymallus thymallus": "European grayling",
    "Ariopsis felis": "Hardhead catfish",
    "Ameiurus melas": "Black bullhead",
    "Ameiurus nebulosus": "Brown bullhead",
    "Lepisosteus oculatus": "Spotted gar",
    "Dicentrarchus labrax": "European seabass",
    "Lates calcarifer": "Barramundi",
    "Silurus glanis": "Wels catfish",
    "Hoplias malabaricus": "Trahira (wolf fish)",
    "Galaxias maculatus": "Inanga",
    "Anguilla australis": "Short-finned eel",
    "Anguilla dieffenbachii": "New Zealand longfin eel",
    "Anguilla reinhardtii": "Australian longfin eel",
    "Margaritifera margaritifera": "Freshwater pearl mussel",
    "Coregonus lavaretus": "European whitefish",
    "Coregonus clupeaformis": "Lake whitefish",
    "Coregonus albula": "Vendace",
    "Coregonus artedi": "Cisco (lake herring)",
    "Lepomis megalotis": "Longear sunfish",
    "Oncorhynchus clarkii": "Cutthroat trout",
    "Maccullochella peelii": "Murray cod",
    "Maccullochella macquariensis": "Trout cod",
    "Maccullochella mariensis": "Mary River cod",
    "Macquaria ambigua": "Golden perch",
    "Macquaria australasica": "Macquarie perch",
    "Leiopotherapon unicolor": "Spangled perch",
    "Rhinichthys osculus": "Speckled dace",
    "Rhinichthys atratulus": "Eastern blacknose dace",
    "Poecilia reticulata": "Guppy",
    "Clarias gariepinus": "African sharptooth catfish",
    "Channa argus": "Northern snakehead",
    "Channa striata": "Striped snakehead",
    "Channa marulius": "Bullseye snakehead",
    "Hypophthalmichthys nobilis": "Bighead carp",
    "Amia calva": "Bowfin",
    "Amia ocellicauda": "Eyespot bowfin",
    "Catostomus catostomus": "Longnose sucker",
    "Cherax destructor": "Common yabby",
    "Menidia menidia": "Atlantic silverside",
    "Menidia beryllina": "Inland silverside",
    "Astyanax mexicanus": "Mexican tetra",
    "Atherinops affinis": "Topsmelt",
    "Erimyzon oblongus": "Eastern creek chubsucker",
    "Pylodictis olivaris": "Flathead catfish",
    "Mallotus villosus": "Capelin",
    "Percalates novemaculeatus": "Australian bass",
    "Leuciscus aspius": "Asp",
    "Esox lucius": "Northern pike",
    "Esox americanus": "Redfin and grass pickerel",
    "Vimba vimba": "Vimba bream",
    "Barbus meridionalis": "Mediterranean barbel",
    "Phoxinus bigerri": "Pyrenean minnow",
    "Rhodeus amarus": "European bitterling",
    "Alburnus alburnus": "Bleak",
    "Unio crassus": "Thick-shelled river mussel",
    "Pseudaspius hakonensis": "Japanese dace (ugui)",
    "Colossoma macropomum": "Tambaqui",
    "Pangasianodon gigas": "Mekong giant catfish",
    "Arapaima gigas": "Arapaima",
    "Electrophorus electricus": "Electric eel",
    "Pygocentrus nattereri": "Red-bellied piranha",
    "Paracheirodon axelrodi": "Cardinal tetra",
    "Paracheirodon innesi": "Neon tetra",
    "Pterophyllum scalare": "Freshwater angelfish",
    "Danio rerio": "Zebrafish",
    "Betta splendens": "Siamese fighting fish",
    "Lates niloticus": "Nile perch",
    "Neogobius melanostomus": "Round goby",
    "Dreissena polymorpha": "Zebra mussel",
    "Astyanax bimaculatus": "Two-spot astyanax",
    "Prochilodus magdalenae": "Bocachico",
    "Hucho hucho": "Huchen (Danube salmon)",
    "Melanotaenia fluviatilis": "Murray River rainbowfish",
    "Syngnathus scovelli": "Gulf pipefish",
    "Syngnathus abaster": "Black-striped pipefish",
    "Hippichthys heptagonus": "Belly pipefish",
    "Hippichthys cyanospilos": "Blue-spotted pipefish",
    "Monocirrhus polyacanthus": "Amazon leaffish",
    "Polycentrus schomburgkii": "Guyana leaffish",
    "Polycentropsis abbreviata": "African leaffish",
    "Afronandus sheljuzhkoi": "Fourspine leaffish",
    "Centropomus undecimalis": "Common snook",
    "Centropomus parallelus": "Fat snook",
    "Centropomus robalito": "Yellowfin snook",
    "Centropomus medius": "Blackfin snook",
    "Centropomus nigrescens": "Black snook",
    "Centropomus mexicanus": "Largescale fat snook",
    "Centropomus unionensis": "Union snook",
    "Kuhlia rupestris": "Jungle perch",
    "Kuhlia mugil": "Barred flagtail",
    "Kuhlia marginata": "Dark-margined flagtail",
    "Kuhlia sandvicensis": "Reticulated flagtail",
    "Boesemania microlepis": "Boeseman croaker",
    "Setipinna tenuifilis": "Common hairfin anchovy",
    "Lycengraulis batesii": "Bates' sabretooth anchovy",
    "Lycengraulis grossidens": "Atlantic sabretooth anchovy",
    "Clupeonella cultriventris": "Black and Caspian Sea sprat",
    "Anchoviella guianensis": "Guyana anchovy",
    "Gilchristella aestuaria": "Gilchrist's round herring",
    "Coilia dussumieri": "Goldspotted grenadier anchovy",
    "Trinectes maculatus": "Hogchoker",
    "Trinectes fonsecensis": "Spottedfin sole",
    "Hypoclinemus mentalis": "Peruvian freshwater sole",
    "Carcharhinus leucas": "Bull shark",
    "Pristis pristis": "Largetooth sawfish",
    "Pristis pectinata": "Smalltooth sawfish",
    "Pristis clavata": "Dwarf sawfish",
    "Pristis zijsron": "Green sawfish",
    "Anoxypristis cuspidata": "Narrow sawfish",
    "Fontitrygon garouaensis": "Smooth freshwater stingray",
    "Fontitrygon ukpam": "Thorny freshwater stingray",
    "Urogymnus polylepis": "Giant freshwater stingray",
    "Hemitrygon laosensis": "Mekong stingray",
    "Fluvitrygon signifer": "White-edged freshwater whipray",
    "Fluvitrygon oxyrhynchus": "Marbled whipray",
    "Plecoglossus altivelis": "Ayu",
    "Salanx chinensis": "Chinese noodlefish",
    "Neosalanx tangkahkeii": "Short-snout icefish",
    "Craterocephalus fulvus": "Unspecked hardyhead",
    "Craterocephalus eyresii": "Lake Eyre hardyhead",
    "Craterocephalus stercusmuscarum": "Fly-specked hardyhead",
    "Craterocephalus marjoriae": "Marjorie's hardyhead",
    "Craterocephalus cuneiceps": "Deep hardyhead",
    "Craterocephalus marianae": "Magela hardyhead",
    "Atherina boyeri": "Big-scale sand smelt",
    "Mugil cephalus": "Flathead grey mullet",
    "Mugil curema": "White mullet",
    "Mugil liza": "Lebranche mullet",
    "Chelon ramada": "Thinlip mullet",
    "Chelon labrosus": "Thicklip mullet",
    "Chelon auratus": "Golden mullet",
    "Chelon saliens": "Leaping mullet",
    "Planiliza haematocheila": "So-iuy mullet",
    "Dajaus monticola": "Mountain mullet",
    "Joturus pichardi": "Bobo mullet",
    "Aldrichetta forsteri": "Yellow-eye mullet",
    "Platichthys flesus": "European flounder",
    "Platichthys stellatus": "Starry flounder",
    "Rhombosolea retiaria": "Black flounder",
    # freshwater mammals (2027-01-01)
    "Inia geoffrensis": "Amazon river dolphin",
    "Platanista gangetica": "Ganges river dolphin",
    "Platanista minor": "Indus river dolphin",
    "Sotalia fluviatilis": "Tucuxi",
    "Lipotes vexillifer": "Baiji",
    "Trichechus inunguis": "Amazonian manatee",
    "Trichechus senegalensis": "West African manatee",
    "Pteronura brasiliensis": "Giant otter",
    "Lontra canadensis": "North American river otter",
    "Lontra longicaudis": "Neotropical otter",
    "Lontra provocax": "Southern river otter",
    "Lutra lutra": "Eurasian otter",
    "Lutra sumatrana": "Hairy-nosed otter",
    "Aonyx capensis": "African clawless otter",
    "Aonyx congicus": "Congo clawless otter",
    "Aonyx cinereus": "Asian small-clawed otter",
    "Lutrogale perspicillata": "Smooth-coated otter",
    "Hydrictis maculicollis": "Spotted-necked otter",
    "Ornithorhynchus anatinus": "Platypus",
    "Hydromys chrysogaster": "Rakali",
    "Hydrochoerus hydrochaeris": "Capybara",
    "Hydrochoerus isthmius": "Lesser capybara",
    "Myocastor coypus": "Nutria",
    "Castor canadensis": "North American beaver",
    "Castor fiber": "Eurasian beaver",
    "Ondatra zibethicus": "Muskrat",
    "Labeo catla": "Catla",
    "Hippopotamus amphibius": "Hippopotamus",
    "Choeropsis liberiensis": "Pygmy hippopotamus",
    "Desmana moschata": "Russian desman",
    "Galemys pyrenaicus": "Pyrenean desman",
    "Potamogale velox": "Giant otter shrew",
    "Micropotamogale lamottei": "Nimba otter shrew",
    "Micropotamogale ruwenzorii": "Rwenzori otter shrew",
}
SKIP = {"siluriformes-base"}  # test copies of another map


def get(base: str, path: str):
    """A published file; species_basins.json and species_index.json without the records whose place is only a country
    (guessed_places.py): their numbers are what the site shows."""
    doc = read(base, path)
    part = path.rsplit("/", 1)[-1]
    if part in ("species_basins.json", "species-maps.json") and isinstance(doc, dict) and isinstance(doc.get("species"), dict):  # 2027-01-02: fossils
        doc["species"] = {k: v for k, v in doc["species"].items() if k not in FOSSIL_KEYS}
    elif part == "species_index.json" and isinstance(doc, dict) and "species" in doc:
        doc["species"] = [r for r in doc["species"] if not is_fossil_taxon(r.get("name"))]
    if part in ("species_basins.json", "species_index.json") and isinstance(doc, dict) and "species" in doc:
        kept = Path(__file__).resolve().parents[1] / "src" / "frontend" / "data" / "guessed-places.json"
        known = json.loads(kept.read_text(encoding="utf-8")) if kept.exists() else {}
        if path.split("/")[-2] in known.get("maps", {}).values():
            doc["species"] = sound(doc["species"], by_basin(known["points"])) if part == "species_basins.json" else placed(doc["species"], known["points"])
    return doc


def read(base: str, path: str):
    if not base.startswith("http"):
        return json.loads((Path(base) / path.lstrip("/")).read_text(encoding="utf-8"))
    req = urllib.request.Request(base.rstrip("/") + path, headers={"User-Agent": "Mozilla/5.0 (basinmap build)"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.load(r)


# names of a whole group say nothing about the species: the next name is used, else none
BARE = {"tetra", "cichlid", "catfish", "cory", "characin", "squeaker", "killifish", "rivulus", "headstander", "carp", "banjo", "barbel", "knifefish",
        "silverside", "guppy", "pencilfish", "pencil catfish", "goby", "herring", "sardine", "shad", "sculpin", "minnow", "bumblebee", "mud-skipper", "ornate fish", "spiny-eel", "loach", "eel", "sleeper"}


# everyday names that are out of use, or belong to a subspecies: the name of the American Fisheries Society's list instead
BETTER = {"Ptychocheilus oregonensis": "Northern pikeminnow", "Ptychocheilus lucius": "Colorado pikeminnow",
          "Catostomus occidentalis": "Sacramento sucker", "Entosphenus tridentatus": "Pacific lamprey"}


def _name_lists():
    """PLACES, PHRASES and SPELLING of src/frontend/namecase.ts: the site and these files write a name alike."""
    text = (Path(__file__).resolve().parents[1] / "src" / "frontend" / "namecase.ts").read_text(encoding="utf-8")
    places, phrases = (re.search(rf"export const {n} = `([^`]+)`", text).group(1) for n in ("PLACES", "PHRASES"))
    small = re.search(r"export const SMALL = `([^`]+)`", text).group(1).split()
    spelling = [(re.compile(a, re.I), b.replace("$", "\\")) for a, b in re.findall(r"^  \[/(.+)/gi, \"(.+)\"\],$", text, re.M)]
    long = sorted((p for p in re.split(r"[|\n]", phrases)), key=lambda p: -len(p))
    return ({w.lower(): w for w in places.split()}, [(re.compile(rf"(?<![^\W\d_])(?<!')" + re.escape(p) + r"(?![^\W\d_])", re.I), p) for p in long], spelling, small)


NAMES, LONG, SPELLING, SMALL = _name_lists()
LETTERS = re.compile(r"[^\W\d_]+")


def proper_names(name: str) -> str:
    """properNames of namecase.ts."""
    for rx, to in SPELLING:
        name = rx.sub(to, name)
    name = LETTERS.sub(lambda m: NAMES.get(m.group(0).lower(), m.group(0)), name)
    for rx, to in LONG:
        name = rx.sub(to, name)
    return name


def name_case(name: str) -> str:
    """nameCase of namecase.ts: sentence case when the source capitalized every word, names of places and persons kept."""
    words = name.strip().split()
    up = lambda w: (m := re.search(r"[^\W\d_]", w)) is not None and m.group(0).isupper()
    titled = len(words) > 1 and all(len(w) < 4 or up(w) or w.lower() in NAMES for w in words[1:])
    if titled:
        words = [w if not i or re.search(r"['’.]", w) or w in ("River", "Lake", "Rio", "Río") or len(LETTERS.findall(w)) == 1 == len(LETTERS.findall(w)[0]) else w.lower() for i, w in enumerate(words)]
    else:
        words = [w.lower() if i and w in SMALL else w for i, w in enumerate(words)]
    said = proper_names(" ".join(words)).replace(" River stingray", " river stingray")
    return said[:1].upper() + said[1:]


# names that the Catalogue of Life gives to the wrong animal: MISPLACED_NAMES in src/frontend/usualnames.ts says whose they are
MISPLACED = {
    "Tatia punctata": {"black-banded headstander"},
    "Zacco platypus": {"freshwater sprat"},
    "Acipenser medirostris": {"sakhalin sturgeon"},
    "Ageneiosus inermis": {"haplochromis quads"},
    "Ambassis gymnocephalus": {"fringescale sardinella"},
    "Ameiurus melas": {"brown bullhead"},
    "Amphilophus hogaboomorum": {"guayas cichlid"},
    "Callopanchax occidentalis": {"blue gularis"},
    "Coregonus huntsmani": {"round whitefish"},
    "Coregonus lavaretus": {"vendace"},
    "Crocodylus acutus": {"central american alligator"},
    "Ctenopharyngodon idella": {"mud carp"},
    "Ctenopharynx intermedius": {"blackspot climbing perch"},
    "Fundulopanchax sjostedti": {"golden pheasant gularis"},
    "Haplochromis gracilior": {"haplochromis torpedo stripe"},
    "Hoplias microcephalus": {"northern wolffish"},
    "Kneria auriculata": {"hingemouth"},
    "Lepisosteus oculatus": {"shortnose gar"},
    "Lepomis gulosus": {"molly"},
    "Moenkhausia tridentata": {"pacific lamprey"},
    "Neosalanx brevirostris": {"ayu sweetfish"},
    "Pimelodus luciae": {"zigzag pyrrhulina"},
    "Scaphirhynchus albus": {"white sturgeon"},
}


def fold_name(n) -> str:
    return " ".join(str(n).lower().split())


USUAL_FOLDED = {fold_name(v) for v in USUAL.values()}


def common_name(names, scientific: str) -> str:
    """The first everyday name, in sentence case ("Largemouth bass"); "" when there is none in Latin letters."""
    if scientific in BETTER:
        return BETTER[scientific]
    # 2027-01-02: a name that is another fish's usual one ("Sand goby") only where there is no better; the page does the same (explore.ts)
    for n in sorted(names or [], key=lambda n: fold_name(n) in USUAL_FOLDED):
        n = re.sub(r"\s+", " ", str(n)).strip()
        for rx, to in SPELLING:
            n = rx.sub(to, n)
        if n.lower() in MISPLACED.get(scientific, ()):
            continue
        if not n or n.lower() in BARE or n.lower() in {scientific.lower(), *scientific.lower().split()} or not all(ord(c) < 0x250 for c in n) or len(n) > 48:
            continue
        return name_case(re.sub(r"\s*\[[^\]]*\]", "", n))
    return ""


# --- strays: parts of the world where a species is known from a few basins, far from the rest ---------------------
# A part of the world is the first digit of a HydroBASINS ID. A species' basins are gathered into clusters (cells of 5
# degrees, joined when within LINK_KM). A cluster with at least a quarter of its basins, and at least three, is home.
# A region without any home cluster and with at most SHARE of the basins is "away". Neighbouring regions, where gaps in
# the records are common, are never away from each other. Species with too few basins of their own go by their genus.
LINK_KM = 1500
SHARE = 0.12
SETTLED = 5  # this many basins in a region: perhaps living there ("!"), or the same mistake made often
NEIGHBOURS = {frozenset(p) for p in ("23", "34", "38", "78", "89", "29", "79", "45")}
SHARED = {frozenset(p) for p in ("12", "24", "56", "67")}
# travel by sea, or live around the Arctic, so far apart basins are no surprise
SEA_GENERA = {"Anguilla", "Netuma", "Plotosus", "Terapon", "Eleotris", "Guavina", "Gobiomorus", "Lethenteron", "Stenodus", "Coregonus", "Osmerus", "Spirinchus", "Margaritifera",
               "Alosa", "Nematalosa", "Sardinops", "Sardinella", "Hilsa", "Amblygaster", "Herklotsichthys", "Anodontostoma", "Tenualosa", "Awaous", "Glossogobius", "Sicyopterus", "Sicyopus", "Stiphodon", "Lentipes", "Sicydium", "Periophthalmus", "Mugilogobius", "Redigobius", "Pseudogobius"}

# 2026-12-26: mullets, snooks, tarpons, flagtails, pipefishes, sawfishes and sharks. They cross salt water by themselves, along
# coasts that our river records leave blank, so neither the distance nor a river list's silence says that people brought them.
ROVERS = {"Agonostomus", "Aldrichetta", "Cestraeus", "Chaenomugil", "Chelon", "Liza", "Crenimugil", "Dajaus", "Ellochelon", "Gracilimugil", "Joturus", "Minimugil", "Moolgarda", "Mugil", "Myxus", "Neochelon", "Neomyxus", "Oedalechilus", "Osteomugil", "Parachelon",
          "Paramugil", "Planiliza", "Plicomugil", "Pseudomyxus", "Squalomugil", "Trachystoma", "Centropomus", "Kuhlia", "Megalops", "Enneacampus", "Hippichthys", "Microphis", "Pseudophallus", "Syngnathus", "Carcharhinus", "Glyphis", "Pristis", "Anoxypristis"}
# not these: the first was taken from the Amur to the Black Sea, the second is African and its American records are old names
MOVED = {"Planiliza haematocheilus", "Planiliza haematocheila", "Chelon dumerili"}


def rover(name: str) -> bool:
    return name.split(" ")[0] in ROVERS and name not in MOVED


def _km(a, b) -> float:
    h = math.sin((a[1] - b[1]) / 2) ** 2 + math.cos(a[1]) * math.cos(b[1]) * math.sin((a[0] - b[0]) / 2) ** 2
    return 12742 * math.asin(min(1.0, math.sqrt(h)))


def clusters(places: dict) -> list:
    """{basin: (lon, lat)} as lists of basins that lie together."""
    cells = defaultdict(list)
    for b, (lon, lat) in places.items():
        cells[(round(lon / 5) * 5, round(lat / 5) * 5)].append(b)
    at = {c: (math.radians(c[0]), math.radians(c[1])) for c in cells}
    left, out = set(cells), []
    while left:
        todo = [left.pop()]
        group = list(todo)
        while todo:
            c = todo.pop()
            near = [d for d in left if _km(at[c], at[d]) <= LINK_KM]
            left.difference_update(near)
            todo += near
            group += near
        out.append([b for c in group for b in cells[c]])
    return out


def away_regions(places: dict) -> dict:
    """{region: basins there} for the regions where these basins are strays."""
    n = len(places)
    home = {b[0] for c in clusters(places) if len(c) >= 3 and len(c) >= 0.25 * n for b in c}
    if not home:
        return {}
    # a species of four to eight basins: SHARE leaves less than one, so a single basin across an ocean counts too
    # (one jar of the Chinese paddlefish mapped to Brazil), except between parts of the world that share species
    few = 4 <= n <= 8
    return {r: k for r, k in Counter(b[0] for b in places).items()
            if r not in home and not any(frozenset((r, h)) in NEIGHBOURS for h in home)
            and (k <= SHARE * n or (few and k == 1 and not any(frozenset((r, h)) in SHARED for h in home)))}


def strays(species: dict, names: dict) -> dict:
    """{species key: "2 4!"}: the regions where each species is away; "!" where it is settled."""
    genus = defaultdict(dict)
    for k, places in species.items():
        genus[names[k].split()[0]].update(places)
    of_genus = {g: away_regions(p) for g, p in genus.items() if len(p) >= 10 and g not in SEA_GENERA}
    out = {}
    for k, places in species.items():
        g = names[k].split()[0]
        if g in SEA_GENERA:
            continue
        away = away_regions(places)
        if g in KEPT_GENERA:  # few basins, some of them museums': where most of the genus is, is home
            whole = Counter(b[0] for b in genus[g])
            main = whole.most_common(1)[0][0]
            away.update({r: n for r, n in Counter(b[0] for b in places).items() if r != main and whole[r] <= whole[main] / 3
                         and frozenset((r, main)) not in NEIGHBOURS | {frozenset("67")}})
        here = Counter(b[0] for b in places)
        for r, n in here.items():
            # a lone jar of a genus from elsewhere; not a species with no other basins, which may truly be from there,
            # unless it is one of the African killifishes that museums and hobbyists sent around the world
            if r not in away and n <= 2 and r in of_genus.get(g, {}) and (len(here) > 1 or g in KEPT_GENERA):
                away[r] = n
        if rover(names[k]):  # one or two jars across an ocean are still strays; many places are its own way there
            away = {r: n for r, n in away.items() if n < SETTLED}
        if away:
            out[k] = " ".join(sorted(r + ("!" if n >= SETTLED else "") for r, n in away.items()))
    return out


KEPT_GENERA = {"Nematolebias", "Leptolebias", "Nematobrycon", "Isichthys", "Epipedobates", "Laimosemion", "Cynodonichthys", "Fenerbahce", "Terranatos", "Episemion", "Labidochromis", "Austrolebias", "Melanorivulus", "Pachypanchax", "Aphyosemion", "Fundulopanchax", "Epiplatys", "Scriptaphyosemion", "Nothobranchius", "Callopanchax", "Archiaphyosemion", "Nimbapanchax", "Aplocheilichthys"}


# --- countries that list a species of their own --------------------------------------------------------------------
# GRIIS lists fishes moved within a country too (Japan lists a third of its own). In a small country that holds a
# quarter or more of a species' basins, the list says little about any one river, and is left out here.
OWN_SHARE = 0.25
LARGE = {"US", "CA", "RU", "CN", "BR", "AU", "IN", "MX", "AR", "KZ"}


def not_its_own(listed: list, countries: Counter) -> list:
    n = sum(countries.values())
    return [c for c in listed if c in LARGE or not n or countries[c] < OWN_SHARE * n]


# 2027-01-02: what the checklists say beyond "listed" (griis_scope.py): "~" native and introduced, "?" origin uncertain,
# "@199" listed for islands only (their basins' numbers start with 199), "@8" for Alaska only
SCOPE = json.loads((Path(__file__).parents[1] / "src/frontend/data/griis-scope.json").read_text(encoding="utf-8"))


def national_code(key: str, cc: str, entry: dict) -> str:
    only = entry.get("only") or SCOPE["only"].get(key, {}).get(cc)
    if only:
        return cc + ("@8" if only == ["Alaska"] else "@199")
    em = entry.get("em") or SCOPE["means"].get(key, {}).get(cc, "")
    return cc + ("~" if em == "native and introduced" else "?" if em == "uncertain" else "!" if entry.get("invasive") else "")


# the Catalogue of Life gives these no fresh water, yet they live in rivers
FRESH = {"Eucyclogobius newberryi", "Gobiosoma bosc", "Mugilogobius abei", "Leptocottus armatus", "Hypseleotris leuciscus", "Notarius neogranatensis", "Pungitius polyakovi", "Giuris laglaizei", "Kyataphisa nenga", "Eleotris belizianus"}


# reef and shore gobies that it gives fresh water, for a stray record in a river's mouth
SEA_TOO = ("Bryaninops ", "Bathygobius ", "Gobiodon ", "Gobius ")
# fishes of the coast and its salt marshes, whatever the sources say of fresh water: up the rivers they are strays
COAST = {"Chanos chanos", "Gobionellus oceanicus", "Gobioides broussonnetii", "Ariopsis simonsi"}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True, help="the site's public data: an address, or a folder like public-r2")
    ap.add_argument("--out", required=True, type=Path)
    a = ap.parse_args()
    net = get(a.data, get(a.data, "/releases/manifest.json")["layers"]["network"]["06"]["path"])
    middle = {str(r[0]): (r[6], r[7]) for r in net["basins"]}
    maps = [d for d in get(a.data, "/releases/datasets.json")["datasets"] if d["id"] not in SKIP]

    def one(d):
        root = f"/releases/{d['version']}"
        index = get(a.data, f"{root}/species_index.json")
        try:
            griis = get(a.data, f"{root}/griis.json").get("species", {})
        except Exception:  # noqa: BLE001 - a map without the layer
            griis = {}
        return d["id"], index["species"], griis, read(a.data, f"{root}/species_basins.json")  # as published: a tank fish sequenced in Germany is a stray on Germany's own list too

    out: dict = {}
    basins_of: dict = {}
    names: dict = {}
    with ThreadPoolExecutor(8) as ex:
        for map_id, species, griis, basins in ex.map(one, maps):
            for s in species:
                names.setdefault(s["key"], s["name"])
            if map_id != "invasive-watch":  # it repeats other maps' records
                for k, rows in basins["species"].items():
                    basins_of.setdefault(k, {str(r[0]): middle[str(r[0])] for r in rows if str(r[0]) in middle})
            info = basins["basin_info"]
            for s in species:
                listed = griis.get(s["key"]) or {}
                if not s.get("occurrence_count") and not listed:
                    continue
                name = USUAL.get(s["name"]) or common_name(s.get("vernacular"), s["name"])
                places = " ".join(sorted(national_code(s["key"], cc, listed[cc] or {}) for cc in not_its_own(list(listed), Counter((info.get(str(r[0])) or ["", ""])[1] for r in basins["species"].get(s["key"], [])))))
                if (name or places) and (s["key"] not in out or len(places) > len((out[s["key"]] + ["", ""])[1])):
                    out[s["key"]] = [name, places] if places else [name]
    for k, where in strays({k: p for k, p in basins_of.items() if p and k in names}, names).items():
        out[k] = (out.get(k, [""]) + [""])[:2] + [where]
    env = json.loads(Path(__file__).with_name("environments.json").read_text(encoding="utf-8"))["species"]
    for k, c in env.items():
        if k in names and "m" in c and ("f" not in c or names[k].startswith(SEA_TOO)) and names[k] not in FRESH:
            out[k] = (out.get(k, [""]) + ["", ""])[:3] + [1]
    for k in names:
        if names[k] in COAST:
            out[k] = (out.get(k, [""]) + ["", ""])[:3] + [1]
    doc = {"schema": "basinmap-species-lite/1", "about": "key: [everyday name, GRIIS countries (! = invasive, ~ = native and introduced, ? = origin uncertain, @199 = islands only, @8 = Alaska only), parts of the world where it is a stray, by HydroBASINS region (! = in five basins or more), 1 = lives only in the sea (environments.py)]. Made by data-pipeline/species_lite.py.",
           "species": dict(sorted(out.items()))}
    a.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")).replace('],"', '],\n"') + "\n", encoding="utf-8")
    print(len(out), "species", a.out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
