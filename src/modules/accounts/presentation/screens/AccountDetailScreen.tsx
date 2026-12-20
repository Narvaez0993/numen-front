import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Aurora,
  Icon,
  RetryState,
  SymbolOrder,
  Text,
} from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import {
  amountDigits,
  currencySymbol,
  formatMoney,
} from '@/shared/presentation/utils/formatMoney';

import { CreatePocketSheet } from '../components/CreatePocketSheet';
import { MovePocketSheet } from '../components/MovePocketSheet';
import { useAccounts } from '../hooks/useAccounts';

type Props = { accountId: string };

/**
 * One account, split: the number the bank shows, a bar of how it is divided, and the
 * pockets plus «Libre» as rows. The pockets never change the number on top — the line
 * under it says so — they only say what each part of it is for.
 */
export function AccountDetailScreen({ accountId }: Props) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data, isLoading, isError, refetch } = useAccounts();
  const account = data?.accounts.find((candidate) => candidate.id === accountId);
  const [creating, setCreating] = useState(false);
  const [moving, setMoving] = useState<{ open: boolean; pocketId: string | null }>({
    open: false,
    pocketId: null,
  });

  const back = () => (router.canGoBack() ? router.back() : router.replace('/accounts'));

  if (isError) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bgBase }}>
        <RetryState
          titleKey="accounts.error.title"
          retryKey="accounts.error.retry"
          onRetry={() => void refetch()}
        />
      </SafeAreaView>
    );
  }
  if (isLoading || !data) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: theme.colors.bgBase,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={theme.palette.acc} />
      </SafeAreaView>
    );
  }

  const header = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      onPress={back}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.bgFloat,
        borderWidth: 1,
        borderColor: theme.colors.borderSubtle,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name="arrow-left" size={16} stroke={2} color={theme.colors.textSecondary} />
    </Pressable>
  );

  if (!account) {
    return (
      <Aurora>
        <View style={{ flex: 1, paddingTop: insets.top + 16, paddingHorizontal: 20 }}>
          {header}
          <Text
            color={theme.colors.textSecondary}
            style={{ marginTop: 40, textAlign: 'center', fontSize: 14 }}
          >
            {t('pockets.notFound')}
          </Text>
        </View>
      </Aurora>
    );
  }

  const { currency, balance, free, pockets } = account;
  const palette = [
    theme.palette.acc,
    theme.colors.accentMint,
    theme.colors.accentAmber,
    theme.colors.accentPink,
    theme.colors.accentCoralSoft,
  ];
  const parts = pockets.map((pocket, index) => ({
    id: pocket.id,
    color: palette[index % palette.length] ?? theme.palette.acc,
    value: Math.max(0, pocket.balance),
  }));
  const totalParts = Math.max(
    parts.reduce((sum, part) => sum + part.value, 0) + Math.max(0, free),
    1,
  );

  return (
    <Aurora>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingHorizontal: 20 }}>{header}</View>

        <View style={{ paddingHorizontal: 26, paddingTop: 22 }}>
          <Text
            uppercase
            color={theme.colors.textTertiary}
            style={{ fontSize: 10.5, letterSpacing: 2.4 }}
          >
            {t('pockets.account')}
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontSize: 30, fontWeight: '500', letterSpacing: -1, marginTop: 6 }}
          >
            {account.name}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              gap: 3,
              marginTop: 18,
            }}
          >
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
                style={{ fontSize: 41, fontWeight: '500', letterSpacing: -2 }}
              >
                {amountDigits(balance, currency)}
              </Text>
            </SymbolOrder>
          </View>
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 13.5, marginTop: 8 }}
          >
            {t('pockets.sameAsBank')}
          </Text>

          <View
            accessibilityRole="image"
            style={{
              flexDirection: 'row',
              gap: 3,
              height: 10,
              marginTop: 22,
              borderRadius: 5,
              overflow: 'hidden',
              backgroundColor: withAlpha(theme.colors.textPrimary, 0.1),
            }}
          >
            {parts.map((part) => (
              <View
                key={part.id}
                style={{
                  flex: part.value / totalParts,
                  backgroundColor: part.color,
                  borderRadius: 5,
                }}
              />
            ))}
            <View style={{ flex: Math.max(0, free) / totalParts }} />
          </View>

          <Text
            uppercase
            color={theme.colors.textTertiary}
            style={{
              fontSize: 10.5,
              letterSpacing: 2.4,
              marginTop: 28,
              marginBottom: 10,
            }}
          >
            {t('pockets.split')}
          </Text>
          <View
            style={{
              borderRadius: 24,
              borderWidth: 1,
              borderColor: theme.colors.borderSubtle,
              backgroundColor: theme.colors.bgElevated,
              paddingHorizontal: 18,
            }}
          >
            {pockets.map((pocket, index) => (
              <PartRow
                key={pocket.id}
                color={parts[index]?.color ?? theme.palette.acc}
                name={pocket.name}
                sub={t('pockets.pocketGave', {
                  amount: formatMoney(pocket.allocated, currency),
                })}
                amount={formatMoney(pocket.balance, currency)}
                negative={pocket.balance < 0}
                onPress={() => setMoving({ open: true, pocketId: pocket.id })}
              />
            ))}
            <PartRow
              color={withAlpha(theme.colors.textPrimary, 0.3)}
              name={t('pockets.free')}
              sub={t('pockets.freeSub')}
              amount={formatMoney(free, currency)}
              last
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setCreating(true)}
              style={({ pressed }) => ({
                flex: 1.2,
                height: 52,
                borderRadius: 26,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: theme.colors.textPrimary,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Icon name="plus" size={16} stroke={2.2} color={theme.colors.bgBase} />
              <Text
                color={theme.colors.bgBase}
                style={{ fontSize: 15, fontWeight: '600' }}
              >
                {t('pockets.create')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setMoving({ open: true, pocketId: null })}
              style={({ pressed }) => ({
                flex: 1,
                height: 52,
                borderRadius: 26,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.bgElevated,
                borderWidth: 1,
                borderColor: theme.colors.borderSubtle,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Text style={{ fontSize: 15, fontWeight: '600' }}>{t('pockets.move')}</Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/source/${account.id}`)}
            style={({ pressed }) => ({
              marginTop: 18,
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 6,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text color={theme.colors.textSecondary} style={{ fontSize: 14 }}>
              {t('pockets.seeMovements')}
            </Text>
            <Icon
              name="chevron-right"
              size={15}
              stroke={2}
              color={theme.colors.textTertiary}
            />
          </Pressable>
        </View>
      </ScrollView>

      <CreatePocketSheet
        visible={creating}
        accountId={account.id}
        accountName={account.name}
        accountIcon={account.icon}
        free={Math.max(0, free)}
        currency={currency}
        onClose={() => setCreating(false)}
      />
      <MovePocketSheet
        visible={moving.open}
        pockets={pockets}
        initialId={moving.pocketId}
        free={Math.max(0, free)}
        currency={currency}
        onClose={() => setMoving((state) => ({ ...state, open: false }))}
      />
    </Aurora>
  );
}

function PartRow({
  color,
  name,
  sub,
  amount,
  negative = false,
  last = false,
  onPress,
}: {
  color: string;
  name: string;
  sub: string;
  amount: string;
  negative?: boolean;
  last?: boolean;
  onPress?: () => void;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 66,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: theme.colors.borderSubtle,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>
          {name}
        </Text>
        <Text
          numberOfLines={1}
          tabular
          color={theme.colors.textTertiary}
          style={{ fontSize: 12.5, marginTop: 2 }}
        >
          {sub}
        </Text>
      </View>
      <Text
        tabular
        color={negative ? theme.colors.accentCoral : theme.colors.textPrimary}
        style={{ fontSize: 16, fontWeight: '500' }}
      >
        {amount}
      </Text>
    </Pressable>
  );
}
