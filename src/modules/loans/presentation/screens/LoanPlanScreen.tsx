import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aurora, failed, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

import { byYear, stateOf } from '../../domain';
import {
  BalanceChart,
  LoanFlash,
  LoanHeader,
  QuietButton,
} from '../components/LoanParts';
import { today, useLoan, useLoanActions } from '../hooks/useLoans';
import { useLoansStore } from '../stores/useLoansStore';
import { millions, money } from '../utils/format';

/** The whole road: the balance falling, and each year's share of interest. */
export function LoanPlanScreen({ id }: { id: string }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { loan, loading } = useLoan(id);
  const { remove } = useLoanActions();
  const say = useLoansStore((state) => state.say);

  // A loan that is gone (deleted, or another account's) has nothing to show.
  if (loading) return <Aurora>{null}</Aurora>;
  if (!loan) return <Redirect href="/" />;
  const now = today();
  const state = stateOf(loan, now);
  const years = byYear(state.rows, now, loan.payDay);
  const first = years[0]?.year ?? Number(now.slice(0, 4));
  const last = years[years.length - 1]?.year ?? first;

  const confirmDelete = () =>
    Alert.alert(t('loans.delete.title'), t('loans.delete.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('loans.delete.yes'),
        style: 'destructive',
        onPress: () =>
          remove.mutate(loan.id, {
            onSuccess: () => router.dismissAll(),
            onError: () => say(failed(t('loans.saveFailed'))),
          }),
      },
    ]);

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 22 }}>
        <LoanHeader />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 28 }}
        >
          <Text
            style={{
              fontSize: 27,
              fontWeight: '400',
              letterSpacing: -0.5,
              marginTop: 12,
            }}
          >
            {t('loans.plan.title')}
          </Text>
          <Text
            testID="loan-plan-interest"
            color={theme.colors.textSecondary}
            style={{ fontSize: 14.5, marginTop: 8 }}
          >
            {state.rows.length > 0
              ? t('loans.plan.sub', { amount: money(state.interestLeft) })
              : t('loans.neverEnds')}
          </Text>

          {state.rows.length > 0 ? (
            <View style={{ marginTop: 24 }}>
              <BalanceChart
                start={state.terms.balance}
                lines={[{ balances: state.rows.map((row) => row.balance) }]}
                months={state.rows.length}
                width={width - 44}
                labels={[
                  t('loans.chart.today'),
                  String(Math.round((first + last) / 2)),
                  String(last),
                ]}
              />
            </View>
          ) : null}

          <View style={{ marginTop: 14 }}>
            {years.map((year) => (
              <View
                key={year.year}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: 62,
                  borderBottomWidth: 1,
                  borderColor: theme.colors.borderSubtle,
                }}
              >
                <Text tabular style={{ width: 56, fontSize: 15.5 }}>
                  {year.year}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14.5 }}>
                    {t('loans.plan.lowers', { amount: millions(year.principal) })}
                  </Text>
                  <Text
                    color={theme.colors.textSecondary}
                    style={{ fontSize: 12.5, marginTop: 2 }}
                  >
                    {t('loans.plan.interest', { amount: millions(year.interest) })}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text color={theme.colors.textSecondary} style={{ fontSize: 12 }}>
                    {t('loans.plan.left')}
                  </Text>
                  <Text tabular style={{ fontSize: 14.5, marginTop: 2 }}>
                    {millions(year.balance)}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={{ marginTop: 20 }}>
            <QuietButton
              testID="loan-add-another"
              label={t('loans.addAnother')}
              onPress={() => router.push('/loans/new')}
            />
            <QuietButton
              testID="loan-delete"
              label={t('loans.delete.action')}
              color={theme.colors.accentCoral}
              onPress={confirmDelete}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
      <LoanFlash />
    </Aurora>
  );
}
