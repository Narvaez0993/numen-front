/**
 * What an action draft says on its card, worked out away from the card.
 *
 * The draft is generic on purpose — rows of field / before / after for anything
 * the app can do — and a card that printed them as a table would read like a
 * form. So the rows are sorted into two piles: what CHANGES (drawn as before →
 * after) and what merely describes the thing (folded into a line under its
 * name). Pure, so the sorting is tested without rendering anything.
 */

import type { TFunction } from 'i18next';

import {
  cadenceLabel,
  hourLabel,
} from '@/modules/notifications/presentation/utils/labels';
import { type CurrencyCode, MINOR_UNIT_EXPONENT } from '@/shared/domain';
import { daysBetween, fromIsoDate, monthName } from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type {
  ActionDraft,
  ActionDraftRow,
  ActionRowValue,
} from '../../domain/types/Assistant';
import { ActionDraftRejectedError, DraftNotPendingError } from '../../domain';

/** The fields a card knows how to ask for. Anything else it cannot answer. */
export const ASKABLE_FIELDS = ['source_id', 'account_id'] as const;
export type AskableField = (typeof ASKABLE_FIELDS)[number];

export function isAskable(field: string): field is AskableField {
  return (ASKABLE_FIELDS as readonly string[]).includes(field);
}

export type ActionChange = {
  field: string;
  label: string;
  /** `null` when the field did not exist before. */
  before: string | null;
  after: string;
};

export type ActionDraftView = {
  /** The micro label: «PAGO QUE SE REPITE», «CAMBIO», «ELIMINAR · CATEGORÍA». */
  kind: string;
  title: string;
  /** What the thing is, in one or two short lines. */
  lines: string[];
  /** A quiet remark under them: «Lo demás queda igual». */
  note: string | null;
  changes: ActionChange[];
  confirmLabel: string;
  /** The pill once it settled: «CREADO», «DESCARTADO». */
  statusLabel: string | null;
};

/** What the card knows that the draft does not yet: the answers on screen. */
export type ActionAnswers = {
  /** The name of the account or card picked on a chip. */
  sourceName?: string | null;
  /** The amount typed into the optional field, in minor units. */
  amount?: number | null;
};

const FREQUENCIES = ['weekly', 'monthly', 'yearly'] as const;
type Frequency = (typeof FREQUENCIES)[number];

function currencyOf(draft: ActionDraft): CurrencyCode | undefined {
  return draft.currency in MINOR_UNIT_EXPONENT
    ? (draft.currency as CurrencyCode)
    : undefined;
}

/** «10 de enero» / “January 10”. The year joins only when the day is far enough
 *  to be mistaken for another one: «el 10 de enero», said in December, is the
 *  next one and needs no year. */
export function longDate(iso: string, language: string, today: string): string {
  const date = fromIsoDate(iso);
  const english = language.startsWith('en');
  const month = monthName(iso, english ? 'en' : 'es');
  const base = english ? `${month} ${date.getDate()}` : `${date.getDate()} de ${month}`;
  if (Math.abs(daysBetween(today, iso)) < 330) return base;
  return english ? `${base}, ${date.getFullYear()}` : `${base} de ${date.getFullYear()}`;
}

/** 0.112 → «11,2 %» / “11.2%”. */
export function percentLabel(fraction: number, language: string): string {
  const text = String(Math.round(fraction * 10_000) / 100);
  return language.startsWith('en') ? `${text}%` : `${text.replace('.', ',')} %`;
}

/** A row's raw value as the card prints it; `null` stays `null`. */
export function formatActionValue(
  value: ActionRowValue,
  row: Pick<ActionDraftRow, 'field' | 'format'>,
  draft: ActionDraft,
  t: TFunction,
  language: string,
  today: string,
): string | null {
  if (value === null) return null;
  switch (row.format) {
    case 'money':
      return formatMoney(Number(value), currencyOf(draft));
    case 'date':
      return longDate(String(value), language, today);
    case 'percent':
      return percentLabel(Number(value), language);
    case 'bool':
      return t(value ? 'assistant.action.bool.yes' : 'assistant.action.bool.no');
    case 'choice': {
      // Both reminder fields choose from the same list.
      const group = row.field === 'default_remind' ? 'remind' : row.field;
      return t(`assistant.action.choice.${group}.${String(value)}`, {
        defaultValue: String(value),
      });
    }
    case 'number':
      return row.field === 'hour' ? hourLabel(Number(value), language) : String(value);
    default:
      return String(value);
  }
}

function fieldLabel(field: string, t: TFunction): string {
  return t(`assistant.action.field.${field}`, { defaultValue: field });
}

