// 2026-12-26: the numbers the aquarium hobby gives to South American catfishes, for the search boxes: "L46" opens Hypancistrus
// zebra. L-numbers (magazine DATZ, since 1988) and LDA-numbers (Das Aquarium) are for the suckermouth catfishes, C-numbers
// (DATZ, 1993) and CW-numbers (CorydorasWorld, 2006) for the corys. A number is no taxonomic statement: one may stand for two
// species, a species may have several, and most were given to fishes that had no name. So each number is in one of three tables:
// a species, a species that it may be, or a genus only. Nothing is guessed: a number that no source names is not here.
// The pairs come from open sources alone (SOURCES): the lists of Wikipedia (CC BY-SA 4.0, so these tables are offered under
// that licence too), Wikidata, and papers, which win over the lists. Nothing is from the hobby's own databases or magazines.
// To add one: put it under its species with its source. Unit-tested in tests/fishcodes.test.mts.
import type { TaxonEntry } from "./explore.ts";

/** Where a pair was read: the short name shown with a result, and the page. */
export const SOURCES: Record<string, { name: string; url: string }> = {
  list: { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/L-number" },
  article: { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/" }, // the species' own article: its name is added
  german: { name: "German Wikipedia", url: "https://de.wikipedia.org/wiki/" }, // likewise
  wikidata: { name: "Wikidata", url: "https://www.wikidata.org/wiki/Property:P7291" },
  rapp11: { name: "Rapp Py-Daniel and others 2011", url: "https://www.gbif.org/dataset/99a7ee0d-5607-4d11-996f-da6f3685f61a" },
  chamon14: { name: "Chamon and Rapp Py-Daniel 2014", url: "https://doi.org/10.1590/s1679-62252014000100001" },
  chamon15: { name: "Chamon 2015", url: "https://doi.org/10.11646/zootaxa.3973.2.6" },
  chamon16: { name: "Chamon 2016", url: "https://doi.org/10.11646/zootaxa.4088.3.5" },
  chamon18: { name: "Chamon and Costa 2018", url: "https://doi.org/10.11646/zootaxa.4387.3.5" },
  collins15: { name: "Collins and others 2015", url: "https://doi.org/10.3897/bdj.3.e4162" },
  tan16: { name: "Tan and others 2016", url: "https://doi.org/10.1590/1982-0224-20150033" },
  sousa25: { name: "Sousa and others 2025", url: "https://www.gbif.org/dataset/03b78c79-6ecb-440f-a7a6-263829e159fa" },
  eversi16: { name: "Tencatt and Britto 2016", url: "https://www.gbif.org/dataset/730c0828-57a2-4c9d-a061-d95098f422e4" },
  knaacki16: { name: "Tencatt and Evers 2016", url: "https://doi.org/10.1590/1982-0224-20150019" },
  bethanae21: { name: "Bentley and others 2021", url: "https://zenodo.org/records/4700568" },
  tapajos22: { name: "Tencatt and others 2022", url: "https://doi.org/10.1590/1982-0224-2022-0070" },
  maclurei23: { name: "Tencatt and others 2023", url: "https://doi.org/10.1590/1982-0224-2023-0023" },
  colossus23: { name: "Tencatt and others 2023", url: "https://www.gbif.org/dataset/f3977fa0-ad57-42e0-86d2-b1a2480dd004" },
  iiap24: { name: "Tencatt and others 2024", url: "https://www.gbif.org/dataset/c2f7eb2c-3856-4c95-962b-81885111ef30" },
  noxium25: { name: "Tencatt and others 2025", url: "https://doi.org/10.1590/1982-0224-2024-0100" },
  osteo25: { name: "Tencatt and others 2025", url: "https://doi.org/10.1590/1982-0224-2024-0134" },
  tefe26: { name: "Tencatt and others 2026", url: "https://doi.org/10.1590/1982-0224-2025-0146" },
  bodrocki26: { name: "Tencatt and others 2026", url: "https://doi.org/10.1590/1982-0224-2026-0077" },
};

// the name (as on the maps, where one has it): its numbers [their sources]
const NAMED = `
Acanthicus hystrix: L155 [list wikidata chamon16]
Ancistomus feldbergae: L012 L013 [list]
Ancistomus snethlageae: L141 L215 [list wikidata]
Ancistomus spilomma: L036 [list wikidata]
Ancistrus aguaboensis: L032 [list]
Ancistrus dolichopterus: L183 [list wikidata german]
Ancistrus hoplogenys: L059 [list]
Ancistrus macrophthalmus: LDA074 [list]
Ancistrus ranunculus: L034 [list wikidata]
Aphanotorulus ammophilus: L094 L123 [list wikidata]
Aphanotorulus emarginatus: L011 L035 L108 L116 [list]
Aphanotorulus horridus: L290 L291 [list]
Baryancistrus beggini: L239 [list]
Baryancistrus chrysolomus: L047 [list wikidata rapp11]
Baryancistrus demantoides: L200 [list wikidata]
Baryancistrus hadrostomus: L219 [list wikidata]
Baryancistrus niveatus: L026 [list]
Baryancistrus xanthellus: L018 L085 L177 [list wikidata rapp11]; L081 [list wikidata]; LDA060 LDA116 LDA117 [list]
Brochis bodrocki: CW101 [bodrocki26]
Chaetostoma dorsale: L187 [list]
Chaetostoma formosae: L187b L444 [list]
Chaetostoma nudirostre: L188 [list]
Chaetostoma pearsei: L187 [list]
Colossimystax pectegenitor: L261 [list]
Corydoras bifasciatus: CW135 [noxium25 bodrocki26]
Corydoras bondi: C031 [article]
Corydoras caramater: CW083 [noxium25 bodrocki26]
Corydoras cochui: C022 [article]
Corydoras eversi: C065 [eversi16]
Corydoras fulleri: C115 C116 [article]
Corydoras iiap: C053 [iiap24]
Corydoras knaacki: CW032 [knaacki16]
Corydoras loxozonus: C079 C082 C083 [article]
Corydoras maclurei: CW016 [maclurei23]
Corydoras ornatus: CW134 [noxium25 bodrocki26]
Corydoras osteocarus: C060 [article]
Corydoras thanatos: CW146 [tapajos22]
Corydoras xinguensis: C055 C105 C106 C107 C108 [article]
Dekeyseria brachyura: L168 [list wikidata]
Dekeyseria scaphirhyncha: L151 L216 [list wikidata]
Guyanancistrus brevispinis: L041 [list wikidata]
Harttia surinamensis: L040 [list wikidata]
Hemiancistrus guahiborum: L106 [list wikidata]
Hemiancistrus sabaji: L075 L124 L301 [list wikidata]; LDA002 [list]
Hemiancistrus subviridis: L200 [list wikidata]
Hopliancistrus munduruku: L361 [list]
Hopliancistrus tricornis: L212 [list wikidata]
Hopliancistrus wolverine: L017 [list]
Hopliancistrus xikrin: L171 LDA015 [list]
Hoplisoma jujuba: CW102 [bodrocki26]
Hoplisoma noxium: CW004 CW155 CW167 [noxium25]
Hoplisoma tenebrosum: CW160 CW168 [noxium25]
Hypancistrus contradens: L201 [list wikidata]
Hypancistrus debilittera: L129 [list wikidata]
Hypancistrus furunculus: L199 [list wikidata]
Hypancistrus inspector: L102 [list wikidata]
Hypancistrus lunaorum: L339 [list wikidata]
Hypancistrus margaritatus: L404 [article]
Hypancistrus seideli: L066 L236 L287 L399 L400 [sousa25]; L333 [list sousa25]
Hypancistrus yudja: L174 [sousa25]
Hypancistrus zebra: L046 L098 [list wikidata]
Hypostomus cochliodon: L310 [list wikidata]; LDA051 [list]
Hypostomus faveolus: L037 [list]; L037a L161 [list wikidata]
Hypostomus fuscomaculatus: L233 LDA009 [list]
Hypostomus latifrons: L051 L281 [list wikidata]
Hypostomus macushi: L303 [list wikidata]
Hypostomus soniae: L137 [list wikidata]
Hypostomus weberi: L167 [list]
Isorineloricaria villarsi: L093 L153 L195 [list wikidata]
Lasiancistrus saetiger: L322 [list wikidata]
Lasiancistrus tentaculatus: L092 L194 [list wikidata]
Leporacanthicus galaxias: L029 [list wikidata]
Leporacanthicus joselimai: L264 [list wikidata]
Leporacanthicus triactis: L091 [list wikidata]
Lithoxus planquettei: L044 [list wikidata]
Loricaria birindellii: L010 [list]
Megalancistrus parananus: L113 L234 [list wikidata]
Osteogaster oharai: CW068 [osteo25]
Panaqolus albivermis: L204 [list]
Panaqolus albomaculatus: LDA031 [article]
Panaqolus changae: L226 [list wikidata]; LDA026 [list]
Panaqolus claustellifer: L306 [article tan16]; LDA064 [article]
Panaqolus maccus: L104 L162 [list wikidata]; LDA022 [list]
Panaqolus tankei: L398 [list]
Panaque armbrusteri: L027 [list wikidata]; LDA077 [list]
Panaque bathyphilus: L090 [list wikidata]
Panaque nigrolineatus: L190 [list wikidata]; L330 [list]
Panaque schaeferi: L203 [list wikidata]; LDA065 [list]
Panaque titan: L418 [list]
Parancistrus nudiventris: L031 L176 L300 [list wikidata]; LDA004 [list]
Parotocinclus jumbo: LDA025 [german]
Peckoltia braueri: L121 L135 L305 [list wikidata]
Peckoltia brevis: L205 [article]; LDA078 [german]
Peckoltia caenosa: LDA020 LDA021 [article]
Peckoltia compta: L134 [list]
Peckoltia lineola: L202 LDA057 LDA079 [list]
Peckoltia lujani: L127 L207 [article]
Peckoltia multispinis: L049 [list]
Peckoltia oligospila: L006 [list]
Peckoltia pankimpuju: L350 [list]
Peckoltia vermiculata: L002 L074 [list]
Peckoltia vittata: L015 [list]
Peckoltia wernekei: L243 LDA086 [list]
Peckoltichthys bachi: L146 L232 LDA030 [list]
Pseudacanthicus leopardus: L600 [list wikidata]; LDA073 [list]
Pseudacanthicus major: L186 [article chamon18]
Pseudacanthicus pirarara: L025 [list]
Pseudacanthicus pitanga: L024 [list chamon15]; LDA118 [list]
Pseudacanthicus spinosus: L096 L160 [list wikidata]
Pseudancistrus asurini: L067 [list]
Pseudancistrus niger: L039 [list wikidata]
Pseudancistrus nigrescens: L299 [list]
Pseudancistrus orinoco: L126 [list wikidata]
Pseudancistrus zawadzkii: L321 [list]
Pseudolithoxus anthrax: L235 [list wikidata]
Pseudolithoxus dumus: L244 [list wikidata]
Pseudolithoxus kelsorum: L189 [list]
Pseudolithoxus kinja: L385 L492 [list]
Pseudolithoxus tigris: L257 [list wikidata]
Pseudorinelepis genibarbis: L095 [list article wikidata]; L152 [article]
Pterygoplichthys gibbiceps: L165 [list wikidata]
Pterygoplichthys joselimaianus: L001 L022 [list wikidata]
Pterygoplichthys lituratus: L196 [list wikidata]
Pterygoplichthys pardalis: L021 L023 [list wikidata]
Scobinancistrus aureatus: L014 [list wikidata]
Scobinancistrus pariolispos: L133 [list]
Spectracanthicus immaculatus: L269 [list]; L363 [chamon14]
Spectracanthicus punctatissimus: L016 L030 L315 [list]
Spectracanthicus tocantinensis: L086 LDA014 [list]
Spectracanthicus zuanoni: L020 [list chamon14]; L354 [chamon14]
`;

// "cf." in the lists, sources that differ, or a paper that leaves it open: the number may be this species
const MAYBE = `
Acanthicus hystrix: L193 L407 [article chamon16]
Ancistomus feldbergae: L163 [list]
Ancistrus hoplogenys: L182 [wikidata]
Aphanotorulus unicolor: L109 [list]
Chaetostoma lineopunctatum: L276 [list article]
Corydoras guianensis: CW171 [tapajos22]
Corydoras pastazensis: CW128 CW207 [tefe26]
Guyanancistrus brevispinis: LDA043 [list]
Hoplisoma hypnos: CW172 CW173 [tapajos22]
Hoplisoma noxium: CW156 [noxium25]
Hoplisoma psamathos: CW172 CW173 [tapajos22]
Hoplisoma tenebrosum: CW156 [noxium25]
Hypancistrus zebra: L173 [wikidata]
Hypostomus cochliodon: L050 [list]
Hypostomus nematopterus: L060 [list]
Lasiancistrus caucanus: L312 LDA071 [list]
Leporacanthicus galaxias: L007 L240 L241 L294 [list]
Panaque armbrusteri: L027a L027b LDA063 LDA107 [list]
Panaque nigrolineatus: L488 [list]
Paralithoxus raso: L435 [list]
Peckoltia cavatica: L076 [article]
Pseudacanthicus leopardus: L114 [wikidata]
Pseudacanthicus serratus: L063 [list]
Pseudacanthicus spinosus: L375 [list]
Pterygoplichthys gibbiceps: L083 [wikidata]
Pterygoplichthys xinguensis: L083 [list]
Rineloricaria platyura: L042 [list]
Scobinancistrus pariolispos: L048 [list]
Spectracanthicus immaculatus: L197 [list]
`;

// no species name in our sources, only a genus; Ancistrini is a tribe, for a pleco of no certain genus
const OPEN = `
Ancistomus: L430 [list]
Ancistrini: L068 L069 L082 L198 L208 L210 L252 L268 L280 L376 [list]
Ancistrus: L043 L045 L071 L088 L089 L100 L107 L110 L111 L120 L125 L144 L148 L149 L150 L156 L157 L159 L180 L181 L184 L213 L237 L249 L255 L267 L279 L289 L292 L293 L304 L309 L325 L327 L338 L344 L349 L352 L355 L357 L359 L369 L370 L371 L372 L378 L392 L393 L396 L421 L423 LDA016 LDA045 LDA058 LDA075 [list]
Baryancistrus: L003 L019 L057 L084 L115 L142 L172 L248 L274 L319 L323 L324 L364 L384 LDA033 [list]
Brochis: C143 C152 CW192 [bodrocki26]; C151 CW176 [noxium25]
Chaetostoma: L277 L408 L409 L412 L413 L414 L415 L416 [list]
Corydoras: C086 C145 CW066 CW111 CW170 CW174 [tapajos22]; C138 CW073 [bethanae21]; CW116 CW117 [colossus23]
Dekeyseria: L052 [list]
Delturus: L238 LDA040 [list]
Gastrodermus: CW153 [noxium25]
Guyanancistrus: L317 L490 [list]
Harttia: L053 [list]
Hemiancistrus: L128 L424 [list]
Hopliancistrus: L422 [list]
Hoplisoma: C133 CW127 CW162 CW187 CW191 CW193 CW196 CW203 [bodrocki26]
Hypancistrus: L004 L005 L028 L070 L073 L136 L136a L136b L158 L173b L250 L260 L262 L270 L297 L307 L316 L318 L340 L345 L401 L410 L411 L428 L429 L489 LDA005 LDA006 LDA076 [list]; L475 [collins15]
Hypostomus: L054 L077 L078 L087 L101 L112 L117 L118 L119 L130 L131 L132 L138 L139 L145 L166 L192 L222 L224 L227 L229 L242 L245 L246 L266 L284 L285 L286 L298 L308 L311 L331 L342 L346 L356 L360 L366 L367 L379 L381 L388 L389 L390 L394 L419 [list]
Lasiancistrus: L033 L143 L178 L228 L302 L337 L365 L386 [list]
Leporacanthicus: L263 L314 L326 LDA056 [list]
Oligancistrus: L417 [list]
Osteogaster: CW007 CW009 CW010 CW014 CW023 CW026 CW041 CW043 CW078 CW084 CW093 CW097 CW139 CW194 [osteo25]
Panaqolus: L397 [list]
Panaque: L105 L169 L191 L206 L271 L272 L296 L329 L341 L351 L374 L395 L403 L425 L426 LDA001 LDA027 LDA028 LDA106 [list]
Paralithoxus: L217 L256 L431 L432 L433 L434 [list]
Parancistrus: L258 L332 [list]
Peckoltia: L008 L009 L038 L055 L061 L072 L080 L099 L103 L140 L147 L170 L209 L211 L214 L218 L247 L265 L278 L288 L295 L358 L377 L382 L387 L405 L493 L494 L495 LDA061 LDA062 LDA084 [list]
Pseudacanthicus: L064 L065 L079 L097 L179 L185 L273 L275 L282 L283 L320 L343 L380 L406 L420 L427 LDA007 [list]
Pseudancistrus: L056 L122 L220 L221 L223 L251 L259 L383 L436 L437 L438 L439 L440 L491 LDA032 [list]
Pseudolithoxus: L328 [list]
Pterygoplichthys: L154 L164 L313 L347 [list]
Rineloricaria: L010a [list]
Scobinancistrus: L253 L362 L368 [list]
Spectracanthicus: L175 L254 L353 L373 L391 [list]
`;

export interface FishCode { code: string; named: string[]; maybe: string[]; genus: string; sources: string[] }

const CODES = new Map<string, FishCode>();
function read(table: string, put: (c: FishCode, name: string) => void): void {
  for (const line of table.trim().split("\n")) {
    const at = line.indexOf(": ");
    for (const part of line.slice(at + 2).split("; ")) {
      const [codes, from] = part.replace("]", "").split(" [");
      for (const code of codes.split(" ")) {
        let c = CODES.get(code);
        if (!c) CODES.set(code, (c = { code, named: [], maybe: [], genus: "", sources: [] }));
        put(c, line.slice(0, at));
        for (const s of from.split(" ")) if (!c.sources.includes(s)) c.sources.push(s);
      }
    }
  }
}
read(NAMED, (c, name) => c.named.push(name));
read(MAYBE, (c, name) => c.maybe.push(name));
read(OPEN, (c, name) => { c.genus = name; });

export const allCodes = (): FishCode[] => [...CODES.values()];

// "Hypancistrus L46", "Corydoras sp. CW010", "pleco L46": the word before the number may be a genus or the kind of fish
const BEFORE = new Set(["corydoras", "cory", "corys", "pleco", "plec", "catfish", ...allCodes().flatMap((c) => [...c.named, ...c.maybe, c.genus]).filter(Boolean).map((n) => n.split(" ")[0].toLowerCase())]);

/** "L46", "l 046", "L-046", "LDA25", "cw10", "Hypancistrus sp. L46" -> L046, LDA025, CW010; "" for anything else. */
export function readCode(text: string): string {
  const m = String(text ?? "").trim().toLowerCase().match(/^(?:([a-z]+)\s+(?:(?:sp|spec|cf|aff)\.?\s+)?)?(lda|cw|l|c)(?:[\s-]*(?:number|no|nr)\b\.?)?[\s.\-–]*(\d{1,4})\s?([a-d])?$/);
  if (!m || (m[1] && !BEFORE.has(m[1]))) return "";
  const n = Number(m[3]);
  return n > 0 && n < 1000 ? `${m[2].toUpperCase()}${String(n).padStart(3, "0")}${m[4] || ""}` : "";
}

/** What our sources say of the number typed; a variant they do not list ("L018a") is looked up as its number. */
export function findCode(text: string): FishCode | null {
  const code = readCode(text);
  return code ? CODES.get(code) || CODES.get(code.replace(/[a-d]$/, "")) || null : null;
}

const sourceNames = (ids: string[]) => [...new Set(ids.map((s) => SOURCES[s].name))].join(", ");

// The corys were one genus, Corydoras, until 2024; the maps' names follow the Catalogue of Life, which moves them one by one.
const SPLIT = ["Brochis", "Gastrodermus", "Hoplisoma", "Osteogaster"];

/** The fishes of one map that the number stands for, each saying so in `hint`. The names are looked up as the map has them,
 *  old names too, so that a species moved to another genus is still found. */
export function codeHits(entries: TaxonEntry[], text: string, limit: number): TaxonEntry[] {
  const c = findCode(text);
  if (!c) return [];
  const from = sourceNames(c.sources);
  const names = c.named.length ? c.named : c.maybe;
  const want = names.map((n) => n.toLowerCase());
  const genus = SPLIT.includes(c.genus) ? "corydoras" : c.genus.toLowerCase();
  const species = new Map<string, TaxonEntry>(), keys = new Map<string, string>(), out: TaxonEntry[] = [];
  for (const e of entries) {
    if (e.kind === "genus" && genus && e.norm === genus) {
      out.push({ ...e, hint: `${c.code}: no species name yet in our sources, only the genus${e.norm === c.genus.toLowerCase() ? "" : ` ${c.genus}, split from ${e.label}`} (${from}). This is the whole genus` });
    } else if (e.kind === "species" || e.kind === "synonym") {
      const at = want.indexOf(e.norm);
      if (e.kind === "species") species.set(String(e.speciesKeys[0]), e);
      if (at >= 0 && e.speciesKeys.length === 1 && (e.kind === "species" || !keys.has(want[at]))) keys.set(want[at], String(e.speciesKeys[0]));
    }
  }
  for (const key of new Set(want.map((n) => keys.get(n)))) {
    const e = key ? species.get(key) : undefined;
    if (e) out.push({ ...e, hint: c.named.length ? `aquarium number ${c.code}${names.length > 1 ? `, used for ${names.length} species` : ""} (${from})` : `${c.code} may be this fish, not settled (${from})` });
  }
  return out.slice(0, limit);
}

/** What to say when no map has the fish of the number typed; "" when no number was typed. */
export function codeNote(text: string): string {
  const code = readCode(text);
  if (!code) return "";
  const c = findCode(text);
  if (!c) return `${code} looks like an aquarium number for a catfish, but our open sources do not say which fish it is.`;
  const from = sourceNames(c.sources);
  if (c.named.length) return `${c.code} is ${c.named.join(" and ")} (${from}), which no map here has yet.`;
  if (c.maybe.length) return `${c.code} may be ${c.maybe.join(" or ")}, not settled (${from}). No map here has it yet.`;
  if (c.genus === "Ancistrini") return `${c.code} is a suckermouth catfish that our sources place in no genus yet (${from}).`;
  return `${c.code} is a ${c.genus} without a species name in our sources (${from}). No map here has that genus.`;
}

/** The numbers of a species, by its name or an older one, with their sources; those that only may be it are left out. */
export function codesOf(names: string[]): { codes: string[]; sources: { name: string; url: string }[] } {
  const want = new Set(names);
  const mine = allCodes().filter((c) => c.named.some((n) => want.has(n)));
  const seen = new Map<string, { name: string; url: string }>();
  for (const c of mine) for (const s of c.sources) {
    const { name, url } = SOURCES[s];
    if (!seen.has(name)) seen.set(name, { name, url: url.endsWith("/wiki/") ? url + encodeURIComponent(c.named.find((n) => want.has(n))!.replace(/ /g, "_")) : url });
  }
  return { codes: mine.map((c) => c.code).sort((a, b) => a.replace(/\d.*/, "").length - b.replace(/\d.*/, "").length || a.localeCompare(b)), sources: [...seen.values()] };
}
