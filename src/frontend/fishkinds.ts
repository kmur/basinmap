// 2026-12-31: what kind of fish a species is, in one to three everyday words ("cichlid", "armored catfish", "danio"), for lists and
// tables where a Latin name would stand alone. By family; by genus where one word does not fit a whole family (Cyprinidae).
// Not for running text, for pages about one genus or only killifishes, or beside an everyday name (AGENTS.md, "the kind of fish").
// A genus in GENUS_KIND wins over its family, so it also settles genera whose name two families have. tests/fishkinds.test.mts.

const FAMILY_WORDS = `
sturgeon: Acipenseridae | paddlefish: Polyodontidae | bowfin: Amiidae | gar: Lepisosteidae | bichir: Polypteridae | lungfish: Lepidosirenidae Neoceratodontidae Protopteridae
arapaima relative: Arapaimidae | arowana: Osteoglossidae | featherback: Notopteridae | elephantfish: Mormyridae Gymnarchidae | freshwater butterflyfish: Pantodontidae | mooneye: Hiodontidae
snakehead: Channidae Aenigmachannidae | climbing gourami: Anabantidae | kissing gourami: Helostomatidae | gourami: Osphronemidae | chameleonfish: Badidae | leaffish: Nandidae Polycentridae | mudperch: Pristolepididae
eel: Anguillidae | poison frog: Dendrobatidae | rocket frog: Aromobatidae
silverside: Atherinidae Atherinopsidae Atherinomoridae | hardyhead: Craterocephalidae | rainbowfish: Melanotaeniidae Bedotiidae | blue-eye: Pseudomugilidae | sailfin silverside: Telmatherinidae | priapium fish: Phallostethidae
ricefish: Adrianichthyidae | halfbeak: Zenarchopteridae Hemiramphidae | needlefish: Belonidae | flying fish: Exocoetidae | archerfish: Toxotidae
sunfish: Centrarchidae | pygmy sunfish: Elassomatidae | flagtail: Kuhliidae | temperate perch: Percichthyidae | grunter: Terapontidae | temperate bass: Moronidae | glassfish: Ambassidae | tripletail: Datnioididae Lobotidae
tetra: Acestrorhamphidae Alestidae Stevardiidae Iguanodectidae Lepidarchidae Spintherobolidae | characin: Characidae Bryconidae Distichodontidae Citharinidae Tarumaniidae | tucanfish: Chalceidae
headstander: Anostomidae Chilodidae | pike characin: Acestrorhynchidae Ctenoluciidae Hepsetidae | South American darter: Crenuchidae | toothless characin: Curimatidae | dogtooth characin: Cynodontidae | trahira: Erythrinidae
freshwater hatchetfish: Gasteropelecidae | halftooth characin: Hemiodontidae | pencilfish relative: Lebiasinidae | scrapetooth characin: Parodontidae | flannel-mouth characin: Prochilodontidae | pacu or silver dollar: Serrasalmidae | hatchet characin: Triportheidae
cichlid: Cichlidae
shad or herring: Alosidae | herring relative: Denticipitidae Ehiravidae Clupeidae | gizzard shad or sardine: Dorosomatidae | anchovy: Engraulidae | longfin herring: Pristigasteridae
loach: Balitoridae Barbuccidae Botiidae Cobitidae Ellopostomatidae Gastromyzontidae Nemacheilidae Serpenticobitidae Vaillantellidae | sucker: Catostomidae | carp relative: Cyprinidae Paedocyprididae | torrent minnow: Psilorhynchidae | gudgeon: Gobionidae | algae eater: Gyrinocheilidae | tench: Tincidae
four-eyed fish relative: Anablepidae | killifish: Aphaniidae Aplocheilidae Cyprinodontidae Fundulidae Nothobranchiidae Pantanodontidae Profundulidae Rivulidae Valenciidae | splitfin: Goodeidae | livebearer or lampeye: Poeciliidae
crayfish: Astacidae Cambaridae Parastacidae | freshwater shrimp: Atyidae | crocodile: Crocodylidae | caiman: Alligatoridae | gharial: Gavialidae
river dolphin: Iniidae Platanistidae Lipotidae Delphinidae | manatee: Trichechidae | otter: Mustelidae | platypus: Ornithorhynchidae | water rat: Muridae | capybara: Caviidae | nutria: Echimyidae | beaver: Castoridae | muskrat: Cricetidae | hippopotamus: Hippopotamidae | desman: Talpidae | otter shrew: Potamogalidae
tarpon: Megalopidae | ladyfish: Elopidae | bonefish: Albulidae | pike: Esocidae | mudminnow: Umbridae | galaxiid: Galaxiidae
sleeper: Butidae Eleotridae Odontobutidae | goby: Gobiidae Rhyacichthyidae Kraemeriidae Microdesmidae | blind cave goby: Milyeringidae
milkfish: Chanidae | beaked salmon: Gonorynchidae | shellear: Kneriidae | hingemouth: Phractolaemidae
knifefish: Apteronotidae Gymnotidae Hypopomidae Rhamphichthyidae Sternopygidae | electric eel: Electrophoridae
mullet: Mugilidae | stingray: Dasyatidae Potamotrygonidae | sawfish: Pristidae | requiem shark: Carcharhinidae | skate: Rajidae
Baikal oilfish: Comephoridae | sculpin: Abyssocottidae Cottidae Cottocomephoridae
smelt: Osmeridae Retropinnidae | ayu: Plecoglossidae | noodlefish: Salangidae | argentine: Argentinidae
stickleback: Gasterosteidae | armored stickleback: Indostomidae | perch relative: Percidae | cavefish: Amblyopsidae | pirate perch: Aphredoderidae | trout-perch: Percopsidae | lamprey: Geotriidae Mordaciidae Petromyzontidae
sole: Achiridae Soleidae | tonguefish: Cynoglossidae | flounder: Pleuronectidae Rhombosoleidae Paralichthyidae Bothidae | salmon relative: Salmonidae
catfish: Austroglanididae Claroteidae Cranoglanididae Diplomystidae Erethistidae Horabagridae Ictaluridae Kryptoglanidae Lacantuniidae Nematogenyidae Olyridae Ritidae Siluriformes_incertae_sedis
schilbid catfish: Ailiidae Schilbeidae | stream catfish: Akysidae | torrent catfish: Amblycipitidae | loach catfish: Amphiliidae | Malagasy catfish: Anchariidae | sea catfish: Ariidae | banjo catfish: Aspredinidae | climbing catfish: Astroblepidae
driftwood catfish: Auchenipteridae | bagrid catfish: Bagridae | armored catfish: Callichthyidae Loricariidae | whale catfish: Cetopsidae | angler catfish: Chacidae | airbreathing catfish: Clariidae Heteropneustidae | thorny catfish: Doradidae
three-barbeled catfish: Heptapteridae | electric catfish: Malapteruridae | squeaker catfish: Mochokidae | shark catfish: Pangasiidae | cistern catfish: Phreatobiidae | long-whiskered catfish: Pimelodidae | eeltail catfish: Plotosidae
bumblebee catfish: Pseudopimelodidae | dwarf catfish: Scoloplacidae | sheatfish: Siluridae | hillstream catfish: Sisoridae | pencil catfish: Trichomycteridae
snook: Centropomidae | lates perch: Latidae | earthworm eel: Chaudhuriidae | spiny eel: Mastacembelidae | swamp eel: Synbranchidae | pipefish: Syngnathidae | pufferfish: Tetraodontidae | burbot relative: Lotidae | drum or croaker: Sciaenidae
river oyster: Etheriidae | freshwater mussel: Hyriidae Iridinidae Margaritiferidae Mycetopodidae Unionidae
surgeonfish: Acanthuridae | frogfish: Antennariidae | cardinalfish: Apogonidae | trumpetfish: Aulostomidae | triggerfish: Balistidae | toadfish: Batrachoididae | blenny: Blenniidae Chaenopsidae Labrisomidae Tripterygiidae | pomfret: Bramidae
brotula: Bythitidae Dinematichthyidae | dragonet: Callionymidae | jack: Carangidae | pearlfish: Carapidae | bandfish: Cepolidae | butterflyfish: Chaetodontidae | conger eel: Congridae | flying gurnard: Dactylopteridae
roundhead: Plesiopidae | poacher: Agonidae | marblefish: Aplodactylidae | Australian salmon: Arripidae | horsefish: Congiopodidae | Patagonian blenny: Eleginopidae | eelpout: Zoarcidae | flounder: Oncopteridae | driftfish: Nomeidae | pike conger: Muraenesocidae | gunnel: Pholidae | porcupinefish: Diodontidae | sicklefish: Drepaneidae | remora: Echeneidae | spadefish: Ephippidae | grouper: Epinephelidae | sea bass: Serranidae Acanthistiidae | Asian seabass: Lateolabracidae | cornetfish: Fistulariidae | cod: Gadidae
mojarra: Gerreidae | clingfish: Gobiesocidae | basslet: Grammatidae | soapfish: Grammistidae | grunt: Haemulidae | mud eel: Heterenchelyidae | squirrelfish: Holocentridae | nurseryfish: Kurtidae | sea chub: Kyphosidae | wrasse: Labridae
ponyfish: Leiognathidae | beach salmon: Leptobramidae | snapper: Lutjanidae | tilefish: Malacanthidae | filefish: Monacanthidae | moonyfish: Monodactylidae | spaghetti eel: Moringuidae | goatfish: Mullidae | moray eel: Muraenidae
batfish: Ogcocephalidae | snake eel: Ophichthidae | cusk-eel: Ophidiidae | jawfish: Opistognathidae | boxfish: Ostraciidae | sweeper: Pempheridae | duckbill: Percophidae | sandperch: Pinguipedidae | flathead: Platycephalidae | threadfin: Polynemidae
angelfish: Pomacanthidae | damselfish: Pomacentridae | bluefish: Pomatomidae | bigeye: Priacanthidae | congolli: Pseudaphritidae | cobia: Rachycentridae | scat: Scatophagidae | mackerel: Scombridae | scorpionfish: Scorpaenidae
waspfish: Apistidae Tetrarogidae | sillago: Sillaginidae | sea bream: Sparidae | barracuda: Sphyraenidae | dragonfish: Stomiidae | butterfish: Stromateidae | lizardfish: Synodontidae | cutlassfish: Trichiuridae | sea robin: Triglidae | stargazer: Uranoscopidae`;

