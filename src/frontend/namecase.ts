// 2027-01-02: everyday names as a reader expects them: "Guadalupe bass", "Grand Cayman limia", "Red Texas cichlid". The sources
// write them in every way ("Guadaloupe Bass", "andean killfish", "Santa cruz pupfish"). Two rules, no blanket title case: names of
// places, peoples and persons get their capitals from the list below, and a name written all in capitals loses those of its other
// words. What a source wrote stays in the map's own index; only what is shown changes. data-pipeline/species_lite.py reads the
// same lists (common_name), so a river page and a map write a name alike. A word missing here: add it to PLACES.
// Pure; unit-tested in tests/namecase.test.mts, and for Python in data-pipeline/tests/test_name_case.py.

/** Single words that are names wherever they stand. */
export const PLACES = `Aegean Afdera African Agassiz Ajamaru Akhdar Alabama Alafia Alleyne Altai Altamaha Amazon Amazonian American Amu Amur Anatolian
Andean Ansorge Apalachicola Apaporis Appalachia Appalachian Arabian Aral Arctic Argentine Argyle Ariake Arizona Arkansas Aru Asian Asiatic Assam Atlantic Atlas
Australian Azov Baikal Baja Balkan Baltic Bangka Bato Belém Bering Bermuda Beyşehir Beyşhehir Beysehir Biwa Bodcau Bonaparte Bornean Borneo Brazil Brazilian Brewster Brunei Burma Burmese
Buru Cahaba Caledonia Caledonian California Cambodian Cameroon Caqueta Caribbean Carolina Carpathian Caspian Catarina Catemaco Caucasian Cayman Cecilia Celebes
Ceylon Chala Chiapas Chilean China Chinese Chizumulu Chud Cienegas Clanwilliam Coatepeque Colombian Colorado Columbia Conasauga Conchos Congo Constance Cosanga Crimean
Cuban Cumberland Danube Darya Deccan Dempsey Djerid Dniester Dougherty Eacham Ecuador Egyptian Elbe English Epirus Ethiopian Euphrates Eurasian Europe European Eustis Eyre
Faroe Fiji Filipino Florida French Furnusu Galápagos Gambia Ganges Gangetic Garda Geneva Georgia German Ghana Ghat Ghats Gippsland Grijalva Guadalupe Guatemala Guiana Guinea Guri Guyana
Hadramaut Hawaiian Himalayan Honduran Hungarian Iberian Ifni Indian Indies Indonesian Indus Iranian Irian Irrawaddy Italian Itasy Izabal Jackson Jamaican Japan Japanese Java Juruá Kamchatka
 Kashmir Kenyan Kerala Kivu Klamath Kong Korea Korean Kuban Kura Kurumoi Kutubu Lanka Lankan Laos Louisiana Madagascar Madeira Magadi Maguire Malabar Malagasy Malawi Malayan
Malaysian Manila Maracaibo Mato Mbuta Mediterranean Mekong Menderes Mesopotamian Mexican Mexico Michigan Mississippi Missouri Moroccan Mozambique Murray Mweru Natal Natron Nepal
Neuchâtel Nicaragua Nicaraguan Niger Nigerian Nile Ohio Okavango Okefenokee Orinoco Otago Ozark Pacific Palestine Panama Pangani Papua Papuan Paraguay Parras Patagonian Persian Peru
Peruvian Philippine Portuguese Potomac Prespa Pyrenean Queensland Rica Rican Rudolf Rukwa Russian Ryukyu Salween Sazlığı Siamese Siberian Sichuan Singapore Socotra Spanish Sulawesi
Sumatran Suwannee Syr Syrian Taiwan Taiwanese Tana Tanganyika Tanganyikan Tasmanian Tebera Tennessee Texas Thai Thun Tigris Towuti Transcaucasian Trinidad Triton Tumba Tunisian Turkana Turkish
Tuz Ucayali Ukrainian Uaupes Uruguay Ussuri Varden Venezuela Venezuelan Victoria Vietnamese Volga Volta Wabash Wanam Windermere Yellowstone Yenisei Yesei Yessey Yucatan Yucatán Yunnan
Zaire Zambezi Zealand Zug Zuni Lahontan Sacramento Waccamaw Seminole Comanche Kiamichi Ouachita Uinta`.split(/\s+/);

