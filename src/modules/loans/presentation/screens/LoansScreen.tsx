import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aurora, Icon, Text } from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';

import { stateOf } from '../../domain';
import { LoanHeader, QuietButton } from '../components/LoanParts';
import { today, useLoans } from '../hooks/useLoans';
import { money, monthYear } from '../utils/format';

import { LoanCreateScreen } from './LoanCreateScreen';

/** Every loan the person keeps. With none, it is the form to add the first. */
export function LoansScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const loans = useLoans();
  if (loans.length === 0) return <LoanCreateScreen />;
  const now = today();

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
            {t('loans.list.title')}
          </Text>
          <View style={{ marginTop: 16 }}>
            {loans.map((loan) => {
              const state = stateOf(loan, now);
              return (
                <Pressable
                  key={loan.id}
                  testID={`loan-row-${loan.id}`}
                  accessibilityRole="button"
                  onPress={() => router.push(`/loans/${loan.id}`)}
                  style={({ pressed }) => ({
                    minHeight: 72,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    borderBottomWidth: 1,
                    borderColor: theme.colors.borderSubtle,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ fontSize: 15.5, fontWeight: '500' }}>
                      {loan.name}
                      {loan.bank ? ` · ${loan.bank}` : ''}
                    </Text>
                    <Text color={theme.colors.textSecondary} style={{ fontSize: 13 }}>
                      {state.endDate
                        ? t('loans.list.ends', { date: monthYear(state.endDate) })
                        : t('loans.neverEnds')}
                    </Text>
                  </View>
                  <Text tabular style={{ fontSize: 15 }}>
                    {money(state.terms.balance)}
                  </Text>
                  <Icon
                    name="chevron-right"
                    size={14}
                    stroke={2}
                    color={theme.colors.textTertiary}
                  />
                </Pressable>
              );
            })}
          </View>
          <View style={{ marginTop: 12 }}>
            <QuietButton
              label={t('loans.addAnother')}
              color={theme.palette.acc2}
              onPress={() => router.push('/loans/new')}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Aurora>
  );
}
