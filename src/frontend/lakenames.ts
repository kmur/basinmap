// 2027-01-01: the lakes with a page of their own, for search: number, name and other names, as in data-pipeline/lake_registry.json
// (tests/lakepage.test.mts keeps them the same). Kept small: the opening page reads it.
import { fold } from "./globalsearch.ts";

export const LAKE_PAGES: [string, string, string[]][] = [
  ["bl-0001", "Lake Tanganyika", ["Tanganyika", "Tanganjikasee", "Lac Tanganyika"]],
  ["bl-0002", "Lake Malawi", ["Malawi", "Lake Nyasa", "Nyasa", "Lago Niassa", "Niassa", "Nyassa"]],
  ["bl-0003", "Lake Victoria", ["Victoria", "Victoria Nyanza", "Nyanza", "Nam Lolwe", "Nalubaale"]],
  ["bl-0004", "Lake Bermin", ["Bermin", "Beme", "Lake Beme"]],
  ["bl-0005", "Barombi Mbo", ["Lake Barombi Mbo", "Barombi", "Barombi-ma-Mbu", "Elefantensee"]],
  ["bl-0006", "Lake Erie", ["Erie", "Lac Érié"]],
  ["bl-0007", "Lake Baikal", ["Baikal", "Baykal", "Baikalsee"]],
  ["bl-0008", "Inle Lake", ["Inle", "Inlay", "Inlay Lake", "Innlay"]],
  ["bl-0009", "Lake Chad", ["Chad", "Lac Tchad", "Tchad"]],
  ["bl-0010", "Tonle Sap", ["Tonlé Sap", "Tonle Sap Lake", "Great Lake", "Grand Lac"]],
  ["bl-0011", "Lake Kivu", ["Kivu", "Kivusee", "Lac Kivu"]],
  ["bl-0012", "Lake Albert", ["Albert", "Albert Nyanza", "Lake Mobutu", "Mwitanzige"]],
  ["bl-0013", "Lake Edward", ["Edward", "Edward Nyanza", "Lake Rutanzige", "Lake Idi Amin"]],
  ["bl-0014", "Lake Turkana", ["Turkana", "Lake Rudolf", "Rudolf", "Jade Sea"]],
  ["bl-0015", "Lake Ejagham", ["Ejagham", "Ijagham"]],
  ["bl-0016", "Lake Superior", ["Superior", "Lac Supérieur", "Gichigami"]],
  ["bl-0017", "Lake Michigan", ["Michigan", "Lac Michigan"]],
  ["bl-0018", "Lake Huron", ["Huron", "Lac Huron"]],
  ["bl-0019", "Lake Ontario", ["Ontario", "Lac Ontario", "Lake America"]],
  ["bl-0020", "Lake Biwa", ["Biwa", "Biwa-ko", "琵琶湖"]],
  ["bl-0021", "Issyk-Kul", ["Issyk Kul", "Lake Issyk-Kul", "Ysyk-Köl", "Issykkul"]],
  ["bl-0022", "Lake Titicaca", ["Titicaca", "Lago Titicaca", "Titiqaqa"]],
  ["bl-0023", "Lake Matano", ["Matano", "Danau Matano", "Matana"]],
  ["bl-0024", "Lake Mahalona", ["Mahalona", "Danau Mahalona"]],
  ["bl-0025", "Lake Towuti", ["Towuti", "Danau Towuti"]],
  ["bl-0026", "Lake Ladoga", ["Ladoga", "Ladozhskoye Ozero", "Laatokka"]],
  ["bl-0027", "Lake Onega", ["Onega", "Onego", "Ääninen", "Onezhskoye Ozero"]],
  ["bl-0028", "Lake Nicaragua", ["Nicaragua", "Cocibolca", "Lago Cocibolca", "Gran Lago de Nicaragua", "Lago de Nicaragua"]],
  ["bl-0029", "Lake Managua", ["Managua", "Xolotlán", "Lago Xolotlán", "Lago de Managua"]],
  ["bl-0030", "Lake Apoyo", ["Apoyo", "Laguna de Apoyo"]],
  ["bl-0031", "Lake Xiloá", ["Xiloá", "Jiloá", "Laguna de Xiloá", "Laguna de Jiloá"]],
  ["bl-0032", "Gatún Lake", ["Gatún", "Gatun", "Lago Gatún", "Lago Gatun"]],
  ["bl-0033", "Lake Volta", ["Volta Lake", "Volta Reservoir", "Lac Volta"]],
  ["bl-0034", "Lake Kariba", ["Kariba", "Kariba Reservoir"]],
  ["bl-0035", "Lake Nasser and Lake Nubia", ["Lake Nasser", "Lake Nubia", "Nasser", "Nubia", "Aswan High Dam Reservoir", "Nassersee"]],
  ["bl-0036", "Lake Tana", ["Tana", "T'ana", "Ṭana Hayḳ", "Tsana", "Lago Tana"]],
  ["bl-0037", "Lake Mweru", ["Mweru", "Moero", "Lac Moero"]],
  ["bl-0038", "Lake Chapala", ["Chapala", "Lago de Chapala", "Laguna de Chapala"]],
  ["bl-0039", "Lake Pátzcuaro", ["Pátzcuaro", "Patzcuaro", "Lago de Pátzcuaro", "Laguna de Pátzcuaro"]],
  ["bl-0040", "Lake Poso", ["Poso", "Danau Poso", "Posso"]],
  ["bl-0041", "Itaipu Reservoir", ["Itaipu", "Lago de Itaipu", "Represa de Itaipu", "Embalse de Itaipu"]],
  ["bl-0042", "Caspian Sea", ["Caspian", "Kaspisches Meer", "Mer Caspienne", "Khazar"]],
  ["bl-0043", "Lake Taal", ["Taal", "Taal Lake", "Bombon", "Lake Bombon", "Lawa ng Taal"]],
  ["bl-0044", "Lake Kutubu", ["Kutubu"]],
  ["bl-0045", "Lake Winnipeg", ["Winnipeg", "Lac Winnipeg"]],
  ["bl-0046", "Pyramid Lake", ["Pyramid"]],
  ["bl-0047", "Lake Maracaibo", ["Maracaibo", "Lago de Maracaibo", "Coquivacoa"]],
  ["bl-0048", "Lake Ohrid", ["Ohrid", "Ohridsko Ezero", "Liqeni i Ohrit"]],
  ["bl-0049", "Lake Prespa", ["Prespa", "Great Prespa", "Prespansko Ezero", "Liqeni i Prespës"]],
  ["bl-0050", "Lake Lanao", ["Lanao", "Lake Sultan Alonto"]],
  ["bl-0051", "Lake Bangweulu", ["Bangweulu", "Bangweolo"]],
  ["bl-0052", "Lake Petén Itzá", ["Petén Itzá", "Peten Itza", "Lago Petén Itzá"]],
  ["bl-0053", "Great Salt Lake", ["Salt Lake"]],
  ["bl-0054", "Lake Tahoe", ["Tahoe"]],
  ["bl-0055", "Lake Okeechobee", ["Okeechobee"]],
  ["bl-0056", "Cahora Bassa", ["Lago de Cahora Bassa", "Cabora Bassa"]],
  ["bl-0057", "Tucuruí Reservoir", ["Tucuruí", "Lago de Tucuruí", "Represa de Tucuruí"]],
  ["bl-0058", "Lake Mead", ["Mead"]],
  ["bl-0059", "Lake Kyoga", ["Kyoga", "Kioga"]],
  ["bl-0060", "Lake Izabal", ["Izabal", "Lago de Izabal"]],
  ["bl-0061", "Lake Catemaco", ["Catemaco", "Laguna de Catemaco", "Lago de Catemaco"]],
  ["bl-0062", "Lake Champlain", ["Champlain", "Lac Champlain"]],
  ["bl-0063", "Great Slave Lake", ["Grand lac des Esclaves"]],
  ["bl-0064", "Laguna de Bay", ["Laguna Bay", "Laguna Lake", "Lawa ng Bay"]],
  ["bl-0065", "Lake Cuitzeo", ["Cuitzeo", "Lago de Cuitzeo", "Laguna de Cuitzeo"]],
  ["bl-0066", "Lake Powell", ["Powell"]],
  ["bl-0067", "Lake Rukwa", ["Rukwa", "Rikwa", "Rukwasee"]],
  ["bl-0068", "Lake Valencia", ["Lago de Valencia", "Lake Tacarigua", "Lago Tacarigua"]],
  ["bl-0069", "Lake Sentani", ["Sentani", "Danau Sentani", "Sentanimeer"]],
  ["bl-0070", "Poyang Lake", ["Poyang", "Poyang Hu", "Lake Poyang"]],
  ["bl-0071", "Brokopondo Reservoir", ["Brokopondo", "Brokopondostuwmeer", "Lake Blommestein", "Afobaka Reservoir"]],
];

