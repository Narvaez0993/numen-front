import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import type { SourceRef } from '@/modules/movements/domain';
import { BottomSheet, Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { Account, CreditCard } from '../../domain';

/** What the picker is set to: where the money leaves, and the pocket if there is one. */
export type FromValue = { source: SourceRef | null; pocketId: string | null };

type Props = {
  visible: boolean;
  accounts: readonly Account[];
  /** Only an expense can leave a card; an income never offers them. */
  cards?: readonly CreditCard[];
  value: FromValue;
  onChange: (next: FromValue) => void;
  onClose: () => void;
};

/**
 * «¿De dónde sale?»: each account with its pockets nested under it plus «Libre» — what is
 * in no pocket — and the cards in a section of their own.
 *
 * Choosing a pocket sends the account as the source AND the pocket's id: a pocket is never
 * a source by itself. Choosing «Libre» is the plain account, with no pocket, which is also
 * what every expense did before pockets existed.
 */
export function FromPickerSheet({
  visible,
  accounts,
  cards = [],
  value,
  onChange,
  onClose,
}: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const pick = (next: FromValue) => {
    onChange(next);
    onClose();
  };
  const dots = [
    theme.palette.acc,
    theme.colors.accentMint,
    theme.colors.accentAmber,
    theme.colors.accentPink,
    theme.colors.accentCoralSoft,
  ];

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeight="78%" showClose={false}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          paddingHorizontal: 24,
          paddingTop: 16,
          paddingBottom: 4,
        }}
      >
        <Text style={{ fontSize: 17, fontWeight: '500' }}>{t('pockets.from.title')}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text color={theme.colors.textTertiary} style={{ fontSize: 12.5 }}>
            {t('common.close')}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {accounts.map((account) => {
          const accountOn =
            value.source?.type === 'account' && value.source.id === account.id;
          return (
            <View key={account.id}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  paddingHorizontal: 8,
                  paddingTop: 16,
                  paddingBottom: 6,
                }}
              >
                <Text
                  uppercase
                  numberOfLines={1}
                  color={theme.colors.textTertiary}
                  style={{ fontSize: 10.5, letterSpacing: 2, flex: 1 }}
                >
                  {account.name}
                </Text>
                <Text
                  tabular
                  color={theme.colors.textTertiary}
                  style={{ fontSize: 11.5 }}
                >
                  {formatMoney(account.balance, account.currency)}
                </Text>
              </View>
              {account.pockets.map((pocket, index) => (
                <Row
                  key={pocket.id}
                  dot={dots[index % dots.length] ?? theme.palette.acc}
                  name={pocket.name}
                  sub={t('pockets.pocket')}
                  amount={formatMoney(pocket.balance, account.currency)}
                  on={accountOn && value.pocketId === pocket.id}
                  onPress={() =>
                    pick({
                      source: { type: 'account', id: account.id },
                      pocketId: pocket.id,
                    })
                  }
                />
              ))}
              <Row
                dot={withAlpha(theme.colors.textPrimary, 0.3)}
                name={t('pockets.free')}
                sub={
                  account.pockets.length > 0
                    ? t('pockets.from.withoutPocket')
                    : t('pockets.from.withoutPockets')
                }
                amount={formatMoney(account.free, account.currency)}
                on={accountOn && value.pocketId === null}
                onPress={() =>
                  pick({ source: { type: 'account', id: account.id }, pocketId: null })
                }
              />
            </View>
          );
        })}

        {cards.length > 0 ? (
          <View>
            <Text
              uppercase
              color={theme.colors.textTertiary}
              style={{
                fontSize: 10.5,
                letterSpacing: 2,
                paddingHorizontal: 8,
                paddingTop: 20,
                paddingBottom: 6,
              }}
            >
              {t('pockets.from.cards')}
            </Text>
            {cards.map((card) => (
              <Row
                key={card.id}
                icon="credit-card"
                name={card.name}
                sub={t('pockets.from.cardSub')}
                on={value.source?.type === 'credit_card' && value.source.id === card.id}
                onPress={() =>
                  pick({ source: { type: 'credit_card', id: card.id }, pocketId: null })
                }
              />
            ))}
          </View>
        ) : null}

        <View
          style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 8, paddingTop: 22 }}
        >
          <Icon name="info-circle" size={16} stroke={1.8} color={theme.palette.acc2} />
          <Text
            color={theme.colors.textSecondary}
            style={{ flex: 1, fontSize: 12.5, lineHeight: 18 }}
          >
            {t('pockets.from.info')}
          </Text>
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

function Row({
  dot,
  icon,
  name,
  sub,
  amount,
  on,
  onPress,
}: {
  dot?: string;
  icon?: string;
  name: string;
  sub: string;
  amount?: string;
  on: boolean;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 56,
        paddingHorizontal: 12,
        borderRadius: 16,
        backgroundColor: on
          ? withAlpha(theme.palette.acc, 0.16)
          : pressed
            ? withAlpha(theme.colors.textPrimary, 0.05)
            : 'transparent',
      })}
    >
      {icon ? (
        <Icon name={icon} size={16} stroke={1.8} color={theme.colors.textSecondary} />
      ) : (
        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: dot }} />
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: 15.5, fontWeight: '500' }}>
          {name}
        </Text>
        <Text
          numberOfLines={1}
          color={theme.colors.textTertiary}
          style={{ fontSize: 12.5, marginTop: 1 }}
        >
          {sub}
        </Text>
      </View>
      {amount ? (
        <Text tabular color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
          {amount}
        </Text>
      ) : null}
      <View style={{ width: 16 }}>
        {on ? (
          <Icon name="check" size={15} stroke={2.2} color={theme.palette.acc2} />
        ) : null}
      </View>
    </Pressable>
  );
}
