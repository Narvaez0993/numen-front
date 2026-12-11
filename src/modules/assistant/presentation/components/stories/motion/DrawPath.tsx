import { useEffect } from 'react';
import Animated, {
  type EasingFunctionFactory,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Path } from 'react-native-svg';

import { useMotionOn } from '../StoryContext';
import { EASE_DRAW, ms } from './presets';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  d: string;
  /** The path's length in the SVG's units — the dash that gets drawn. */
  length: number;
  at?: number;
  dur?: number;
  easing?: EasingFunctionFactory;
  stroke: string;
  strokeWidth?: number;
  strokeOpacity?: number;
};

/**
 * A line that draws itself: one dash as long as the path, slid from fully
 * offset to zero — the boards' `stroke-dashoffset` keyframe, through
 * `useAnimatedProps` the way `CapRing` fills its arc. Still, the whole line.
 */
export function DrawPath({
  d,
  length,
  at = 0,
  dur = 1.2,
  easing = EASE_DRAW,
  stroke,
  strokeWidth = 2,
  strokeOpacity,
}: Props) {
  const on = useMotionOn();
  const progress = useSharedValue(on ? 0 : 1);
  // One unit of slack so rounding never leaves a dot of gap at the end.
  const dash = length + 1;

  useEffect(() => {
    if (!on) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(ms(at), withTiming(1, { duration: ms(dur), easing }));
  }, [on, at, dur, easing, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: dash * (1 - progress.value),
  }));

  if (!on) {
    return (
      <Path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeOpacity={strokeOpacity}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }

  return (
    <AnimatedPath
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeOpacity={strokeOpacity}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[dash, dash]}
      animatedProps={animatedProps}
    />
  );
}
