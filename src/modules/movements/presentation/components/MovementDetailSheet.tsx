import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { useCategories } from '@/modules/categories/presentation/hooks/useCategories';
import {
  AmountSheet,
  ChooseSheet,
  DatePickerSheet,
  SheetDeleteConfirm,
  SheetFieldRow,
  Text,
} from '@/shared/presentation/components';
import { useTheme } from '@/shared/presentation/theme';
import { capitalized, dayLabel, toIsoDate } from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { FromPickerSheet } from '@/modules/accounts/presentation/components/FromPickerSheet';
import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import {
  EntryHint,
  EntryPill,
} from '@/modules/expenses/presentation/components/EntryParts';
import type { Movement, MovementPatch, SourceRef } from '../../domain';
import { canCountInNextMonth, nextMonthKey } from '../../domain';
import type { MovementCatalogs } from '../hooks/useMovementCatalogs';
import { countsInCopy } from '../utils/countsIn';

type Props = {
  visible: boolean;
  movement: Movement | null;
  catalogs: MovementCatalogs;
  submitting?: boolean;
  onClose: () => void;
  onSave: (patch: MovementPatch) => void;
  onDelete: () => void;
};

type Picker = 'category' | 'source' | 'destination' | null;

/** `type:id` keeps an option unique — two sources may share a name. */
const refKey = (ref: SourceRef) => `${ref.type}:${ref.id}`;
const parseRefKey = (key: string): SourceRef => {
  const [type, ...rest] = key.split(':');
  return { type: type as SourceRef['type'], id: rest.join(':') };
};

/**
 * One movement, to correct or to delete — the design's `DETALLE`.
 *
 * It is the sheet every amount in this app is entered in (`AmountSheet`): the
 * amount big at the top, the details as rows under it, «Guardar cambios» where
 * the thumb is. «Borrar movimiento» sits under it, last and smallest, and asks
 * by name before anything goes.
 *
 * The pickers open inside the sheet, never beside it: iOS drops a sibling
 * `Modal` without a word.
 */
