import { type ReactNode, useEffect, useId, useState } from 'react';
import {
  type LayoutChangeEvent,
  StyleSheet,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useMotionOn } from '../StoryContext';
import { EASE_SOFT, GROW, ms } from './presets';

type Props = {
  /** How much of its track the bar fills, 0..1. */
  fraction: number;
  /** `x` grows from the left, `y` from the bottom. */
  axis?: 'x' | 'y';
  at?: number;
  /** Seconds — set it for a soft timed growth instead of the spring. */
  dur?: number;
  color?: string;
  /** Two stops instead of a flat colour (left→right on `x`, top→bottom on `y`). */
  gradient?: [string, string];
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * A bar that grows into its track on a spring, the boards' `growX` / `growY`.
 *
 * It animates the bar's length rather than scaling it: a scaled bar squashes its
 * rounded ends while it grows, and at 6–10px tall that is the most visible part.
 * The track is the parent — any view with a size; the bar sits inside it.
 *
 * A gradient is painted once at the bar's final size, in points, and the growing bar
 * uncovers it. An SVG sized by percentage inside the animated view is not redrawn
 * when Reanimated changes that view's length, so it stayed at its first sliver.
 */
export function GrowBar({
  fraction,
  axis = 'x',
  at = 0,
  dur,
  color,
  gradient,
  radius = 0,
  style,
  children,
}: Props) {
  const on = useMotionOn();
  const target = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
  const progress = useSharedValue(on ? 0 : target);
  const gradientId = `grow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [track, setTrack] = useState<{ width: number; height: number } | null>(null);
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setTrack((prev) =>
      prev && prev.width === width && prev.height === height ? prev : { width, height },
    );
  };

  useEffect(() => {
    if (!on) {
      progress.value = target;
      return;
    }
    progress.value = withDelay(
      ms(at),
      dur !== undefined
        ? withTiming(target, { duration: ms(dur), easing: EASE_SOFT })
        : withSpring(target, GROW),
    );
  }, [on, target, at, dur, progress]);

  const animated = useAnimatedStyle(() => {
    const length = `${Math.max(0, progress.value) * 100}%` as const;
    return axis === 'x' ? { width: length } : { height: length };
  });

  return (
    <>
      {gradient ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={measure} />
      ) : null}
      <Animated.View
        style={[
          axis === 'x'
            ? { position: 'absolute', left: 0, top: 0, bottom: 0 }
            : { position: 'absolute', left: 0, right: 0, bottom: 0 },
          {
            borderRadius: radius,
            overflow: 'hidden',
            // Under the painted gradient: the far end's colour shows only while the
            // spring overshoots past the final length.
            backgroundColor: gradient
              ? axis === 'x'
                ? gradient[1]
                : gradient[0]
              : color,
          },
          style,
          animated,
        ]}
      >
        {gradient && track ? (
          <Svg
            pointerEvents="none"
            width={Math.ceil(axis === 'x' ? track.width * target : track.width + 1)}
            height={Math.ceil(axis === 'y' ? track.height * target : track.height + 1)}
            style={
              axis === 'x'
                ? { position: 'absolute', left: 0, top: 0 }
                : { position: 'absolute', left: 0, bottom: 0 }
            }
          >
            <Defs>
              <LinearGradient
                id={gradientId}
                x1="0"
                y1="0"
                x2={axis === 'x' ? '1' : '0'}
                y2={axis === 'x' ? '0' : '1'}
              >
                <Stop offset="0" stopColor={gradient[0]} />
                <Stop offset="1" stopColor={gradient[1]} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
          </Svg>
        ) : null}
        {children}
      </Animated.View>
    </>
  );
}
