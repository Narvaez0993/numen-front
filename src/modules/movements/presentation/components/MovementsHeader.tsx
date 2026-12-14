import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { CurrencyCode } from '@/shared/domain';
import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

type Props = {
  monthLabel: string;
  /** What came in this month. Transfers are neither in nor out. */
  monthIn: number;
  /** What went out this month. */
  monthOut: number;
  currency: CurrencyCode;
};

/**
 * The month, and what it came to.
 *
 * The screen's name shrinks to a label and the MONTH becomes the title, because
 * that is what the user changes and what everything below belongs to — "Movimientos"
 * never varies and does not deserve the largest type on the page.
 *
 * Two numbers, not their difference: what a person asks of a month is how much
 * came in and how much went out. A net makes them do the sum backwards. They sit
 * small in the corner so the list keeps the screen; only what came in is tinted,
 * because spending is the ordinary case and should not look like an alarm.
 */
export function MovementsHeader({ monthLabel, monthIn, monthOut, currency }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          variant="micro"
          uppercase
          color={theme.colors.textTertiary}
          style={{ letterSpacing: 2.2, marginBottom: 7 }}
        >
          {t('movements.title')}
        </Text>
        <Text
          numberOfLines={1}
          style={{ fontSize: 29, fontWeight: '300', letterSpacing: -1 }}
        >
          {monthLabel}
        </Text>
      </View>

      <View style={{ gap: 5, paddingBottom: 3 }}>
        <Figure
          label={t('movements.in')}
          value={formatMoney(monthIn, currency)}
          color={theme.colors.accentMint}
        />
        <Figure
          label={t('movements.out')}
          value={formatMoney(monthOut, currency)}
          color={theme.colors.textPrimary}
        />
      </View>
    </View>
  );
}

function Figure({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  const { theme } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label} ${value}`}
      style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end' }}
    >
      <Text
        variant="micro"
        uppercase
        color={theme.colors.textTertiary}
        style={{ letterSpacing: 1.6, marginRight: 10 }}
      >
        {label}
      </Text>
      <Text
        tabular
        color={color}
        style={{ minWidth: 96, textAlign: 'right', fontSize: 15, fontWeight: '500' }}
      >
        {value}
      </Text>
    </View>
  );
}
