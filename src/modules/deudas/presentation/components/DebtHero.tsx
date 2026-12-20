import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { CurrencyCode } from '@/shared/domain';
import { SymbolOrder, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { amountDigits, currencySymbol } from '@/shared/presentation/utils/formatMoney';

import type { DebtDirection } from '../../domain';

type Props = {
  direction: DebtDirection;
  total: number;
  count: number;
  currency: CurrencyCode;
};

/**
 * One number, the size of the question.
 *
 * The screen used to open with both totals side by side at 12.5px, which is the
 * layout of a summary and not of an answer — you had to read two figures to find
 * out which one you had come for. The tab already says which side you are on, so
 * the total follows it and gets the whole line.
 *
 * The `$` stays small and light: it is punctuation, and at 43px it would compete
 * with the digits for the same glance.
 */
export function DebtHero({ direction, total, count, currency }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ paddingHorizontal: 26, paddingTop: 26 }}>
      <Text
        variant="micro"
        uppercase
        color={theme.colors.textTertiary}
        style={{ letterSpacing: 2.2, marginBottom: 9 }}
      >
        {t(`deudas.hero.${direction}`)}
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
        <SymbolOrder
          currency={currency}
          symbol={
            <Text
              color={theme.colors.textTertiary}
              style={{ fontSize: 19, fontWeight: '300' }}
            >
              {currencySymbol(currency)}
            </Text>
          }
        >
          <Text
            tabular
            style={{
              fontSize: 43,
              fontWeight: '500',
              letterSpacing: -2.1,
              // No lineHeight at all. The bundle says `line-height:.95`, which in
              // CSS only tightens the box and lets the glyphs spill out of it;
              // React Native clips to it instead. Even at exactly `fontSize` the
              // tops of the digits were still shaved — the font's box is taller
              // than its em. Left alone, the metrics fit by construction.
            }}
          >
            {amountDigits(total, currency)}
          </Text>
        </SymbolOrder>
      </View>

      <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5, marginTop: 10 }}>
        {t(`deudas.hero.foot.${direction}`, { count })}
      </Text>
    </View>
  );
}
