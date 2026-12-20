import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type CurrencyCode, sizedAmount } from '@/shared/domain';
import {
  AmountSheet,
  Aurora,
  failed,
  InkButton,
  Text,
} from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useTheme } from '@/shared/presentation/theme';

import {
  simulateMonthly,
  stateOf,
  withBankBalance,
  withExtraMonthly,
} from '../../domain';
import {
  Caption,
  LoanFlash,
  LoanHeader,
  PartRow,
  QuietButton,
  TextLink,
} from '../components/LoanParts';
import { today, useLoan, useLoanActions } from '../hooks/useLoans';
import { useLoansStore } from '../stores/useLoansStore';
import { dayMonth, money, monthYear, span } from '../utils/format';

/**
 * The extra the screen suggests: about a tenth of the payment, in round figures —
 * $50.000 at a time in pesos, and a step of that size in any other currency.
 */
export function suggestedExtra(payment: number, currency: CurrencyCode = 'COP'): number {
  const step = sizedAmount(50_000, currency);
  const tenth = Math.round(payment / 10 / step) * step;
  return Math.max(step, tenth);
}

/**
 * One loan: when it ends, what is owed, and what the next payment is made of.
 *
 * The balance moves by itself as payments fall due. Until the person matches it
 * to the bank's it is an estimate, and it says so next to the figure.
 */