/** Names of several words, of which one is an ordinary word by itself. */
export const PHRASES = `Amu Darya|Ash Meadows|Bayou Bodcau|Big Bend|Big Blue Spring|Big Creek|Big Sandy|Big South Fork|Big Stone|Big Thicket|Black River|Black Sea|Blue Ridge|Blue River|Boston Mountains
Buenos Aires|Camp Shelby|Cape Fear|Cape Lopez|Cape Verde|Central America|Central American|Cerro Brewster|Cerro Tacarcuna|Charco Azul|Charco Palma|Charco Palmal|Chott El Djerid|Clear Creek|Clear Lake
Corpus Christi|Costa Rica|Costa Rican|Costa de Prata|Cuatro Cienegas|Cumberland Plateau|Devil's River|Dolly Varden|Doi Tung|East Africa|East African|East Asian|East Gippsland|East Indies|Eastern Cape
El Boquerón|El Laurel|El Oro|Ewaso Nyiro|Fitzroy Falls|Fort Maguire|Free State|French Broad|French Guiana|Gal Oya|Golfo Dulce|Grand Cayman|Great Basin|Great Lake|Great Lakes|Hill Country|Hong Kong
Huang He|Indian Ocean|Indo-Pacific|Isle of Pines|Jack Dempsey|La Ayura|La Brea|La Costa|La Lana|La Lucha|La Luz|La Mica|La Palma|La Peca|La Planada|La Plata|La Preciosa|Las Vegas|Leon Springs|Leona Vicario
Lago Coatepeque|Little Wabash|Lord Howe|Los Tayos|Madre de Dios|Mato Grosso|Monkey Bay|Mount Arthur|Mount Elliot|Mount Glorious|Mount Lewis|Nam Theun|New Caledonia|New Caledonian|New England|New Granada
New Guinea|New Holland|New Mexico|New River|New Zealand|Norfolk Island|North Africa|North African|North America|North American|North Atlantic|North Carolina|North Florida|Northern Plains|Panama City
Papua New Guinea|Pecan Bayou|Pee Dee|Prince Regent|Puerto Narino|Puerto Rico|Railroad Valley|Rapa Nui|Raycraft Ranch|Red River|Red Sea|Red Victoria|Rio Apaporis|Rio Caqueta|Rio Concepcion|Rio Cosanga
Rio Grande|Rio Grande do Sul|Rio Juruá|Rio Madeira|Rio Negro|Rio Salado|Rio Santiago|Rio Tulija|Rio Uaupes|Rio Verde|River Plate|Río Belén|Río Concepción|Río Madre de Dios|Río Verde|Saint Paul
San Domingo|San Felipe|San Francisco|San Ignacio|San Jeronimo|San Jorge|San Juan|San Marcos|San Martin|San Vicente|Sancta Maria|Santa Ana|Santa Catarina|Santa Cecilia|Santa Cruz|Santa Elena|Santa Fe
Santa Maria|Santa Marta|Santa Rita|Sao Tome|São Francisco|São Tomé|Serranía de Contamana|Serranía de Sira|Sidi Ali|Silver Glen Springs|Snake River|Soto la Marina|South Africa|South African|South America
South American|South Asian|South Australian|South Carolina|South China|South Esk|South European|South Gippsland|South Mountains|South Pacific|Southeast Asian|Southern Africa|Sri Lanka|Sri Lankan|St. Augustin
St. Croix|St. Francis|St. Johns|St. Lucia|St. Maarten|St. Paul|Sultan Sazlığı|Syr Darya|Valle de Huallaga|Villa Lopez|West Africa|West African|West Asian|West Indian|West Irian|West Texas|Western Cape
Western Ghat|Western Ghats|White River|White Sands|Wood River`.split(/[|\n]/);

/** Ordinary words that stay small in a name its source wrote in mixed case ("Almada Spined loach"). */
export const SMALL = `Spined Zipper Horseface Bluehead Suckerpad Driftwood Woodcat Two-banded Long Trout Red`.split(" ");

/** Misspellings of everyday words that no scientific name carries. */
export const SPELLING: [RegExp, string][] = [
  [/\b(k)(?:ilifish|illfish|illifhish|ilfish)(es)?\b/gi, "$1illifish$2"],
  [/\b(g)uadaloupe\b/gi, "$1uadalupe"],
  [/\b(g)uatamala\b/gi, "$1uatemala"],
  [/\b(rocket) fro$/gi, "$1 frog"],
];

const low = (s: string) => s.toLocaleLowerCase("en-US");
const NAMES = new Map(PLACES.map((w) => [low(w), w]));
const LONG = PHRASES.map((p): [RegExp, string] => [new RegExp(`(?<![\\p{L}'])${p.replace(/[.]/g, "\\.").replace(/ /g, "[ ]")}(?![\\p{L}])`, "giu"), p]).sort((a, b) => b[1].length - a[1].length);

/** Places and persons with their capitals, and the misspellings set right; everything else as it was. */
export function properNames(name: string): string {
  let out = String(name ?? "");
  for (const [re, to] of SPELLING) out = out.replace(re, to);
  out = out.replace(/\p{L}+/gu, (w) => NAMES.get(low(w)) ?? w);
  for (const [re, to] of LONG) out = out.replace(re, to);
  return out;
}

/** The name as a label: sentence case when its source capitalized every word, and always a capital at the start. */
export function nameCase(name: string): string {
  const words = String(name ?? "").trim().split(/\s+/);
  const titled = words.length > 1 && words.slice(1).every((w) => w.length < 4 || /^[^\p{L}]*\p{Lu}/u.test(w) || NAMES.has(low(w)));
  const plain = titled ? words.map((w, i) => (!i || /'|’|\./.test(w) || /^(River|Lake|Rio|Río)$/.test(w) || /^\P{L}*\p{L}\P{L}*$/u.test(w) ? w : low(w))) : words.map((w, i) => (i && SMALL.includes(w) ? low(w) : w));
  const said = properNames(plain.join(" ")).replace(/ River stingray/, " river stingray");
  return said.charAt(0).toUpperCase() + said.slice(1);
}