const GENUS_WORDS = `
barb: Enteromius Barbodes Puntius Pethia Poropuntius Barbonymus Systomus Dawkinsia Desmopuntius Puntigrus Haludaria Striuntius Discherodontus Hypsibarbus Puntioplites Clypeobarbus Oreichthys Cyclocheilichthys Cyclocheilos Hypselobarbus Hampala Eirmotus Oliotius Barboides Barbopsis Coptostomabarbus Amatolacypris Namaquacypris Esomus Acrossocheilus Caecobarbus Scaphognathops Mystacoleucus Barbichthys Albulichthys Catlocarpio Probarbus Oxygaster Parachela
yellowfish: Labeobarbus | barbel: Barbus Luciobarbus Paraspinibarbus | golden-line barbel: Sinocyclocheilus | mahseer: Tor Neolissochilus Naziritor | snow trout: Schizothorax Schizopyge Schizopygopsis Gymnocypris Ptychobarbus Gymnodiptychus Diptychus Oxygymnocypris Aspiorhynchus Herzensteinia Chuanchia Schizocypris Lepidopygopsis | redfin: Pseudobarbus Sedercypris | scraper: Capoeta Paracapoeta
danio: Danio Devario Betadevario Danionella Microdevario Inlecypris | rasbora: Rasbora Boraras Trigonostigma Trigonopoma Brevibora Rasboroides Sundadanio Rasbosoma Kottelatia Megarasbora Microrasbora Rasborichthys Horadandia Thryssocypris
shiner: Notropis Cyprinella Lythrurus Luxilus Pteronotropis Notemigonus Miniellus Paranotropis Hudsonius Alburnops Richardsonius Codoma Pseudopungtungia | stoneroller: Campostoma | pikeminnow: Ptychocheilus | spinedace: Lepidomeda
chub: Squalius Gila Nocomis Macrhybopsis Erimystax Algansea Semotilus Couesius Platygobio Hybopsis Siphateles Yuriria Petroleuciscus Hemitremia Oregonichthys Iotichthys Nipponocypris Zacco Opsariichthys Epizon Aztecula Parazacco Squaliobarbus Ischikauia Hemigrammocypris
dace: Leuciscus Telestes Rhinichthys Chrosomus Clinostomus Margariscus Evarra Agosia Relictus Eremichthys Pseudaspius Leucalburnus
minnow: Phoxinus Pseudophoxinus Dionda Hybognathus Pimephales Phenacobius Tampichthys Pelasgus Delminichthys Rhynchocypris Tanichthys Phoxinellus Exoglossum Opsopoeodus Ericymba Aphyocypris Stypodon Pungtungia Mylocheilus Meda Lavinia Orthodon Plagopterus Pogonichthys Mylopharodon Leptocypris Salmostoma Securicula Paralaubuca Luciosoma Macrochirichthys Anaecypris Parapsilorhynchus
bitterling: Rhodeus Acheilognathus Tanakia Paratanakia Pseudorhodeus Acanthorhodeus | bleak: Alburnus Leucaspius | spirlin: Alburnoides | nase: Chondrostoma Parachondrostoma Pseudochondrostoma Protochondrostoma Iberochondrostoma
roach: Rutilus Leucos Sarmarutilus Pachychilon Hesperoleucus | rudd: Scardinius | bream: Abramis Blicca Ballerus Megalobrama Parabramis Acanthobrama Vimba Sinibrama Mirogrex Metzia Pseudobrama
carp: Cyprinus Carassius Ctenopharyngodon Hypophthalmichthys Mylopharyngodon Cirrhinus Procypris | gudgeon: Romanogobio Squalidus Sarcocheilichthys Gnathopogon Pseudogobio Saurogobio Rhinogobio Mesogobio Pseudorasbora Paraleucogobio Paracanthobrama Xenophysogobio Platysmacheilus Placogobio Huigobio
lampeye: Lacustricola Micropanchax Hylopanchax Plataplochilus Hypsopanchax Poropanchax Pantanodon Rhexipanchax Procatopus Congopanchax Aplocheilichthys Lamprichthys Platypanchax Laciris Aapticheilichthys Cynopanchax Fluviphylax
livebearer: Poecilia Limia Micropoecilia Pamphorichthys Phalloceros Poeciliopsis Brachyrhaphis Cnesterodon Pseudoxiphophorus Girardinus Priapichthys Phallotorynus Priapella Phallichthys Neoheterandria Pseudopoecilia Alfaro Carlhubbsia Phalloptychus Scolichthys Belonesox Heterandria Quintana Xenodexia Xenophallus Jenynsia Tomeurus Mollienesia Hiatirhaphis
mosquitofish: Gambusia Heterophallus | swordtail or platy: Xiphophorus | four-eyed fish: Anableps | pupfish: Cyprinodon Cualac Megupsilon
darter: Etheostoma Percina Ammocrypta Nothonotus Allohistium Crystallaria Hadropterus Boleosoma Poecilichthys Hololepis Hyostoma Nanostoma Pileoma Ulocentra | perch: Perca | ruffe: Gymnocephalus Acerina | pikeperch: Sander
trout or salmon: Salmo Oncorhynchus | char: Salvelinus Salvethymus | whitefish: Coregonus Prosopium Stenodus Leucichthys | grayling: Thymallus | burbot: Lota
piranha: Serrasalmus Pygocentrus Pristobrycon Pygopristis Catoprion | silver dollar: Metynnis Mylossoma | pacu: Colossoma Piaractus Tometes Ossubtus Myloplus Myleus Utiaritichthys Acnodon Mylesinus Paramyloplus | pencilfish: Nannostomus | splash tetra: Copella | dorado: Salminus
tetra: Aphyocharax Serrapinnus Cheirodon Tetragonopterus Odontostilbe Exodon Prionobrama Pseudocheirodon Holoshesthes Compsura Saccoderma Heterocheirodon Macropsobrycon Nanocheirodon Cheirodontops Prodontocharax Kolpotocheirodon Protocheirodon | alligator: Alligator | false gharial: Tomistoma | dwarf crocodile: Osteolaemus | fan shrimp: Atya Atyopsis | corydoras catfish: Corydoras Hoplisoma Osteogaster Brochis Gastrodermus Scleromystax
betta: Betta | paradisefish: Macropodus Malpulutta | bass: Micropterus | crappie: Pomoxis | arapaima: Arapaima | African bonytongue: Heterotis | walking catfish: Clarias | bullhead catfish: Ameiurus
sharpbelly: Hemiculter Toxabramis | shoveljaw carp: Onychostoma Scaphesthes | carplet: Amblypharyngodon | algae eater: Crossocheilus Mekongina | glass tetra: Phenacogaster Xenagoniates Phenagoniates | glass characin: Roeboides | taimen: Hucho Parahucho | glass catfish: Parailia Pareutropius
bagrid catfish: Mystus Bagrus | pufferfish: Pao Tetrodon | sculpin: Uranidea Centridermichthys Potamocottus | : Argyrosomus Macrodon`; // the last two are fishes of two families, so nothing is said

