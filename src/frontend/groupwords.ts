// 2027-01-01: a group of fishes asked for by its everyday name, in English or another language: "piraña", "Forelle", "ナマズ".
// Such a word stands for a group of species, never for one, so it leads to the group on its map. English words are those of
// groupplace.ts (GROUP_WORDS) and the maps' own titles. The others were read from Wikidata (labels and other names of the same
// item, CC0) on January 1, 2027, by hand from a list: nothing is translated here, and a word that means two groups is left out.
// Pure; tests/groupwords.test.mts.
import { filteredUrl, groupsNamed } from "./groupplace.ts";
import type { GsItem } from "./globalsearch.ts";

/** English word = language: names, separated by commas; next language after a semicolon. */
const WORLD = `
piranha = Spanish: piraña; Portuguese: piranha; French: piranha; German: Piranha, Piranhas; Dutch: piranha, piranha's; Russian: пиранья, пираньевые; Japanese: ピラニア; Chinese: 食人鲳
trout = Spanish: trucha; Portuguese: truta; French: truite; Italian: trota; German: Forelle, Forellen; Dutch: forel; Polish: pstrąg; Russian: форель; Japanese: トラウト; Chinese: 鳟鱼
salmon = Spanish: salmón, salmones; Portuguese: salmão; French: saumon; Italian: salmone; German: Lachs, Lachse; Dutch: zalm, zalmen; Russian: лосось, лососи; Japanese: サーモン; Chinese: 鮭魚
char = German: Saiblinge; Russian: гольцы; Japanese: イワナ; Chinese: 岩魚, 紅點鮭
whitefish = Spanish: corégono; French: corégone; German: Felchen, Maräne, Maränen, Reinanke; Russian: сиг, сиги; Japanese: ホワイトフィッシュ
carp = Spanish: carpa, carpas; French: carpe; Italian: carpa; German: Karpfen; Dutch: karpers; Russian: карпы, карповые; Japanese: 鯉; Chinese: 鯉魚
catfish = Spanish: bagre, siluro, pez gato; Portuguese: bagre, bagres, peixe-gato; French: poisson-chat, poissons-chats, silure; German: Wels, Welsartige; Dutch: katvis; Russian: сомы, сомообразные; Japanese: ナマズ
pleco = Portuguese: cascudo; French: poisson-chat à ventouse; German: Harnischwels, Harnischwelse; Dutch: harnasmeervallen; Polish: zbrojnik; Russian: кольчужные сомы
corydoras = German: Panzerwels, Panzerwelse; Dutch: pantsermeervallen; Russian: панцирные сомы
cichlid = French: cichlidé, cichlidés; German: Buntbarsch, Buntbarsche, Cichliden; Dutch: cichliden; Polish: pielęgnicowate; Russian: цихлиды, цихловые; Japanese: シクリッド; Chinese: 慈鯛科, 丽鱼科
peacock bass = Portuguese: tucunaré; Russian: цихла
tilapia = Portuguese: tilápia; Russian: тиляпии; Japanese: ティラピア; Chinese: 罗非鱼
angelfish = Portuguese: acará-bandeira; German: Skalare, Segelflosser; Russian: скалярии; Japanese: エンゼルフィッシュ; Chinese: 神仙魚, 神仙鱼
tetra = Portuguese: caracídeos; French: tétra; German: Salmler; Dutch: karperzalmen; Russian: тетры, харациновые; Japanese: テトラ; Chinese: 脂鲤
hatchetfish = Spanish: pechito; German: Beilbauchfische, Beilbauchsalmler; Dutch: bijlzalmen; Japanese: ハチェットフィッシュ
eel = Italian: anguille; French: anguille; German: Aal, Aale; Russian: угорь, речной угорь, речные угри
pike = Spanish: lucio; Portuguese: lúcio; French: brochet; German: Hecht, Hechte; Russian: щуки; Japanese: カワカマス; Chinese: 狗鱼
perch = French: perche; Italian: pesce persico; German: Barsch, Flussbarsch; Dutch: echte baarzen; Russian: окуни, окуневые; Japanese: パーチ
black bass = Russian: чёрные окуни; Japanese: ブラックバス; Chinese: 黑鱸
sunfish = German: Sonnenbarsch, Sonnenbarsche; Dutch: zonnebaarzen; Chinese: 太阳鱼科
sturgeon = Spanish: esturión; Portuguese: esturjão, esturjões; French: esturgeon; Italian: storione, storioni; German: Stör, Störe; Dutch: steuren; Russian: осетры, осетровые; Japanese: チョウザメ; Chinese: 鱘科
paddlefish = Portuguese: peixe-espátula; French: poisson-spatule; Italian: pesce spatola; German: Löffelstöre; Dutch: lepelsteuren; Russian: веслоносовые
gar = Spanish: pejelagarto; German: Knochenhecht, Knochenhechte; Dutch: kaaimansnoeken; Russian: панцирные щуки; Japanese: ガー; Chinese: 雀鳝
bichir = Spanish: bichires; German: Flösselhecht, Flösselhechte; Dutch: kwastsnoeken; Russian: многоперовые; Japanese: ポリプテルス
arowana = Portuguese: aruanã; German: Knochenzüngler; Russian: аравановые
elephantfish = Dutch: olifantvissen, tapirvissen; Chinese: 象鼻魚
lamprey = Spanish: lamprea; Portuguese: lampreia, lampreias; French: lamproie, lamproies; Italian: lampreda, lamprede; German: Neunauge, Neunaugen; Dutch: prikken; Polish: minogi; Japanese: ヤツメウナギ
goby = Italian: ghiozzo; Portuguese: caboz; German: Grundeln; Russian: бычок, бычковые; Japanese: ハゼ; Chinese: 蝦虎魚
loach = Spanish: locha; French: loche
stickleback = Spanish: espinoso; French: épinoche, épinoches; German: Stichlinge; Dutch: stekelbaars, stekelbaarzen; Russian: колюшка
mullet = Portuguese: tainha, mugem; Italian: cefalo, cefali; German: Meeräsche, Meeräschen; Dutch: harder, harders
snakehead = French: têtes-de-serpent; German: Schlangenkopffisch, Schlangenkopffische; Dutch: slangkopvissen; Russian: змееголовые; Japanese: ライギョ, 雷魚; Chinese: 生魚
gourami = Spanish: gurami; German: Fadenfische; Polish: gurami; Russian: гурамиевые; Japanese: グーラミー
ricefish = Portuguese: peixe-arroz; German: Reisfische
rainbowfish = Italian: pesce arcobaleno; German: Regenbogenfisch, Regenbogenfische; Japanese: レインボーフィッシュ
knifefish = Portuguese: sarapó; German: Neuwelt-Messerfische; Russian: гимнотообразные
spiny eel = French: anguille épineuse; German: Stachelaal, Stachelaale
puffer = Spanish: pez globo; Portuguese: peixe-balão; French: poisson-globe; Italian: pesce palla, pesci palla; German: Kugelfisch, Kugelfische; Dutch: kogelvis, kogelvissen; Russian: иглобрюхие; Japanese: フグ; Chinese: 河豚
archerfish = German: Schützenfisch, Schützenfische; Dutch: schuttersvissen; Japanese: 鉄砲魚
killie = French: killi; German: Zahnkärpflinge; Dutch: killivissen; Russian: карпозубообразные; Japanese: 卵生メダカ; Chinese: 鱂魚
livebearer = Dutch: levendbarende tandkarpers; Russian: пецилиевые
goodeid = Spanish: mexcalpiques; German: Hochlandkärpflinge
swordtail = German: Schwertträger; Russian: меченосцы
freshwater stingray = German: Süßwasserstechrochen; Dutch: zoetwaterroggen; Italian: trigoni di fiume; Russian: речные хвостоколы
crayfish = Spanish: cangrejo de río; Portuguese: lagostim; French: écrevisse, écrevisses; Italian: gambero d'acqua dolce; German: Flusskrebs, Flusskrebse; Dutch: rivierkreeft; Polish: rak; Russian: речные раки; Japanese: ザリガニ; Chinese: 淡水龙虾
mussel = Spanish: náyade; French: moule d'eau douce; German: Flussmuscheln; Dutch: zoetwatermossels; Russian: перловицы и беззубки
freshwater shrimp = German: Süßwassergarnele, Süßwassergarnelen
poison frog = Spanish: rana venenosa, rana punta de flecha; German: Baumsteigerfrösche; Dutch: pijlgifkikkers; Russian: древолазы
crocodile = Spanish: cocodrilo, cocodrilos; Portuguese: crocodilo, crocodilos; Italian: coccodrillo, coccodrilli; German: Krokodil, Krokodile; Dutch: krokodil, krokodillen; Polish: krokodyl; Russian: крокодил; Japanese: クロコダイル
caiman = German: Kaimane; Russian: кайманы
alligator = Portuguese: aligátor; Italian: alligatori; German: Alligatoren; Russian: аллигаторы
beaver = Spanish: castores; French: castor; Italian: castoro, castori; German: Biber; Dutch: bever, bevers; Polish: bóbr; Russian: бобры; Japanese: ビーバー; Chinese: 河狸
otter = German: Fischotter; Polish: wydra; Russian: выдры
manatee = Spanish: manatí, manatíes; Portuguese: peixe-boi; French: lamantin, lamantins; Italian: lamantino, lamantini; German: Manatis; Dutch: lamantijn, lamantijnen; Russian: ламантин, ламантины; Japanese: マナティー
capybara = Portuguese: capivara; German: Wasserschwein, Wasserschweine; Polish: kapibara; Russian: водосвинки
hippo = Polish: hipopotam; Russian: бегемот, гиппопотам
`;

