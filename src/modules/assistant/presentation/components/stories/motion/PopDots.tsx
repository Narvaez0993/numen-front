import { View } from 'react-native';

import { Enter } from './Enter';

type Props = {
  /** One colour per dot, in the order they pop. */
  colors: string[];
  size?: number;
  gap?: number;
  at?: number;
  /** Seconds between one dot and the next. */
  step?: number;
};

/**
 * One dot per thing counted, popping in one after another — the small purchases
 * piling up. Each dot is its own spring; fifty of them is well within what the
 * UI thread animates without noticing.
 */
export function PopDots({ colors, size = 22, gap = 8, at = 0, step = 0.045 }: Props) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}
    >
      {colors.map((color, k) => (
        <Enter key={k} kind="pop" at={at + k * step}>
          <View
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
            }}
          />
        </Enter>
      ))}
    </View>
  );
}
