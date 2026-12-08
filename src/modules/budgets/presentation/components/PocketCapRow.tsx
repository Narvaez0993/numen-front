import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { CurrencyCode } from '@/shared/domain';
import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { capStatusLine, type CapStatus } from '../utils/caps';
import { toneColor } from './capTone';

type Props = {
  name: string;
  accountName: string | null;
  target: number;
  remaining: number;
  /** `spent / target`: what is left inside is `1 − used`. */
  used: number;
  status: CapStatus;
  pace: number;
  language: string;
  currency: CurrencyCode;
  onPress: () => void;
};

/**
 * A capped pocket. The row itself is the gauge: the tint fills with what is **left**
 * (not what is gone), and the little tick marks what should be left today — a fill
 * shorter than the tick means spending ahead of the month.
 */
export function PocketCapRow({
  name,
  accountName,
  target,
  remaining,
  used,
  status,
  pace,
  language,
  currency,
  onPress,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const left = Math.min(Math.max(1 - used, 0), 1);
  const line = capStatusLine(status, 'short', language);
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
        height: 60,
        paddingHorizontal: 14,
        borderRadius: theme.radius.panel,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.bgSurface,
        borderWidth: 1,
        borderColor: theme.colors.borderSubtle,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: `${left * 100}%`,
          backgroundColor: withAlpha(theme.palette.acc, 0.16),
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: `${(1 - pace) * 100}%`,
          bottom: 0,
          width: 1.5,
          height: 8,
          borderRadius: 1,
          backgroundColor: withAlpha(theme.colors.textPrimary, 0.55),
        }}
      />
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 10,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: withAlpha(theme.colors.bgBase, 0.35),
        }}
      >
        <Icon name="wallet" size={14} stroke={1.8} color={theme.palette.acc2} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={1} style={{ fontSize: 14.5 }}>
          {name}
        </Text>
        <Text
          numberOfLines={1}
          color={theme.colors.textSecondary}
          style={{ fontSize: 12 }}
        >
          {accountName ? `${accountName} · ` : ''}
          <Text color={statusColor} style={{ fontSize: 12 }}>
            {t(line.key, line.vars)}
          </Text>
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
