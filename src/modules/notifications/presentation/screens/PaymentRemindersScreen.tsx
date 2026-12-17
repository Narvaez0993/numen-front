import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { deviceRegistrar } from '@/core/di/container';
import {
  useLoanActions,
  useLoansQuery,
} from '@/modules/loans/presentation/hooks/useLoans';
import { useUpdateSubscription } from '@/modules/subscriptions/presentation/hooks/useSubscriptionMutations';
import { useSubscriptions } from '@/modules/subscriptions/presentation/hooks/useSubscriptions';
import {
  Aurora,
  Icon,
  RetryState,
  Text,
  Toast,
  failed,
} from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { fromIsoDate, toIsoDate } from '@/shared/presentation/utils/dates';

import type { ReminderSettings, RemindWhen } from '../../domain';
import { HourPickerSheet } from '../components/HourPickerSheet';
import { RemindPickerSheet } from '../components/RemindPickerSheet';
import { usePushPermission } from '../hooks/usePushPermission';
import {
  useReminderSettings,
  useSaveReminderSettings,
} from '../hooks/useReminderSettings';
import { cadenceLabel, hourLabel, remindLabel } from '../utils/labels';

/** One recurring payment of either kind, as this list needs it. */
type Payment = {
  key: string;
  kind: 'subscription' | 'loan';
  id: string;
  name: string;
  cadence: string;
  remind: RemindWhen;
};

type Picker =
  | { type: 'hour' }
  | { type: 'default' }
  | { type: 'payment'; payment: Payment }
  | null;

/**
 * «Avisos de pagos»: whether the phone is told about what is coming, at what
 * hour, and how early for each payment.
 *
 * Three decisions for everything and one per payment, all on one screen: the
 * person who wants the rent a week ahead and the gym not at all sees both rows
 * at once, without opening each payment to find out what it is set to.
 */
