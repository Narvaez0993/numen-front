/**
 * The launch animation, as one clock.
 *
 * Every pose is a pure function of the milliseconds since it started, so the whole
 * sequence runs off a single shared value on the UI thread, never touches layout, and
 * can be tested without a phone. Distances are in the board's points (a 390-wide
 * screen); the component scales them to the device.
 *
 * The story: the astronaut rises asleep, the coin falls spinning into the slot on its
 * head, its eyes turn on, it smiles, and the name comes up.
 */

/** Everything has arrived (the name is fully in). */
export const SPLASH_ARRIVED_MS = 1300;
/** How long the finished picture stays before the app may come in. */
export const SPLASH_HOLD_MS = 400;
/** The splash leaving. */
export const SPLASH_EXIT_MS = 380;

/** Where things sit on the board, relative to the astronaut's top-left corner. */
export const BOARD = {
  width: 390,
  astronaut: {
    width: 300,
    height: 364,
    /** its visual middle, the point that sits at mid-screen */ middleY: 216,
  },
  /** The slot on its head: the coin is cut off below this line, so it goes in. */
  slotY: 95,
  coin: { size: 76, /** centre of the coin when its travel is 0 */ centerY: -146 },
  glow: { width: 220, height: 140, x: 55, y: 106 },
  name: { y: 392, size: 34 },
} as const;

type Stop = readonly [at: number, value: number];

export function clamp01(x: number): number {
  'worklet';
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** `cubic-bezier(.34,1.56,.64,1)`: arrives a little past its mark and settles. */
export function backOut(x: number): number {
  'worklet';
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const c1 = 1.70158;
  const p = x - 1;
  return 1 + (c1 + 1) * p * p * p + c1 * p * p;
}

/** `cubic-bezier(.22,1,.36,1)`: a soft deceleration. */
export function softOut(x: number): number {
  'worklet';
  const p = 1 - clamp01(x);
  return 1 - p * p * p * p * p;
}

/** Straight lines between stops, held flat before the first and after the last. */
export function track(t: number, stops: readonly Stop[]): number {
  'worklet';
  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!first || !last) return 0;
  if (t <= first[0]) return first[1];
  if (t >= last[0]) return last[1];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (a && b && t <= b[0]) {
      return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
    }
  }
  return last[1];
}

const COIN_Y: readonly Stop[] = [
  [260, -40],
  [345, -22],
  [430, 32],
  [515, 123],
  [600, 232],
  [660, 278],
];
/** Four half-turns on the way down: a flat coin read as a spinning one. */
const COIN_FLIP: readonly Stop[] = [
  [260, 1],
  [345, -1],
  [430, 1],
  [515, -1],
  [600, 1],
];
const GLOW_OPACITY: readonly Stop[] = [
  [650, 0],
  [730, 0.95],
  [1050, 0],
];

/** The background lights come up from the plain colour the native splash leaves. */
export function spaceOpacity(t: number): number {
  'worklet';
  return clamp01(t / 300);
}

/** The astronaut rises into place, and dips when the coin lands. */
export function astronautPose(t: number): {
  opacity: number;
  translateY: number;
  scale: number;
} {
  'worklet';
  const a = backOut(t / 380);
  let dip = 0;
  if (t > 630 && t <= 700) dip = 7 * softOut((t - 630) / 70);
  else if (t > 700 && t < 890) dip = 7 * (1 - backOut((t - 700) / 190));
  return { opacity: clamp01(a), translateY: 28 * (1 - a) + dip, scale: 0.92 + 0.08 * a };
}

/** The coin falls from above, turning, and goes into the slot. */
export function coinPose(t: number): {
  opacity: number;
  translateY: number;
  scaleX: number;
} {
  'worklet';
  const flip = track(t, COIN_FLIP);
  return {
    opacity: t < 220 || t > 660 ? 0 : clamp01((t - 220) / 40),
    translateY: track(t, COIN_Y),
    // Never exactly 0: a zero scale has no inverse and some Android views dislike it.
    scaleX: Math.abs(flip) < 0.04 ? (flip < 0 ? -0.04 : 0.04) : flip,
  };
}

/** Eyes on, the moment the coin is in. */
export function awakeOpacity(t: number): number {
  'worklet';
  return clamp01((t - 650) / 90);
}

/** Then the smile. */
export function happyOpacity(t: number): number {
  'worklet';
  return clamp01((t - 1080) / 70);
}

/** The flash of light around the face when it wakes. */
export function glowPose(t: number): { opacity: number; scale: number } {
  'worklet';
  const scale =
    t <= 730 ? 0.6 + 0.4 * softOut((t - 650) / 80) : 1 + 0.25 * clamp01((t - 730) / 320);
  return { opacity: track(t, GLOW_OPACITY), scale };
}

/** The name comes up last. */
export function namePose(t: number): { opacity: number; translateY: number } {
  'worklet';
  const p = softOut((t - 900) / 320);
  return { opacity: p, translateY: 12 * (1 - p) };
}
