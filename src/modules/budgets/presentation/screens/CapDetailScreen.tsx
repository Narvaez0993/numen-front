import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { useMovements } from '@/modules/movements/presentation/hooks/useMovements';
import { useMovementCatalogs } from '@/modules/movements/presentation/hooks/useMovementCatalogs';
import { currencyOr } from '@/shared/domain';
import {
  Aurora,
  Icon,
  RetryState,
  SymbolOrder,
  Text,
} from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import {
  monthName,
  monthRange,
  shortDate,
  toIsoDate,
} from '@/shared/presentation/utils/dates';
import {
  amountDigits,
  currencySymbol,
  formatMoney,
} from '@/shared/presentation/utils/formatMoney';

import { CapBar } from '../components/CapBar';
import { EditCapSheet } from '../components/EditCapSheet';
import { useDeleteBudget, useUpdateBudget } from '../hooks/useBudgetMutations';
import { useBudgets } from '../hooks/useBudgets';
import { useCapRows } from '../hooks/useCapRows';
import { monthEndOf, monthPace, runsOutLabel, runsOutTile } from '../utils/caps';
import { toneColor } from '../components/capTone';

/** How many of the month's expenses show before «Ver todos». */
const PREVIEW = 5;

type Props = { capId: string };

/**
 * One cap, the way the board draws it: what is left at the size of a headline, a bar
 * with today's tick, two tiles that answer «when does it run out» and «how much a day
 * so it lasts», and the expenses that counted — all of it from the one snapshot, so the
 * numbers here are the list's numbers.
 */
