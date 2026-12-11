import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import { FromPickerSheet } from '@/modules/accounts/presentation/components/FromPickerSheet';
import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { CategoryPicker } from '@/modules/categories/presentation/components/CategoryPicker';
import { useCategories } from '@/modules/categories/presentation/hooks/useCategories';
import type {
  MovementField,
  MovementType,
  NewMovement,
  SourceRef,
} from '@/modules/movements/domain';
import { canCountInNextMonth, nextMonthKey } from '@/modules/movements/domain';
import { countsInCopy } from '@/modules/movements/presentation/utils/countsIn';
import {
  ChooseSheet,
  DatePickerSheet,
  Icon,
  SheetHeaderButton,
  SheetShell,
  Text,
} from '@/shared/presentation/components';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { useKeyboardInset } from '@/shared/presentation/hooks/useKeyboardInset';
import { useTheme } from '@/shared/presentation/theme';
import { capitalized, dayLabel, toIsoDate } from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { useCaptureMemory } from '../hooks/useCaptureMemory';

import {
  AmountInput,
  CategoryPill,
  DescriptionInput,
  EntryFooter,
  EntryHint,
  EntryPill,
  useCompactEntry,
} from './EntryParts';

/** Values the form opens with — how an agent draft lands here already filled in,
 * instead of making the user retype it. */
export type ManualPrefill = {
  amount?: number;
  description?: string;
  categoryId?: string | null;
  source?: SourceRef;
  /** The pocket of that account the expense came out of. */
  pocketId?: string | null;
  destination?: SourceRef | null;
  occurredOn?: string;
};

type Props = {
  visible: boolean;
  initialType?: MovementType;
  initialValues?: ManualPrefill;
  onSave: (movement: NewMovement) => void;
  /** Back to speaking — the mic beside Guardar. */
  onSpeak: () => void;
  onClose: () => void;
  /** Once the sheet has fully left the screen — see `SheetShell`. */
  onClosed?: () => void;
  saving?: boolean;
  errorMessage?: string | null;
  /** A field the API refused on the last save — today only the amount. */
  rejectedField?: MovementField | null;
};

type Picker = 'category' | 'source' | 'destination' | 'date' | null;

/**
 * Who put a value there. Memory may only replace what nobody chose: a default,
 * or its own earlier guess. What the user tapped, or what the draft brought,
 * stays.
 */
type Origin = 'default' | 'memory' | 'chosen';

type Form = {
  type: MovementType;
  digits: string;
  description: string;
  categoryId: string | null;
  categoryOrigin: Origin;
  sourceKey: string | null;
  sourceOrigin: Origin;
  /** Chosen in «¿De dónde sale?»; only counts for an expense from that pocket's account. */
  pocketId: string | null;
  destinationKey: string | null;
  occurredOn: string;
  /** HU-13: a zero amount was refused on the tap, and the amount says so. */
  flagged: boolean;
  /** The words memory answered for — shown under the category while they apply. */
  remembered: string | null;
  /** An income at the end of its month, marked to count in the next one. */
  marked: boolean;
  markOrigin: Origin;
};

type Category = { id: string; name: string; icon: string; flow: string };

const TYPES: MovementType[] = ['expense', 'income', 'transfer'];

/** «Sin categoría»: an income left without one (HU-14). */
const NO_CATEGORY = '__none__';

/** `type:id` keeps a source option unique — two accounts may share a name. */
const refKey = (ref: SourceRef) => `${ref.type}:${ref.id}`;
const parseRefKey = (key: string): SourceRef => {
  const [type, ...rest] = key.split(':');
  return { type: type as SourceRef['type'], id: rest.join(':') };
};

function formFor(
  type: MovementType,
  values: ManualPrefill | undefined,
  today: string,
): Form {
  return {
    type,
    digits:
      values?.amount !== undefined && values.amount > 0 ? String(values.amount) : '',
    description: values?.description ?? '',
    categoryId: values?.categoryId ?? null,
    categoryOrigin: values?.categoryId !== undefined ? 'chosen' : 'default',
    sourceKey: values?.source ? refKey(values.source) : null,
    sourceOrigin: values?.source ? 'chosen' : 'default',
    pocketId: values?.pocketId ?? null,
    destinationKey: values?.destination ? refKey(values.destination) : null,
    occurredOn: values?.occurredOn ?? today,
    flagged: false,
    remembered: null,
    marked: false,
    markOrigin: 'default',
  };
}

