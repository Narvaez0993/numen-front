import { useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { CapTone } from '../utils/caps';

import { toneColor } from './capTone';

type Props = {
  /** `spent / target`, uncapped; the bar stops at full. */
  used: number;
  /** Where today sits in the month, `0..1`: the tick on the bar. */
  pace: number;
  tone: CapTone;
  height?: number;
};

/**
 * What a cap has used, as a bar with a tick for today.
 *
 * Fill short of the tick: spending slower than the month. Past it: faster. The fill
 * grows in when it arrives; with reduce-motion on it simply is there.
 */
export function CapBar({ used, pace, tone, height = 6 }: Props) {
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion();
  const gradientId = `bar-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const fill = Math.min(Math.max(used, 0), 1);
  const width = useSharedValue(reduceMotion ? fill : 0);

  useEffect(() => {
    width.value = reduceMotion
      ? fill
      : withTiming(fill, { duration: 480, easing: Easing.out(Easing.cubic) });
  }, [fill, reduceMotion, width]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  const color = toneColor(theme, tone);
  const radius = height / 2;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fill * 100) }}
      style={{
        height,
        borderRadius: radius,
        backgroundColor: withAlpha(theme.colors.textPrimary, 0.1),
        // The tick pokes above and below the track.
        overflow: 'visible',
      }}
    >
      <Animated.View
        style={[{ height: '100%', borderRadius: radius, overflow: 'hidden' }, fillStyle]}
      >
        {tone === 'ok' ? (
          <Svg width="100%" height={height}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={theme.palette.acc} stopOpacity={0.55} />
                <Stop offset="1" stopColor={theme.palette.acc} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={height} fill={`url(#${gradientId})`} />
          </Svg>
        ) : (
          <View style={{ flex: 1, backgroundColor: color }} />
        )}
      </Animated.View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: `${Math.min(Math.max(pace, 0), 1) * 100}%`,
          top: -5,
          width: 1.5,
          height: height + 10,
          borderRadius: 1,
          backgroundColor: withAlpha(theme.colors.textPrimary, 0.55),
        }}
      />
    </View>
  );
}