/** Groups of lakes, which the search finds by name. In the registry: `groups`. */
export const LAKE_GROUPS: [string, string, string[]][] = [
  ["african-great-lakes", "African Great Lakes", ["Rift Valley lakes"]],
  ["cameroon-crater-lakes", "Crater lakes of Cameroon", ["Cameroon volcanic line lakes"]],
  ["nicaragua", "Lakes of Nicaragua", ["Nicaraguan lakes"]],
  ["sulawesi", "Ancient lakes of Sulawesi", ["Sulawesi lakes"]],
  ["north-american-great-lakes", "North American Great Lakes", ["Great Lakes", "Laurentian Great Lakes"]],
  ["mexico-highlands", "Lakes of Mexico’s central highlands", ["Mexican highland lakes", "Lerma lakes"]],
  ["malili", "Malili lakes", ["Malili Lake system"]],
];

/** "Lake Malawi", "Lac Tanganyika", "Inle": the name without the word lake. */
export const bareLake = (t: string) => fold(t).replace(/ (lake|see|reservoir|sea)$/, "").replace(/^(lake|lac|lago di|lago de|lago|laguna|lough|loch) (of |the )?/, "").trim();

export interface LakeHit { id: string; label: string; detail: string; url: string; asked: boolean; exact?: boolean } // asked: with the word lake; exact: its very name

/** Lakes whose name is typed, in full or its beginning. */
export function lakePageHits(query: string): LakeHit[] {
  const q = fold(query.trim()), want = bareLake(query);
  if (want.length < 3) return [];
  const groups = LAKE_GROUPS.filter(([, name, also]) => q.length > 3 && [name, ...also].some((n) => fold(n).startsWith(q))).map(([slug, label]) => ({ id: slug, label, detail: "Lakes that lie together, each with its page", url: `/lakes?group=${slug}`, asked: /lake/.test(q) }));
  const lakes = LAKE_PAGES.filter(([, name, also]) => [name, ...also].some((n) => bareLake(n).startsWith(want) || fold(n).startsWith(q)))
    .map(([id, label]) => ({ id, label, detail: "The lake itself: its species, shores and facts", url: `/lake?id=${id}`, asked: want !== q,
      exact: [label, ...(LAKE_PAGES.find((l) => l[0] === id)?.[2] || [])].some((n) => bareLake(n) === want || fold(n) === q) }))
    .sort((a, b) => Number(b.exact) - Number(a.exact)); // "Lake Victoria" before one that only begins like it
  return [...lakes, ...groups];
}