export function MovementDetailSheet({
  visible,
  movement,
  catalogs,
  submitting = false,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const language = i18n.language.startsWith('en') ? 'en' : 'es';
  const categories = useCategories();
  const accountsData = useAccounts().data;

  // The parent clears the movement the moment it closes the sheet; holding on
  // to the last one keeps the sheet drawn while it slides away.
  const lastMovement = useRef(movement);
  if (movement) lastMovement.current = movement;
  const shown = movement ?? lastMovement.current;

  const [today] = useState(() => toIsoDate(new Date()));
  const [description, setDescription] = useState('');
  const [editingDescription, setEditingDescription] = useState(false);
  const [digits, setDigits] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sourceKey, setSourceKey] = useState<string | null>(null);
  const [pocketId, setPocketId] = useState<string | null>(null);
  const [destinationKey, setDestinationKey] = useState<string | null>(null);
  const [occurredOn, setOccurredOn] = useState(today);
  /** Counts in the month after its date's — an income at the end of a month. */
  const [marked, setMarked] = useState(false);
  const [picker, setPicker] = useState<Picker>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  useEffect(() => {
    if (!visible || !movement) return;
    setDescription(movement.description);
    setEditingDescription(false);
    setDigits(String(movement.amount));
    setCategoryId(movement.categoryId);
    // A source the catalogs cannot resolve was deleted: leave the picker empty so
    // the user has to choose a valid one instead of silently keeping a ghost.
    setSourceKey(
      catalogs.sourceById[movement.source.id] ? refKey(movement.source) : null,
    );
    setPocketId(movement.pocketId);
    setDestinationKey(
      movement.destination && catalogs.sourceById[movement.destination.id]
        ? refKey(movement.destination)
        : null,
    );
    setOccurredOn(movement.occurredOn);
    setMarked(movement.countsIn !== null);
    setPicker(null);
    setDatePickerOpen(false);
  }, [visible, movement, catalogs.sourceById]);

  const type = shown?.type ?? 'expense';
  const isTransfer = type === 'transfer';

  const categoryOptions = useMemo(() => {
    const flow = type === 'income' ? 'income' : 'expense';
    return (categories.data ?? [])
      .filter((category) => category.flow === flow)
      .map((category) => ({ value: category.id, label: category.name }));
  }, [categories.data, type]);

  // Money comes in to an account, never to a card; a goal's pocket only ever
  // receives a transfer.
  const sourceOptions = useMemo(
    () =>
      Object.values(catalogs.sourceById)
        .filter((source) =>
          type === 'income' ? source.type === 'account' : source.type !== 'goal',
        )
        .map((source) => ({
          value: refKey({ type: source.type, id: source.id }),
          label: source.name,
        })),
    [catalogs.sourceById, type],
  );
  const destinationOptions = useMemo(
    () =>
      Object.values(catalogs.sourceById)
        .map((source) => ({
          value: refKey({ type: source.type, id: source.id }),
          label: source.name,
        }))
        .filter((option) => option.value !== sourceKey),
    [catalogs.sourceById, sourceKey],
  );

  if (!shown) return null;

  // Only an expense out of the pocket's own account carries a pocket.
  const pocket =
    type === 'expense' && sourceKey?.startsWith('account:') && pocketId
      ? ((accountsData?.accounts ?? [])
          .find((account) => account.id === parseRefKey(sourceKey).id)
          ?.pockets.find((candidate) => candidate.id === pocketId) ?? null)
      : null;

  // The month-end mark, the form's same switch: an income at the end of its month
  // can count in the next one. One already marked shows it on its own date even
  // outside those days, so it can be undone (and redone, until the date moves).
  const inWindow = canCountInNextMonth(type, occurredOn);
  const keepsMark = shown.countsIn !== null && occurredOn === shown.occurredOn;
  const countsIn =
    type === 'income' && marked
      ? inWindow
        ? nextMonthKey(occurredOn)
        : shown.countsIn
      : null;
  const mark =
    type === 'income' && (inWindow || keepsMark)
      ? countsInCopy(t, language, { occurredOn, countsIn, description })
      : null;

  const amount = Number(digits || '0');
  const valid =
    amount > 0 &&
    sourceKey !== null &&
    (isTransfer ? destinationKey !== null : description.trim().length >= 2);

  const handleSave = () => {
    if (!valid || submitting || sourceKey === null) return;
    onSave({
      description: description.trim(),
      amount,
      source: parseRefKey(sourceKey),
      // `null` is meaningful: it takes the expense out of its pocket, and the API
      // refuses a new account unless the pocket is cleared or is that account's.
      pocketId: type === 'expense' ? (pocket?.id ?? null) : undefined,
      destination: destinationKey ? parseRefKey(destinationKey) : undefined,
      categoryId: isTransfer ? undefined : (categoryId ?? undefined),
      occurredOn,
      // Sent only when it changed: `null` takes the mark off.
      ...(type === 'income' && countsIn !== shown.countsIn ? { countsIn } : {}),
    });
  };

  const nameOf = (key: string | null) =>
    key ? (catalogs.sourceById[parseRefKey(key).id]?.name ?? '—') : null;
  const categoryName = categoryId
    ? (catalogs.categoryById[categoryId]?.name ?? '—')
    : type === 'income'
      ? t('movements.uncategorizedIncome')
      : '—';

  return (
    <AmountSheet
      visible={visible}
      onClose={onClose}
      keyboard="system"
      digits={digits}
      onDigits={setDigits}
      currency={shown.currency}
      primaryLabel={t('movements.detail.save')}
      onPrimary={handleSave}
      primaryDisabled={!valid || submitting}
      header={
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Text style={{ fontSize: 16, fontWeight: '500' }}>
              {t('movements.detail.title')}
            </Text>
            {/* Read-only: changing the type would change the whole shape. */}
            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 3,
                borderRadius: 8,
                backgroundColor: theme.colors.bgFloat,
              }}
            >
              <Text
                uppercase
                color={theme.colors.textSecondary}
                style={{ fontSize: 10, letterSpacing: 0.6 }}
              >
                {t(`expenses.sheet.manualEntry.type.${type}`)}
              </Text>
            </View>
          </View>
          <Text
            color={theme.colors.textTertiary}
            style={{ fontSize: 12.5, marginTop: 6 }}
          >
            {t('movements.detail.subtitle')}
          </Text>
        </View>
      }
      footerExtra={
        <SheetDeleteConfirm
          label={t('movements.detail.delete')}
          question={t('movements.detail.deleteConfirmTitle', { name: shown.description })}
          confirmLabel={t('movements.detail.deleteConfirm')}
          cancelLabel={t('movements.detail.cancel')}
          onConfirm={onDelete}
          busy={submitting}
        />
      }
      overlays={
        <>
          <ChooseSheet
            visible={picker === 'category'}
            title={t('movements.detail.category')}
            options={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
            onClose={() => setPicker(null)}
          />
          {type === 'expense' ? (
            <FromPickerSheet
              visible={picker === 'source'}
              accounts={accountsData?.accounts ?? []}
              cards={accountsData?.creditCards ?? []}
              context={
                amount > 0 && description.trim()
                  ? t('categories.picker.context', {
                      amount: formatMoney(amount, shown.currency),
                      description: description.trim(),
                    })
                  : null
              }
              value={{
                source: sourceKey ? parseRefKey(sourceKey) : null,
                pocketId: pocket?.id ?? null,
              }}
              onChange={(next) => {
                if (next.source) setSourceKey(refKey(next.source));
                setPocketId(next.pocketId);
              }}
              onClose={() => setPicker(null)}
            />
          ) : (
            <ChooseSheet
              visible={picker === 'source'}
              title={t(isTransfer ? 'movements.detail.from' : 'movements.detail.account')}
              options={sourceOptions}
              value={sourceKey}
              onChange={(value: string) => {
                setSourceKey(value);
                setPocketId(null);
                if (value === destinationKey) setDestinationKey(null);
              }}
              onClose={() => setPicker(null)}
            />
          )}
          <ChooseSheet
            visible={picker === 'destination'}
            title={t('movements.detail.to')}
            options={destinationOptions}
            value={destinationKey}
            onChange={setDestinationKey}
            onClose={() => setPicker(null)}
          />
          <DatePickerSheet
            visible={datePickerOpen}
            value={occurredOn}
            today={today}
            title={t('movements.detail.datePickerTitle')}
            language={language}
            onClose={() => setDatePickerOpen(false)}
            onSelect={(value: string) => {
              setOccurredOn(value);
              // Off the end of a month, the mark has nothing to stand on.
              if (!canCountInNextMonth(type, value)) setMarked(false);
            }}
          />
        </>
      }
    >
      <SheetFieldRow
        label={t('movements.detail.description')}
        onPress={() => setEditingDescription(true)}
      >
        {editingDescription ? (
          <TextInput
            value={description}
            onChangeText={setDescription}
            autoFocus
            maxLength={80}
            onBlur={() => setEditingDescription(false)}
            selectionColor={theme.palette.acc2}
            style={{
              flex: 1,
              textAlign: 'right',
              fontSize: 13.5,
              color: theme.colors.textPrimary,
              fontFamily: 'Geist_400Regular',
              padding: 0,
            }}
          />
        ) : (
          <Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontSize: 13.5 }}>
            {description}
          </Text>
        )}
      </SheetFieldRow>

      {isTransfer ? null : (
        <SheetFieldRow
          label={t('movements.detail.category')}
          value={categoryName}
          chevron
          onPress={() => setPicker('category')}
        />
      )}

      <SheetFieldRow
        label={t(isTransfer ? 'movements.detail.from' : 'movements.detail.account')}
        value={
          nameOf(sourceKey) !== null && pocket
            ? `${nameOf(sourceKey)} · ${pocket.name}`
            : (nameOf(sourceKey) ?? t('movements.detail.pickSource'))
        }
        chevron
        onPress={() => setPicker('source')}
      />

      {isTransfer ? (
        <SheetFieldRow
          label={t('movements.detail.to')}
          value={nameOf(destinationKey) ?? '—'}
          chevron
          onPress={() => setPicker('destination')}
        />
      ) : null}

      <SheetFieldRow
        label={t('movements.detail.date')}
        value={capitalized(
          dayLabel(occurredOn, today, language, {
            today: t('movements.days.today'),
            yesterday: t('movements.days.yesterday'),
          }),
        )}
        onPress={() => setDatePickerOpen(true)}
      />

      {mark !== null ? (
        <View style={{ alignItems: 'center', gap: 12, paddingTop: 6 }}>
          <EntryPill
            icon="calendar"
            label={mark.pill}
            selected={countsIn !== null}
            onPress={() => setMarked((on) => !on)}
          />
          {/* «Es fin de mes» is only true at the end of a month. */}
          {inWindow || countsIn !== null ? (
            <EntryHint
              icon={countsIn !== null ? 'arrow-right' : 'calendar'}
              text={mark.hint}
            />
          ) : null}
        </View>
      ) : null}
    </AmountSheet>
  );
}
