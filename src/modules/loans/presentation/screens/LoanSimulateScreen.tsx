import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sizedAmount } from '@/shared/domain';
import {
  AmountSheet,
  Aurora,
  failed,
  InkButton,
  Segmented,
  Text,
} from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useTheme } from '@/shared/presentation/theme';

import {
  simulateMonthly,
  simulateOnce,
  simulateYearly,
  stateOf,
  withExtraMonthly,
  withPrepayment,
  type Outcome,
  type Prepayment,
} from '../../domain';
import { AmountSlider } from '../components/AmountSlider';
import {
  BalanceChart,
  LoanFlash,
  LoanHeader,
  QuietButton,
} from '../components/LoanParts';
import { today, useLoan, useLoanActions } from '../hooks/useLoans';
import { useLoansStore } from '../stores/useLoansStore';
import { millions, money, monthYear, span } from '../utils/format';

export type SimulateMode = 'once' | 'monthly' | 'yearly';

const round = (value: number, to: number) => Math.max(to, Math.round(value / to) * to);

function Option({
  selected,
  title,
  sub,
  saved,
  onPress,
  testID,
}: {
  selected: boolean;
  title: string;
  sub: string;
  saved: string;
  onPress: () => void;
  testID: string;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 68,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        borderBottomWidth: 1,
        borderColor: theme.colors.borderSubtle,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: selected ? 6 : 1.5,
          borderColor: selected ? theme.palette.acc : theme.colors.textTertiary,
        }}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15.5, fontWeight: selected ? '500' : '400' }}>
          {title}
        </Text>
        <Text color={theme.colors.textSecondary} style={{ fontSize: 13, marginTop: 3 }}>
          {sub}
        </Text>
      </View>
      <Text
        tabular
        color={selected ? theme.colors.accentMint : theme.colors.textSecondary}
        style={{ fontSize: 14 }}
      >
        {saved}
      </Text>
    </Pressable>
  );
}

/**
 * «What if I pay more?», answered with the loan's own figures.
 *
 * One amount, and what it buys: months of life back and interest not paid. A
 * one-off payment shows the two things a bank lets it do, side by side, because
 * the bank asks and rarely says which one saves more.
 */
