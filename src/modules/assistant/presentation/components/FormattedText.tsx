import { Fragment } from 'react';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { MONEY_SYMBOL_CLASS } from '@/shared/presentation/utils/formatMoney';

type Props = {
  text: string;
};

// «$» keeps the exact pattern it always had; any other symbol the formatter
// prints («€1.234,50») is read with both of its separators.
const OTHER_SYMBOL = MONEY_SYMBOL_CLASS.replace('$', '');
const MONEY = `\\$[\\d.]+|${OTHER_SYMBOL}\\d(?:[\\d.,]*\\d)?`;
/** Splits a sentence around its amounts and percents, keeping them. */
export const FIGURES = new RegExp(`(${MONEY}|\\d+%)`, 'g');
/** Whether a piece of that split is one of the figures. */
export const FIGURE = new RegExp(`^(?:${MONEY}|\\d+%)$`);

/**
 * Highlights any monetary amount (`$X.XXX.XXX`) or percentage inside a sentence
 * with tabular-nums + primary color + medium weight.
 */
export function FormattedText({ text }: Props) {
  const { theme } = useTheme();
  if (!text) return null;
  const parts = text.split(FIGURES);
  return (
    <Text
      variant="body"
      color={theme.colors.textPrimary}
      style={{ fontSize: 13, lineHeight: 19.5, letterSpacing: -0.065 }}
    >
      {parts.map((p, i) => {
        if (FIGURE.test(p)) {
          return (
            <Text
              key={i}
              variant="body"
              tabular
              style={{ fontWeight: '500', fontSize: 13 }}
            >
              {p}
            </Text>
          );
        }
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </Text>
  );
}