export function LoanScreen({ id }: { id: string }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { loan, loading } = useLoan(id);
  const { save } = useLoanActions();
  const say = useLoansStore((state) => state.say);
  const [adjusting, setAdjusting] = useState(false);
  const [digits, setDigits] = useState('');
  const currency = useCurrencyStore((s) => s.currency);

  // A loan that is gone (deleted, or another account's) has nothing to show.
  if (loading) return <Aurora>{null}</Aurora>;
  if (!loan) return <Redirect href="/" />;
  const now = today();
  const state = stateOf(loan, now);
  const extra = suggestedExtra(loan.payment, currency);
  const nudge = state.rows.length > 0 ? simulateMonthly(loan, now, extra) : null;
  const difference = digits ? Number(digits) - Math.round(state.terms.balance) : 0;
  const grey = theme.colors.textTertiary;

  const openAdjust = () => {
    setDigits(String(Math.round(state.terms.balance)));
    setAdjusting(true);
  };

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 22, paddingBottom: 12 }}>
        <LoanHeader action={t('loans.adjust.action')} onAction={openAdjust} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
        >
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 13.5, marginTop: 10 }}
          >
            {loan.name}
            {loan.bank ? ` · ${loan.bank}` : ''}
            {loan.kind === 'uvr' ? ` · ${t('loans.kind.uvr')}` : ''}
          </Text>
          <Text
            testID="loan-ends"
            style={{ fontSize: 27, fontWeight: '400', letterSpacing: -0.5, marginTop: 6 }}
          >
            {state.endDate
              ? t('loans.endsIn', { date: monthYear(state.endDate) })
              : state.terms.balance <= 0.5
                ? t('loans.paid')
                : t('loans.neverEnds')}
          </Text>

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 24,
            }}
          >
            <Caption>{t('loans.owe')}</Caption>
            <Text
              testID="loan-truth"
              color={theme.colors.textSecondary}
              style={{ fontSize: 12 }}
            >
              {state.estimated
                ? t('loans.estimated')
                : loan.adjustedOn
                  ? t('loans.matched')
                  : ''}
            </Text>
          </View>
          <Text
            testID="loan-balance-now"
            tabular
            style={{ fontSize: 44, fontWeight: '600', letterSpacing: -1.6, marginTop: 4 }}
          >
            {money(state.terms.balance)}
          </Text>
          {loan.kind === 'uvr' ? (
            <Text
              color={theme.colors.accentCoral}
              style={{ fontSize: 13.5, marginTop: 6 }}
            >
              {t('loans.uvrRise', {
                amount: money(state.terms.balance * state.terms.inflation),
              })}
            </Text>
          ) : null}

          {state.next ? (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 28,
                }}
              >
                <Caption>{t('loans.next')}</Caption>
                <Text color={theme.colors.textSecondary} style={{ fontSize: 12 }}>
                  {dayMonth(state.nextDue)}
                </Text>
              </View>
              <Text
                tabular
                style={{
                  fontSize: 22,
                  fontWeight: '500',
                  letterSpacing: -0.4,
                  marginTop: 8,
                }}
              >
                {money(state.next.total + loan.extraMonthly)}
                {loan.kind === 'uvr' ? (
                  <Text color={theme.colors.textSecondary} style={{ fontSize: 13 }}>
                    {' '}
                    {t('loans.approx')}
                  </Text>
                ) : null}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  gap: 2,
                  height: 8,
                  borderRadius: 4,
                  overflow: 'hidden',
                  marginTop: 12,
                }}
              >
                <View
                  style={{
                    flex: state.next.interest,
                    backgroundColor: theme.colors.accentCoral,
                  }}
                />
                <View
                  style={{
                    flex: state.next.principal,
                    backgroundColor: theme.palette.acc,
                  }}
                />
                {state.next.insurance > 0 ? (
                  <View style={{ flex: state.next.insurance, backgroundColor: grey }} />
                ) : null}
              </View>
              <View style={{ marginTop: 8 }}>
                <PartRow
                  color={theme.colors.accentCoral}
                  label={t('loans.parts.interest')}
                  value={money(state.next.interest)}
                />
                <PartRow
                  color={theme.palette.acc}
                  label={t('loans.parts.principal')}
                  value={money(state.next.principal)}
                />
                {state.next.insurance > 0 ? (
                  <PartRow
                    color={grey}
                    label={t('loans.parts.insurance')}
                    value={money(state.next.insurance)}
                  />
                ) : null}
              </View>
            </>
          ) : null}

          {loan.extraMonthly > 0 ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 6,
              }}
            >
              <Text
                color={theme.colors.textSecondary}
                style={{ flex: 1, fontSize: 13.5 }}
              >
                {t('loans.extraOn', { amount: money(loan.extraMonthly) })}
              </Text>
              <QuietButton
                testID="loan-extra-off"
                label={t('loans.extraOff')}
                color={theme.palette.acc2}
                onPress={() =>
                  save.mutate(withExtraMonthly(loan, 0), {
                    onError: () => say(failed(t('loans.saveFailed'))),
                  })
                }
              />
            </View>
          ) : nudge && nudge.monthsEarlier > 0 ? (
            <View style={{ marginTop: 8 }}>
              <TextLink
                testID="loan-nudge"
                label={t('loans.nudge', {
                  amount: money(extra),
                  span: span(nudge.monthsEarlier, t),
                })}
                onPress={() => router.push(`/loans/${loan.id}/simulate?mode=monthly`)}
              />
            </View>
          ) : null}
        </ScrollView>

        <InkButton
          label={t('loans.simulate.open')}
          onPress={() => router.push(`/loans/${loan.id}/simulate`)}
        />
        <QuietButton
          testID="loan-plan"
          label={t('loans.plan.open')}
          onPress={() => router.push(`/loans/${loan.id}/plan`)}
        />
      </SafeAreaView>

      <AmountSheet
        visible={adjusting}
        onClose={() => setAdjusting(false)}
        header={
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 19, fontWeight: '500', letterSpacing: -0.2 }}>
              {t('loans.adjust.title')}
            </Text>
            <Text color={theme.colors.textSecondary} style={{ fontSize: 14 }}>
              {t('loans.adjust.sub')}
            </Text>
          </View>
        }
        digits={digits}
        onDigits={setDigits}
        maxDigits={12}
        help={
          Math.abs(difference) < 1
            ? t('loans.adjust.same')
            : t(difference > 0 ? 'loans.adjust.more' : 'loans.adjust.less', {
                ours: money(state.terms.balance),
                amount: money(Math.abs(difference)),
              })
        }
        primaryLabel={t('loans.adjust.save')}
        primaryDisabled={!digits || Number(digits) <= 0 || save.isPending}
        onPrimary={() =>
          save.mutate(withBankBalance(loan, now, Number(digits)), {
            onSuccess: () => {
              setAdjusting(false);
              say(t('loans.adjust.done'));
            },
            onError: () => {
              setAdjusting(false);
              say(failed(t('loans.saveFailed')));
            },
          })
        }
      />

      <LoanFlash />
    </Aurora>
  );
}
