import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

type Props = {
  /** Names of the accounts, for the line under the title: «Bancolombia y Nequi». */
  names?: readonly string[];
  netBalance: number;
  accountsCount: number;
  creditCardsCount: number;
  /** What people owe the user. Shown in the income colour because it is money
   *  coming back, not money held. */
  owedToMe: number;
  onPress: () => void;
};

/**
 * Everything the user holds, in one row: «En tus cuentas», which ones, and the total.
 * It shares a card with the caps row, so it carries no border of its own — the card
 * does, and a rule between the two rows.
 */
export function AccountsRow({
  names = [],
  netBalance,
  accountsCount,
  creditCardsCount,
  owedToMe,
  onPress,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  // «Bancolombia y Nequi», «A, B y C»; without names (still loading) the counts say it:
  // «1 cuenta», never «1 cuentas · 0 tarjeta».
  const joined =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')} ${t('home.accounts.and')} ${names[names.length - 1]}`
      : (names[0] ?? '');
  const spread = [
    accountsCount > 0 ? t('home.accounts.accountsCount', { count: accountsCount }) : null,
    creditCardsCount > 0
      ? t('home.accounts.cardsCount', { count: creditCardsCount })
      : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');
  const sub = joined || spread;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        height: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          backgroundColor: withAlpha(theme.palette.acc, 0.14),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="building-bank" size={16} stroke={1.9} color={theme.palette.acc2} />
      </View>

      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={{ fontSize: 15 }}>{t('home.accounts.label')}</Text>
        <Text
          numberOfLines={1}
          color={theme.colors.textSecondary}
          style={{ fontSize: 12.5 }}
        >
          {sub}
          {owedToMe > 0 ? (
            <Text color={theme.colors.accentMint} style={{ fontSize: 12.5 }}>
              {` · ${t('home.accounts.owedToMe', { amount: formatMoney(owedToMe) })}`}
            </Text>
          ) : null}
        </Text>
      </View>

      <Text tabular style={{ fontSize: 15, fontWeight: '500', letterSpacing: -0.3 }}>
        {formatMoney(netBalance)}
      </Text>
      <Icon
        name="chevron-right"
        size={13}
        stroke={2.2}
        color={theme.colors.textTertiary}
      />
    </Pressable>
  );
}
