import { useEffect, useRef, useState } from 'react';
import type { StyleProp, TextStyle } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { useMotionOn, useStory } from '../StoryContext';
import { ms } from './presets';

type Props = {
  to: number;
  /** Where the count starts — 0, or the previous figure when one becomes another. */
  from?: number;
  at?: number;
  dur?: number;
  /** `money` is masked in privacy mode, like every amount; `int` is a count. */
  format?: 'money' | 'int';
  style?: StyleProp<TextStyle>;
  color?: string;
  /** A short tap on the phone when the number lands — for the story's key figure. */
  haptic?: boolean;
};

const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

/**
 * A number that counts up to itself. It is a JS count, not a UI-thread one: the
 * figure is formatted by the app's money formatter (separators, currency) and
 * masked by `Text` in privacy mode, and neither runs inside a worklet. One short
 * count per story is nothing for the JS thread.
 *
 * Still, it is simply the number.
 */
export function CountUp({
  to,
  from = 0,
  at = 0,
  dur = 1.4,
  format = 'money',
  style,
  color,
  haptic = false,
}: Props) {
  const on = useMotionOn();
  const story = useStory();
  const [value, setValue] = useState(on ? from : to);
  const hapticRef = useRef(story.haptic);
  hapticRef.current = story.haptic;

  useEffect(() => {
    if (!on) {
      setValue(to);
      return;
    }
    setValue(from);
    let frame: ReturnType<typeof requestAnimationFrame> | null = null;
    let startedAt: number | null = null;
    const step = (now: number) => {
      if (startedAt === null) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / ms(dur));
      setValue(from + (to - from) * easeOutCubic(progress));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else if (haptic) {
        hapticRef.current('tick');
      }
    };
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(step);
    }, ms(at));
    return () => {
      clearTimeout(timer);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [on, to, from, at, dur, haptic]);

  const rounded = Math.round(value);
  if (format === 'money') {
    return (
      <Text tabular color={color} style={style}>
        {formatMoney(rounded)}
      </Text>
    );
  }
  // A count is not money: tabular figures so it does not jitter, but not the
  // `tabular` prop — that one also hides the digits in privacy mode.
  return (
    <Text color={color} style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {String(rounded)}
    </Text>
  );
}
