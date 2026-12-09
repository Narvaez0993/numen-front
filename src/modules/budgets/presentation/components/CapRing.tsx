import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';

import type { CapTone } from '../utils/caps';

import { toneColor } from './capTone';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 34;
const RADIUS = 15.5;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type Props = {
  icon: string;
  /** `spent / target`, uncapped; the ring stops at one full turn. */
  used: number;
  /** Where today sits in the month, `0..1`: the white dot on the ring. */
  pace: number;
  tone: CapTone;
};

/**
 * What a cap has used, as a ring around the thing it watches.
 *
 * The arc is the money gone; the white dot is where the month is. An arc short of the
 * dot means ahead of the month's pace, past it means behind. The arc fills in on
 * arrival — and only fades in for people who asked the phone to reduce motion.
 */
export function CapRing({ icon, used, pace, tone }: Props) {
  const { theme } = useTheme();
  const reduceMotion = useReducedMotion();
  const fill = Math.min(Math.max(used, 0), 1);
  const progress = useSharedValue(reduceMotion ? fill : 0);

  useEffect(() => {
    progress.value = reduceMotion
      ? fill
      : withTiming(fill, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [fill, reduceMotion, progress]);

  const arc = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - progress.value),
  }));

  const color = toneColor(theme, tone);
  // The pace dot: angle from 12 o'clock, clockwise — the board's own placement.
  const angle = -Math.PI / 2 + Math.min(Math.max(pace, 0), 1) * 2 * Math.PI;
  const dotX = 18 + RADIUS * Math.cos(angle);
  const dotY = 18 + RADIUS * Math.sin(angle);

  return (
    <View style={{ width: SIZE, height: SIZE }}>
      <Svg
        width={SIZE}
        height={SIZE}
        viewBox="0 0 36 36"
        style={{ position: 'absolute' }}
      >
        <Circle
          cx={18}
          cy={18}
          r={RADIUS}
          fill="none"
          stroke={withAlpha(theme.colors.textPrimary, 0.1)}
          strokeWidth={3}
        />
        <AnimatedCircle
          cx={18}
          cy={18}
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          rotation={-90}
          origin="18, 18"
          animatedProps={arc}
        />
        <Circle
          cx={dotX}
          cy={dotY}
          r={1.6}
          fill={theme.colors.textPrimary}
          stroke={theme.colors.bgBase}
          strokeWidth={1}
        />
      </Svg>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon
          name={icon}
          size={14}
          stroke={1.9}
          color={tone === 'ok' ? theme.palette.acc2 : color}
        />
      </View>
    </View>
  );
}
