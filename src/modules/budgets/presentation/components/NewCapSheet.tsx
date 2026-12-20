import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { useCategories } from '@/modules/categories/presentation/hooks/useCategories';
import { matchCategories } from '@/modules/categories/presentation/utils/matchCategories';
import {
  AmountInput,
  EntryFooter,
} from '@/modules/expenses/presentation/components/EntryParts';
import { useMovements } from '@/modules/movements/presentation/hooks/useMovements';
import { useMovementsSummary } from '@/modules/movements/presentation/hooks/useMovementsSummary';
import { type CurrencyCode, currencyOr } from '@/shared/domain';
import {
  Icon,
  SheetHeaderButton,
  SheetShell,
  Text,
} from '@/shared/presentation/components';
import { SHEET_TOP } from '@/shared/presentation/components/SheetShell';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';
import { withAlpha } from '@/shared/presentation/theme/tokens';
import {
  monthName,
  monthRange,
  shiftMonth,
  toIsoDate,
} from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import {
  BudgetAlreadyExistsError,
  BudgetLimitReachedError,
  type NewBudget,
} from '../../domain';
import { useCreateBudget } from '../hooks/useBudgetMutations';
import { useBudgets } from '../hooks/useBudgets';
import { useNewCapStore } from '../stores/useNewCapStore';
import {
  type CapKind,
  capStatus,
  capStatusLine,
  capsOf,
  monthPace,
  previewCap,
} from '../utils/caps';

import { CapBar } from './CapBar';

type Step = 'kind' | 'pick' | 'amount';

/** What the user chose to watch, with the words the last step and the list need. */
type Target = {
  kind: CapKind;
  refId: string;
  name: string;
  /** A suggestion for the number: last month's spending, or what a pocket was given. */
  suggestion: { amount: number; key: 'useLast' | 'usePocket' } | null;
};

const KINDS: { kind: CapKind; icon: string }[] = [
  { kind: 'category', icon: 'layout-grid' },
  { kind: 'pocket', icon: 'wallet' },
  { kind: 'account', icon: 'building-bank' },
];

/**
 * «Nuevo tope»: one sheet, three steps — what to watch, which one, how much a month.
 *
 * Mounted once under the tabs and driven by `useNewCapStore`, because three screens ask
 * for it. It never builds a cap from a guess: the number comes from the user, and the
 * live preview under it is only the month so far set against what they typed; the
 * server's snapshot is the only thing shown once the cap exists.
 */