/** This flow's categories, the most used first, then the rest as the catalog has
 *  them. Unused ones keep their catalog place, so the row is never a surprise. */
function orderFor(
  catalog: readonly Category[],
  ranking: readonly string[],
  flow: 'expense' | 'income',
): Category[] {
  const own = catalog.filter((category) => category.flow === flow);
  const byId = new Map(own.map((category) => [category.id, category]));
  const ranked = ranking.flatMap((id) => byId.get(id) ?? []);
  const seen = new Set(ranked.map((category) => category.id));
  return [...ranked, ...own.filter((category) => !seen.has(category.id))];
}

/**
 * Writing it down, when talking is not the way.
 *
 * One line of thought, top to bottom: **how much**, **on what**, and the
 * category one tap below. The phone's own keyboard comes up on the amount at
 * once and the sheet rides on it, so Guardar is always right above the last key
 * pressed. Account and date are already answered — the usual account, today —
 * and sit as two small pills for the times they are not.
 *
 * It remembers. Categories come in the order this person uses them, and words
 * used before («Almuerzo») bring back the category and account they had last
 * time, with a line saying so. Nothing the user chose is overwritten by it.
 *
 * The mic stays beside Guardar: choosing to type should never be a door that
 * locks.
 */
export function ManualSheet({
  visible,
  initialType = 'expense',
  initialValues,
  onSave,
  onSpeak,
  onClose,
  onClosed,
  saving = false,
  errorMessage,
  rejectedField = null,
}: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const compact = useCompactEntry();
  const currency = useCurrencyStore((s) => s.currency);
  const language = i18n.language.startsWith('en') ? 'en' : 'es';
  const lift = useKeyboardInset();
  const memory = useCaptureMemory();

  const categories = useCategories();
  const accounts = useAccounts();

  /**
   * The month-end mark, kept true to its rule: it is dropped the moment it stops
   * applying (not an income, or not the end of a month), and where nobody chose,
   * memory sets it — the words marked last time come marked again.
   */
  const markFor = (current: Form): Form => {
    if (!canCountInNextMonth(current.type, current.occurredOn)) {
      return { ...current, marked: false, markOrigin: 'default' };
    }
    if (current.markOrigin === 'chosen') return current;
    const remembered = memory.marksNextMonth(current.description);
    return {
      ...current,
      marked: remembered,
      markOrigin: remembered ? 'memory' : 'default',
    };
  };

  const [today, setToday] = useState(() => toIsoDate(new Date()));
  const [form, setForm] = useState(() => ({
    ...markFor(formFor(initialType, initialValues, today)),
    flagged: rejectedField === 'amount',
  }));
  const [picker, setPicker] = useState<Picker>(null);
  const searching = picker === 'category';
  // What was typed here after the category search was asked for, before its
  // field had the keyboard — handed over to it instead of landing here.
  const [typedAhead, setTypedAhead] = useState('');
  const amountRef = useRef<TextInput>(null);
  const descriptionRef = useRef<TextInput>(null);

  // Every opening starts from what it was opened with — the sheet stays mounted
  // between captures. Done while rendering, not in an effect, so the first frame
  // of a new opening never shows the last one's values.
  const [openedFor, setOpenedFor] = useState(visible);
  const [openings, setOpenings] = useState(0);
  if (visible !== openedFor) {
    setOpenedFor(visible);
    if (visible) {
      const now = toIsoDate(new Date());
      setToday(now);
      setForm(markFor(formFor(initialType, initialValues, now)));
      setPicker(null);
      setOpenings((count) => count + 1);
    }
  }

  // An amount the API refused is marked like one refused here.
  const [refusedFor, setRefusedFor] = useState(rejectedField);
  if (rejectedField !== refusedFor) {
    setRefusedFor(rejectedField);
    if (rejectedField === 'amount') setForm((f) => ({ ...f, flagged: true }));
  }

  const { type } = form;
  const flow = type === 'income' ? 'income' : 'expense';

  // The order holds for the whole opening: chips that move under the thumb are
  // worse than chips in a so-so order. It is taken again only when the history
  // arrives after the sheet opened and no category was touched yet.
  const catalog = useMemo<readonly Category[]>(
    () => categories.data ?? [],
    [categories.data],
  );
  const ranking = memory.categoryRanking(flow);
  const frozen = useRef<{ key: string; ranked: boolean; list: Category[] } | null>(null);
  const orderKey = `${openings}:${flow}:${catalog.length}`;
  if (
    frozen.current === null ||
    frozen.current.key !== orderKey ||
    (!frozen.current.ranked && ranking.length > 0 && form.categoryOrigin === 'default')
  ) {
    frozen.current = {
      key: orderKey,
      ranked: ranking.length > 0,
      list: orderFor(catalog, ranking, flow),
    };
  }
  const ordered = frozen.current.list;

  // An income lands on an account; a card is somewhere you owe, not somewhere you
  // get paid (a refund is handled by adjusting the card's debt).
  const sourceOptions = useMemo(() => {
    const list = (accounts.data?.accounts ?? []).map((account) => ({
      value: refKey({ type: 'account', id: account.id }),
      label: account.name,
      icon: account.icon || 'building-bank',
    }));
    if (type === 'income') return list;
    return [
      ...list,
      ...(accounts.data?.creditCards ?? []).map((card) => ({
        value: refKey({ type: 'credit_card', id: card.id }),
        label: card.name,
        icon: 'credit-card',
      })),
    ];
  }, [accounts.data, type]);

  // What is in effect is derived, never synced in an effect: a selection that
  // stopped being valid (the type changed, a catalog loaded) falls back to the
  // default on the same frame, and comes back if it becomes valid again.
  const categoryId = (() => {
    if (type === 'transfer') return null;
    if (form.categoryOrigin !== 'default') {
      if (ordered.some((item) => item.id === form.categoryId)) return form.categoryId;
      if (form.categoryId === null && type === 'income') return null;
    }
    // HU-14: an income needs no category, so none is guessed for it — filing a
    // refund under «Salario» would be filing it wrong on the user's behalf.
    return type === 'income' ? null : (ordered[0]?.id ?? null);
  })();

  const usual = memory.usualSource(type);
  const defaultSourceKey =
    usual && sourceOptions.some((option) => option.value === refKey(usual))
      ? refKey(usual)
      : (sourceOptions[0]?.value ?? null);
  const sourceKey =
    form.sourceOrigin !== 'default' &&
    sourceOptions.some((option) => option.value === form.sourceKey)
      ? form.sourceKey
      : defaultSourceKey;

  // A pocket only means something for an expense out of its own account: any other
  // combination (the type changed, another account was picked) is no pocket at all.
  const pocket = (() => {
    if (type !== 'expense' || !sourceKey?.startsWith('account:') || !form.pocketId)
      return null;
    const accountId = parseRefKey(sourceKey).id;
    return (
      (accounts.data?.accounts ?? [])
        .find((account) => account.id === accountId)
        ?.pockets.find((candidate) => candidate.id === form.pocketId) ?? null
    );
  })();

  const destinationOptions = sourceOptions.filter((option) => option.value !== sourceKey);
  const destinationKey = destinationOptions.some(
    (option) => option.value === form.destinationKey,
  )
    ? form.destinationKey
    : null;

  const sourceOption = sourceOptions.find((option) => option.value === sourceKey);
  const destinationOption = destinationOptions.find(
    (option) => option.value === destinationKey,
  );
  const category = ordered.find((item) => item.id === categoryId);

  /** Lets memory answer for these words, where nobody chose yet. */
  const recall = (current: Form, words: string, nextType: MovementType): Form => {
    if (nextType === 'transfer') return { ...current, remembered: null };
    const hit = memory.recall(words, nextType);
    if (hit === null) return { ...current, remembered: null };

    const next = { ...current };
    let used = false;
    const nextFlow = nextType === 'income' ? 'income' : 'expense';
    const fileable =
      hit.categoryId === null
        ? nextType === 'income'
        : catalog.some((item) => item.id === hit.categoryId && item.flow === nextFlow);
    if (current.categoryOrigin !== 'chosen' && fileable) {
      next.categoryId = hit.categoryId;
      next.categoryOrigin = 'memory';
      used = true;
    }

    const key = refKey(hit.source);
    const exists =
      hit.source.type === 'account'
        ? (accounts.data?.accounts ?? []).some((account) => account.id === hit.source.id)
        : hit.source.type === 'credit_card' && nextType !== 'income'
          ? (accounts.data?.creditCards ?? []).some((card) => card.id === hit.source.id)
          : false;
    if (current.sourceOrigin !== 'chosen' && exists) {
      next.sourceKey = key;
      next.sourceOrigin = 'memory';
      used = true;
    }

    next.remembered = used ? words.trim() : null;
    return next;
  };

  const changeDescription = (description: string) => {
    // The search has the next letters, not this field.
    if (searching) return;
    setForm((f) => markFor(recall({ ...f, description }, description, f.type)));
  };

  // A key that reached the words while the search was still opening: the search
  // is where the person is already looking, so that is where it goes.
  const keyWhileSearching = (key: string) => {
    if (searching && key.length === 1) setTypedAhead((typed) => typed + key);
  };

  const changeType = (next: MovementType) =>
    setForm((f) => markFor(recall({ ...f, type: next }, f.description, next)));

  const toggleMark = () =>
    setForm((f) => ({ ...f, marked: !f.marked, markOrigin: 'chosen' }));

  const changeDigits = (digits: string) => {
    if (searching) return;
    setForm((f) => ({ ...f, digits, flagged: false }));
  };

  const pickCategory = (key: string) =>
    setForm((f) => ({
      ...f,
      categoryId: key === NO_CATEGORY ? null : key,
      categoryOrigin: 'chosen',
      // The note stays only while it still explains something on screen.
      remembered: f.sourceOrigin === 'memory' ? f.remembered : null,
    }));

  const openPicker = (next: Picker) => {
    // The pickers rise from the bottom, where the keyboard is. The category
    // search is the exception: it wants the keyboard, so it is handed over.
    if (next !== 'category') Keyboard.dismiss();
    else setTypedAhead('');
    setPicker(next);
  };

  const labelFor = useCallback(
    (iso: string) =>
      dayLabel(iso, today, language, {
        today: t('movements.days.today'),
        yesterday: t('movements.days.yesterday'),
      }),
    [today, language, t],
  );
  // «Hoy»: alone on its pill, so it starts with a capital.
  const dateLabel = capitalized(labelFor(form.occurredOn));

  // The third pill, only for an income at the end of its month.
  const canMark = canCountInNextMonth(type, form.occurredOn);
  const countsIn = canMark && form.marked ? nextMonthKey(form.occurredOn) : null;
  const mark = canMark
    ? countsInCopy(t, language, {
        occurredOn: form.occurredOn,
        countsIn,
        description: form.description,
      })
    : null;

  const amount = Number(form.digits || '0');
  const needsDestination = type === 'transfer';
  // The amount is not part of this: with it the button stayed grey and never
  // said why. It is checked on the tap instead, where it can point at itself.
  const ready = sourceKey !== null && (!needsDestination || destinationKey !== null);

  const handleSave = () => {
    if (!ready || saving || sourceKey === null || searching) return;
    if (amount <= 0) {
      setForm((f) => ({ ...f, flagged: true }));
      amountRef.current?.focus();
      return;
    }
    // Words are optional: without them, the movement is called what it is.
    const fallback = needsDestination
      ? t('expenses.form.transferFallback', {
          from: sourceOption?.label ?? '',
          to: destinationOption?.label ?? '',
        })
      : (category?.name ??
        (type === 'income'
          ? t('expenses.form.incomeFallback')
          : t('expenses.sheet.manualEntry.type.expense')));
    onSave({
      type,
      description: (form.description.trim() || fallback).slice(0, 80),
      amount,
      source: parseRefKey(sourceKey),
      ...(pocket ? { pocketId: pocket.id } : {}),
      destination:
        needsDestination && destinationKey ? parseRefKey(destinationKey) : null,
      categoryId: needsDestination ? null : categoryId,
      occurredOn: form.occurredOn,
      ...(countsIn !== null ? { countsIn } : {}),
      capturedVia: 'manual',
    });
  };

  const categoryLabel = category?.name ?? t('expenses.form.noCategory');
  // What the search is filing, said at its top: «Para $25.000 · Almuerzo».
  const words = form.description.trim();
  const pickerContext =
    amount > 0
      ? words
        ? t('categories.picker.context', {
            amount: formatMoney(amount, currency),
            description: words,
          })
        : t('categories.picker.contextAmount', { amount: formatMoney(amount, currency) })
      : words || null;

  // One line under the category, always reserved, so nothing below it jumps when
  // it fills. A refusal outranks the memory's note.
  const note = form.flagged
    ? { text: t('expenses.sheet.manualEntry.amountInvalid'), error: true }
    : errorMessage
      ? { text: errorMessage, error: true }
      : form.remembered
        ? {
            text: t('expenses.form.remembered', { description: form.remembered }),
            error: false,
          }
        : null;

  const noSources = accounts.data && accounts.data.accounts.length === 0;

  if (noSources) {
    return (
      <SheetShell visible={visible} onClose={onClose} onClosed={onClosed} fitContent>
        <View style={{ paddingHorizontal: 24, paddingTop: 22, paddingBottom: 8, gap: 8 }}>
          <Text style={{ fontSize: 17, fontWeight: '500' }}>
            {t('expenses.sheet.manualEntry.noSources.title')}
          </Text>
          <Text
            color={theme.colors.textSecondary}
            style={{ fontSize: 13.5, lineHeight: 19 }}
          >
            {t('expenses.sheet.manualEntry.noSources.body')}
          </Text>
        </View>
        <EntryFooter primaryLabel={t('common.close')} onPrimary={onClose} />
      </SheetShell>
    );
  }

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      onClosed={onClosed}
      fitContent
      paddingBottom={lift.paddingBottom}
      onLayout={lift.onLayout}
      header={
        <>
          <SheetHeaderButton icon="x" label={t('common.close')} onPress={onClose} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View
              style={{
                flexDirection: 'row',
                gap: 2,
                padding: 3,
                borderRadius: 20,
                backgroundColor: theme.colors.bgSurface,
              }}
            >
              {TYPES.map((option) => {
                const active = option === type;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => changeType(option)}
                    style={({ pressed }) => ({
                      height: 34,
                      justifyContent: 'center',
                      paddingHorizontal: width < 390 ? 10 : 13,
                      borderRadius: 17,
                      backgroundColor: active ? theme.colors.bgElevated : 'transparent',
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <Text
                      numberOfLines={1}
                      color={
                        active ? theme.colors.textPrimary : theme.colors.textTertiary
                      }
                      style={{ fontSize: 12.5, fontWeight: '500' }}
                    >
                      {t(`expenses.sheet.manualEntry.type.${option}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {/* Balances the ✕, so the tabs sit in the true centre. A narrow phone
              needs the room more than the symmetry. */}
          {width >= 390 ? <View style={{ width: 40 }} /> : null}
        </>
      }
      overlays={
        <>
          <CategoryPicker
            visible={picker === 'category'}
            flow={flow}
            categories={ordered}
            frequent={ranking}
            value={categoryId}
            allowNone={type === 'income'}
            context={pickerContext}
            typedAhead={typedAhead}
            onChange={(id) => pickCategory(id ?? NO_CATEGORY)}
            onClose={() => setPicker(null)}
          />
          {type === 'expense' ? (
            <FromPickerSheet
              visible={picker === 'source'}
              accounts={accounts.data?.accounts ?? []}
              cards={accounts.data?.creditCards ?? []}
              context={pickerContext}
              value={{
                source: sourceKey ? parseRefKey(sourceKey) : null,
                pocketId: pocket?.id ?? null,
              }}
              onChange={(next) =>
                setForm((f) => ({
                  ...f,
                  sourceKey: next.source ? refKey(next.source) : f.sourceKey,
                  sourceOrigin: 'chosen',
                  pocketId: next.pocketId,
                }))
              }
              onClose={() => setPicker(null)}
            />
          ) : (
            <ChooseSheet
              visible={picker === 'source'}
              title={t(
                type === 'income'
                  ? 'expenses.sheet.manualEntry.destination'
                  : 'expenses.sheet.manualEntry.source',
              )}
              options={sourceOptions}
              value={sourceKey}
              onChange={(value) =>
                setForm((f) => ({
                  ...f,
                  sourceKey: value,
                  sourceOrigin: 'chosen',
                  pocketId: null,
                }))
              }
              onClose={() => setPicker(null)}
            />
          )}
          <ChooseSheet
            visible={picker === 'destination'}
            title={t('expenses.sheet.manualEntry.transferTo')}
            options={destinationOptions}
            value={destinationKey}
            onChange={(value) => setForm((f) => ({ ...f, destinationKey: value }))}
            onClose={() => setPicker(null)}
          />
          <DatePickerSheet
            visible={picker === 'date'}
            value={form.occurredOn}
            today={today}
            title={t('expenses.sheet.manualEntry.date')}
            language={language}
            onSelect={(value) => setForm((f) => markFor({ ...f, occurredOn: value }))}
            onClose={() => setPicker(null)}
          />
        </>
      }
    >
      <View style={{ paddingTop: compact ? 10 : 22 }}>
        <View style={{ paddingHorizontal: 12 }}>
          <AmountInput
            digits={form.digits}
            onChangeDigits={changeDigits}
            currency={currency}
            sign={type === 'income' ? '+' : ''}
            color={
              type === 'income'
                ? theme.colors.accentMint
                : type === 'transfer'
                  ? theme.colors.textSecondary
                  : undefined
            }
            flagged={form.flagged}
            autoFocus
            inputRef={amountRef}
            onSubmit={() => descriptionRef.current?.focus()}
          />
        </View>

        <View style={{ paddingHorizontal: 24, marginTop: 2 }}>
          <DescriptionInput
            value={form.description}
            onChangeText={changeDescription}
            inputRef={descriptionRef}
            locked={searching}
            onKeyPress={keyWhileSearching}
            // «Listo» on the keyboard saves, like sending a message.
            onSubmit={ready ? handleSave : undefined}
          />
        </View>

        {type !== 'transfer' ? (
          <View style={{ marginTop: compact ? 12 : 20, paddingHorizontal: 24 }}>
            <CategoryPill
              icon={category?.icon ?? 'tag'}
              label={categoryLabel}
              empty={category === undefined}
              accessibilityLabel={t('expenses.form.categoryPill', {
                name: categoryLabel,
              })}
              onPress={() => openPicker('category')}
            />
          </View>
        ) : null}

        <View
          style={{
            minHeight: 16,
            marginTop: compact ? 8 : 10,
            paddingHorizontal: 24,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {note !== null && !note.error ? (
            <Icon name="rotate" size={12} stroke={2} color={theme.palette.acc2} />
          ) : null}
          {note !== null ? (
            <Text
              numberOfLines={2}
              color={note.error ? theme.colors.accentCoral : theme.palette.acc2}
              style={{
                flexShrink: 1,
                fontSize: 11.5,
                lineHeight: 15,
                textAlign: 'center',
              }}
            >
              {note.text}
            </Text>
          ) : null}
        </View>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 8,
            marginTop: compact ? 10 : 14,
            marginBottom: compact ? 8 : 12,
            paddingHorizontal: 16,
          }}
        >
          <EntryPill
            icon={sourceOption?.icon ?? 'building-bank'}
            label={
              needsDestination
                ? t('expenses.form.from', { name: sourceOption?.label ?? '—' })
                : (pocket?.name ?? sourceOption?.label ?? '—')
            }
            accessibilityLabel={t('expenses.form.sourceLabel', {
              name: sourceOption?.label ?? '—',
            })}
            onPress={() => openPicker('source')}
          />
          {needsDestination ? (
            <EntryPill
              icon={destinationOption?.icon ?? 'transfer'}
              label={
                destinationOption
                  ? t('expenses.form.to', { name: destinationOption.label })
                  : t('expenses.sheet.manualEntry.transferTo')
              }
              onPress={() => openPicker('destination')}
            />
          ) : null}
          <EntryPill
            icon="calendar"
            label={dateLabel}
            accessibilityLabel={t('expenses.form.dateLabel', { name: dateLabel })}
            onPress={() => openPicker('date')}
          />
          {mark !== null ? (
            <EntryPill
              icon="calendar"
              label={mark.pill}
              selected={countsIn !== null}
              onPress={toggleMark}
            />
          ) : null}
        </View>

        {mark !== null ? (
          <View style={{ paddingHorizontal: 24, marginBottom: compact ? 8 : 14 }}>
            <EntryHint
              icon={countsIn !== null ? 'arrow-right' : 'calendar'}
              text={mark.hint}
            />
          </View>
        ) : null}
      </View>

      <EntryFooter
        primaryLabel={t(`expenses.sheet.manualEntry.save.${type}`)}
        onPrimary={handleSave}
        primaryDisabled={!ready || saving}
        onMic={onSpeak}
        raised={lift.raised}
      />
    </SheetShell>
  );
}
