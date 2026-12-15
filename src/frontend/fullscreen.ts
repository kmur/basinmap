// 2026-12-14: full screen that works on phones. MapLibre's own button puts only the map's box full screen, and where
// a browser cannot (Safari on iPhone has no full screen for web pages, only for video) it just stretches the map over
// the page, which in an embed looked like the buttons and legends had been hidden. Now:
//   - a browser that can goes full screen with the whole map page (map, legends, bar, details), in an embed and on
//     phones; on a computer the full site keeps full-screening the map alone, as before;
//   - in an embed where it cannot, the page holding the frame is asked to fill the screen with the frame
//     (basinmap:fullscreen; the Stories page does); with no answer, the map opens in a new tab;
//   - on the full site where it cannot, the map is stretched over the page, as before.
// Pure helpers; app.ts wires them to the page.

export type FullscreenPlan = "native-page" | "native-map" | "ask-host" | "new-tab" | "stretch";

export interface FullscreenEnv {
  canNative: boolean; // the Fullscreen API is there and allowed (document.fullscreenEnabled or its WebKit form)
  embed: boolean; // inside basinmap's embed (?embed=1)
  framed: boolean; // inside a frame on another page
  narrow: boolean; // a phone-sized screen (the details panel is a bottom sheet)
  hostAnswered: boolean; // the page holding the frame has answered a full-screen request before
}

/** How to go full screen here. */
export function fullscreenPlan(env: FullscreenEnv): FullscreenPlan {
  if (env.canNative) return env.embed || env.narrow ? "native-page" : "native-map";
  if (env.embed && env.framed) return "ask-host";
  if (env.embed) return "new-tab";
  return "stretch";
}

/** How long to wait for the holding page to answer before opening a new tab instead (ms). */
export const HOST_ANSWER_MS = 450;