export function NewCapSheet() {
  const { open, kind: presetKind, hide } = useNewCapStore();
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const lift = useKeyboardInset();
  const language = i18n.language;
  const today = useMemo(() => toIsoDate(new Date()), []);

  const budgets = useBudgets(today);
  const categories = useCategories();
  const accounts = useAccounts();
  const create = useCreateBudget(today);
  const amountRef = useRef<TextInput>(null);

  const [step, setStep] = useState<Step>('kind');
  const [kind, setKind] = useState<CapKind>('category');
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Every opening starts clean — done while rendering so the first frame never shows
  // the last opening's step.
  const [openedFor, setOpenedFor] = useState(open);
  if (open !== openedFor) {
    setOpenedFor(open);
    if (open) {
      setStep(presetKind ? 'pick' : 'kind');
      setKind(presetKind ?? 'category');
      setQuery('');
      setTarget(null);
      setDigits('');
      setError(null);
    }
  }

  const lastMonth = useMemo(() => monthRange(shiftMonth(today, -1)), [today]);
  const lastSummary = useMovementsSummary(lastMonth);
  const thisMonth = useMemo(() => monthRange(today), [today]);

  // The month so far for what was picked: the preview needs it before the cap exists.
  const spentQuery = useMovements({
    ...thisMonth,
    type: 'expense',
    ...(target?.kind === 'category' ? { categoryId: target.refId } : {}),
    ...(target?.kind === 'pocket' ? { pocketId: target.refId } : {}),
    ...(target?.kind === 'account' ? { sourceId: target.refId } : {}),
  });

  const snapshot = budgets.data;
  const homeCurrency = useCurrencyStore((s) => s.currency);
  const currency = currencyOr(snapshot?.currency, homeCurrency);
  const taken = useMemo(
    () =>
      new Set(snapshot ? capsOf(snapshot).map((cap) => `${cap.kind}:${cap.refId}`) : []),
    [snapshot],
  );

  const spentLast = useMemo(
    () =>
      new Map(
        (lastSummary.data?.byCategory ?? []).map((row) => [row.categoryId, row.spent]),
      ),
    [lastSummary.data],
  );

  const sortedCategories = useMemo(() => {
    const expense = (categories.data ?? []).filter((c) => c.flow === 'expense');
    return [...expense].sort(
      (a, b) =>
        (spentLast.get(b.id) ?? 0) - (spentLast.get(a.id) ?? 0) ||
        a.name.localeCompare(b.name, language),
    );
  }, [categories.data, spentLast, language]);

  const closeAndReset = () => hide();

  const pick = (next: Target) => {
    setTarget(next);
    setDigits('');
    setError(null);
    setStep('amount');
  };

  const back = () => {
    setError(null);
    setStep(step === 'amount' ? 'pick' : 'kind');
  };

  const amount = Number(digits || '0');
  const spent = (spentQuery.data ?? []).reduce((sum, m) => sum + m.amount, 0);
  const pace = snapshot ? monthPace(snapshot) : 0;
  const preview =
    snapshot && amount > 0
      ? previewCap({
          spent,
          target: amount,
          daysElapsed: snapshot.daysElapsed,
          today,
        })
      : null;
  const previewStatus = preview ? capStatus({ ...preview }) : null;

  const save = () => {
    if (!target || amount <= 0 || create.isPending) return;
    const input: NewBudget = {
      scope: target.kind,
      target: amount,
      categoryId: target.kind === 'category' ? target.refId : null,
      pocketId: target.kind === 'pocket' ? target.refId : null,
      accountId: target.kind === 'account' ? target.refId : null,
    };
    setError(null);
    create.mutate(input, {
      onSuccess: () => hide(),
      onError: (failure) => {
        setError(
          failure instanceof BudgetLimitReachedError
            ? t('topes.new.limit')
            : failure instanceof BudgetAlreadyExistsError
              ? t('topes.new.exists')
              : t('topes.new.failed'),
        );
      },
    });
  };

  const title =
    step === 'kind'
      ? t('topes.new.title')
      : step === 'amount'
        ? t('topes.new.howMuch')
        : t(
            kind === 'category'
              ? 'topes.new.whichCategory'
              : kind === 'pocket'
                ? 'topes.new.whichPocket'
                : 'topes.new.whichAccount',
          );
  const stepLine =
    step === 'amount' && target
      ? target.name
      : step === 'pick'
        ? t(
            kind === 'category'
              ? 'topes.new.stepCategory'
              : kind === 'pocket'
                ? 'topes.new.stepPocket'
                : 'topes.new.stepAccount',
          )
        : t('topes.new.hint');

  return (
    <SheetShell
      visible={open}
      onClose={closeAndReset}
      top={step === 'amount' ? SHEET_TOP.amount : SHEET_TOP.create}
      fitContent={step === 'amount'}
      keyboardInset={step === 'amount' ? lift.inset : undefined}
      onLayout={step === 'amount' ? lift.onLayout : undefined}
      header={
        <>
          {step === 'kind' ? (
            <SheetHeaderButton
              icon="x"
              label={t('topes.new.close')}
              onPress={closeAndReset}
            />
          ) : (
            <SheetHeaderButton
              icon="arrow-left"
              label={t('topes.new.back')}
              onPress={back}
            />
          )}
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '500' }}>
              {title}
            </Text>
            <Text
              numberOfLines={1}
              color={theme.colors.textTertiary}
              style={{ fontSize: 12, marginTop: 1 }}
            >
              {stepLine}
            </Text>
          </View>
        </>
      }
    >
      {step === 'kind' ? (
        <View style={{ padding: 16, gap: 10 }}>
          {KINDS.map(({ kind: option, icon }) => {
            const example = exampleFor(option, {
              category: sortedCategories[0]?.name,
              pocket: accounts.data?.accounts.flatMap((a) => a.pockets)[0]?.name,
              account: accounts.data?.accounts[0]?.name,
            });
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                onPress={() => {
                  setKind(option);
                  setStep('pick');
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  padding: 14,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: theme.colors.borderSubtle,
                  backgroundColor: withAlpha(theme.colors.textPrimary, 0.04),
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: withAlpha(theme.palette.acc, 0.14),
                  }}
                >
                  <Icon name={icon} size={20} stroke={1.8} color={theme.palette.acc} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '500' }}>
                    {t(`topes.new.${option}`)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    color={theme.colors.textTertiary}
                    style={{ fontSize: 12.5, marginTop: 2 }}
                  >
                    {example
                      ? t(`topes.new.${option}Sub`, { name: example })
                      : t(`topes.new.${option}SubPlain`)}
                  </Text>
                </View>
                <Icon
                  name="chevron-right"
                  size={16}
                  stroke={2}
                  color={theme.colors.textTertiary}
                />
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {step === 'pick' ? (
        <PickStep
          kind={kind}
          query={query}
          onQuery={setQuery}
          categories={sortedCategories}
          spentLast={spentLast}
          taken={taken}
          accounts={accounts.data?.accounts ?? []}
          currency={currency}
          lastMonthLabel={monthName(`${lastMonth.from}`, language)}
          onPick={pick}
        />
      ) : null}

      {step === 'amount' && target ? (
        <>
          <View style={{ paddingTop: 18, paddingHorizontal: 12 }}>
            <AmountInput
              digits={digits}
              onChangeDigits={setDigits}
              currency={currency}
              autoFocus
              inputRef={amountRef}
              onSubmit={save}
            />
            {target.suggestion && target.suggestion.amount > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setDigits(String(target.suggestion?.amount ?? 0))}
                style={{
                  alignSelf: 'center',
                  marginTop: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: withAlpha(theme.palette.acc, 0.14),
                }}
              >
                <Text
                  tabular
                  color={theme.palette.acc2}
                  style={{ fontSize: 12.5, fontWeight: '500' }}
                >
                  {t(`topes.new.${target.suggestion.key}`, {
                    month: monthName(lastMonth.from, language),
                    amount: formatMoney(target.suggestion.amount, currency),
                  })}
                </Text>
              </Pressable>
            ) : null}
            <View style={{ minHeight: 78, paddingTop: 14, paddingHorizontal: 8 }}>
              {error ? (
                <Text
                  color={theme.colors.accentCoral}
                  style={{ fontSize: 12.5, textAlign: 'center' }}
                >
                  {error}
                </Text>
              ) : preview && previewStatus ? (
                <View style={{ gap: 8 }}>
                  <CapBar
                    used={preview.used}
                    pace={pace}
                    tone={previewStatus.tone}
                    height={6}
                  />
                  <Text
                    tabular
                    color={theme.colors.textSecondary}
                    style={{ fontSize: 12.5, textAlign: 'center' }}
                  >
                    {t('topes.new.today', { amount: formatMoney(spent, currency) })}
                    {preview.remaining >= 0
                      ? ` · ${t('topes.new.wouldLeave', {
                          amount: formatMoney(preview.remaining, currency),
                        })}`
                      : ''}
                  </Text>
                  {previewStatus.tone !== 'ok' ? (
                    <Text
                      tabular
                      color={theme.colors.accentCoral}
                      style={{ fontSize: 12.5, textAlign: 'center' }}
                    >
                      {t(
                        previewStatus.tone === 'over'
                          ? 'topes.new.over'
                          : 'topes.new.fast',
                        previewStatus.tone === 'over'
                          ? { amount: formatMoney(previewStatus.overBy ?? 0, currency) }
                          : {
                              date: capStatusLine(previewStatus, 'short', language).vars
                                .date,
                            },
                      )}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
          <EntryFooter
            primaryLabel={t('topes.new.create')}
            onPrimary={save}
            primaryDisabled={create.isPending || amount <= 0}
            raised={lift.raised}
          />
        </>
      ) : null}
    </SheetShell>
  );
}

function exampleFor(
  kind: CapKind,
  names: Record<CapKind, string | undefined>,
): string | undefined {
  return names[kind];
}

type PickProps = {
  kind: CapKind;
  query: string;
  onQuery: (next: string) => void;
  categories: readonly { id: string; name: string; icon: string }[];
  spentLast: Map<string | null, number>;
  taken: Set<string>;
  accounts: readonly {
    id: string;
    name: string;
    icon: string;
    balance: number;
    pockets: readonly { id: string; name: string; allocated: number }[];
  }[];
  currency: CurrencyCode;
  lastMonthLabel: string;
  onPick: (target: Target) => void;
};

/** Step 2: the list of things of the chosen kind, with what already has a cap dimmed. */
function PickStep({
  kind,
  query,
  onQuery,
  categories,
  spentLast,
  taken,
  accounts,
  currency,
  lastMonthLabel,
  onPick,
}: PickProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const rows = useMemo(() => {
    if (kind === 'category') {
      const matched = query.trim()
        ? matchCategories(query, categories).map((m) => m.item)
        : categories;
      return matched.map((c) => ({
        key: c.id,
        icon: c.icon,
        name: c.name,
        sub:
          (spentLast.get(c.id) ?? 0) > 0
            ? t('topes.new.spentLast', {
                amount: formatMoney(spentLast.get(c.id) ?? 0, currency),
              })
            : '',
        taken: taken.has(`category:${c.id}`),
        target: {
          kind: 'category' as const,
          refId: c.id,
          name: c.name,
          suggestion:
            (spentLast.get(c.id) ?? 0) > 0
              ? { amount: spentLast.get(c.id) ?? 0, key: 'useLast' as const }
              : null,
        },
        group: null as string | null,
      }));
    }
    if (kind === 'pocket') {
      return accounts.flatMap((account) =>
        account.pockets.map((pocket) => ({
          key: pocket.id,
          icon: 'wallet',
          name: pocket.name,
          sub: t('topes.new.pocketHas', {
            amount: formatMoney(pocket.allocated, currency),
          }),
          taken: taken.has(`pocket:${pocket.id}`),
          target: {
            kind: 'pocket' as const,
            refId: pocket.id,
            name: pocket.name,
            suggestion: { amount: pocket.allocated, key: 'usePocket' as const },
          },
          group: account.name as string | null,
        })),
      );
    }
    return accounts.map((account) => ({
      key: account.id,
      icon: account.icon,
      name: account.name,
      sub: t('topes.new.accountHas', { amount: formatMoney(account.balance, currency) }),
      taken: taken.has(`account:${account.id}`),
      target: {
        kind: 'account' as const,
        refId: account.id,
        name: account.name,
        suggestion: null,
      },
      group: null as string | null,
    }));
  }, [kind, query, categories, spentLast, taken, accounts, currency, t]);

  const empty =
    rows.length === 0
      ? kind === 'pocket'
        ? t('topes.new.noPockets')
        : kind === 'account'
          ? t('topes.new.noAccounts')
          : null
      : null;

  return (
    <View style={{ flex: 1 }}>
      {kind === 'category' ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginHorizontal: 16,
            marginTop: 12,
            paddingHorizontal: 12,
            height: 40,
            borderRadius: 12,
            backgroundColor: withAlpha(theme.colors.textPrimary, 0.06),
          }}
        >
          <Icon name="search" size={16} stroke={2} color={theme.colors.textTertiary} />
          <TextInput
            value={query}
            onChangeText={onQuery}
            placeholder={t('topes.new.search')}
            placeholderTextColor={theme.colors.textTertiary}
            autoCorrect={false}
            style={{ flex: 1, fontSize: 15, color: theme.colors.textPrimary }}
          />
        </View>
      ) : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 28 }}
      >
        {kind === 'category' && !query.trim() && rows.length > 0 ? (
          <SectionLabel>
            {(spentLast.size > 0
              ? t('topes.new.mostSpent', { month: lastMonthLabel })
              : t('topes.new.categories')
            ).toUpperCase()}
          </SectionLabel>
        ) : null}
        {rows.map((row, index) => (
          <View key={row.key}>
            {row.group && row.group !== rows[index - 1]?.group ? (
              <SectionLabel>{row.group.toUpperCase()}</SectionLabel>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: row.taken }}
              disabled={row.taken}
              onPress={() => onPick(row.target)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 20,
                minHeight: 52,
                opacity: row.taken ? 0.45 : pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: withAlpha(theme.palette.acc, 0.12),
                }}
              >
                <Icon name={row.icon} size={17} stroke={1.8} color={theme.palette.acc} />
              </View>
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 15 }}>
                {row.name}
              </Text>
              {row.taken ? (
                <Text color={theme.colors.textTertiary} style={{ fontSize: 12 }}>
                  {t('topes.new.hasCap')}
                </Text>
              ) : row.sub ? (
                <Text tabular color={theme.colors.textTertiary} style={{ fontSize: 12 }}>
                  {row.sub}
                </Text>
              ) : null}
            </Pressable>
          </View>
        ))}
        {empty ? (
          <Text
            color={theme.colors.textSecondary}
            style={{ padding: 28, textAlign: 'center', fontSize: 14 }}
          >
            {empty}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

function SectionLabel({ children }: { children: string }) {
  const { theme } = useTheme();
  return (
    <Text
      color={theme.colors.textTertiary}
      style={{
        fontSize: 10.5,
        letterSpacing: 2,
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: 6,
      }}
    >
      {children}
    </Text>
  );
}
