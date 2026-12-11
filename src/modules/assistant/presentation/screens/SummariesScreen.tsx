import { router } from 'expo-router';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Aurora,
  Icon,
  RetryState,
  Segmented,
  Text,
} from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import {
  capitalized,
  monthName,
  monthShort,
  toIsoDate,
} from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { AgentOutput } from '../../domain/types/AgentFeed';
import { useSummaries } from '../hooks/useCortes';
import { formatPct, pctNumber } from '../utils/storyFormat';
import {
  corteDelta,
  corteTotal,
  forTab,
  groupByWeekMonth,
  groupByYear,
  monthInProgress,
  type SummaryTab,
  weekInProgress,
  weekTotal,
} from '../utils/summariesList';
import { weekBounds, weekLabel, weekRangeLabel } from '../utils/weekStory';

const TABS = ['monthly', 'weekly'] as const;

/**
 * «Resúmenes» — everything the agent has delivered, as two lists: the months
 * (each one's Corte) and the weeks. Rows read like the phone's Settings: a
 * neutral calendar tile («NOV / 2026», or the week's first day), the name, what
 * it cost, and a small «Nuevo» while it is unopened. On top, the month or week
 * in progress and when its story arrives. Tapping a row plays it.
 */
export function SummariesScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const summaries = useSummaries();
  const [tab, setTab] = useState<SummaryTab>('monthly');
  // Pinned once per mount: a re-render must not move the day.
  const today = useMemo(() => toIsoDate(new Date()), []);
  const rows = forTab(summaries.data ?? [], tab);

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 12 }}
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('assistant.summaries.back')}
            onPress={() => router.back()}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              marginLeft: -4,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.colors.bgFloat,
                borderWidth: 1,
                borderColor: theme.colors.borderSubtle,
              }}
            >
              <Icon name="chevron-left" size={18} color={theme.colors.textPrimary} />
            </View>
          </Pressable>

          <View style={{ paddingHorizontal: 4, gap: 4 }}>
            <Text
              accessibilityRole="header"
              style={{ fontSize: 32, fontWeight: '600', letterSpacing: -1 }}
            >
              {t('assistant.summaries.title')}
            </Text>
            <Text color={theme.colors.textTertiary} style={{ fontSize: 13.5 }}>
              {t('assistant.summaries.intro')}
            </Text>
          </View>

          <Segmented
            value={tab}
            onChange={setTab}
            options={TABS.map((id) => ({
              value: id,
              label:
                id === 'monthly'
                  ? t('assistant.summaries.tabMonthly')
                  : t('assistant.summaries.tabWeekly'),
            }))}
          />

          <InProgress tab={tab} today={today} />

          {summaries.isLoading ? (
            <View style={{ paddingTop: 40, alignItems: 'center' }}>
              <ActivityIndicator color={theme.colors.textSecondary} />
            </View>
          ) : summaries.isError ? (
            <RetryState
              titleKey="assistant.summaries.loadFailed"
              retryKey="assistant.errors.retry"
              onRetry={() => summaries.refetch()}
            />
          ) : rows.length === 0 ? (
            <View style={{ paddingTop: 28, alignItems: 'center', gap: 6 }}>
              <Text variant="label">{t('assistant.summaries.emptyTitle')}</Text>
              <Text
                variant="caption"
                color={theme.colors.textSecondary}
                style={{ textAlign: 'center', lineHeight: 18 }}
              >
                {t(`assistant.summaries.empty.${tab}`)}
              </Text>
            </View>
          ) : tab === 'monthly' ? (
            <MonthList cortes={rows} />
          ) : (
            <WeekList weeks={rows} />
          )}
        </ScrollView>
      </SafeAreaView>
    </Aurora>
  );
}

// ─────────────────────────────────────────────────────────────
// The lists
// ─────────────────────────────────────────────────────────────

function MonthList({ cortes }: { cortes: AgentOutput[] }) {
  return (
    <>
      {groupByYear(cortes).map((group) => (
        <View key={group.year} style={{ gap: 12 }}>
          <Text
            accessibilityRole="header"
            style={{
              marginTop: 6,
              marginHorizontal: 4,
              fontSize: 22,
              fontWeight: '600',
              letterSpacing: -0.5,
            }}
          >
            {group.year}
          </Text>
          <Group>
            {group.items.map((corte, k) => (
              <MonthRow key={corte.id} corte={corte} first={k === 0} />
            ))}
          </Group>
        </View>
      ))}
    </>
  );
}