export function LoanSimulateScreen({
  id,
  initial,
  amount: asked,
}: {
  id: string;
  initial?: SimulateMode;
  amount?: number;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { loan, loading } = useLoan(id);
  const { save } = useLoanActions();
  const say = useLoansStore((state) => state.say);

  const [mode, setMode] = useState<SimulateMode>(initial ?? 'once');
  const [amounts, setAmounts] = useState<Record<SimulateMode, number | null>>({
    once: asked && asked > 0 ? asked : null,
    monthly: null,
    yearly: null,
  });
  const [use, setUse] = useState<Prepayment['mode']>('term');
  const [typing, setTyping] = useState(false);
  const [digits, setDigits] = useState('');
  const currency = useCurrencyStore((s) => s.currency);

  // A loan that is gone (deleted, or another account's) has nothing to show.
  if (loading) return <Aurora>{null}</Aurora>;
  if (!loan) return <Redirect href="/" />;
  const now = today();
  const state = stateOf(loan, now);
  const balance = state.terms.balance;
  // The steps were written in pesos; another currency moves in its own round
  // figures of about the same size.
  const steps: Record<SimulateMode, number> = {
    once: sizedAmount(500_000, currency),
    monthly: sizedAmount(50_000, currency),
    yearly: sizedAmount(100_000, currency),
  };
  const limits: Record<SimulateMode, { max: number; step: number; start: number }> = {
    once: {
      max: round(balance * 0.2, steps.once),
      step: steps.once,
      start: Math.min(
        round(balance * 0.035, steps.once),
        round(balance * 0.2, steps.once),
      ),
    },
    monthly: {
      max: round(loan.payment, steps.monthly),
      step: steps.monthly,
      start: round(loan.payment / 10, steps.monthly),
    },
    yearly: {
      max: round(loan.payment * 4, steps.yearly),
      step: steps.yearly,
      start: round(loan.payment, steps.yearly),
    },
  };
  const limit = limits[mode];
  const amount = Math.min(amounts[mode] ?? limit.start, Math.round(balance));
  const setAmount = (next: number) => setAmounts((all) => ({ ...all, [mode]: next }));

  const once = simulateOnce(loan, now, amount);
  const result: Outcome =
    mode === 'once'
      ? once[use]
      : mode === 'monthly'
        ? simulateMonthly(loan, now, amount)
        : simulateYearly(loan, now, amount);
  const endYear = state.endDate ? Number(state.endDate.slice(0, 4)) : 0;
  const thisYear = Number(now.slice(0, 4));

  const store = (next: typeof loan, done: string) =>
    save.mutate(next, {
      onSuccess: () => {
        say(done);
        router.back();
      },
      onError: () => say(failed(t('loans.saveFailed'))),
    });
  const applyOnce = () =>
    store(
      withPrepayment(loan, now, { id: `${Date.now().toString(36)}`, amount, mode: use }),
      use === 'term' && once.term.monthsEarlier > 0
        ? t('loans.simulate.doneTerm', {
            amount: money(amount),
            span: span(once.term.monthsEarlier, t),
          })
        : t('loans.simulate.done', { amount: money(amount) }),
    );
  const applyMonthly = () =>
    store(
      withExtraMonthly(loan, loan.extraMonthly + amount),
      t('loans.simulate.doneMonthly', { amount: money(amount) }),
    );

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 22, paddingBottom: 12 }}>
        <LoanHeader />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
        >
          <Text
            style={{
              fontSize: 27,
              fontWeight: '400',
              letterSpacing: -0.5,
              marginTop: 12,
            }}
          >
            {t('loans.simulate.title')}
          </Text>
          <View style={{ marginTop: 18 }}>
            <Segmented
              options={[
                { value: 'once', label: t('loans.simulate.once') },
                { value: 'monthly', label: t('loans.simulate.monthly') },
                { value: 'yearly', label: t('loans.simulate.yearly') },
              ]}
              value={mode}
              onChange={setMode}
            />
          </View>

          <Pressable
            testID="simulate-amount"
            accessibilityRole="button"
            accessibilityLabel={t('loans.simulate.type')}
            onPress={() => {
              setDigits(String(amount));
              setTyping(true);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              marginTop: 22,
              minHeight: 52,
            }}
          >
            <Text
              tabular
              style={{ fontSize: 40, fontWeight: '600', letterSpacing: -1.4 }}
            >
              {money(amount)}
            </Text>
            <Text
              color={theme.colors.textSecondary}
              style={{ fontSize: 12.5, paddingBottom: 9 }}
            >
              {t(`loans.simulate.hint.${mode}`)}
            </Text>
          </Pressable>
          <AmountSlider
            label={t('loans.simulate.type')}
            value={amount}
            max={Math.max(limit.max, amount)}
            step={limit.step}
            onChange={(next) => setAmount(Math.min(next, Math.round(balance)))}
          />

          {state.rows.length > 0 ? (
            <View style={{ marginTop: 14 }}>
              <BalanceChart
                start={balance}
                height={92}
                lines={[
                  { balances: state.rows.map((row) => row.balance), faint: true },
                  { balances: result.balances },
                ]}
                months={state.rows.length}
                width={width - 44}
                labels={[
                  t('loans.chart.today'),
                  String(Math.round((thisYear + endYear) / 2)),
                  String(endYear),
                ]}
              />
            </View>
          ) : null}

          {mode === 'once' ? (
            <View accessibilityRole="radiogroup" style={{ marginTop: 6 }}>
              <Option
                testID="simulate-term"
                selected={use === 'term'}
                title={t('loans.simulate.term')}
                sub={
                  once.term.endDate
                    ? t('loans.simulate.termSub', {
                        date: monthYear(once.term.endDate),
                        span: span(once.term.monthsEarlier, t),
                      })
                    : ''
                }
                saved={t('loans.simulate.saves', { amount: millions(once.term.saved) })}
                onPress={() => setUse('term')}
              />
              <Option
                testID="simulate-payment"
                selected={use === 'payment'}
                title={t('loans.simulate.payment')}
                sub={t('loans.simulate.paymentSub', {
                  monthly: money(once.payment.monthly),
                  less: money(
                    state.terms.payment +
                      loan.insurance +
                      loan.extraMonthly -
                      once.payment.monthly,
                  ),
                })}
                saved={t('loans.simulate.saves', {
                  amount: millions(once.payment.saved),
                })}
                onPress={() => setUse('payment')}
              />
            </View>
          ) : result.endDate && amount > 0 ? (
            <View style={{ marginTop: 18 }}>
              <Text
                testID="simulate-result"
                style={{ fontSize: 21, letterSpacing: -0.3 }}
              >
                {t('loans.endsIn', { date: monthYear(result.endDate) })}
              </Text>
              <Text
                color={theme.colors.textSecondary}
                style={{ fontSize: 14.5, marginTop: 6 }}
              >
                {t('loans.simulate.result', {
                  span: span(result.monthsEarlier, t),
                  amount: money(result.saved),
                })}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {mode === 'once' ? (
          <InkButton
            label={t('loans.simulate.applyOnce')}
            onPress={applyOnce}
            disabled={amount <= 0}
            loading={save.isPending}
          />
        ) : mode === 'monthly' ? (
          <InkButton
            label={t('loans.simulate.applyMonthly')}
            onPress={applyMonthly}
            disabled={amount <= 0}
            loading={save.isPending}
          />
        ) : null}
        <QuietButton label={t('loans.simulate.close')} onPress={() => router.back()} />
      </SafeAreaView>

      <AmountSheet
        visible={typing}
        onClose={() => setTyping(false)}
        header={
          <Text style={{ fontSize: 19, fontWeight: '500', letterSpacing: -0.2 }}>
            {t(`loans.simulate.ask.${mode}`)}
          </Text>
        }
        digits={digits}
        onDigits={setDigits}
        maxDigits={11}
        primaryLabel={t('loans.simulate.see')}
        primaryDisabled={!digits}
        onPrimary={() => {
          setAmount(Math.min(Number(digits), Math.round(balance)));
          setTyping(false);
        }}
      />
      <LoanFlash />
    </Aurora>
  );
}