/** Lower case and, for Latin letters, without accents; other scripts stay as they are (fold() of the search drops them). */
export const plainWord = (t: unknown): string => String(t ?? "").normalize("NFKD").replace(/([a-zA-Z])[\u0300-\u036f]+/g, "$1").normalize("NFKC").toLowerCase().replace(/ß/g, "ss").replace(/[-’'\s]+/g, " ").trim();

interface Word { english: string; language: string; as: string }
export const WORLD_WORDS: Map<string, Word[]> = (() => {
  const out = new Map<string, Word[]>();
  for (const line of WORLD.trim().split("\n")) {
    const [english, rest] = line.split(" = ");
    for (const part of rest.split("; ")) {
      const [language, names] = part.split(": ");
      for (const as of names.split(", ")) { const k = plainWord(as), had = out.get(k); if (had) had.push({ english, language, as }); else out.set(k, [{ english, language, as }]); }
    }
  }
  return out;
})();

/** What a word of another language stands for. Also without the s of a plural: "pirañas". */
function inEnglish(q: string): Word[] {
  const w = plainWord(q);
  return WORLD_WORDS.get(w) || (w.length > 4 && w.endsWith("s") && WORLD_WORDS.get(w.slice(0, -1))) || [];
}

/** The groups a word names, as rows of the search; none for a part of a word or for a species' own name. */
export function groupItems(query: string, datasets: any[], limit = 2): GsItem[] {
  const q = String(query || "").trim();
  if (q.length < 2 || !(datasets || []).length) return [];
  const src = { datasets, indexes: [], search: () => [] } as any;
  const named = groupsNamed(q, src, limit);
  // an English word for a whole map finds that map by its title already ("killifish"); only part of a map is news
  const own = named.filter((g) => g.taxa.length), words = named.length ? [] : inEnglish(q);
  const found = own.length ? own : groupsNamed(words[0]?.english || "", src, limit);
  const languages = [...new Set(words.filter((w) => w.english === words[0].english).map((w) => w.language))];
  return found.map((g): GsItem => ({ group: "species", label: g.label, best: 0, act: { type: "url", url: filteredUrl(g, []) },
    detail: `${words.length ? `“${words[0].as}” in ${languages.slice(0, 2).join(" and ")} · ` : ""}${g.taxa.length ? `${g.taxa.slice(0, 3).map((t) => t.label).join(", ")}${g.taxa.length > 3 ? ` and ${g.taxa.length - 3} more ${g.taxa[3].kind === "family" ? "families" : "genera"}` : ""} · on ${g.mapTitle}` : "group of species · a whole map"}` }));
}
