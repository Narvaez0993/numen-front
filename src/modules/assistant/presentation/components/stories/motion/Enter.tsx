import { type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useMotionOn } from '../StoryContext';
import { EASE_SOFT, ms, POP, RISE } from './presets';

/**
 * How a piece arrives — the boards' keyframes, one per kind:
 *
 * - `blur`  — the boards' `blurIn`. React Native cannot blur a view's content, so
 *   it is the rest of that keyframe: fade, a 10px lift and a settle from 0.97.
 * - `rise`  — 30px up on a spring (cards, rows).
 * - `pop`   — from a fifth of its size on a loose spring (dots, chips, stamps).
 * - `slide` — 22px in from the left (list rows).
 * - `fade`  — opacity alone (captions, legends).
 * - `drop`  — 26px down from above and a settle (the average marker).
 * - `flip`  — a card turning toward you around its vertical axis.
 * - `tick`  — a stamp that overshoots and settles (the caps' score).
 */
export type EnterKind =
  | 'blur'
  | 'rise'
  | 'pop'
  | 'slide'
  | 'fade'
  | 'drop'
  | 'flip'
  | 'tick';

const SPRUNG: ReadonlySet<EnterKind> = new Set(['rise', 'pop', 'drop', 'flip', 'tick']);

const DEFAULT_SECONDS: Record<EnterKind, number> = {
  blur: 0.7,
  rise: 0.8,
  pop: 0.5,
  slide: 0.6,
  fade: 0.6,
  drop: 0.5,
  flip: 1,
  tick: 0.5,
};

type Props = {
  kind?: EnterKind;
  /** Seconds after the story appeared, like the boards' `animation-delay`. */
  at?: number;
  /** Seconds — only the timed kinds use it; the sprung ones settle on their own. */
  dur?: number;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  children?: ReactNode;
};

export function Enter({
  kind = 'blur',
  at = 0,
  dur,
  style,
  pointerEvents,
  children,
}: Props) {
  const on = useMotionOn();
  const progress = useSharedValue(on ? 0 : 1);

  useEffect(() => {
    if (!on) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      ms(at),
      SPRUNG.has(kind)
        ? withSpring(1, kind === 'pop' || kind === 'tick' ? POP : RISE)
        : withTiming(1, {
            duration: ms(dur ?? DEFAULT_SECONDS[kind]),
            easing: EASE_SOFT,
          }),
    );
  }, [on, at, dur, kind, progress]);

  const animated = useAnimatedStyle(() => {
    const p = progress.value;
    // A spring overshoots past 1: opacity must not, and it arrives early so the
    // piece is visible while it is still settling.
    const opacity = interpolate(p, [0, 0.55], [0, 1], Extrapolation.CLAMP);
    switch (kind) {
      case 'rise':
        return { opacity, transform: [{ translateY: (1 - p) * 30 }] };
      case 'pop':
        return { opacity, transform: [{ scale: 0.2 + 0.8 * p }] };
      case 'tick':
        return { opacity, transform: [{ scale: 0.4 + 0.6 * p }] };
      case 'slide':
        return { opacity: p, transform: [{ translateX: (1 - p) * -22 }] };
      case 'fade':
        return { opacity: p };
      case 'drop':
        return {
          opacity,
          transform: [{ translateY: (1 - p) * -26 }, { scale: 0.9 + 0.1 * p }],
        };
      case 'flip':
        return {
          opacity,
          transform: [
            { perspective: 900 },
            { rotateY: `${(1 - p) * 78}deg` },
            { scale: 0.92 + 0.08 * p },
          ],
        };
      case 'blur':
      default:
        return {
          opacity: p,
          transform: [{ translateY: (1 - p) * 10 }, { scale: 0.97 + 0.03 * p }],
        };
    }
  });

  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, animated]}>
      {children}
    </Animated.View>
  );
}

/** The mode card's entrance, named for what it does. */
export function FlipIn(props: Omit<Props, 'kind'>) {
  return <Enter {...props} kind="flip" />;
}
