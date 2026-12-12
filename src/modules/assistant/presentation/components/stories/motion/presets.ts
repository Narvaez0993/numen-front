import { Easing } from 'react-native-reanimated';

/**
 * The stories' motion vocabulary, translated from the boards' CSS.
 *
 * The boards ease everything with two curves: `cubic-bezier(.34,1.56,.64,1)`, a
 * spring that overshoots ~10 % and settles, and `cubic-bezier(.2,.8,.2,1)`, a
 * soft deceleration. The springs below are real springs tuned to those shapes —
 * `RISE` is the capture button's own (CaptureFab), `GROW` the tab bar's press
 * (GlassTabBar), `POP` a looser one for things that arrive small.
 */
export const RISE = { damping: 16, stiffness: 260, mass: 0.6 };
export const GROW = { damping: 17, stiffness: 190, mass: 0.7 };
export const POP = { damping: 11, stiffness: 200, mass: 0.6 };

export const EASE_SOFT = Easing.bezier(0.2, 0.8, 0.2, 1);
/** The line drawing itself: slow in, slow out, like a pen. */
export const EASE_DRAW = Easing.bezier(0.45, 0, 0.2, 1);
export const EASE_DRAW_NOW = Easing.bezier(0.2, 0, 0.2, 1);

/** The boards speak seconds; Reanimated speaks milliseconds. */
export function ms(seconds: number): number {
  return Math.max(0, Math.round(seconds * 1000));
}
