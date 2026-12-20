import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { type CurrencyCode, currencyOr } from '@/shared/domain';
import {
  Aurora,
  Icon,
  InkButton,
  RetryState,
  Text,
} from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useFloatingTabBarClearance } from '@/shared/presentation/components/GlassTabBar';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import { capitalized, monthName, toIsoDate } from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { CapRow } from '../components/CapRow';
import { PocketCapRow } from '../components/PocketCapRow';
import { TopesTabs } from '../components/TopesTabs';
import { useBudgets } from '../hooks/useBudgets';
import { type CapRow as CapRowModel, useCapRows } from '../hooks/useCapRows';
import { useNewCapStore } from '../stores/useNewCapStore';
import { type CapKind, monthPace, toneCounts } from '../utils/caps';
import { toneColor } from '../components/capTone';

/**
 * Topes: several caps, each watching one thing — a category, a pocket or an account.
 *
 * It replaced Presupuesto, whose single month ceiling is gone from the app. Nothing is
 * held here: the snapshot is the state, and the three tabs are three filters over it.
 * The list is dense on purpose (52px rows, no card per cap) because the job is to notice
 * the one misbehaving: colour is only spent on a cap that is over or running out early,
 * so a calm screen is a screen of quiet rows.
 */
export function BudgetsScreen() {
  const tabBarClearance = useFloatingTabBarClearance();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const showNew = useNewCapStore((s) => s.show);

  // Pinned once per mount: a re-render must not move what "today" means.
  const today = useMemo(() => toIsoDate(new Date()), []);
  const { data, isLoading, isError, refetch } = useBudgets(today);
  const rows = useCapRows(data);
  const [tab, setTab] = useState<CapKind>('category');
  const homeCurrency = useCurrencyStore((s) => s.currency);

  if (isError) {
    return (
      <SafeAreaView
        edges={['top']}
        style={{ flex: 1, backgroundColor: theme.colors.bgBase }}
      >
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

  const currency = currencyOr(data.currency, homeCurrency);
  const pace = monthPace(data);
  const month = capitalized(monthName(`${data.period}-01`, i18n.language));
  const inTab = rows.filter((row) => row.kind === tab);
  const counts: Record<CapKind, number> = {
    category: rows.filter((row) => row.kind === 'category').length,
    pocket: rows.filter((row) => row.kind === 'pocket').length,
    account: rows.filter((row) => row.kind === 'account').length,
  };
  const open = (row: CapRowModel) => router.push(`/tope/${row.id}`);

  return (
    <Aurora>
      <ScrollView
        // The clock keeps its own strip: starting the scroll below it is what
        // stops the content from sliding under the time.
        style={{ marginTop: insets.top }}
        contentContainerStyle={{
          paddingTop: 18,
          paddingHorizontal: 16,
          paddingBottom: tabBarClearance + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            paddingHorizontal: 4,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View>
            <Text
              accessibilityRole="header"
              style={{ fontSize: 28, fontWeight: '500', letterSpacing: -0.9 }}
            >
              {t('topes.title')}
            </Text>
            <Text
              color={theme.colors.textSecondary}
              style={{ fontSize: 13, marginTop: 3 }}
            >
              {t('topes.subtitle', { month, count: data.daysLeft })}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('topes.add')}
            onPress={() => showNew()}
            hitSlop={4}
            style={({ pressed }) => ({
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: withAlpha(theme.palette.acc, 0.16),
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Icon name="plus" size={15} stroke={2.4} color={theme.palette.acc2} />
          </Pressable>
        </View>

        <View style={{ marginTop: 16 }}>
          <TopesTabs value={tab} counts={counts} onChange={setTab} />
        </View>

        {inTab.length === 0 ? (
          <Empty kind={tab} onCreate={() => showNew(tab)} />
        ) : (
          <>
            <Summary tab={tab} rows={inTab} currency={currency} />
            <View
              style={{
                marginTop: 16,
                marginBottom: 6,
                paddingHorizontal: 4,
                flexDirection: 'row',
                justifyContent: 'space-between',
              }}
            >
              <Text
                uppercase
                color={theme.colors.textTertiary}
                style={{ fontSize: 10, letterSpacing: 2 }}
              >
                {t(`topes.columns.${tab}`)}
              </Text>
              <Text
                uppercase
                color={theme.colors.textTertiary}
                style={{ fontSize: 10, letterSpacing: 2 }}
              >
                {t('topes.columns.left')}
              </Text>
            </View>

            {tab === 'pocket' ? (
              <>
                <View style={{ gap: 8 }}>
                  {inTab.map((row) => (
                    <PocketCapRow
                      key={row.id}
                      name={row.name}
                      accountName={row.accountName}
                      target={row.target}
                      remaining={row.remaining}
                      used={row.used}
                      status={row.status}
                      pace={pace}
                      language={i18n.language}
                      currency={currency}
                      onPress={() => open(row)}
                    />
                  ))}
                </View>
                <View
                  style={{
                    marginTop: 14,
                    marginHorizontal: 6,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <View
                    style={{
                      width: 1.5,
                      height: 10,
                      borderRadius: 1,
                      backgroundColor: withAlpha(theme.colors.textPrimary, 0.55),
                    }}
                  />
                  <Text
                    color={theme.colors.textTertiary}
                    style={{ flex: 1, fontSize: 11.5, lineHeight: 16 }}
                  >
                    {t('topes.legend')}
                  </Text>
                </View>
              </>
            ) : (
              <View
                style={{
                  paddingHorizontal: 14,
                  borderRadius: theme.radius.panel,
                  backgroundColor: theme.colors.bgSurface,
                  borderWidth: 1,
                  borderColor: theme.colors.borderSubtle,
                }}
              >
                {inTab.map((row, index) => (
                  <CapRow
                    key={row.id}
                    name={row.name}
                    icon={row.icon}
                    target={row.target}
                    remaining={row.remaining}
                    used={row.used}
                    status={row.status}
                    pace={pace}
                    language={i18n.language}
                    currency={currency}
                    last={index === inTab.length - 1}
                    onPress={() => open(row)}
                  />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </Aurora>
  );
}

/** «● 1 se pasó ● 2 van rápido ● 5 bien», or for pockets what is left of what was put in. */
function Summary({
  tab,
  rows,
  currency,
}: {
  tab: CapKind;
  rows: CapRowModel[];
  currency: CurrencyCode;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  if (tab === 'pocket') {
    const left = rows.reduce((sum, row) => sum + row.remaining, 0);
    const total = rows.reduce((sum, row) => sum + row.target, 0);
    return (
      <Text
        color={theme.colors.textSecondary}
        style={{ marginTop: 14, marginHorizontal: 4, fontSize: 12.5 }}
      >
        {t('topes.summary.pocketsLeft')}{' '}
        <Text tabular style={{ fontSize: 12.5, fontWeight: '500' }}>
          {formatMoney(left, currency)}
        </Text>{' '}
        {t('topes.summary.pocketsOf', { total: formatMoney(total, currency) })}
      </Text>
    );
  }

  const counts = toneCounts(rows);
  const parts = [
    {
      key: 'over',
      count: counts.over,
      color: theme.colors.accentCoral,
      text: t('topes.summary.over', { count: counts.over }),
    },
    {
      key: 'fast',
      count: counts.fast,
      color: toneColor(theme, 'fast'),
      text: t('topes.summary.fast', { count: counts.fast }),
    },
    {
      key: 'ok',
      count: counts.ok,
      color: theme.palette.acc,
      text: t('topes.summary.ok', { count: counts.ok }),
    },
  ].filter((part) => part.count > 0);

  return (
    <View
      style={{
        marginTop: 14,
        marginHorizontal: 4,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 14,
        rowGap: 4,
      }}
    >
      {parts.map((part) => (
        <View
          key={part.key}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <View
            style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: part.color }}
          />
          <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
            {part.text}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** One line and a button: each tab explains itself only when it has nothing to show. */
function Empty({ kind, onCreate }: { kind: CapKind; onCreate: () => void }) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ marginTop: 56, alignItems: 'center', paddingHorizontal: 28, gap: 18 }}>
      <Text
        color={theme.colors.textSecondary}
        style={{ fontSize: 14, lineHeight: 20, textAlign: 'center' }}
      >
        {t(`topes.empty.${kind}`)}
      </Text>
      <View style={{ alignSelf: 'stretch', paddingHorizontal: 40 }}>
        <InkButton label={t('topes.empty.cta')} onPress={onCreate} height={48} />
      </View>
    </View>
  );
}