export function PaymentRemindersScreen() {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const today = useMemo(() => toIsoDate(new Date()), []);

  const settings = useReminderSettings();
  const saveSettings = useSaveReminderSettings();
  const { permission, request } = usePushPermission();
  const subscriptions = useSubscriptions(today);
  const loans = useLoansQuery();
  const updateSubscription = useUpdateSubscription();
  const loanActions = useLoanActions();

  const [picker, setPicker] = useState<Picker>(null);
  const [toast, setToast] = useState<string | null>(null);

  const saveFailed = () => setToast(failed(t('reminders.saveFailed')));

  const payments = useMemo<Payment[]>(
    () => [
      ...(subscriptions.data?.subscriptions ?? [])
        .filter((subscription) => subscription.active)
        .map((subscription) => ({
          key: `subscription:${subscription.id}`,
          kind: 'subscription' as const,
          id: subscription.id,
          name: subscription.name,
          cadence: cadenceLabel(
            t,
            subscription.frequency,
            fromIsoDate(
              subscription.nextChargeOn ?? subscription.firstChargeOn,
            ).getDate(),
          ),
          remind: subscription.remind,
        })),
      ...(loans.data ?? []).map((loan) => ({
        key: `loan:${loan.id}`,
        kind: 'loan' as const,
        id: loan.id,
        name: loan.name,
        cadence: cadenceLabel(t, 'monthly', loan.payDay),
        remind: loan.remind,
      })),
    ],
    [subscriptions.data, loans.data, t],
  );

  if (settings.isError) {
    return (
      <SafeAreaView
        edges={['top']}
        style={{ flex: 1, backgroundColor: theme.colors.bgBase }}
      >
        <RetryState
          titleKey="reminders.error.title"
          retryKey="reminders.error.retry"
          onRetry={() => void settings.refetch()}
        />
      </SafeAreaView>
    );
  }

  if (!settings.data) {
    return (
      <SafeAreaView
        edges={['top']}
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

  const current = settings.data;
  const save = (next: ReminderSettings) =>
    saveSettings.mutate(next, { onError: saveFailed });

  // On only when it is true end to end: the account wants them AND the phone
  // lets them through. A switch that reads "on" while nothing arrives is worse
  // than one that reads "off".
  const on = current.enabled && permission === 'granted';

  const toggle = async (next: boolean) => {
    if (!next) {
      save({ ...current, enabled: false });
      return;
    }
    let allowed = permission;
    if (allowed !== 'granted' && allowed !== 'denied') allowed = await request();
    if (allowed !== 'granted') return;
    await deviceRegistrar.register(t('reminders.channel'));
    save({ ...current, enabled: true });
  };

  const setPaymentRemind = (payment: Payment, remind: RemindWhen) => {
    if (payment.kind === 'subscription') {
      updateSubscription.mutate(
        { id: payment.id, patch: { remind } },
        { onError: saveFailed },
      );
      return;
    }
    const loan = loans.data?.find((one) => one.id === payment.id);
    if (loan) loanActions.save.mutate({ ...loan, remind }, { onError: saveFailed });
  };

  return (
    <Aurora>
      <ScrollView
        style={{ marginTop: insets.top }}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 26 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingHorizontal: 22 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.bgFloat,
              borderWidth: 1,
              borderColor: theme.colors.borderSubtle,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Icon
              name="arrow-left"
              size={16}
              stroke={2}
              color={theme.colors.textSecondary}
            />
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: 26, paddingTop: 24 }}>
          <Text style={{ fontSize: 30, fontWeight: '600', letterSpacing: -0.8 }}>
            {t('reminders.title')}
          </Text>
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 14.5, lineHeight: 21, marginTop: 8 }}
          >
            {t('reminders.subtitle')}
          </Text>
        </View>

        <View style={{ paddingHorizontal: 26, paddingTop: 22 }}>
          <ReminderRow
            title={t('reminders.enabled.title')}
            subtitle={t('reminders.enabled.subtitle')}
            right={
              <Switch
                accessibilityLabel={t('reminders.enabled.title')}
                value={on}
                disabled={saveSettings.isPending || permission === null}
                onValueChange={(next) => void toggle(next)}
                trackColor={{ false: theme.colors.bgFloat, true: theme.palette.acc }}
                thumbColor="#FFFFFF"
                ios_backgroundColor={theme.colors.bgFloat}
              />
            }
          />

          {permission === 'denied' ? (
            <View
              style={{
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: theme.colors.borderSubtle,
                gap: 4,
              }}
            >
              <Text
                color={theme.colors.textSecondary}
                style={{ fontSize: 13, lineHeight: 19 }}
              >
                {t('reminders.denied.body')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void Linking.openSettings()}
                style={({ pressed }) => ({
                  minHeight: 44,
                  justifyContent: 'center',
                  alignSelf: 'flex-start',
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text
                  color={theme.palette.acc2}
                  style={{ fontSize: 14, fontWeight: '500' }}
                >
                  {t('reminders.denied.open')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <ReminderRow
            title={t('reminders.hour.title')}
            subtitle={t('reminders.hour.subtitle')}
            value={hourLabel(current.hour, i18n.language)}
            onPress={() => setPicker({ type: 'hour' })}
          />
          <ReminderRow
            title={t('reminders.default.title')}
            subtitle={t('reminders.default.subtitle')}
            value={remindLabel(t, current.defaultRemind)}
            last
            onPress={() => setPicker({ type: 'default' })}
          />
        </View>

        <View style={{ paddingHorizontal: 26, paddingTop: 30 }}>
          <Text
            variant="micro"
            uppercase
            color={theme.colors.textTertiary}
            style={{ letterSpacing: 2.2, marginBottom: 4 }}
          >
            {t('reminders.payments.label')}
          </Text>

          {payments.length === 0 ? (
            <Text
              color={theme.colors.textTertiary}
              style={{ fontSize: 13, lineHeight: 19, paddingVertical: 16 }}
            >
              {t('reminders.payments.empty')}
            </Text>
          ) : (
            payments.map((payment, index) => (
              <ReminderRow
                key={payment.key}
                title={payment.name}
                subtitle={payment.cadence}
                value={remindLabel(t, payment.remind)}
                last={index === payments.length - 1}
                onPress={() => setPicker({ type: 'payment', payment })}
              />
            ))
          )}
        </View>
      </ScrollView>

      <HourPickerSheet
        visible={picker?.type === 'hour'}
        value={current.hour}
        onChange={(hour) => save({ ...current, hour })}
        onClose={() => setPicker(null)}
      />
      <RemindPickerSheet
        visible={picker?.type === 'default'}
        value={current.defaultRemind}
        allowNone={false}
        onChange={(defaultRemind) => save({ ...current, defaultRemind })}
        onClose={() => setPicker(null)}
      />
      <RemindPickerSheet
        visible={picker?.type === 'payment'}
        value={picker?.type === 'payment' ? picker.payment.remind : null}
        footnote={picker?.type === 'payment' && picker.payment.kind === 'subscription'}
        onChange={(remind) => {
          if (picker?.type === 'payment') setPaymentRemind(picker.payment, remind);
        }}
        onClose={() => setPicker(null)}
      />

      <Toast
        visible={toast !== null}
        message={toast ?? ''}
        onDismiss={() => setToast(null)}
        durationMs={2500}
      />
    </Aurora>
  );
}

/**
 * A line of this screen: what it is, a quieter line saying what it does, and on
 * the right either its current answer or a control. No icon and no box — the
 * rows are told apart by their words, and the hairline is the only furniture.
 */
function ReminderRow({
  title,
  subtitle,
  value,
  right,
  last = false,
  onPress,
}: {
  title: string;
  subtitle: string;
  value?: string;
  right?: React.ReactNode;
  last?: boolean;
  onPress?: () => void;
}) {
  const { theme } = useTheme();

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `${title}, ${value ?? ''}` : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 60,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: theme.colors.borderSubtle,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: 14.5 }}>
          {title}
        </Text>
        <Text
          numberOfLines={1}
          color={theme.colors.textTertiary}
          style={{ fontSize: 12, marginTop: 3 }}
        >
          {subtitle}
        </Text>
      </View>
      {value !== undefined ? (
        <Text color={theme.colors.textSecondary} style={{ fontSize: 13 }}>
          {value}
        </Text>
      ) : null}
      {right ?? null}
      {onPress ? (
        <Icon
          name="chevron-right"
          size={15}
          stroke={2}
          color={theme.colors.textTertiary}
        />
      ) : null}
    </Pressable>
  );
}
