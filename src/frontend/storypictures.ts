// 2026-12-25: the satellite pictures a story's step can lay on their place on the map (storydata.ts ScriptStep.picture),
// by name: a day at the killifish pool (storypool.ts) or a dam and a year (storydams.ts). Pure data.
import { POOL_CORNERS, POOL_FRAMES, poolImage } from "./storypool.ts";
import { LAGOON_CORNERS, LAGOON_FRAMES, lagoonImage } from "./storylagoon.ts";
import { SEA_CORNERS, SEA_FRAMES, seaImage } from "./storysea.ts";
import { DAMS, damImage } from "./storydams.ts";

export interface StoryPicture { url: string; corners: [number, number][]; note?: string }

export const STORY_PICTURES: Record<string, StoryPicture> = {};
for (const f of POOL_FRAMES) {
  STORY_PICTURES[f.day] = { url: poolImage(f.day), corners: POOL_CORNERS,
    note: "No GBIF record at this spot. The fish was collected here in a published survey (Reichard 2018)." }; // the key's words, in place of "No records of these on screen"
}
for (const d of DAMS) for (const y of [2009, 2018] as const) STORY_PICTURES[`${d.id}-${y}`] = { url: damImage(d.id, y), corners: d.corners };
for (const f of SEA_FRAMES) STORY_PICTURES[`sea-${f.day.slice(0, 4)}`] = { url: seaImage(f.day), corners: SEA_CORNERS };
for (const f of LAGOON_FRAMES) STORY_PICTURES[`lagoon-${f.day}`] = { url: lagoonImage(f.day), corners: LAGOON_CORNERS };
