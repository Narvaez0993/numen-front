import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { useAuthStore } from '@/modules/auth/presentation';
import { CategoryPicker } from '@/modules/categories/presentation/components/CategoryPicker';
import { useCategories } from '@/modules/categories/presentation/hooks/useCategories';
import type { SourceRef } from '@/modules/movements/domain';
import { useCreateMovement } from '@/modules/movements/presentation/hooks/useCreateMovement';
import { useInstallment } from '@/modules/loans/presentation/hooks/useInstallment';
import {
  Aurora,
  ChooseSheet,
  DatePickerSheet,
  Icon,
  InkButton,
  Text,
} from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { capitalized, dayLabel, toIsoDate } from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { toNewMovement, type Suggestion } from '../../domain';
import { PaymentCard } from '../components/PaymentCard';
import { useDetected } from '../hooks/useDetected';
import { useDetectedStore, type WaitingPayment } from '../stores/useDetectedStore';

/** What the person changed on a payment before saving it. */
type Draft = {
  description?: string;
  categoryId?: string | null;
  source?: SourceRef | null;
  destination?: SourceRef | null;
  occurredOn?: string;
  /** «Fue un gasto» / «Es otro gasto»: the doubt was answered, treat it as spending. */
  asExpense?: boolean;
};

type Picker = { id: string; field: 'category' | 'source' | 'destination' | 'day' } | null;

const refKey = (ref: SourceRef | null) => (ref ? `${ref.type}:${ref.id}` : null);

/** Short and header-safe: the notification's own key can be long and odd. */
function idempotencyKey(id: string): string {
  let hash = 5381;
  for (let index = 0; index < id.length; index += 1) {
    hash = ((hash << 5) + hash + id.charCodeAt(index)) >>> 0;
  }
  return `detected-${hash.toString(16)}-${id.length}`;
}

function withDraft(suggestion: Suggestion, draft: Draft | undefined): Suggestion {
  if (!draft) return suggestion;
  const asExpense = draft.asExpense === true;
  return {
    ...suggestion,
    type: asExpense ? 'expense' : suggestion.type,
    description: draft.description ?? suggestion.description,
    categoryId: draft.categoryId !== undefined ? draft.categoryId : suggestion.categoryId,
    source: draft.source !== undefined ? draft.source : suggestion.source,
    destination: asExpense
      ? null
      : draft.destination !== undefined
        ? draft.destination
        : suggestion.destination,
    doubt: asExpense ? { reason: 'new' } : suggestion.doubt,
    payment: draft.occurredOn
      ? { ...suggestion.payment, occurredOn: draft.occurredOn }
      : suggestion.payment,
  };
}

/**
 * Reviewing what the bank said.
 *
 * The clear ones come first, all at once: a list with one button, because
 * someone with forty payments will not tap forty cards. Then the ones the app
 * is unsure about, one card each, because each of those is a real question.
 */
