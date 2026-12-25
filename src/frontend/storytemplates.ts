// 2026-12-25: templates of the story maker: a few steps laid out in advance, each with a question to answer and what to
// show on the map. They only guide the writer: nothing of a template is part of the story, and none of its words reach
// readers. A draft remembers which guide a step has (`guide`, "template.step"), storage only, never the link.

export interface TemplateStep {
  name: string; // what the step is called until it has words
  ask: string; // the question its text answers
  map: string; // what to do on the map
  set?: { label: string; view: Record<string, string> }; // a button that sets it: address settings that change on an open map (LIVE in storycode.ts)
}
export interface Template { id: string; name: string; about: string; title: string; steps: TemplateStep[] }

const OUTLINES = { m: "none" };

export const TEMPLATES: Template[] = [
  { id: "fish", name: "A fish and its home", about: "Introduce one fish: where it lives and what its waters are like.", title: "For example: The fish that lives in puddles", steps: [
    { name: "Meet the fish", ask: "Which fish is this, and what is special about it? A photo helps.", map: "Search for your fish, then zoom until all its dots are in view." },
    { name: "Its river", ask: "Which river or lake is this, and what does the fish do there?", map: "Zoom in to one river where it lives. Press the basin to open its card." },
    { name: "Its climate", ask: "How warm or wet is it here, and what does that ask of the fish?", map: "Colour the basins by rainfall or temperature, and choose a month.", set: { label: "Colour by rainfall", view: { m: "month_precip", mo: "1" } } },
    { name: "Why it matters", ask: "What threatens it, who looks after it, or what do you hope readers remember?", map: "Zoom out again, or show the place you care about most.", set: { label: "Outlines only", view: OUTLINES } } ] },
  { id: "river", name: "My river", about: "Show the river near you and the fishes in it.", title: "For example: What swims behind our school", steps: [
    { name: "Where the river is", ask: "Where are we, and how do you know this river?", map: "Press Find a river and type its name or the nearest larger town, or zoom to where you live." },
    { name: "How rich it is", ask: "Does your river have many kinds of fish, or few, compared with its neighbours?", map: "Colour the basins by the number of fish species recorded.", set: { label: "Colour by all fishes", view: { m: "all_fishes" } } },
    { name: "One fish to know", ask: "Which fish of this river should readers meet, and how would they recognise it?", map: "Search for one fish that lives here, then zoom back to your river.", set: { label: "Outlines only", view: OUTLINES } },
    { name: "What has changed", ask: "What was different before: dams, new fishes, cleaner or dirtier water? How do you know?", map: "Zoom in to the place where the change happened." } ] },
  { id: "moved", name: "A fish out of place", about: "Follow a fish that people carried to new waters.", title: "For example: How the guppy went round the world", steps: [
    { name: "At home", ask: "Which fish is this, and where does it belong?", map: "Search for your fish, then zoom to the rivers it comes from. Not sure which? Its FishBase page, linked from its card, says where it is native." },
    { name: "Somewhere new", ask: "Where has it turned up, and how far from home is that?", map: "Move to a place far from its home where it lives now." },
    { name: "How it got there", ask: "Who brought it, when and why? Say so if nobody knows.", map: "Zoom in to where it was first found. Through time, above the map, colours the basins by their first record." },
    { name: "What it did", ask: "What happened to the fishes that were there before? What can readers do?", map: "Show how far it has spread from there." } ] },
  { id: "then", name: "Then and now", about: "Compare old records of a fish with recent ones.", title: "For example: The sturgeon's last rivers", steps: [
    { name: "The fish and its place", ask: "Which fish and which waters is this story about?", map: "Search for your fish, then zoom to the region." },
    { name: "Then", ask: "Where did people find it before 1970, and who was looking?", map: "Show the old records only.", set: { label: "Records up to 1970", view: { m: "none", y: "1800-1970" } } },
    { name: "Now", ask: "Where is it still recorded? A place without dots may only mean that nobody looked.", map: "Show the recent records only.", set: { label: "Records since 2000", view: { m: "none", y: "2000-NOW" } } },
    { name: "What happened between", ask: "What explains the difference: a dam, fishing, a new fish, or only more people looking?", map: "Zoom in to a place that changed.", set: { label: "All years", view: { m: "none", y: "" } } } ] },
  { id: "tank", name: "From my tank to the wild", about: "For aquarists: where your fish comes from, and what that says about keeping it.", title: "For example: Where my killifish really come from", steps: [
    { name: "The fish in the tank", ask: "What do you keep, and since when? What do you like about it?", map: "Search for your fish, then zoom until all its dots are in view." },
    { name: "Where it comes from", ask: "What kind of water is this: a stream, a swamp, a pool that dries out?", map: "Zoom in to the part of its range your fish come from, if you know it." },
    { name: "Its warm and cool months", ask: "How warm does it get there, and how cool? Do you copy that at home?", map: "Colour the basins by air temperature, and try different months.", set: { label: "Colour by temperature", view: { m: "month_air_temp", mo: "1" } } },
    { name: "What I learned", ask: "What would you tell someone who wants to keep this fish?", map: "Show the place you would most like to visit.", set: { label: "Outlines only", view: OUTLINES } } ] },
];

/** The template and step a guide names; null when there is none (any more). */
export function guideOf(key: unknown): (TemplateStep & { template: Template; at: number }) | null {
  const m = typeof key === "string" ? /^([a-z]{1,20})\.(\d)$/.exec(key) : null;
  const template = m && TEMPLATES.find((t) => t.id === m[1]);
  const step = template && template.steps[Number(m![2])];
  return step ? { ...step, template: template!, at: Number(m![2]) } : null;
}

/** The empty steps a template starts with. */
export function templateSteps(t: Template): { heading: string; text: string; view: string; guide: string }[] {
  return t.steps.map((_s, i) => ({ heading: "", text: "", view: "", guide: `${t.id}.${i}` }));
}

/** A view with some settings changed ("" takes one away); the place stays. */
export function withSettings(view: string, set: Record<string, string>, year: number): string {
  const p = view.split("&").filter((x) => !(x.split("=")[0] in set) && !(("m" in set) && /^(mo|ms|th|sm)=/.test(x)));
  for (const [k, v] of Object.entries(set)) if (v) p.push(`${k}=${v.replace("NOW", String(year))}`);
  return p.join("&");
}