function WeekList({ weeks }: { weeks: AgentOutput[] }) {
  const { theme } = useTheme();
  const { i18n } = useTranslation();
  return (
    <>
      {groupByWeekMonth(weeks).map((group) => (
        <View key={group.month} style={{ gap: 10 }}>
          <Text
            uppercase
            color={theme.colors.textTertiary}
            style={{
              marginTop: 8,
              marginHorizontal: 4,
              fontSize: 10.5,
              letterSpacing: 2.6,
            }}
          >
            {monthName(`${group.month}-01`, i18n.language)}
          </Text>
          <Group>
            {group.items.map((week, k) => (
              <WeekRow key={week.id} week={week} first={k === 0} />
            ))}
          </Group>
        </View>
      ))}
    </>
  );
}

/** The rows' card, like Home's: rows separated by hairlines inside. */
function Group({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.borderSubtle,
        backgroundColor: theme.colors.bgSurface,
      }}
    >
      {children}
    </View>
  );
}

function MonthRow({ corte, first }: { corte: AgentOutput; first: boolean }) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const date = `${corte.period}-01`;
  const month = capitalized(monthName(date, language));
  const delta = corteDelta(corte);
  const unread = corte.readAt === null;
  const moved = delta !== null && pctNumber(delta.pct) !== 0;

  const deltaLine =
    delta === null
      ? null
      : t(
          !moved
            ? 'assistant.summaries.same'
            : delta.pct > 0
              ? 'assistant.summaries.more'
              : 'assistant.summaries.less',
          {
            pct: formatPct(delta.pct, language),
            month: monthName(`${delta.previous}-01`, language),
          },
        );

  return (
    <Row
      first={first}
      label={t('assistant.summaries.openMonth', { month })}
      unread={unread}
      tile={
        <Tile
          top={monthShort(date, language).toUpperCase()}
          bottom={corte.period.slice(0, 4)}
          topSize={11}
        />
      }
      title={month}
      sub={
        unread || deltaLine ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {unread ? <NewMark label={t('assistant.summaries.newMonth')} /> : null}
            {deltaLine ? (
              <View
                style={{
                  flexShrink: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {moved ? (
                  <Icon
                    name={delta.pct > 0 ? 'arrow-up' : 'arrow-down'}
                    size={11}
                    stroke={2.4}
                    color={theme.colors.textTertiary}
                  />
                ) : null}
                <Text
                  numberOfLines={1}
                  color={theme.colors.textTertiary}
                  style={{ flexShrink: 1, fontSize: 12 }}
                >
                  {deltaLine}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null
      }
      amount={corteTotal(corte)}
      onPress={() => router.push(`/corte/${corte.id}`)}
    />
  );
}

function WeekRow({ week, first }: { week: AgentOutput; first: boolean }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const bounds = weekBounds(week.period);
  const range = weekLabel(week.period, language);
  const unread = week.readAt === null;

  return (
    <Row
      first={first}
      label={t('assistant.summaries.openWeek', { range })}
      unread={unread}
      tile={
        bounds ? (
          <Tile
            top={String(Number(bounds.from.slice(8, 10)))}
            bottom={monthShort(bounds.from, language).toUpperCase()}
            topSize={13}
          />
        ) : null
      }
      title={range}
      sub={unread ? <NewMark label={t('assistant.summaries.newWeek')} /> : null}
      amount={weekTotal(week)}
      onPress={() => router.push(`/weekly/${week.id}`)}
    />
  );
}

/** One row, iOS Settings style: tile, name over its line, figure, chevron. */
function Row({
  first,
  label,
  unread,
  tile,
  title,
  sub,
  amount,
  onPress,
}: {
  first: boolean;
  label: string;
  unread: boolean;
  tile: ReactNode;
  title: string;
  sub: ReactNode;
  amount: number | null;
  onPress: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `${label}, ${t('assistant.summaries.unread')}` : label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 62,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: theme.colors.borderSubtle,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {tile}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={1} style={{ fontSize: 15.5 }}>
          {title}
        </Text>
        {sub}
      </View>
      {amount !== null ? (
        <Text tabular style={{ fontSize: 15, fontWeight: '500', letterSpacing: -0.3 }}>
          {formatMoney(amount)}
        </Text>
      ) : null}
      <Icon
        name="chevron-right"
        size={13}
        stroke={2.2}
        color={theme.colors.textTertiary}
      />
    </Pressable>
  );
}

/** The neutral calendar leaf: «NOV» over «2026», or «30» over «NOV». */
function Tile({
  top,
  bottom,
  topSize,
}: {
  top: string;
  bottom: string;
  topSize: number;
}) {
  const { theme } = useTheme();
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 34,
        height: 34,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.borderSubtle,
        backgroundColor: withAlpha(theme.colors.textPrimary, 0.06),
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
      }}
    >
      <Text
        style={{
          fontSize: topSize,
          lineHeight: topSize + 1,
          fontWeight: '600',
          letterSpacing: 0.4,
          fontVariant: ['tabular-nums'],
        }}
      >
        {top}
      </Text>
      <Text
        color={theme.colors.textTertiary}
        style={{ fontSize: 8, lineHeight: 9, letterSpacing: 0.6 }}
      >
        {bottom}
      </Text>
    </View>
  );
}

