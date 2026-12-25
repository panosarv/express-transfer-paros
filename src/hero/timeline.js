// The hero as one scroll from 0 to 1.
export const VAN_END = 0.4;
export const TIDES = [[0.47, 0.57], [0.64, 0.74], [0.79, 0.9]]; // harbour → Kolymbithres → Santa Maria → island
export const ROUTE = [0.86, 0.985];

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ramp = (v, a, b) => clamp((v - a) / (b - a));

/** Which two frames to show at time t (0 to 1), and how far between them we are. */
export function framesAt(times, t) {
  const x = clamp(t);
  let i = 0;
  while (i < times.length - 2 && times[i + 1] <= x) i++;
  return { a: i, b: i + 1, mix: ramp(x, times[i], times[i + 1]) };
}

/**
 * How far the hero may play. `states` lists the scenes after the van: 'waiting', 'ready' or 'failed'.
 * It stops before the first one still loading. A failed photo is skipped; without the island it ends on the photos.
 */
export function limitFor(states) {
  const last = TIDES.length - 1;
  const stop = states.findIndex((s, i) => s === 'waiting' || (s === 'failed' && i === last));
  return stop < 0 ? 1 : TIDES[stop][0];
}

/** Scene index (0 van, 1 and 2 photos, 3 island) and how far the tide has risen into the next one. */
export function sceneAt(p) {
  for (let i = 0; i < TIDES.length; i++) {
    if (p < TIDES[i][1]) return { scene: i, tide: ramp(p, ...TIDES[i]) };
  }
  return { scene: TIDES.length, tide: 0 };
}