export function DetectedReviewScreen() {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const today = useMemo(() => toIsoDate(new Date()), []);
  const userId = useAuthStore((s) => s.session?.userId ?? null);
  const detected = useDetected();
  const accounts = useAccounts();
  const categories = useCategories();
  const createMovement = useCreateMovement();
  const resolve = useDetectedStore((s) => s.resolve);
  const setLastReview = useDetectedStore((s) => s.setLastReview);

  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [unchecked, setUnchecked] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [picker, setPicker] = useState<Picker>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // What this visit saved and discarded: Home offers to take it back.
  const session = useRef<{
    movementIds: string[];
    payments: WaitingPayment[];
    saved: { name: string; amount: number }[];
    reviewed: number;
  }>({
    movementIds: [],
    payments: [],
    saved: [],
    reviewed: 0,
  });

  const installmentOf = useInstallment();

  // A transfer the bank gave no name to still needs one to be saved.
  const named = (s: Suggestion): Suggestion => {
    const merged = withDraft(s, drafts[s.payment.id]);
    const untouched = drafts[s.payment.id]?.description === undefined;
    if (merged.type !== 'transfer' || merged.description !== '' || !untouched)
      return merged;
    return { ...merged, description: t(`detected.defaults.${merged.payment.kind}`) };
  };
  const clear = detected.clear.map(named);
  const doubtful = detected.doubtful.map(named);
  const total = detected.count;

  const finish = () => {
    setLastReview(session.current.reviewed > 0 ? { ...session.current } : null);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Nothing left: the visit is over.
  const done = detected.ready && total === 0;
  useEffect(() => {
    if (done) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const patch = (id: string, change: Draft) =>
    setDrafts((all) => ({ ...all, [id]: { ...all[id], ...change } }));

  const remember = (suggestion: Suggestion) => {
    if (userId) session.current.payments.push({ ...suggestion.payment, userId });
    session.current.reviewed += 1;
  };

  const discard = (suggestion: Suggestion) => {
    setError(null);
    remember(suggestion);
    resolve([suggestion.payment.id]);
  };

  const save = async (suggestion: Suggestion): Promise<boolean> => {
    const movement = toNewMovement(suggestion);
    if (!movement) return false;
    try {
      const saved = await createMovement.mutateAsync({
        movement,
        idempotencyKey: idempotencyKey(suggestion.payment.id),
      });
      session.current.movementIds.push(saved.id);
      session.current.saved.push({
        name: suggestion.description.trim(),
        amount: suggestion.payment.amount,
      });
      remember(suggestion);
      resolve([suggestion.payment.id]);
      return true;
    } catch {
      setError(t('detected.error'));
      return false;
    }
  };

  const saveOne = async (suggestion: Suggestion) => {
    setBusy(true);
    setError(null);
    await save(suggestion);
    setBusy(false);
  };

  const saveClear = async () => {
    setBusy(true);
    setError(null);
    for (const suggestion of clear) {
      if (unchecked.includes(suggestion.payment.id)) {
        discard(suggestion);
        continue;
      }
      // Stop at the first one that fails: the rest stay waiting, nothing is lost.
      if (!(await save(suggestion))) break;
    }
    setBusy(false);
  };

  const categoryOf = (id: string | null) =>
    (categories.data ?? []).find((category) => category.id === id) ?? null;

  const sourceName = (ref: SourceRef | null): string | null => {
    if (!ref) return null;
    if (ref.type === 'credit_card') {
      return accounts.data?.creditCards.find((card) => card.id === ref.id)?.name ?? null;
    }
    return accounts.data?.accounts.find((account) => account.id === ref.id)?.name ?? null;
  };

  const whenOf = (suggestion: Suggestion): string => {
    const day = capitalized(
      dayLabel(suggestion.payment.occurredOn, today, i18n.language),
    );
    const posted = new Date(suggestion.payment.postedAt);
    if (toIsoDate(posted) !== suggestion.payment.occurredOn) return day;
    const time = posted.toLocaleTimeString(i18n.language, {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${day} · ${time}`;
  };

  const all = [...clear, ...doubtful];
  const picking = picker ? (all.find((s) => s.payment.id === picker.id) ?? null) : null;
  const editingOne = editing
    ? (clear.find((s) => s.payment.id === editing) ?? null)
    : null;
  const showList = clear.length > 0 && editingOne === null;
  const current = editingOne ?? (clear.length === 0 ? (doubtful[0] ?? null) : null);

  const card = (suggestion: Suggestion) => {
    const id = suggestion.payment.id;
    const doubt = editingOne ? null : suggestion.doubt;
    const ready = toNewMovement(suggestion) !== null;
    const category = categoryOf(suggestion.categoryId);
    const twin =
      doubt?.reason === 'duplicate'
        ? {
            when: capitalized(
              dayLabel(suggestion.payment.occurredOn, today, i18n.language),
            ),
          }
        : null;

    const sourcePill = {
      label: t('detected.card.account'),
      value: sourceName(suggestion.source),
      placeholder: t('detected.card.pickAccount'),
      onPress: () => setPicker({ id, field: 'source' as const }),
    };
    const pills =
      suggestion.type === 'transfer'
        ? [
            sourcePill,
            {
              label: t('detected.card.to'),
              value: sourceName(suggestion.destination),
              placeholder: t('detected.card.pickTo'),
              onPress: () => setPicker({ id, field: 'destination' as const }),
            },
          ]
        : [
            {
              label: t('detected.card.category'),
              value: category?.name ?? null,
              placeholder: t('detected.card.pickCategory'),
              onPress: () => setPicker({ id, field: 'category' as const }),
            },
            sourcePill,
          ];

    const buttons = (() => {
      if (editingOne) {
        return {
          primary: {
            label: t('detected.edit.done'),
            onPress: () => setEditing(null),
            disabled: !ready,
          },
          secondary: {
            label: t('detected.edit.skip'),
            onPress: () => {
              setUnchecked((ids) => (ids.includes(id) ? ids : [...ids, id]));
              setEditing(null);
            },
          },
        };
      }
      if (doubt?.reason === 'duplicate') {
        return {
          primary: {
            label: t('detected.duplicate.same'),
            onPress: () => discard(suggestion),
          },
          secondary: {
            label: t('detected.duplicate.other'),
            onPress: () =>
              ready ? void saveOne(suggestion) : patch(id, { asExpense: true }),
          },
        };
      }
      if (doubt?.reason === 'own_money') {
        return {
          primary: {
            label: t('detected.own.yes'),
            onPress: () => void saveOne(suggestion),
            disabled: !ready,
            loading: busy,
          },
          secondary: {
            label: t('detected.own.no'),
            onPress: () => patch(id, { asExpense: true }),
          },
        };
      }
      return {
        primary: {
          label: t('detected.card.save'),
          onPress: () => void saveOne(suggestion),
          disabled: !ready,
          loading: busy,
        },
        secondary: {
          label: t('detected.card.notExpense'),
          onPress: () => discard(suggestion),
        },
      };
    })();

    const installment = installmentOf(suggestion.payment.amount);

    return (
      <PaymentCard
        key={id}
        icon={suggestion.type === 'transfer' ? 'transfer' : (category?.icon ?? 'tag')}
        name={suggestion.description}
        onName={(description) => patch(id, { description })}
        when={whenOf(suggestion)}
        onWhen={() => setPicker({ id, field: 'day' })}
        amount={suggestion.payment.amount}
        behind={editingOne ? 0 : doubtful.length - 1}
        middle={
          twin ? (
            <Text
              color={theme.colors.textSecondary}
              style={{ fontSize: 14, textAlign: 'center' }}
            >
              {t('detected.duplicate.hint', {
                when: twin.when.toLowerCase(),
                amount: formatMoney(suggestion.payment.amount),
              })}
            </Text>
          ) : doubt?.reason === 'own_money' ? (
            <Text
              color={theme.colors.textSecondary}
              style={{ fontSize: 14, textAlign: 'center' }}
            >
              {t('detected.own.hint')}
            </Text>
          ) : installment ? (
            <Text
              testID="detected-installment"
              color={theme.colors.textSecondary}
              style={{ fontSize: 14, textAlign: 'center' }}
            >
              {t('loans.installment', {
                amount: formatMoney(Math.round(installment.principal)),
              })}
            </Text>
          ) : null
        }
        pills={pills}
        primary={buttons.primary}
        secondary={buttons.secondary}
        error={error}
      />
    );
  };

  const checked = clear.filter((s) => !unchecked.includes(s.payment.id));
  const sourceOptions = [
    ...(accounts.data?.accounts ?? []).map((account) => ({
      value: `account:${account.id}`,
      label: account.name,
    })),
    ...((picker?.field === 'source' && picking?.type === 'expense') ||
    (picker?.field === 'destination' && picking?.payment.kind === 'card_payment')
      ? (accounts.data?.creditCards ?? []).map((card) => ({
          value: `credit_card:${card.id}`,
          label: card.name,
        }))
      : []),
  ];

  return (
    <Aurora>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 20, paddingBottom: 8 }}>
        <View
          style={{
            height: 56,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Pressable
            testID="detected-close"
            accessibilityRole="button"
            accessibilityLabel={t('detected.close')}
            onPress={editingOne ? () => setEditing(null) : finish}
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
              name={editingOne ? 'chevron-left' : 'x'}
              size={18}
              stroke={2}
              color={theme.colors.textPrimary}
            />
          </Pressable>
          {!showList && !editingOne && doubtful.length > 1 ? (
            <Text color={theme.colors.textSecondary} style={{ fontSize: 13.5 }}>
              {t('detected.left', { count: doubtful.length })}
            </Text>
          ) : null}
        </View>

        {showList ? (
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 28,
                fontWeight: '600',
                letterSpacing: -0.6,
                marginTop: 12,
              }}
            >
              {t('detected.list.title', { count: clear.length })}
            </Text>
            <Text
              color={theme.colors.textSecondary}
              style={{ fontSize: 14.5, marginTop: 6 }}
            >
              {t('detected.list.sub')}
            </Text>
            <ScrollView
              style={{ flex: 1, marginTop: 14 }}
              showsVerticalScrollIndicator={false}
            >
              {clear.map((suggestion, index) => {
                const id = suggestion.payment.id;
                const on = !unchecked.includes(id);
                return (
                  <View
                    key={id}
                    style={{
                      minHeight: 64,
                      flexDirection: 'row',
                      alignItems: 'center',
                      borderBottomWidth: index === clear.length - 1 ? 0 : 1,
                      borderBottomColor: theme.colors.borderSubtle,
                      opacity: on ? 1 : 0.45,
                    }}
                  >
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={suggestion.description}
                      onPress={() =>
                        setUnchecked((ids) =>
                          on ? [...ids, id] : ids.filter((other) => other !== id),
                        )
                      }
                      style={{ width: 44, height: 64, justifyContent: 'center' }}
                    >
                      <View
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 12,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: on ? theme.palette.acc : 'transparent',
                          borderWidth: on ? 0 : 1.5,
                          borderColor: theme.colors.textTertiary,
                        }}
                      >
                        {on ? (
                          <Icon
                            name="check"
                            size={14}
                            stroke={2.6}
                            color={theme.colors.bgBase}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityHint={t('detected.list.editHint')}
                      onPress={() => setEditing(id)}
                      style={({ pressed }) => ({
                        flex: 1,
                        minHeight: 64,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 15.5, fontWeight: '500' }}
                        >
                          {suggestion.description}
                        </Text>
                        <Text
                          numberOfLines={1}
                          color={theme.colors.textSecondary}
                          style={{ fontSize: 13 }}
                        >
                          {on
                            ? [
                                categoryOf(suggestion.categoryId)?.name,
                                sourceName(suggestion.source),
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : t('detected.list.off')}
                        </Text>
                      </View>
                      <Text tabular style={{ fontSize: 15.5, fontWeight: '500' }}>
                        {formatMoney(suggestion.payment.amount)}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
            {error ? (
              <Text
                color={theme.colors.accentCoral}
                style={{ fontSize: 13, textAlign: 'center', marginBottom: 10 }}
              >
                {error}
              </Text>
            ) : null}
            <InkButton
              label={
                checked.length === 0
                  ? t('detected.list.none')
                  : t('detected.list.save', { count: checked.length })
              }
              onPress={() => void saveClear()}
              loading={busy}
            />
            <Text
              color={theme.colors.textSecondary}
              style={{ fontSize: 13, textAlign: 'center', minHeight: 48, paddingTop: 12 }}
            >
              {doubtful.length > 0
                ? t('detected.list.after', { count: doubtful.length })
                : ''}
            </Text>
          </View>
        ) : current ? (
          card(current)
        ) : null}
      </SafeAreaView>

      <CategoryPicker
        visible={picker?.field === 'category'}
        flow="expense"
        categories={(categories.data ?? []).filter(
          (category) => category.flow === 'expense',
        )}
        frequent={[]}
        value={picking?.categoryId ?? null}
        context={
          picking
            ? `${formatMoney(picking.payment.amount)} · ${picking.description}`
            : null
        }
        onChange={(categoryId) => {
          if (picker && categoryId) patch(picker.id, { categoryId });
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
      <ChooseSheet
        visible={picker?.field === 'source' || picker?.field === 'destination'}
        title={t(
          picker?.field === 'destination' ? 'detected.card.to' : 'detected.card.account',
        )}
        options={sourceOptions}
        value={
          picking
            ? refKey(
                picker?.field === 'destination' ? picking.destination : picking.source,
              )
            : null
        }
        onChange={(next) => {
          if (picker) {
            const [type, ...rest] = next.split(':');
            const ref = { type: type as SourceRef['type'], id: rest.join(':') };
            patch(
              picker.id,
              picker.field === 'destination' ? { destination: ref } : { source: ref },
            );
          }
          setPicker(null);
        }}
        onClose={() => setPicker(null)}
      />
      <DatePickerSheet
        visible={picker?.field === 'day'}
        value={picking?.payment.occurredOn ?? today}
        today={today}
        title={t('detected.card.day')}
        language={i18n.language}
        onClose={() => setPicker(null)}
        onSelect={(occurredOn) => {
          if (picker) patch(picker.id, { occurredOn });
          setPicker(null);
        }}
      />
    </Aurora>
  );
}