/** «● Nuevo» — the small mark of something not opened yet. */
function NewMark({ label }: { label: string }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: theme.palette.acc,
        }}
      />
      <Text color={theme.palette.acc2} style={{ fontSize: 12 }}>
        {label}
      </Text>
    </View>
  );
}

/**
 * The month or week in progress, on top of its list: which day it is, a bar for
 * how far along, and when its story arrives.
 */
function InProgress({ tab, today }: { tab: SummaryTab; today: string }) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const accent = theme.palette.acc;

  let now: { title: string; day: number; days: number; line: string };
  if (tab === 'monthly') {
    const month = monthInProgress(today);
    now = {
      title: capitalized(monthName(today, language)),
      day: month.day,
      days: month.days,
      line: t('assistant.summaries.now.corteOn', {
        date: t('assistant.weekly.stories.date', {
          day: Number(month.corteOn.slice(8, 10)),
          month: monthName(month.corteOn, language),
        }),
      }),
    };
  } else {
    const week = weekInProgress(today);
    now = {
      title: t('assistant.summaries.now.thisWeek'),
      day: week.day,
      days: 7,
      line: t('assistant.summaries.now.weekArrives', {
        range: weekRangeLabel(week, language),
        day: Number(week.arrives.slice(8, 10)),
      }),
    };
  }
  const dayLabel = t('assistant.summaries.now.day', { day: now.day, days: now.days });

  return (
    <View
      style={{
        gap: 11,
        paddingTop: 15,
        paddingBottom: 14,
        paddingHorizontal: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: withAlpha(accent, 0.22),
        backgroundColor: withAlpha(theme.palette.orb3, 0.12),
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontSize: 17, fontWeight: '600', letterSpacing: -0.3 }}>
          {now.title}
        </Text>
        <View
          style={{
            height: 22,
            paddingHorizontal: 9,
            borderRadius: 11,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: withAlpha(accent, 0.16),
          }}
        >
          <View
            style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accent }}
          />
          <Text color={theme.palette.acc2} style={{ fontSize: 11.5 }}>
            {t('assistant.summaries.now.badge')}
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        <Text
          color={theme.colors.textTertiary}
          style={{ fontSize: 12.5, fontVariant: ['tabular-nums'] }}
        >
          {dayLabel}
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={dayLabel}
        accessibilityValue={{ min: 0, max: now.days, now: now.day }}
        style={{
          height: 5,
          borderRadius: 3,
          overflow: 'hidden',
          backgroundColor: withAlpha(theme.colors.textPrimary, 0.08),
        }}
      >
        <View
          style={{
            width: `${Math.round((100 * now.day) / now.days)}%`,
            height: '100%',
            borderRadius: 3,
            backgroundColor: accent,
          }}
        />
      </View>
      <Text color={theme.colors.textSecondary} style={{ fontSize: 12.5 }}>
        {now.line}
      </Text>
    </View>
  );
}
