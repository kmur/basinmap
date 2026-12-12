// 2026-12-11: colour scales whose first step is near-white made basins with low values look unshaded
// (dry basins such as La Plata or central Chile under "Precipitation, annual", user report). Light first
// steps of a sequential scale are blended at least 60% of the way towards its first clearly visible step,
// so every basin with a value shows a tint. Scales that already start dark (diverging ones) are left alone.

/** The lightest step is tinted until it is at most this light (#c6dbef, the light blue of Blues, is about 0.69). */
export const VISIBLE_LUMINANCE = 0.72;

/** Relative luminance (WCAG) of "#rrggbb"; -1 when the text is not such a colour. */
export function luminance(hex: string): number {
  if (typeof hex !== "string" || hex.length !== 7 || hex.charAt(0) !== "#") return -1;
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  if (ch.some((c) => Number.isNaN(c))) return -1;
  const lin = ch.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

export function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

/** The same colours with the pale leading steps tinted 60% of the way towards the first clearly coloured step
 * (the same blend for each, so their order is kept). */
export function liftPale(colors: string[]): string[] {
  if (!Array.isArray(colors) || colors.length < 2) return colors;
  if (luminance(colors[0]) <= VISIBLE_LUMINANCE) return colors;
  let n = 0;  // leading light steps; the first step dark enough to see is the tint
  while (n < colors.length && luminance(colors[n]) > VISIBLE_LUMINANCE) n++;
  if (n === colors.length) return colors;
  const target = colors[n];
  // Blend at least 60% of the way, more if needed, until the lightest step is clearly visible.
  let t = 0.6;
  while (t < 0.9 && luminance(mix(colors[0], target, t)) > VISIBLE_LUMINANCE) t += 0.05;
  return colors.map((c, i) => (i < n ? mix(c, target, t) : c));
}
