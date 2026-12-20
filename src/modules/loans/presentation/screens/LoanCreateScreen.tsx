import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Aurora,
  DatePickerSheet,
  failed,
  InkButton,
  Segmented,
  Text,
} from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useTheme } from '@/shared/presentation/theme';
import { formatAmountDigits } from '@/shared/presentation/utils/formatMoney';

import { draftLoan, stateOf, type LoanKind, type NewLoan } from '../../domain';
import { LoanFlash, LoanHeader } from '../components/LoanParts';
import { today, useLoanActions } from '../hooks/useLoans';
import { useLoansStore } from '../stores/useLoansStore';
import { digitsOf, money, monthYear } from '../utils/format';

/** «5 dic 2020»: short enough to sit beside its label on a narrow phone. */
const shortDay = (iso: string, language: string) => {
  const [y = 2000, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d)
    .toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' })
    .replace(/ de /g, ' ')
    .replace('.', '');
};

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
 * A loan is created from what the person remembers without opening a statement:
 * how much, at what rate, for how long and since when.
 *
 * The payment, the pay day, what is left and the end date follow from those, and
 * are shown right here before saving so a slip in the rate is seen at once.
 */
export function LoanCreateScreen() {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const { create } = useLoanActions();
  const say = useLoansStore((state) => state.say);
  const now = today();

  const colombian = useCurrencyStore((state) => state.currency) === 'COP';
  const [pickedKind, setKind] = useState<LoanKind>('fixed');
  const kind: LoanKind = colombian ? pickedKind : 'fixed';
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const [inflation, setInflation] = useState('5');
  const [years, setYears] = useState('');
  const [disbursedOn, setDisbursedOn] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  const input: NewLoan | null = useMemo(() => {
    const filled =
      Number(amount) > 0 &&
      percent(rate) > 0 &&
      percent(rate) < 1 &&
      Number(years) >= 1 &&
      Number(years) <= 40 &&
      disbursedOn !== null;
    if (!filled || disbursedOn === null) return null;
    return {
      name: t('loans.defaultName'),
      kind,
      amount: Number(amount),
      rateEA: percent(rate),
      inflationEA: kind === 'uvr' ? percent(inflation) : 0,
      years: Number(years),
      disbursedOn,
    };
  }, [t, kind, amount, rate, inflation, years, disbursedOn]);

  const draft = input ? draftLoan(input) : null;
  const preview = draft ? stateOf({ id: 'preview', ...draft }, now) : null;

  const save = () => {
    if (!draft || create.isPending) return;
    create.mutate(draft, {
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

          {/* UVR is a Colombian unit: outside pesos every loan is a fixed
              payment, and a switch with one side would only be decoration. */}
          {colombian ? (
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
          ) : null}

          <View style={{ marginTop: 16, gap: 10 }}>
            <Field
              testID="loan-amount"
              label={t('loans.create.amount')}
              value={formatAmountDigits(amount)}
              onChangeText={(text) => setAmount(digitsOf(text))}
              placeholder="0"
            />
            <Field
              testID="loan-rate"
              label={t(kind === 'uvr' ? 'loans.create.rateUvr' : 'loans.create.rate')}
              value={rate}
              onChangeText={(text) => setRate(text.replace(/[^\d.,]/g, ''))}
              placeholder="11,2"
              // «E.A.» is how Colombia quotes a rate; elsewhere it is just yearly.
              suffix={t(
                colombian ? 'loans.create.rateSuffix' : 'loans.create.rateSuffixPlain',
              )}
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
              testID="loan-years"
              label={t('loans.create.years')}
              value={years}
              onChangeText={(text) => setYears(digitsOf(text).slice(0, 2))}
              placeholder="20"
              suffix={t('loans.create.yearsSuffix')}
            />
            <Pressable
              testID="loan-disbursed"
              accessibilityRole="button"
              accessibilityLabel={t('loans.create.disbursed')}
              onPress={() => setPicking(true)}
              style={({ pressed }) => ({
                minHeight: 54,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingHorizontal: 18,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.colors.borderSubtle,
                backgroundColor: theme.colors.bgSurface,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Text color={theme.colors.textSecondary} style={{ fontSize: 14.5 }}>
                {t('loans.create.disbursed')}
              </Text>
              <Text
                color={disbursedOn ? theme.colors.textPrimary : theme.colors.textTertiary}
                style={{ fontSize: 15, fontWeight: '500' }}
              >
                {disbursedOn
                  ? shortDay(disbursedOn, i18n.language)
                  : t('loans.create.pick')}
              </Text>
            </Pressable>
          </View>

          {draft && preview ? (
            <Text
              testID="loan-preview"
              color={theme.colors.textSecondary}
              style={{ fontSize: 13.5, marginTop: 16 }}
            >
              {preview.endDate
                ? t('loans.create.preview', {
                    payment: money(draft.payment),
                    date: monthYear(preview.endDate),
                  })
                : t('loans.paid')}
            </Text>
          ) : null}
        </ScrollView>
        <InkButton
          label={t('loans.create.save')}
          onPress={save}
          disabled={!draft}
          loading={create.isPending}
        />
      </SafeAreaView>
      <DatePickerSheet
        visible={picking}
        value={disbursedOn ?? now}
        today={now}
        yearJump
        title={t('loans.create.disbursed')}
        language={i18n.language}
        onClose={() => setPicking(false)}
        onSelect={(day) => {
          setDisbursedOn(day);
          setPicking(false);
        }}
      />
      <LoanFlash />
    </Aurora>
  );
}