// An order in the family tree, by the best known of its families in the Catalogue of Life.
const ORDER_WORDS = `
surgeonfishes: Acanthuriformes | sturgeons and paddlefishes: Acipenseriformes | bonefishes: Albuliformes | bowfins: Amiiformes | gouramis, snakeheads and leaffishes: Anabantiformes | eels: Anguilliformes | frogs and toads: Anura
cardinalfishes and nurseryfishes: Apogoniformes | argentines: Argentiniformes | rainbowfishes and silversides: Atheriniformes | lizardfishes: Aulopiformes | toadfishes: Batrachoidiformes | ricefishes, halfbeaks and needlefishes: Beloniformes
blennies: Blenniiformes | dragonets: Callionymiformes | jacks, remoras and archerfishes: Carangiformes | requiem sharks and relatives: Carcharhiniformes | salamanders: Caudata | sunfishes and temperate perches: Centrarchiformes
lungfishes: Ceratodontiformes | butterflyfishes and angelfishes: Chaetodontiformes | tetras, piranhas and relatives: Characiformes | cichlids and leaffishes: Cichliformes | herrings, shads and anchovies: Clupeiformes
carps, loaches and suckers: Cypriniformes | killifishes and livebearers: Cyprinodontiformes | flying gurnards: Dactylopteriformes | crayfishes and shrimp: Decapoda | crocodiles, alligators and gharials: Crocodylia | river dolphins: Cetacea | manatees: Sirenia | otters: Carnivora | the platypus: Monotremata | beavers, capybaras and other rodents: Rodentia | hippopotamuses: Artiodactyla | desmans: Eulipotyphla | otter shrews: Afrosoricida | tarpons and ladyfishes: Elopiformes | spadefishes: Ephippiformes
pikes and mudminnows: Esociformes | cods and burbots: Gadiformes | galaxiids: Galaxiiformes | mojarras and ponyfishes: Gerriformes | clingfishes: Gobiesociformes | gobies and sleepers: Gobiiformes | milkfish and shellears: Gonorynchiformes
knifefishes: Gymnotiformes | mooneyes: Hiodontiformes | squirrelfishes: Holocentriformes | wrasses: Labriformes | gars: Lepisosteiformes | tripletails: Lobotiformes | anglerfishes and frogfishes: Lophiiformes | temperate basses: Moroniformes
mullets and glassfishes: Mugiliformes | goatfishes: Mulliformes | stingrays: Myliobatiformes | cusk-eels and brotulas: Ophidiiformes | smelts and noodlefishes: Osmeriformes | bonytongues and elephantfishes: Osteoglossiformes
sweepers and relatives: Pempheriformes | perches, sculpins and sea basses: Perciformes | cavefishes and trout-perches: Percopsiformes | lampreys: Petromyzontiformes | flatfishes: Pleuronectiformes | threadfins: Polynemiformes | bichirs: Polypteriformes
bigeyes, bandfishes and scats: Priacanthiformes | skates: Rajiformes | sawfishes and guitarfishes: Rhinopristiformes | trouts, salmons and whitefishes: Salmoniformes | mackerels and relatives: Scombriformes | catfishes: Siluriformes | sea breams: Spariformes
snooks, lates perches and barracudas: Sphyraeniformes | dragonfishes: Stomiiformes | swamp eels and spiny eels: Synbranchiformes | pipefishes and seahorses: Syngnathiformes | pufferfishes and triggerfishes: Tetraodontiformes | freshwater mussels: Unionida | stargazers and sandperches: Uranoscopiformes`;

