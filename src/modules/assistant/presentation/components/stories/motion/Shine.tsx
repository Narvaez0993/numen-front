import { useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useMotionOn } from '../StoryContext';
import { ms } from './presets';

type Props = {
  at?: number;
  /** One sweep plus its rest, in seconds. */
  period?: number;
  /** The band's brightest point, 0..1 of white. */
  strength?: number;
  /** White, on the violet cards it crosses. */
  color: string;
};

/**
 * The light that crosses a card now and then — the boards' `shine`: it waits,
 * sweeps across in the middle 40 % of its period, waits again. Laid over the
 * card (which clips it); never drawn when motion is off, since a still band of
 * light is just a stain.
 */
export function Shine({ at = 2, period = 3.6, strength = 0.2, color }: Props) {
  const on = useMotionOn();
  const [width, setWidth] = useState(0);
  const sweep = useSharedValue(0);
  const gradientId = `shine-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  useEffect(() => {
    if (!on || width === 0) return;
    const rest = ms(period * 0.3);
    sweep.value = 0;
    sweep.value = withDelay(
      ms(at),
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withDelay(
            rest,
            withTiming(1, {
              duration: ms(period * 0.4),
              easing: Easing.inOut(Easing.ease),
            }),
          ),
          withTiming(1, { duration: rest }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(sweep);
  }, [on, width, at, period, sweep]);

  const band = width * 0.45;
  const animated = useAnimatedStyle(() => ({
    transform: [
      { translateX: -1.4 * band + sweep.value * 4 * band },
      { skewX: '-18deg' },
    ],
  }));

  if (!on) return null;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 ? (
        <Animated.View
          style={[
            { position: 'absolute', top: '-20%', bottom: '-20%', left: 0, width: band },
            animated,
          ]}
        >
          <Svg style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={color} stopOpacity={0} />
                <Stop offset="0.5" stopColor={color} stopOpacity={strength} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}
