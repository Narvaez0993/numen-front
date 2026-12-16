import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Aurora,
  failed,
  InkButton,
  Segmented,
  Text,
} from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { formatAmountDigits } from '@/shared/presentation/utils/formatMoney';

import {
  annuity,
  draftLoan,
  monthlyRate,
  splitPayment,
  type LoanKind,
  type NewLoan,
} from '../../domain';
import { LoanFlash, LoanHeader } from '../components/LoanParts';
import { today, useLoanActions } from '../hooks/useLoans';
import { useLoansStore } from '../stores/useLoansStore';
import { digitsOf, money } from '../utils/format';

const percent = (text: string) => Number(text.replace(',', '.')) / 100;

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  suffix,
  keyboard = 'number-pad',
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  placeholder: string;
  suffix?: string;
  keyboard?: 'number-pad' | 'decimal-pad' | 'default';
  testID: string;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        minHeight: 54,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 18,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.borderSubtle,
        backgroundColor: theme.colors.bgSurface,
      }}
    >
      <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
        {label}
      </Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textTertiary}
        keyboardType={keyboard}
        style={{
          flex: 1,
          minHeight: 52,
          textAlign: 'right',
          fontSize: 15,
          color: theme.colors.textPrimary,
          fontFamily: 'Geist_500Medium',
          fontVariant: ['tabular-nums'],
        }}
      />
      {suffix ? (
        <Text
          color={theme.colors.textSecondary}
          style={{ fontSize: 14.5, marginLeft: 6 }}
        >
          {suffix}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * A loan is created from six things the statement already says.
 *
 * Nothing here asks for the schedule, the insurance or the end date: they follow
 * from these figures, and the person sees them on the next screen.
 */
export function LoanCreateScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { create } = useLoanActions();
  const say = useLoansStore((state) => state.say);

  const [kind, setKind] = useState<LoanKind>('fixed');
  const [bank, setBank] = useState('');
  const [balance, setBalance] = useState('');
  const [rate, setRate] = useState('');
  const [inflation, setInflation] = useState('5');
  const [payment, setPayment] = useState('');
  const [left, setLeft] = useState('');
  const [payDay, setPayDay] = useState('');

  const input: NewLoan = useMemo(
    () => ({
      name: t('loans.defaultName'),
      bank,
      kind,
      rateEA: percent(rate),
      inflationEA: kind === 'uvr' ? percent(inflation) : 0,
      balance: Number(balance),
      monthlyPayment: Number(payment),
      installmentsLeft: Number(left),
      payDay: Number(payDay),
    }),
    [t, bank, kind, rate, inflation, balance, payment, left, payDay],
  );

  const filled =
    input.balance > 0 &&
    input.rateEA > 0 &&
    input.rateEA < 1 &&
    input.monthlyPayment > 0 &&
    input.installmentsLeft > 0 &&
    input.installmentsLeft <= 600 &&
    input.payDay >= 1 &&
    input.payDay <= 31 &&
    bank.trim().length > 0;
  const split = filled ? splitPayment(input) : null;
  // A payment that does not cover the month's interest never ends the loan.
  const neverEnds =
    filled &&
    input.kind === 'fixed' &&
    input.monthlyPayment <= input.balance * monthlyRate(input.rateEA);
  const offBy =
    filled && split && split.insurance === 0
      ? input.monthlyPayment -
        annuity(input.balance, monthlyRate(input.rateEA), input.installmentsLeft)
      : 0;

  const save = () => {
    if (!filled || neverEnds || create.isPending) return;
    create.mutate(draftLoan(input, today()), {
      onSuccess: (loan) => router.replace(`/loans/${loan.id}`),
      onError: () => say(failed(t('loans.saveFailed'))),
    });
  };

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 22, paddingBottom: 12 }}>
        <LoanHeader />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          <Text
            style={{
              fontSize: 28,
              fontWeight: '500',
              letterSpacing: -0.6,
              marginTop: 12,
            }}
          >
            {t('loans.create.title')}
          </Text>
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 14.5, marginTop: 6 }}
          >
            {t('loans.create.sub')}
          </Text>

          <View style={{ marginTop: 20 }}>
            <Segmented
              options={[
                { value: 'fixed', label: t('loans.kind.fixed') },
                { value: 'uvr', label: t('loans.kind.uvr') },
              ]}
              value={kind}
              onChange={setKind}
            />
          </View>

          <View style={{ marginTop: 16, gap: 10 }}>
            <Field
              testID="loan-bank"
              label={t('loans.create.bank')}
              value={bank}
              onChangeText={setBank}
              placeholder="BBVA"
              keyboard="default"
            />
            <Field
              testID="loan-balance"
              label={t('loans.create.balance')}
              value={formatAmountDigits(balance)}
              onChangeText={(text) => setBalance(digitsOf(text))}
              placeholder="0"
            />
            <Field
              testID="loan-rate"
              label={t(kind === 'uvr' ? 'loans.create.rateUvr' : 'loans.create.rate')}
              value={rate}
              onChangeText={(text) => setRate(text.replace(/[^\d.,]/g, ''))}
              placeholder="11,2"
              suffix={t('loans.create.rateSuffix')}
              keyboard="decimal-pad"
            />
            {kind === 'uvr' ? (
              <Field
                testID="loan-inflation"
                label={t('loans.create.inflation')}
                value={inflation}
                onChangeText={(text) => setInflation(text.replace(/[^\d.,]/g, ''))}
                placeholder="5"
                suffix="%"
                keyboard="decimal-pad"
              />
            ) : null}
            <Field
              testID="loan-payment"
              label={t('loans.create.payment')}
              value={formatAmountDigits(payment)}
              onChangeText={(text) => setPayment(digitsOf(text))}
              placeholder="0"
            />
            <Field
              testID="loan-left"
              label={t('loans.create.left')}
              value={left}
              onChangeText={(text) => setLeft(digitsOf(text).slice(0, 3))}
              placeholder="168"
            />
            <Field
              testID="loan-payday"
              label={t('loans.create.payDay')}
              value={payDay}
              onChangeText={(text) => setPayDay(digitsOf(text).slice(0, 2))}
              placeholder="5"
            />
          </View>

          {neverEnds ? (
            <Text
              testID="loan-never-ends"
              color={theme.colors.accentCoral}
              style={{ fontSize: 13.5, marginTop: 16 }}
            >
              {t('loans.create.neverEnds')}
            </Text>
          ) : split && split.insurance > 0 ? (
            <Text
              testID="loan-insurance"
              color={theme.colors.textSecondary}
              style={{ fontSize: 13.5, marginTop: 16 }}
            >
              {t('loans.create.insurance', { amount: money(split.insurance) })}
            </Text>
          ) : filled && Math.abs(offBy) > input.monthlyPayment * 0.02 ? (
            <Text
              testID="loan-off"
              color={theme.colors.textSecondary}
              style={{ fontSize: 13.5, marginTop: 16 }}
            >
              {t('loans.create.off')}
            </Text>
          ) : null}
        </ScrollView>
        <InkButton
          label={t('loans.create.save')}
          onPress={save}
          disabled={!filled || neverEnds}
          loading={create.isPending}
        />
      </SafeAreaView>
      <LoanFlash />
    </Aurora>
  );
}
