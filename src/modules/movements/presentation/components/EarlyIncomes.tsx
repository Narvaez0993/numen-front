import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { fromIsoDate, monthKey, monthName } from '@/shared/presentation/utils/dates';

import type { Movement } from '../../domain';
import type { MovementCatalogs } from '../hooks/useMovementCatalogs';

import { TxRow } from './TxRow';

type Props = {
  /** Any day of the month on screen. */
  month: string;
  /** Incomes dated in the month before, marked to count in this one. */
  items: readonly Movement[];
  catalogs: MovementCatalogs;
  onItemPress?: (movement: Movement) => void;
};

/**
 * «Llegó antes para diciembre»: the pay that landed on the 28th of November and
 * is December's money, at the top of December. Each one keeps its own date — the
 * card only says it already arrived. Nothing at all when there is none.
 */
export function EarlyIncomes({ month, items, catalogs, onItemPress }: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const language = i18n.language.startsWith('en') ? 'en' : 'es';

  if (items.length === 0) return null;

  return (
    <View
      style={{
        gap: 8,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: withAlpha(theme.palette.acc, 0.26),
        backgroundColor: withAlpha(theme.palette.acc, 0.1),
      }}
    >
      <Text
        uppercase
        color={theme.palette.acc}
        style={{ fontSize: 11.5, letterSpacing: 1.6 }}
      >
        {t('movements.countsIn.early', { month: monthName(month, language) })}
      </Text>
      <View>
        {items.map((movement, index) => {
          const category = movement.categoryId
            ? catalogs.categoryById[movement.categoryId]
            : undefined;
          const arrivedOn = t('movements.countsIn.arrivedOn', {
            day: fromIsoDate(movement.occurredOn).getDate(),
            month: monthName(movement.occurredOn, language),
          });
          return (
            <TxRow
              key={movement.id}
              movement={movement}
              category={category}
              // An income lands on its source: there is no destination to prefer.
              source={catalogs.sourceById[movement.source.id]}
              // The date first: it is what this card is about, so it must never be the
              // part a long category name truncates.
              subtitle={[
                arrivedOn,
                category?.name ?? t('movements.uncategorizedIncome'),
              ].join(' · ')}
              listMonth={monthKey(month)}
              last={index === items.length - 1}
              onPress={onItemPress ? () => onItemPress(movement) : undefined}
            />
          );
        })}
      </View>
    </View>
  );
}