const table = (text: string) => new Map(text.split(/[|\n]/).filter((x) => x.includes(":")).flatMap((x) => { const [kind, names] = x.split(":"); return names.trim().split(/\s+/).map((n) => [n, kind.trim()] as [string, string]); }));
export const FAMILY_KIND = table(FAMILY_WORDS);
export const GENUS_KIND = table(GENUS_WORDS);

export const ORDER_KIND = table(ORDER_WORDS);

/** "cichlid" for a species (or genus) name and its family; "" when we have no word for it. */
export const kindOf = (name: string, family = ""): string => GENUS_KIND.get(name.split(" ")[0]) ?? FAMILY_KIND.get(family) ?? "";

/** For the page of one person: the kind of a name on it, by the families of its genera (build_dist.py); "" for all where they are
 *  all of one kind, as on a page about killifishes only. `other`: the kind of a genus without a family (mussels have many). */
export function kindsOn(names: string[], families: Record<string, string>, other: (name: string) => string = () => ""): (name: string) => string {
  const of = (name: string) => kindOf(name, families[name.split(" ")[0]]) || other(name);
  return new Set(names.map(of).filter(Boolean)).size > 1 ? of : () => "";
}

/** The kinds of the genera in a map's key, from the map's species rows; none where all are of one kind. Species names are left out. */
export function genusKinds(labels: string[], rows: { name?: string; family?: string }[]): Map<string, string> {
  const want = new Set(labels.filter((l) => l && !l.includes(" "))), out = new Map<string, string>();
  if (want.size > 1) for (const r of rows) { const g = String(r.name || "").split(" ")[0]; if (want.has(g) && !out.get(g)) out.set(g, kindOf(g, r.family || "")); }
  return new Set([...out.values()].filter(Boolean)).size > 1 ? out : new Map();
}

/** After a Latin name in a list of a river or country, when there is no everyday name to say it. */
export const kindHtml = (s: { name: string; common: string; family: string; group?: string }, esc: (s: any) => string): string => { const kind = s.common ? "" : kindOf(s.name, s.family) || (s.group === "mussel" ? "freshwater mussel" : ""); return kind ? ` <span class="fish-kind">(${esc(kind)})</span>` : ""; };

/** The kind and the family, "elephantfish · Mormyridae"; the family alone without a kind. */
export const kindAndFamily = (name: string, family: string): string => [kindOf(name, family), family].filter(Boolean).join(" · ");
