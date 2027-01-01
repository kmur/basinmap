// 2026-12-24: names used in the aquarium trade and by anglers, for the search box: "German blue ram" finds Mikrogeophagus
// ramirezi, though no checklist lists that name. One name a line, then the species or the whole genus it stands for. The
// species are written as in the Catalogue of Life release the maps use, and each is on a map. Most of the names are also in
// FishBase or the Catalogue of Life; the rest are plain trade usage. A trade name is no taxonomic statement: it is shown
// as one, and scientific names come first. Unit-tested in tests/tradenames.test.mts.

export const TRADE_NAMES_VERSION = "2026-12-24";

const LINES = `
Acará: Aequidens, Cichlasoma, Geophagus
Adolfo's cory: Corydoras adolfoi
African butterfly fish: Pantodon buchholzi
African knifefish: Xenomystus nigri
African tiger fish: Hydrocynus vittatus
Agassiz's dwarf cichlid: Apistogramma agassizii
Albino cory: Corydoras aeneus
Alligator gar: Atractosteus spatula
Altum angel: Pterophyllum altum
Altum angelfish: Pterophyllum altum
Amano shrimp: Caridina multidentata
American flagfish: Jordanella floridae
American paddlefish: Polyodon spathula
Angelfish: Pterophyllum
Apisto: Apistogramma
Archerfish: Toxotes jaculatrix, Toxotes chatareus
Arctic char: Salvelinus alpinus
Argentine pearlfish: Austrolebias bellottii
Ariranha: Pteronura brasiliensis
Asian arowana: Scleropages formosus
Asian stone catfish: Hara jerdoni
Atlantic salmon: Salmo salar
Auratus cichlid: Melanochromis auratus
Australian rainbowfish: Melanotaenia fluviatilis, Melanotaenia splendida
Axelrod's rasbora: Sundadanio axelrodi
Bala shark: Balantiocheilos melanopterus
Bamboo shrimp: Atyopsis moluccensis
Banded panchax: Epiplatys annulatus
Banded rainbowfish: Melanotaenia trifasciata
Bandit cory: Corydoras metae
Banjo catfish: Bunocephalus coracoideus
Barbel: Barbus barbus
Barramundi: Lates calcarifer
Beacon tetra: Hemigrammus ocellifer
Beaver: Castor
Bee shrimp: Caridina logemanni
Betta fish: Betta splendens
Betta: Betta splendens
Black arowana: Osteoglossum ferreirai
Black diamond stingray: Potamotrygon leopoldi
Black ghost knifefish: Apteronotus albifrons
Black molly: Poecilia sphenops
Black neon tetra: Hyphessobrycon herbertaxelrodi
Black pacu: Colossoma macropomum
Black phantom tetra: Megalamphodus megalopterus
Black ruby barb: Pethia nigrofasciata
Black skirt tetra: Gymnocorymbus ternetzi
Black widow tetra: Gymnocorymbus ternetzi
Black winged hatchetfish: Carnegiella marthae
Bleeding heart tetra: Megalamphodus erythrostigma
Blind cave fish: Astyanax mexicanus, Astyanax jordani
Blind cave tetra: Astyanax mexicanus, Astyanax jordani
Bloodfin tetra: Aphyocharax anisitsi
Blue acara: Andinoacara pulcher
Blue badis: Badis badis
Blue cat: Ictalurus furcatus
Blue dolphin cichlid: Cyrtocara moorii
Blue eyed pleco: Panaque suttonorum
Blue gourami: Trichopodus trichopterus
Blue gularis: Fundulopanchax sjostedti
Blue panchax: Aplocheilus panchax
Blue poison dart frog: Dendrobates tinctorius
Bluefin killifish: Lucania goodei
Bluefin notho: Nothobranchius rachovii
Bluegill sunfish: Lepomis macrochirus
Bluegill: Lepomis macrochirus
Boeseman's rainbowfish: Melanotaenia boesemani
Boesemani rainbowfish: Melanotaenia boesemani
Bolivian ram: Mikrogeophagus altispinosus
Borneo sucker: Gastromyzon
Boto: Inia geoffrensis
Bowfin: Amia calva, Amia ocellicauda
Bream: Lepomis macrochirus, Abramis brama
Brichardi: Neolamprologus brichardi
Brilliant rasbora: Rasbora einthovenii
Bristlenose pleco: Ancistrus
Bristlenose: Ancistrus
Bronze cory: Corydoras aeneus
Bronze corydoras: Corydoras aeneus
Brook trout: Salvelinus fontinalis
Brookie: Salvelinus fontinalis
Brown trout: Salmo trutta
Bucketmouth: Micropterus nigricans, Micropterus salmoides
Bucktooth tetra: Exodon paradoxus
Buenos aires tetra: Psalidodon anisitsi
Buffalohead cichlid: Steatocranus casuarius
Bull trout: Salvelinus confluentus
Bullhead: Ameiurus, Cottus gobio
Bumblebee catfish: Microglanis iheringi, Pseudopimelodus bufonius
Bumblebee goby: Brachygobius doriae, Brachygobius nunus
Burbot: Lota lota
Burmese border loach: Botia kubotai
Bushynose pleco: Ancistrus
Butterfly loach: Beaufortia kweichowensis
Butterfly peacock bass: Cichla ocellaris
Butterfly splitfin: Ameca splendens
Calvus: Altolamprologus calvus
Candiru: Vandellia cirrhosa
Cape lopez lyretail: Aphyosemion australe
Cardinal shrimp: Caridina dennerli
Cardinal tetra: Paracheirodon axelrodi
Carp: Cyprinus carpio
Carpincho: Hydrochoerus hydrochaeris
Celebes halfbeak: Nomorhamphus liemi
Celebes rainbowfish: Marosatherina ladigesi
Celestial pearl danio: Danio margaritatus
Chain loach: Ambastaia sidthimunki
Channel cat: Ictalurus punctatus
Checker barb: Oliotius oligolepis
Cherry barb: Puntius titteya
Cherry salmon: Oncorhynchus masou
Cherry shrimp: Neocaridina davidi
Chili rasbora: Boraras brigittae
Chinese algae eater: Gyrinocheilus aymonieri
Chinese high fin banded shark: Myxocyprinus asiaticus
Chinook: Oncorhynchus tshawytscha
Chocolate gourami: Sphaerichthys osphromenoides
Chum: Oncorhynchus keta
Climbing perch: Anabas testudineus
Clown barb: Barbodes everetti
Clown killifish: Epiplatys annulatus
Clown knifefish: Chitala ornata
Clown loach: Chromobotia macracanthus
Clown pleco: Panaqolus maccus
Clown rasbora: Rasbora kalochroma
Cobalt blue goby: Stiphodon semoni
Cobalt blue zebra: Maylandia callainos
Cockatoo cichlid: Apistogramma cacatuoides
Cockatoo dwarf cichlid: Apistogramma cacatuoides
Coho: Oncorhynchus kisutch
Colombian tetra: Hyphessobrycon columbianus
Common carp: Cyprinus carpio
Common pleco: Pterygoplichthys pardalis, Hypostomus plecostomus, Pterygoplichthys disjunctivus
Compressiceps: Altolamprologus compressiceps
Congo puffer: Tetraodon miurus
Congo tetra: Phenacogrammus interruptus
Convict cichlid: Amatitlania nigrofasciata
Coolie loach: Pangio kuhlii, Pangio semicincta
Coral red pencilfish: Nannostomus mortenthaleri
Cory: Corydoras
Coypu: Myocastor coypus
Crappie: Pomoxis annularis, Pomoxis nigromaculatus
Croaking gourami: Trichopsis vittata
Crystal red shrimp: Caridina logemanni
Cuckoo catfish: Synodontis multipunctatus, Synodontis grandiops
Cutthroat trout: Oncorhynchus clarkii
Cutthroat: Oncorhynchus clarkii
Daisy's blue ricefish: Oryzias woworae
Daisy's ricefish: Oryzias woworae
Demasoni: Chindongo demasoni
Denison barb: Dawkinsia denisonii
Desert goby: Chlamydogobius eremius
Diamond tetra: Moenkhausia pittieri
Dinosaur bichir: Polypterus senegalus
Discus: Symphysodon
Doctor fish: Garra rufa
Dog salmon: Oncorhynchus keta
Dojo loach: Misgurnus anguillicaudatus
Dolly varden: Salvelinus malma
Dragon fish: Scleropages formosus
Dragon goby: Gobioides broussonnetii
Duboisi: Tropheus duboisi
Dwarf chain loach: Ambastaia sidthimunki
Dwarf cory: Corydoras hastatus
Dwarf gourami: Trichogaster lalius
Dwarf neon rainbowfish: Melanotaenia praecox
Dwarf pencilfish: Nannostomus marginatus
Dwarf puffer: Carinotetraodon travancoricus
Dwarf rasbora: Boraras maculatus
Dwarf snakehead: Channa gachua
Eel: Anguilla anguilla, Anguilla rostrata
Electric blue acara: Andinoacara pulcher
Electric blue crayfish: Procambarus alleni
Electric blue hap: Sciaenochromis fryeri
Electric blue jack dempsey: Rocio octofasciata
Electric blue ram: Mikrogeophagus ramirezi
Electric catfish: Malapterurus electricus
Electric eel: Electrophorus electricus
Electric yellow cichlid: Labidochromis caeruleus
Electric yellow lab: Labidochromis caeruleus
Elephant nose: Gnathonemus petersii
Elephantnose fish: Gnathonemus petersii
Ember tetra: Hyphessobrycon amandae
Emerald cory: Corydoras splendens
Emerald dwarf rasbora: Danio erythromicron
Emperor tetra: Nematobrycon palmeri
Empire gudgeon: Hypseleotris compressa
Endler guppy: Poecilia wingei
Endler's livebearer: Poecilia wingei
Exclamation point rasbora: Boraras urophthalmoides
Fahaka puffer: Tetraodon lineatus
Fairy cichlid: Neolamprologus brichardi
False neon tetra: Paracheirodon simulans
Fancy guppy: Poecilia reticulata
Featherfin squeaker: Synodontis eupterus
Festivum: Mesonauta festivus
Fighting fish: Betta splendens
Figure eight puffer: Dichotomyctere ocellatus
Filament barb: Dawkinsia filamentosa
Fire eel: Mastacembelus erythrotaenia
Firemouth cichlid: Thorichthys meeki
Five-banded barb: Desmopuntius pentazona
Flag cichlid: Laetacara curviceps
Flag tetra: Hyphessobrycon heterorhabdus
Flame tetra: Hyphessobrycon flammeus
Flathead catfish: Pylodictis olivaris
Florida bass: Micropterus floridanus, Micropterus salmoides
Florida flagfish: Jordanella floridae
Florida gar: Lepisosteus platyrhincus
Flying fox: Epalzeorhynchos kalopterum
Four-eyed fish: Anableps
Freshwater angelfish: Pterophyllum scalare
Frontosa: Cyphotilapia frontosa
Galaxy rasbora: Danio margaritatus
Gardneri killifish: Fundulopanchax gardneri
Garnet tetra: Hemigrammus pulcher
Gaspergou: Aplodinotus grunniens
German blue ram: Mikrogeophagus ramirezi
Gertrude's blue-eye: Pseudomugil gertrudae
Ghost catfish: Kryptopterus vitreolus
Giant danio: Devario aequipinnatus, Devario malabaricus
Giant gourami: Osphronemus goramy
Giant river otter: Pteronura brasiliensis
Giant sailfin molly: Poecilia velifera
Giant snakehead: Channa micropeltes
Glass catfish: Kryptopterus vitreolus
Glass knifefish: Eigenmannia virescens
Glassfish: Pseudambassis ranga
Glofish tetra: Gymnocorymbus ternetzi
Glofish: Danio rerio
Glowlight danio: Danio choprae
Glowlight rasbora: Trigonostigma hengeli
Glowlight tetra: Hemigrammus erythrozonus
Gold barb: Barbodes semifasciolatus
Gold gourami: Trichopodus trichopterus
Gold nugget pleco: Baryancistrus xanthellus
Gold ocellatus: Lamprologus ocellatus
Gold severum: Heros efasciatus
Gold tetra: Hemigrammus rodwayi
Golden dorado: Salminus brasiliensis
Golden mahseer: Tor putitora
Golden orfe: Leuciscus idus
Golden pencilfish: Nannostomus beckfordi
Golden perch: Macquaria ambigua
Golden topminnow: Fundulus chrysotus
Golden trout: Oncorhynchus aguabonita
Golden wonder killifish: Aplocheilus lineatus
Goldfish: Carassius auratus
Goliath tigerfish: Hydrocynus goliath
Grass carp: Ctenopharyngodon idella
Grayling: Thymallus
Green chromide: Etroplus suratensis
Green discus: Symphysodon tarzoo, Symphysodon aequifasciatus
Green neon tetra: Paracheirodon simulans
Green spotted puffer: Dichotomyctere nigroviridis
Green sunfish: Lepomis cyanellus
Green swordtail: Xiphophorus hellerii
Green terror: Andinoacara rivulatus
Guppy: Poecilia reticulata
Harlequin rasbora: Trigonostigma heteromorpha
Head and tail light tetra: Hemigrammus ocellifer
Heckel discus: Symphysodon discus
High fin banded shark: Myxocyprinus asiaticus
Hillstream loach: Sewellia lineolata, Beaufortia kweichowensis, Pseudogastromyzon myersi
Hippo: Hippopotamus amphibius, Choeropsis liberiensis
Honey gourami: Trichogaster chuna
Horseface loach: Acantopsis dialuzona
Huchen: Hucho hucho
Huillin: Lontra provocax
Humpy: Oncorhynchus gorbuscha
Indian glassy fish: Pseudambassis ranga
Iridescent shark: Pangasianodon hypophthalmus
Jack dempsey: Rocio octofasciata
Jaguar cichlid: Parachromis managuensis
Jardini arowana: Scleropages jardinii
Jewel cichlid: Rubricatochromis bimaculatus, Rubricatochromis guttatus
Julie: Julidochromis
Julii cory: Corydoras julii
Kenyi cichlid: Maylandia lombardoi
Keyhole cichlid: Cleithracara maronii
King salmon: Oncorhynchus tshawytscha
Kissing gourami: Helostoma temminckii
Knight goby: Stigmatogobius sadanundio
Koi: Cyprinus carpio, Cyprinus rubrofuscus
Kokanee: Oncorhynchus nerka
Krib: Pelvicachromis pulcher
Kribensis: Pelvicachromis pulcher
Kuhli loach: Pangio kuhlii, Pangio semicincta
Laker: Salvelinus namaycush
Lambchop rasbora: Trigonostigma espei
Landlocked salmon: Salmo salar
Largemouth bass: Micropterus nigricans, Micropterus salmoides
Least killifish: Heterandria formosa
Lemon cichlid: Neolamprologus leleupi
Lemon tetra: Hyphessobrycon pulchripinnis
Leopard bushfish: Ctenopoma acutirostre
Leopard danio: Danio rerio
Licorice gourami: Parosphromenus
Lima shovelnose: Sorubim lima
Ling: Lota lota
Lionhead cichlid: Steatocranus casuarius
Livingstonii: Nimbochromis livingstonii
Loreto tetra: Hyphessobrycon loretoensis
Lungfish: Protopterus, Lepidosiren, Neoceratodus
Lyretail killifish: Aphyosemion australe
Madagascar rainbowfish: Bedotia madagascariensis, Bedotia geayi
Mahseer: Tor
Manatee: Trichechus
Marble goby: Oxyeleotris marmorata
Marbled crayfish: Procambarus virginalis
Marbled hatchetfish: Carnegiella strigata
Marmorkrebs: Procambarus virginalis
Masu salmon: Oncorhynchus masou
Matrinxã: Brycon amazonicus, Brycon cephalus
Mbu puffer: Tetraodon mbu
Medaka: Oryzias latipes
Midas cichlid: Amphilophus citrinellus
Mirror carp: Cyprinus carpio
Molly: Poecilia sphenops, Poecilia latipinna, Poecilia velifera
Moonlight gourami: Trichopodus microlepis
Mosquito rasbora: Boraras brigittae
Mosquitofish: Gambusia affinis, Gambusia holbrooki
Moth catfish: Hara
Motoro stingray: Potamotrygon motoro
Mudskipper: Periophthalmus
Multis: Neolamprologus multifasciatus
Murray cod: Maccullochella peelii
Muskie: Esox masquinongy
Musky: Esox masquinongy
Neon rainbowfish: Melanotaenia praecox
Neon tetra: Paracheirodon innesi
Nile perch: Lates niloticus
Norman's lampeye: Poropanchax normani
Northern pike: Esox lucius
Northern snakehead: Channa argus
Odessa barb: Pethia padamya
Opae ula: Halocaridina rubra
Opaline gourami: Trichopodus trichopterus
Orange chromide: Pseudetroplus maculatus
Ornate bichir: Polypterus ornatipinnis
Ornate tetra: Megalamphodus bentosi
Oscar: Astronotus ocellatus
Oto: Otocinclus
Otter: Lutra, Lontra, Aonyx, Lutrogale, Hydrictis, Pteronura
Panda cory: Corydoras panda
Panda dwarf cichlid: Apistogramma nijsseni
Panda garra: Garra flavatra
Papermouth: Pomoxis annularis, Pomoxis nigromaculatus
Paradise fish: Macropodus opercularis
Payara: Hydrolycus scomberoides, Hydrolycus armatus
Pea puffer: Carinotetraodon travancoricus
Peaceful betta: Betta imbellis
Peacock bass: Cichla
Peacock cichlid: Aulonocara
Peacock eel: Macrognathus siamensis, Macrognathus aculeatus
Peacock goby: Tateurndina ocellicauda
Peacock gudgeon: Tateurndina ocellicauda
Pearl cichlid: Geophagus brasiliensis
Pearl danio: Danio albolineatus
Pearl gourami: Trichopodus leerii
Peixe boi: Trichechus inunguis
Pencilfish: Nannostomus
Penguin tetra: Thayeria boehlkei
Penguinfish: Thayeria boehlkei
Peppered cory: Hoplisoma paleatum
Perch: Perca fluviatilis, Perca flavescens
Phoenix rasbora: Boraras merah
Pictus catfish: Pimelodus pictus
Pike cichlid: Crenicichla
Pike livebearer: Belonesox belizanus
Pike-perch: Sander lucioperca
Pink river dolphin: Inia geoffrensis
Pinstripe damba: Paretroplus menarambo
Pintado: Pseudoplatystoma corruscans, Pimelodus maculatus
Piracanjuba: Brycon orbignyanus
Pirarucu: Arapaima
Platy: Xiphophorus maculatus
Polka dot loach: Botia kubotai
Porthole livebearer: Poeciliopsis gracilis
Princess of burundi: Neolamprologus brichardi
Pristella tetra: Pristella maxillaris
Pumpkinseed: Lepomis gibbosus
Pygmy cory: Corydoras pygmaeus
Quetzal cichlid: Vieja melanurus
Rachow's notho: Nothobranchius rachovii
Rainbow cichlid: Herotilapia multispinosa
Rainbow darter: Etheostoma caeruleum
Rainbow emperor tetra: Nematobrycon lacortei
Rainbow shark: Epalzeorhynchos frenatum
Rainbow snakehead: Channa bleheri
Rainbow trout: Oncorhynchus mykiss
Ram cichlid: Mikrogeophagus ramirezi
Red cherry shrimp: Neocaridina davidi
Red devil cichlid: Amphilophus labiatus
Red eye tetra: Moenkhausia sanctaefilomenae
Red hook silver dollar: Myloplus rubripinnis
Red line torpedo barb: Dawkinsia denisonii
Red neon blue-eye: Pseudomugil luminatus
Red phantom tetra: Megalamphodus sweglesi
Red rainbowfish: Glossolepis incisa
Red salmon: Oncorhynchus nerka
Red tail catfish: Phractocephalus hemioliopterus
Red tail shark: Epalzeorhynchos bicolor
Red terror: Mesoheros festae
Red zebra: Maylandia estherae
Red-bellied pacu: Piaractus brachypomus
Red-bellied piranha: Pygocentrus nattereri
Redear: Lepomis microlophus
Redtail black shark: Epalzeorhynchos bicolor
Redtail catfish: Phractocephalus hemioliopterus
Redtail notho: Nothobranchius guentheri
Redtail splitfin: Xenotoca eiseni
Reedfish: Erpetoichthys calabaricus
Reticulated hillstream loach: Sewellia lineolata
River dolphin: Inia, Platanista, Sotalia, Lipotes
River otter: Lontra, Lutra
Roach: Rutilus rutilus
Rock bass: Ambloplites rupestris
Rocket killifish: Epiplatys annulatus
Ropefish: Erpetoichthys calabaricus
Roseline shark: Dawkinsia denisonii
Rosy barb: Pethia conchonius
Rosy tetra: Megalamphodus rosaceus, Megalamphodus bentosi
Royal farlowella: Sturisomatichthys panamense
Royal pleco: Panaque nigrolineatus
Rubber lip pleco: Chaetostoma milesi
Rudd: Scardinius erythrophthalmus
Ruffe: Gymnocephalus cernua
Rummy-nose tetra: Petitella bleheri, Petitella rhodostoma, Petitella georgiae
Rummynose tetra: Petitella bleheri, Petitella rhodostoma, Petitella georgiae
Sac-a-lait: Pomoxis annularis, Pomoxis nigromaculatus
Saddled bichir: Polypterus endlicherii
Sailfin molly: Poecilia latipinna
Sailfin pleco: Pterygoplichthys gibbiceps, Pterygoplichthys multiradiatus
Salmon red rainbowfish: Glossolepis incisa
Salt and pepper cory: Corydoras habrosus
Salvin's cichlid: Trichromis salvini
Samurai gourami: Sphaerichthys vaillanti
Sauger: Sander canadensis
Scarlet badis: Dario dario
Scissortail rasbora: Rasbora trilineata
Sea trout: Salmo trutta
Senegal bichir: Polypterus senegalus
Serpae tetra: Megalamphodus eques
Severum: Heros
Sheepshead: Aplodinotus grunniens
Shell dweller: Neolamprologus multifasciatus, Lamprologus ocellatus, Neolamprologus brevis
Shellcracker: Lepomis microlophus
Siamese algae eater: Crossocheilus oblongus, Crossocheilus atrilimes, Crossocheilus langei
Siamese fighting fish: Betta splendens
Siamese tigerfish: Datnioides pulcher, Datnioides microlepis
Silver arowana: Osteoglossum bicirrhosum
Silver dollar: Metynnis
Silver hatchetfish: Gasteropelecus sternicla
Silver salmon: Oncorhynchus kisutch
Silver shark: Balantiocheilos melanopterus
Silvertip tetra: Hasemania nana
Skunk cory: Corydoras arcuatus
Skunk loach: Yasuhikotakia morleti
Smallie: Micropterus dolomieu
Smallmouth bass: Micropterus dolomieu
Snakehead: Channa
Snakeskin gourami: Trichopodus pectoralis
Snowball pleco: Hypancistrus inspector
Sockeye: Oncorhynchus nerka
South american puffer: Sphoeroides asellus
Southern platy: Xiphophorus maculatus
Spanner barb: Striuntius lateristriga
Sparkling gourami: Trichopsis pumila
Speckled peacock bass: Cichla temensis
Speckled trout: Salvelinus fontinalis
Splash tetra: Copella arnoldi
Spoonbill: Polyodon spathula
Spotted bass: Micropterus punctulatus
Spotted blue-eye: Pseudomugil gertrudae
Spotted gar: Lepisosteus oculatus
Spotted raphael catfish: Agamyxis pectinifrons, Agamyxis albomaculatus
Steel-blue killifish: Fundulopanchax gardneri
Steelhead: Oncorhynchus mykiss
Sterba's cory: Corydoras sterbai
Sterbai cory: Corydoras sterbai
Sterlet: Acipenser ruthenus
Striped bass: Morone saxatilis
Striped kribensis: Pelvicachromis taeniatus
Striped panchax: Aplocheilus lineatus
Striped raphael catfish: Platydoras armatulus
Striper: Morone saxatilis
Sunshine pleco: Scobinancistrus aureatus
Surubim: Pseudoplatystoma
Swordtail: Xiphophorus hellerii
Taimen: Hucho taimen
Tambaqui: Colossoma macropomum
Tench: Tinca tinca
Texas cichlid: Herichthys cyanoguttatus
Thick-lipped gourami: Trichogaster labiosa
Threadfin rainbowfish: Iriatherina werneri
Three spot gourami: Trichopodus trichopterus
Three-line cory: Corydoras trilineatus
Ticto barb: Pethia ticto
Tiger barb: Puntigrus tetrazona
Tiger fish: Hydrocynus vittatus
Tiger oscar: Astronotus ocellatus
Tiger shovelnose catfish: Pseudoplatystoma fasciatum, Pseudoplatystoma tigrinum
Tiger shrimp: Caridina mariae
Tire track eel: Mastacembelus armatus, Mastacembelus favus
Tucunaré: Cichla
Turquoise killifish: Nothobranchius furzeri
Turquoise rainbowfish: Melanotaenia lacustris
Twig catfish: Farlowella acus, Farlowella vittata
Umbrella cichlid: Apistogramma borellii
Upside down catfish: Synodontis nigriventris
Vampire pleco: Leporacanthicus galaxias
Vampire shrimp: Atya gabonensis
Variatus platy: Xiphophorus variatus
Venustus: Nimbochromis venustus
Vietnamese cardinal minnow: Tanichthys micagemmae
Violet goby: Gobioides broussonnetii
Von rio tetra: Hyphessobrycon flammeus
Walleye: Sander vitreus
Water rat: Hydromys chrysogaster
Weather loach: Misgurnus anguillicaudatus, Misgurnus fossilis
Wels catfish: Silurus glanis
Wels: Silurus glanis
West african lungfish: Protopterus annectens
Whiptail catfish: Rineloricaria
White amur: Ctenopharyngodon idella
White bass: Morone chrysops
White cloud mountain minnow: Tanichthys albonubes
White cloud: Tanichthys albonubes
White skirt tetra: Gymnocorymbus ternetzi
Wolf cichlid: Parachromis dovii
Wolf fish: Hoplias
Wrestling halfbeak: Dermogenys pusilla, Dermogenys siamensis
X-ray tetra: Pristella maxillaris
Yellow lab: Labidochromis caeruleus
Yellow perch: Perca flavescens
Yellowbelly: Macquaria ambigua
Yoyo loach: Botia almorhae, Botia lohachata
Zander: Sander lucioperca
Zebra danio: Danio rerio
Zebra loach: Botia striata
Zebra mbuna: Maylandia zebra
Zebra otocinclus: Otocinclus cocama
Zebra pleco: Hypancistrus zebra
Zebra tilapia: Heterotilapia buettikoferi
Zebrafish: Danio rerio
`;

/** [name as shown, the species or genera it stands for] */
export const TRADE_NAMES: [string, string[]][] = LINES.trim().split("\n").map((line) => {
  const at = line.indexOf(": ");
  return [line.slice(0, at), line.slice(at + 2).split(", ")] as [string, string[]];
});
