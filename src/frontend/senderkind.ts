// What a name in "Who sent them" is: a museum's label is not always a person. Read from the words of the label alone, so it says what the label
// looks like, not who was meant; labels are never changed or joined here. data-pipeline/registry/README.md, "Labels that are not people".

export type SenderKind = "person" | "several" | "expedition" | "institution" | "government" | "firm" | "unclear";

const UNCLEAR = /^(without|same|cm|unknown|charles|local fishermen)$|\bD\. R\.( |$)|^(?!\p{Lu}\. ).*\b(County|City)\b/iu;
const EXPEDITION = /\b[Ee]xpeditions?\b|\bExp(ed|e)?\b|\bField Party\b|\bMission\b|\bMiss\.(Scient|$)|\bU\. ?S\. ?S\.|\bUSCSS\b|\bSteamer\b|^N\. O\. /;
const GOVERNMENT = /\bSecretary of State\b|\bGouv\b|\bGovernment\b|\bBureau\b|\bFish Commission\b|\bDept\b|\bServ\.|^(EPA|USFC)\b|^U\. S\. F\. |\bFish And Wildlife\b|\bSurvey of\b/;
const INSTITUTION = /\bMus(eum|éum|eo|\b)|\bUniv|\bInstitut|\bSmithsonian\b|\bSociety\b|\bHospital\b|\bCollege\b|^[^,]*\bSoc\.|\bBiol\. Sta\.|^(Nupelia|AMNH|B\. M\. N\. H\..*)$/i;
const FIRM = /\bCompany\b|(&|\band) Sons\b|\bFish Farm\b/;
const TEAM = /\b(Team|Equipe|party|family|students|class)\b|;|&| [aA]nd | e (?=[A-Z])/;

/** Two people parted by a comma, "S. E. Meek, F. E. Lutz", and not one turned round, "Eigenmann, C. H.". */
const listed = (label: string): boolean => {
  const parts = label.replace(/,? Jr\.?(?=,|$)/g, "").split(",").map((s) => s.trim());
  const whole = (s: string) => /^\p{Lu}[\p{L}.'-]*\s*(\p{Lu}[\p{L}.'-]*\s*)*\p{Lu}[\p{Ll}'-]{2,}/u.test(s) && /\s|\./.test(s) && !/\b(Yale|Jr|III)\b/.test(s);
  return parts.length > 1 && !/\(M\.\)/.test(label) && ((whole(parts[0]) && whole(parts[1])) || (parts.length > 2 && parts.every((s) => /\p{Ll}{2}/u.test(s))));
};

export function senderKind(label: string): SenderKind {
  if (UNCLEAR.test(label)) return "unclear";
  if (EXPEDITION.test(label)) return "expedition";
  if (FIRM.test(label)) return "firm";
  if (GOVERNMENT.test(label) && !/\bUniv/.test(label)) return "government";
  // "Schouteden And Tervuren Mrac, M." and "Terry C. - South Australian Museum Sim" name somebody beside the museum
  if (INSTITUTION.test(label)) return / - /.test(label) ? "person" : "institution";
  return TEAM.test(label) || listed(label) ? "several" : "person";
}

/** The kinds under the headings a visitor reads, people first; an empty heading is left out. */
const HEADS: [string, SenderKind[]][] = [["", ["person", "several"]], ["Expeditions and ships", ["expedition"]], ["Museums, governments, societies and firms", ["institution", "government", "firm"]], ["Labels that name nobody", ["unclear"]]];

export const sendersByKind = <T extends [string, number]>(rows: T[]): { head: string; rows: T[] }[] =>
  HEADS.map(([head, kinds]) => ({ head, rows: rows.filter(([name]) => kinds.includes(senderKind(name))) })).filter((g) => g.rows.length);