export function CapDetailScreen({ capId }: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const today = useMemo(() => toIsoDate(new Date()), []);
  const { data, isLoading, isError, refetch } = useBudgets(today);
  const rows = useCapRows(data);
  const row = rows.find((candidate) => candidate.id === capId);
  const accounts = useAccounts();
  const catalogs = useMovementCatalogs();

  const range = useMemo(() => monthRange(today), [today]);
  const movements = useMovements({
    ...range,
    type: 'expense',
    // The filter that matches what the cap measures: the same three scopes the server
    // sums for it.
    ...(row?.kind === 'category' ? { categoryId: row.refId } : {}),
    ...(row?.kind === 'pocket' ? { pocketId: row.refId } : {}),
    ...(row?.kind === 'account' ? { sourceId: row.refId } : {}),
  });

  const updateBudget = useUpdateBudget(today);
  const deleteBudget = useDeleteBudget();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const homeCurrency = useCurrencyStore((s) => s.currency);

  const back = () =>
    router.canGoBack() ? router.back() : router.replace('/(tabs)/budgets');

  if (isError) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bgBase }}>
        <RetryState
          titleKey="topes.loadError"
          retryKey="topes.retry"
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

  if (!row) {
    return (
      <Aurora>
        <View style={{ flex: 1, paddingTop: insets.top + 16, paddingHorizontal: 20 }}>
          <BackButton onPress={back} />
          <Text
            color={theme.colors.textSecondary}
            style={{ marginTop: 40, textAlign: 'center', fontSize: 14 }}
          >
            {t('topes.detail.gone')}
          </Text>
        </View>
      </Aurora>
    );
  }

  const currency = currencyOr(data.currency, homeCurrency);
  const language = i18n.language;
  const pace = monthPace(data);
  const { status } = row;
  const over = status.tone === 'over';
  const monthEnd = monthEndOf(today);
  const tile = runsOutTile(row, monthEnd);
  const month = monthName(`${data.period}-01`, language);

  const sub =
    row.kind === 'category'
      ? t('topes.detail.subCategory')
      : row.kind === 'pocket'
        ? t('topes.detail.subPocket', { account: row.accountName ?? '—' })
        : t('topes.detail.subAccount');

  const list = movements.data ?? [];
  const shown = expanded ? list : list.slice(0, PREVIEW);
  const pocketName = (id: string | null) =>
    id
      ? ((accounts.data?.accounts ?? [])
          .flatMap((account) => account.pockets)
          .find((pocket) => pocket.id === id)?.name ?? null)
      : null;
  const dayOf = (iso: string) =>
    iso === today ? t('topes.detail.today') : shortDate(iso, language);

  const save = async (target: number) => {
    setFailed(null);
    try {
      await updateBudget.mutateAsync({ id: row.id, target });
      setEditing(false);
    } catch {
      setFailed(t('topes.edit.failed'));
    }
  };

  const remove = async () => {
    try {
      await deleteBudget.mutateAsync(row.id);
      back();
    } catch {
      setAsking(false);
      setFailed(t('topes.edit.failed'));
    }
  };

  return (
    <Aurora>
      <ScrollView
        style={{ marginTop: insets.top }}
        contentContainerStyle={{
          paddingTop: 16,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <BackButton onPress={back} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setEditing(true)}
            style={({ pressed }) => ({
              height: 36,
              paddingHorizontal: 14,
              borderRadius: 18,
              justifyContent: 'center',
              backgroundColor: theme.colors.bgFloat,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ fontSize: 13.5, fontWeight: '500' }}>
              {t('topes.detail.change')}
            </Text>
          </Pressable>
        </View>

        <View
          style={{ marginTop: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 15,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: withAlpha(theme.palette.acc, 0.16),
            }}
          >
            <Icon name={row.icon} size={22} stroke={1.8} color={theme.palette.acc2} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={{ fontSize: 24, fontWeight: '500', letterSpacing: -0.6 }}
            >
              {row.name}
            </Text>
            <Text
              numberOfLines={1}
              color={theme.colors.textSecondary}
              style={{ fontSize: 12.5, marginTop: 3 }}
            >
              {sub}
            </Text>
          </View>
        </View>

        <Text
          uppercase
          color={theme.colors.textSecondary}
          style={{ marginTop: 26, fontSize: 10.5, letterSpacing: 2.2 }}
        >
          {t('topes.detail.left')}
        </Text>
        <View
          style={{ marginTop: 8, flexDirection: 'row', alignItems: 'baseline', gap: 3 }}
        >
          <SymbolOrder
            currency={currency}
            symbol={
              <Text
                color={theme.colors.textSecondary}
                style={{ fontSize: 19, fontWeight: '300' }}
              >
                {currencySymbol(currency)}
              </Text>
            }
          >
            <Text
              tabular
              color={over ? theme.colors.accentCoral : undefined}
              style={{ fontSize: 45, fontWeight: '500', letterSpacing: -2.2 }}
            >
              {amountDigits(row.remaining, currency)}
            </Text>
          </SymbolOrder>
          <Text
            tabular
            color={theme.colors.textSecondary}
            style={{ marginLeft: 8, fontSize: 14 }}
          >
            {t('topes.detail.of', { amount: formatMoney(row.target, currency) })}
          </Text>
        </View>

        <View style={{ marginTop: 18 }}>
          <CapBar used={row.used} pace={pace} tone={status.tone} />
        </View>
        <View
          style={{
            marginTop: 9,
            flexDirection: 'row',
            justifyContent: 'space-between',
          }}
        >
          <Text color={theme.colors.textSecondary} style={{ fontSize: 10.5 }}>
            {t('topes.detail.used', { pct: status.usedPercent })}
          </Text>
          <Text color={theme.colors.textSecondary} style={{ fontSize: 10.5 }}>
            {t('topes.detail.pace', { pct: Math.round(pace * 100) })}
          </Text>
        </View>

        <View style={{ marginTop: 20, flexDirection: 'row', gap: 10 }}>
          <Tile
            tone={status.tone === 'ok' ? 'quiet' : status.tone}
            label={t('topes.detail.runsOut')}
            value={
              tile.kind === 'date'
                ? runsOutLabel(tile.date, language)
                : tile.kind === 'over'
                  ? t('topes.detail.overValue')
                  : t('topes.detail.fits')
            }
            sub={
              tile.kind === 'date'
                ? t('topes.detail.daysBefore', { count: tile.daysBefore })
                : tile.kind === 'over'
                  ? t('topes.detail.overSub', {
                      amount: formatMoney(tile.overBy, currency),
                    })
                  : t('topes.detail.fitsSub')
            }
          />
          <Tile
            tone="quiet"
            label={t('topes.detail.forIt')}
            value={
              row.perDay !== null
                ? t('topes.detail.perDay', { amount: formatMoney(row.perDay, currency) })
                : t('topes.detail.noPerDay')
            }
            sub={
              row.perDay !== null
                ? t('topes.detail.perDaySub', {
                    day: Number(monthEnd.slice(8, 10)),
                    month,
                  })
                : t('topes.detail.noPerDaySub')
            }
          />
        </View>

        <View
          style={{
            marginTop: 26,
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
          }}
        >
          <Text
            uppercase
            color={theme.colors.textSecondary}
            style={{ fontSize: 10.5, letterSpacing: 2.2 }}
          >
            {t('topes.detail.counted', { count: row.count })}
          </Text>
          {list.length > PREVIEW && !expanded ? (
            <Pressable hitSlop={8} onPress={() => setExpanded(true)}>
              <Text color={theme.palette.acc2} style={{ fontSize: 13 }}>
                {t('topes.detail.seeAll')}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={{ marginTop: 4 }}>
          {shown.length === 0 && !movements.isLoading ? (
            <Text
              color={theme.colors.textTertiary}
              style={{ fontSize: 13, paddingVertical: 22, textAlign: 'center' }}
            >
              {t('topes.detail.none')}
            </Text>
          ) : null}
          {shown.map((movement, index) => (
            <View
              key={movement.id}
              style={{
                minHeight: 58,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                borderBottomWidth: index === shown.length - 1 ? 0 : 1,
                borderBottomColor: withAlpha(theme.colors.textPrimary, 0.07),
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontSize: 15 }}>
                  {movement.description}
                </Text>
                <Text
                  numberOfLines={1}
                  color={theme.colors.textSecondary}
                  style={{ fontSize: 12, marginTop: 3 }}
                >
                  {[
                    pocketName(movement.pocketId) ??
                      catalogs.sourceById[movement.source.id]?.name,
                    dayOf(movement.occurredOn),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <Text tabular style={{ fontSize: 15, fontWeight: '500' }}>
                {`−${formatMoney(movement.amount, currency)}`}
              </Text>
            </View>
          ))}
        </View>

        {failed ? (
          <Text
            color={theme.colors.accentCoral}
            style={{ marginTop: 14, fontSize: 12, textAlign: 'center' }}
          >
            {failed}
          </Text>
        ) : null}

        <View style={{ marginTop: 26, alignItems: 'center' }}>
          {asking ? (
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Text
                color={theme.colors.textSecondary}
                style={{ fontSize: 13, textAlign: 'center' }}
              >
                {t('topes.detail.removeAsk')}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAsking(false)}
                  style={({ pressed }) => ({
                    height: 40,
                    paddingHorizontal: 20,
                    borderRadius: 20,
                    justifyContent: 'center',
                    backgroundColor: theme.colors.bgFloat,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={{ fontSize: 13.5 }}>{t('topes.detail.removeNo')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={deleteBudget.isPending}
                  onPress={() => void remove()}
                  style={({ pressed }) => ({
                    height: 40,
                    paddingHorizontal: 20,
                    borderRadius: 20,
                    justifyContent: 'center',
                    backgroundColor: withAlpha(theme.colors.accentCoral, 0.16),
                    opacity: pressed || deleteBudget.isPending ? 0.7 : 1,
                  })}
                >
                  <Text
                    color={theme.colors.accentCoral}
                    style={{ fontSize: 13.5, fontWeight: '500' }}
                  >
                    {t('topes.detail.removeYes')}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setAsking(true)}
              hitSlop={8}
              style={({ pressed }) => ({
                minHeight: 44,
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text color={theme.colors.accentCoral} style={{ fontSize: 14 }}>
                {t('topes.detail.remove')}
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      <EditCapSheet
        visible={editing}
        name={row.name}
        current={row.target}
        currency={currency}
        saving={updateBudget.isPending}
        error={failed}
        onClose={() => setEditing(false)}
        onSave={(target) => void save(target)}
      />
    </Aurora>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('topes.detail.back')}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.bgFloat,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon
        name="chevron-left"
        size={14}
        stroke={2.2}
        color={theme.colors.textSecondary}
      />
    </Pressable>
  );
}

/** A half-width tile. «SE ACABA EL» takes the peach/coral tint only when it has bad news. */
function Tile({
  tone,
  label,
  value,
  sub,
}: {
  tone: 'quiet' | 'fast' | 'over';
  label: string;
  value: string;
  sub: string;
}) {
  const { theme } = useTheme();
  const tint =
    tone === 'over'
      ? theme.colors.accentCoral
      : tone === 'fast'
        ? toneColor(theme, 'fast')
        : null;
  return (
    <View
      style={{
        flex: 1,
        padding: 14,
        borderRadius: theme.radius.panel,
        backgroundColor: tint ? withAlpha(tint, 0.08) : theme.colors.bgSurface,
        borderWidth: 1,
        borderColor: tint ? withAlpha(tint, 0.2) : theme.colors.borderSubtle,
      }}
    >
      <Text
        uppercase
        color={tint ?? theme.colors.textSecondary}
        style={{ fontSize: 10, letterSpacing: 2 }}
      >
        {label}
      </Text>
      <Text
        tabular
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ marginTop: 6, fontSize: 19, fontWeight: '500' }}
      >
        {value}
      </Text>
      <Text color={theme.colors.textSecondary} style={{ marginTop: 4, fontSize: 11.5 }}>
        {sub}
      </Text>
    </View>
  );
}
