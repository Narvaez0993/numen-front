import { type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useMotionOn } from '../StoryContext';
import { ms } from './presets';

type LoopProps = {
  at?: number;
  /** Seconds for one full back-and-forth. */
  period?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/** A 0→1→0 clock that runs forever once `at` has passed — the boards' infinite
 *  `ease-in-out` loops. Stays at 0 when motion is off. */
function usePingPong(at: number, period: number) {
  const on = useMotionOn();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (!on) {
      phase.value = 0;
      return;
    }
    phase.value = withDelay(
      ms(at),
      withRepeat(
        withTiming(1, { duration: ms(period / 2), easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(phase);
  }, [on, at, period, phase]);
  return phase;
}

/**
 * A card that floats: a slow tilt on both axes and a lift of 8px, the boards'
 * `float`. It reads as the card being an object in front of the screen rather
 * than printed on it.
 */
export function Float3D({ at = 1.2, period = 7, style, children }: LoopProps) {
  const on = useMotionOn();
  const phase = usePingPong(at, period);
  // The tilt eases in instead of snapping to the loop's first pose; still, the
  // card lies flat.
  const amplitude = useSharedValue(0);
  useEffect(() => {
    amplitude.value = on ? withDelay(ms(at), withTiming(1, { duration: 900 })) : 0;
  }, [on, at, amplitude]);
  const animated = useAnimatedStyle(() => {
    const a = amplitude.value;
    const p = phase.value;
    return {
      transform: [
        { perspective: 900 },
        { rotateX: `${a * (5 - 9 * p)}deg` },
        { rotateY: `${a * (-7 + 14 * p)}deg` },
        { translateY: a * -8 * p },
      ],
    };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A glow that breathes in and out (`breathe`: scale 1 → 1.07). */
export function Breathe({ at = 0, period = 5, style, children }: LoopProps) {
  const phase = usePingPong(at, period);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + phase.value * 0.07 }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A row of dots marching left forever — the ants of «modo hormiga». */
export function March({
  distance,
  period = 1.6,
  style,
  children,
}: {
  distance: number;
  period?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const on = useMotionOn();
  const shift = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    shift.value = withRepeat(
      withTiming(1, { duration: ms(period), easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(shift);
  }, [on, period, shift]);
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: -distance * shift.value }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** One shake, for the thing that broke its limit (`shake`, once). `null`: none. */
export function Shake({
  at,
  style,
  children,
}: {
  at: number | null;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const on = useMotionOn();
  const x = useSharedValue(0);
  useEffect(() => {
    if (!on || at === null) return;
    const step = (to: number) => withTiming(to, { duration: 100 });
    x.value = withDelay(
      ms(at),
      withSequence(step(-5), step(5), step(-3), step(3), step(0)),
    );
    return () => cancelAnimation(x);
  }, [on, at, x]);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A ring that keeps rippling out of a point (`ping`): the line's last day. */
export function Ping({
  at,
  size,
  color,
  style,
}: {
  at: number;
  size: number;
  color: string;
  style?: StyleProp<ViewStyle>;
}) {
  const on = useMotionOn();
  const ripple = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    ripple.value = withDelay(
      ms(at),
      withRepeat(
        withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(ripple);
  }, [on, at, ripple]);
  const animated = useAnimatedStyle(() => ({
    opacity: ripple.value === 0 ? 0 : 0.8 * (1 - ripple.value),
    transform: [{ scale: 1 + 2.2 * ripple.value }],
  }));
  if (!on) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: color,
        },
        style,
        animated,
      ]}
    />
  );
}
