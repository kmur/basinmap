// 2026-12-25: the northern Aral Sea from space on 11 summer days, 1973 to 2021 (Landsat, 104 km across): a second picture strip for
// the top of the Stories page (storyfilm.ts), ready in case the killifish pool cannot stay; /stories?lead=cons-aral shows it. The
// pictures are files of the site (stories-media/aral/). Water was measured in each picture (green against infrared) north and south
// of the Kokaral peninsula. Landsat pictures are in the public domain. The 1973 picture has no blue band: its colours are near ones.
// Dam, salt, fishes and catches: National Geographic 2018 (nationalgeographic.com/science/article/north-aral-sea-restoration-fish-kazakhstan).
// Pure data and functions.

/** The picture's corners on the map: top left, top right, bottom right, bottom left (longitude, latitude). */
export const SEA_CORNERS: [number, number][] = [[59.646594, 46.62026], [61.003877, 46.652015], [61.037463, 45.716569], [59.702936, 45.685828]];
export const SEA_CREDIT = "Landsat pictures courtesy of the U.S. Geological Survey";

/** north and south: square kilometres of water in the picture on either side of the peninsula. */
export interface SeaFrame { day: string; title: string; text: string; north: number; south: number }

export const SEA_FRAMES: SeaFrame[] = [
  { day: "19730809", north: 3270, south: 5250, title: "One sea", text: "The Aral Sea, once the fourth largest lake on Earth. Two rivers feed it. Since the 1960s their water has been going to fields of cotton, and the sea has begun to fall." },
  { day: "19870819", north: 2270, south: 4300, title: "The sea breaks in two", text: "The passage on the right is closing. In 1957 fishing boats landed 48,000 metric tons here. This year they land nothing." },
  { day: "19920816", north: 2280, south: 3490, title: "Islands rise", text: "The sea has parted into a northern and a southern one. In the south the bottom begins to show." },
  { day: "19980716", north: 2350, south: 2290, title: "A shore on the run", text: "Half of the southern water in this picture has gone since 1987. What is left grows saltier. Of all the fishes only the flounder can still stand it." },
  { day: "20000721", north: 2220, south: 2190, title: "Salt and dust", text: "The white is salt on the old sea floor. Dams of sand between the two seas have been tried, and washed away." },
  { day: "20020711", north: 2240, south: 1990, title: "One of them could be saved", text: "Only the northern sea still has a river, the Syr Darya. But its water runs out to the south, and is lost there." },
  { day: "20070826", north: 2350, south: 410, title: "The dam", text: "Look at the straight edge on the right. In 2005 a dam closed the gap. Within seven months the northern sea rose by more than three meters." },
  { day: "20100802", north: 2380, south: 1270, title: "Water to spare", text: "In a wet year the north sends its extra water over the dam. It spreads thinly over the salt, and most of it dries up." },
  { day: "20140813", north: 2360, south: 370, title: "The fishes come back", text: "The north has lost most of its salt: from 30 grams in a liter to 8. Some twenty freshwater fishes have come back down the river." },
  { day: "20200728", north: 2330, south: 490, title: "And the boats", text: "With the fishes came the fishing: 7,106 metric tons were landed in 2016." },
  { day: "20210816", north: 2300, south: 250, title: "Two endings", text: "In the north, a living sea. In the south, a desert that was sea in 1973. The difference is one river, and a dam 13 km long." },
];

export function seaImage(day: string): string {
  return `/stories-media/aral/${SEA_FRAMES.some((f) => f.day === day) ? day : SEA_FRAMES[0].day}.jpg`;
}
