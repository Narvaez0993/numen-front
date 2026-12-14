import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SummaryNotice } from '@/modules/assistant/presentation/components/feed/SummaryNotice';
import { useAgentFeed } from '@/modules/assistant/presentation/hooks/useAgentFeed';
import { useDismissOutput } from '@/modules/assistant/presentation/hooks/useCorteMutations';
import { selectAnnouncement } from '@/modules/assistant/presentation/utils/agentAttention';
import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { useAuthStore } from '@/modules/auth/presentation';
import { useBudgets } from '@/modules/budgets/presentation/hooks/useBudgets';
import { useCapRows } from '@/modules/budgets/presentation/hooks/useCapRows';
import { useNewCapStore } from '@/modules/budgets/presentation/stores/useNewCapStore';
import { topesLine } from '@/modules/budgets/presentation/utils/caps';
import { useExpenseSheetStore } from '@/modules/expenses/presentation/stores/useExpenseSheetStore';
import { useOnboardingStore } from '@/modules/onboarding/presentation/stores/useOnboardingStore';
import {
  useConfirmCharge,
  useSkipCharge,
} from '@/modules/subscriptions/presentation/hooks/useCharges';
import { useSubscriptions } from '@/modules/subscriptions/presentation/hooks/useSubscriptions';
import { Aurora, RetryState } from '@/shared/presentation/components';
import { useFloatingTabBarClearance } from '@/shared/presentation/components/GlassTabBar';
import { useTheme } from '@/shared/presentation/theme';
import { usePrivacy } from '@/shared/presentation/theme/usePrivacy';
import { toIsoDate } from '@/shared/presentation/utils/dates';

import { HomeHeader } from '../components/HomeHeader';
import { RecentList } from '../components/RecentList';
import { HomeHero, type HeroFace } from '../components/HomeHero';
import { AccountsRow } from '../components/AccountsRow';
import { AutoCharges } from '../components/AutoCharges';
import { RhythmStrip } from '../components/RhythmStrip';
import { useCaptureFabScroll } from '@/shared/presentation/hooks/useCaptureFab';
import { TopesRow } from '../components/TopesRow';
import { TopCategoriesCard } from '../components/TopCategoriesCard';
import { useHomeOverview } from '../hooks/useHomeOverview';