/** Does this row change something, or only describe the thing? */
function changes(row: ActionDraftRow, action: string): boolean {
  if (row.before === row.after) return false;
  // Editing can also add a field or take one away; everywhere else a `null`
  // side is just how «it is new» and «it goes away» are spelled.
  if (action === 'update') return true;
  return row.before !== null && row.after !== null;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function buildActionDraftView(
  draft: ActionDraft,
  t: TFunction,
  language: string,
  today: string,
  answers: ActionAnswers = {},
): ActionDraftView {
  const format = (value: ActionRowValue, row: ActionDraftRow) =>
    formatActionValue(value, row, draft, t, language, today);

  const entity = t(`assistant.action.entity.${draft.entity}`, {
    defaultValue: t('assistant.action.entityFallback'),
  });
  const title = draft.title.trim() || entity;
  const creates = draft.action === 'create' || draft.action === 'set';
  const pending = draft.status === 'pending';

  const changed = draft.rows.filter((row) => changes(row, draft.action));
  const info = draft.rows.filter(
    (row) =>
      !changes(row, draft.action) &&
      (row.after ?? row.before) !== null &&
      // The name is already the title.
      !(row.field === 'name' && String(row.after ?? row.before) === draft.title),
  );
  const current = (field: string) => {
    const row = info.find((entry) => entry.field === field);
    return row ? { row, value: row.after ?? row.before } : null;
  };
  const shown = (field: string) => {
    const hit = current(field);
    return hit ? format(hit.value, hit.row) : null;
  };

  const verb = t(`assistant.action.verb.${draft.action}`, {
    defaultValue: t('assistant.action.verbFallback'),
  });
  // The design names a payment's cards by the verb alone; for everything else
  // «ELIMINAR» needs to say what.
  const named = draft.title.trim().length > 0;
  const kind =
    creates && named
      ? entity
      : draft.entity === 'subscription' || !named
        ? verb
        : `${verb} · ${entity}`;

  const hint =
    t(`assistant.action.hint.${draft.action}`, { defaultValue: '' }).trim() || null;

  let lines: string[];
  if (draft.entity === 'subscription') {
    const frequency = current('frequency')?.value;
    const first = current('first_charge_on')?.value;
    const cadence =
      typeof first === 'string'
        ? cadenceLabel(
            t,
            FREQUENCIES.includes(frequency as Frequency)
              ? (frequency as Frequency)
              : 'monthly',
            fromIsoDate(first).getDate(),
          )
        : null;
    const source = shown('source_id') ?? answers.sourceName ?? null;
    const amount =
      shown('amount') ??
      (answers.amount
        ? formatMoney(answers.amount, currencyOf(draft))
        : draft.action === 'create' && !pending
          ? t('assistant.action.subscription.noAmount')
          : null);
    const remindValue = current('remind')?.value;
    const remind =
      typeof remindValue === 'string'
        ? t(`assistant.action.subscription.remind.${remindValue}`, { defaultValue: '' })
        : '';

    if (draft.action === 'create') {
      const firstLine =
        pending && typeof first === 'string'
          ? t('assistant.action.subscription.first', {
              date: longDate(first, language, today),
            })
          : null;
      // «Sin monto · te aviso un día antes»: the reminder reads mid-sentence
      // unless it happens to open the line.
      const before = [firstLine, amount].filter(Boolean);
      const second = [
        ...before,
        remind && before.length > 0 ? lowerFirst(remind) : remind,
        shown('category_id'),
      ].filter(Boolean);
      lines = [[cadence, source].filter(Boolean).join(' · '), second.join(' · ')];
    } else if (draft.action === 'update') {
      lines = [[cadence, source].filter(Boolean).join(' · ')];
    } else {
      lines = [
        [amount, cadence !== null ? lowerFirst(cadence) : null, source]
          .filter(Boolean)
          .join(' · '),
      ];
    }
  } else {
    const described = info.map((row) => {
      const value = format(row.after ?? row.before, row) ?? '';
      if (row.format === 'choice' || row.format === 'text') return value;
      if (row.format === 'bool') return `${fieldLabel(row.field, t)}: ${value}`;
      return `${fieldLabel(row.field, t)} ${value}`;
    });
    const all = [draft.subtitle, ...described].filter(Boolean) as string[];
    lines = creates
      ? [all.slice(0, 2).join(' · '), all.slice(2).join(' · ')]
      : [all.join(' · ')];
  }

  return {
    kind,
    title,
    lines: lines.filter((line) => line.length > 0),
    note: draft.action === 'create' ? null : hint,
    changes: changed.map((row) => ({
      field: row.field,
      label: fieldLabel(row.field, t),
      before: format(row.before, row),
      after: format(row.after, row) ?? t('assistant.action.removed'),
    })),
    confirmLabel:
      draft.entity === 'subscription' && draft.action === 'create'
        ? t('assistant.action.confirmSubscription')
        : t(`assistant.action.confirm.${draft.action}`, {
            defaultValue: t('assistant.draft.confirm'),
          }),
    statusLabel: pending
      ? null
      : draft.status === 'discarded'
        ? t('assistant.draft.status.discarded')
        : t(`assistant.action.done.${draft.action}`, {
            defaultValue: t('assistant.draft.status.confirmed'),
          }),
  };
}

/** A subscription being created without a figure: the card offers to take one. */
export function offersAmount(draft: ActionDraft): boolean {
  return (
    draft.entity === 'subscription' &&
    draft.action === 'create' &&
    draft.status === 'pending' &&
    !draft.rows.some((row) => row.field === 'amount' && row.after !== null)
  );
}

/** Why a confirm was refused, as a sentence. The draft is still pending. */
export function actionErrorMessage(error: unknown, t: TFunction): string {
  if (error instanceof DraftNotPendingError) {
    return t('assistant.action.errors.notPending');
  }
  if (error instanceof ActionDraftRejectedError) {
    return t(`assistant.action.errors.${error.reason.replace(/\./g, '_')}`, {
      defaultValue: t('assistant.action.errors.generic'),
    });
  }
  return t('assistant.action.errors.generic');
}
