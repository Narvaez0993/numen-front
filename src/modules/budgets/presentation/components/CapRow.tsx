import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { CurrencyCode } from '@/shared/domain';
import { Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { capStatusLine, type CapStatus } from '../utils/caps';

import { CapRing } from './CapRing';
import { toneColor } from './capTone';

type Props = {
  name: string;
  icon: string;
  target: number;
  remaining: number;
  used: number;
  status: CapStatus;
  pace: number;
  language: string;
  currency: CurrencyCode;
  last?: boolean;
  onPress: () => void;
};

/**
 * One cap, dense: a 52px row inside a shared card. The ring says how much is used, the
 * line under the name says how it is going, the right column says what is left — and the
 * only colour on the row is the one that means something is wrong.
 */
export function CapRow({
  name,
  icon,
  target,
  remaining,
  used,
  status,
  pace,
  language,
  currency,
  last = false,
  onPress,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const line = capStatusLine(status, 'long', language);
  const statusColor =
    status.tone === 'over'
      ? theme.colors.accentCoral
      : status.tone === 'fast'
        ? toneColor(theme, 'fast')
        : theme.colors.textSecondary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${t(line.key, line.vars)}`}
      onPress={onPress}
      style={({ pressed }) => ({
        height: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: withAlpha(theme.colors.textPrimary, 0.07),
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <CapRing icon={icon} used={used} pace={pace} tone={status.tone} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={1} style={{ fontSize: 14.5 }}>
          {name}
        </Text>
        <Text numberOfLines={1} color={statusColor} style={{ fontSize: 12 }}>
          {t(line.key, line.vars)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 3 }}>
        <Text
          tabular
          color={status.tone === 'over' ? theme.colors.accentCoral : undefined}
          style={{ fontSize: 14, fontWeight: '500' }}
        >
          {formatMoney(remaining, currency)}
        </Text>
        <Text tabular color={theme.colors.textTertiary} style={{ fontSize: 11.5 }}>
          {t('topes.of', { amount: formatMoney(target, currency) })}
        </Text>
      </View>
    </Pressable>
  );
}