export function HomeScreen() {
  const onFabScroll = useCaptureFabScroll('/');
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const privacyHidden = usePrivacy((state) => state.hidden);
  const togglePrivacy = usePrivacy((state) => state.toggle);
  // The device's local day, pinned once per mount: the server answers about the
  // user's calendar, and a re-render must not move the question.
  const today = useMemo(() => toIsoDate(new Date()), []);
  // Home carries the charges; their names and the monthly total live one
  // endpoint over, and this screen already talked to it for the shelf.
  const subscriptions = useSubscriptions(today);
  const { data, isLoading, isError, refetch } = useHomeOverview(today);
  // The caps, for Home's one line about them. A failed or slow read never blocks Home:
  // the row just says nothing until it knows.
  const budgets = useBudgets(today);
  const capRows = useCapRows(budgets.data);
  const accounts = useAccounts();
  const showNewCap = useNewCapStore((s) => s.show);
  // The agent's deliveries: the ring counts what is unopened, the notice shows
  // the newest one nobody opened or dismissed. One query, shared with the tab bar.
  const feed = useAgentFeed(today);
  const dismissOutput = useDismissOutput();
  const announcement = selectAnnouncement(feed.data?.outputs ?? []);
  const displayName = useAuthStore((s) => s.session?.displayName);
  const onboardingName = useOnboardingStore((s) => s.profile?.name);
  const openSheet = useExpenseSheetStore((s) => s.openSheet);
  const confirmCharge = useConfirmCharge();
  const skipCharge = useSkipCharge();
  const tabBarClearance = useFloatingTabBarClearance();

  const centered = {
    flex: 1,
    backgroundColor: theme.colors.bgBase,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };

  if (isError) {
    return (
      <SafeAreaView style={centered}>
        <RetryState
          titleKey="home.error.title"
          retryKey="home.error.retry"
          onRetry={() => void refetch()}
        />
      </SafeAreaView>
    );
  }

  if (isLoading || !data) {
    return (
      <SafeAreaView style={centered}>
        <ActivityIndicator color={theme.colors.accentMint} />
      </SafeAreaView>
    );
  }

  const goMovements = () => router.push('/movements');

  // HU-25: the hero answers the objective. The server already chose the face
  // (`focus`, from the objective and the data that exists); this only dresses it
  // in the design's shape.
  const heroFace = ((): HeroFace => {
    switch (data.focus) {
      case 'start':
        return {
          kind: 'start',
          hasSources: data.accountsCount + data.creditCardsCount > 0,
          // The capture menu, as the orb opens it: speaking, writing, by hand.
          onCapture: () => openSheet(),
          onAddSource: () => router.push('/accounts'),
        };
      case 'saving':
        return data.goal !== null
          ? { kind: 'goal', goal: data.goal, onPress: () => router.push('/goals') }
          : {
              kind: 'saved',
              saved: data.month.saved,
              savingsRate: data.month.savingsRate,
              onNewGoal: () => router.push('/goals'),
            };
      case 'debt':
        return {
          kind: 'debt',
          cardDebt: data.cardDebt,
          cardLimit: data.cardLimit,
          cardsCount: data.creditCardsCount,
          iOwe: data.debts.iOwe,
          owedToMe: data.debts.owedToMe,
          onPeoplePress: () => router.push('/deudas'),
          onCardsPress: () => router.push('/accounts'),
        };
      case 'invite':
        return {
          kind: 'invite',
          objective: data.objective,
          spent: data.month.spent,
          // Every invitation points at something that exists today: the debts
          // ledger, the first goal, or an expense.
          onPress:
            data.objective === 'deudas'
              ? () => router.push('/deudas')
              : data.objective === 'ahorrar'
                ? () => router.push('/goals')
                : () => openSheet('manual', 'expense'),
        };
      default:
        return {
          kind: 'spend',
          spent: data.month.spent,
          change: data.month.change,
        };
    }
  })();

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <HomeHeader
          name={displayName?.trim() || onboardingName?.trim() || t('home.greeting.you')}
          daysLeft={data.daysLeft}
          hidden={privacyHidden}
          onTogglePrivacy={togglePrivacy}
          onAvatarPress={() => router.push('/profile')}
          unseenSummaries={(feed.data?.unseenCount ?? 0) > 0}
          onSummariesPress={() => router.push('/resumenes')}
        />
        <ScrollView
          contentContainerStyle={{
            paddingTop: 4,
            paddingBottom: tabBarClearance,
            paddingHorizontal: 16,
          }}
          showsVerticalScrollIndicator={false}
          onScroll={onFabScroll}
          scrollEventThrottle={32}
        >
          <View style={{ gap: 18 }}>
            <HomeHero
              face={heroFace}
              notice={
                announcement ? (
                  <SummaryNotice
                    output={announcement}
                    onOpen={() =>
                      router.push(
                        announcement.kind === 'monthly_summary'
                          ? `/corte/${announcement.id}`
                          : `/weekly/${announcement.id}`,
                      )
                    }
                    onDismiss={() => dismissOutput.mutate(announcement.id)}
                  />
                ) : undefined
              }
            />
            <RhythmStrip
              byDay={data.byDay}
              spentToday={data.month.spentToday}
              dailyAverage={data.pace?.dailyAverage ?? null}
              language={i18n.language}
            />
            {/* The caps and the accounts share one card: both are «how am I doing»,
                and a card each pushed the day's movements below the fold. */}
            <View
              style={{
                paddingHorizontal: 14,
                borderRadius: theme.radius.hero,
                backgroundColor: theme.colors.bgSurface,
                borderWidth: 1,
                borderColor: theme.colors.borderSubtle,
              }}
            >
              {budgets.data ? (
                <>
                  <TopesRow
                    line={topesLine(
                      capRows.map((row) => ({ name: row.name, tone: row.status.tone })),
                    )}
                    count={capRows.length}
                    onPress={() =>
                      capRows.length === 0 ? showNewCap() : router.push('/(tabs)/budgets')
                    }
                  />
                  <View
                    style={{ height: 1, backgroundColor: theme.colors.borderSubtle }}
                  />
                </>
              ) : null}
              <AccountsRow
                names={(accounts.data?.accounts ?? []).map((account) => account.name)}
                netBalance={data.netBalance}
                accountsCount={data.accountsCount}
                creditCardsCount={data.creditCardsCount}
                owedToMe={data.debts.owedToMe}
                onPress={() => router.push('/accounts')}
              />
            </View>
            <RecentList items={data.recent} today={today} onSeeAll={goMovements} />
            <TopCategoriesCard
              categories={data.topCategories}
              onSeeCaps={() => router.push('/(tabs)/budgets')}
            />
            <AutoCharges
              items={data.upcoming}
              monthlyTotal={subscriptions.data?.monthly ?? null}
              nameOf={(id) =>
                subscriptions.data?.subscriptions.find((sub) => sub.id === id)?.name ??
                '—'
              }
              today={today}
              language={i18n.language}
              busy={confirmCharge.isPending || skipCharge.isPending}
              onConfirm={(id) => confirmCharge.mutate({ id })}
              onSkip={(id) => skipCharge.mutate(id)}
              onSeeAll={() => router.push('/subscriptions')}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Aurora>
  );
}
