import type { TFunction } from 'i18next';

import { fromIsoDate, monthName } from '@/shared/presentation/utils/dates';

import { nextMonthKey } from '../../domain';

/** `2026-12` → `diciembre` / `December`. */
export function monthOfKey(key: string, language: string): string {
  return monthName(`${key}-01`, language);
}

/** «Cuenta en diciembre» — the pill, the list's tag and the review's chip. */
export function countsInLabel(t: TFunction, key: string, language: string): string {
  return t('movements.countsIn.label', { month: monthOfKey(key, language) });
}

type Mark = {
  occurredOn: string;
  /** The month it counts in when marked; `null` while it counts in its own. */
  countsIn: string | null;
  /** The words it was written with: the next income with them comes marked. */
  description: string;
};

/**
 * What the month-end pill says, and the one line under it.
 *
 * Unmarked, the pill names the month the date already counts in, and the line
 * says what a tap does. Marked, the pill names the next month, and the line says
 * why the date did not move — and that the same words will come marked next time.
 */
export function countsInCopy(
  t: TFunction,
  language: string,
  { occurredOn, countsIn, description }: Mark,
): { pill: string; hint: string } {
  const own = occurredOn.slice(0, 7);
  if (countsIn === null) {
    const pill = countsInLabel(t, own, language);
    return {
      pill,
      hint: t('movements.countsIn.hintOff', {
        pill,
        next: monthOfKey(nextMonthKey(occurredOn), language),
      }),
    };
  }
  const words = description.trim();
  const moved = t('movements.countsIn.hintOn', {
    month: monthOfKey(countsIn, language),
    day: fromIsoDate(occurredOn).getDate(),
    dateMonth: monthName(occurredOn, language),
  });
  return {
    pill: countsInLabel(t, countsIn, language),
    hint: words
      ? `${moved} ${t('movements.countsIn.hintMemory', { description: words })}`
      : moved,
  };
}

/**
 * The second line of the saved pill: «Va a diciembre», and «…, como el mes
 * pasado» when the mark is memory's — the same words went there last time.
 */
export function countsInSavedLine(
  t: TFunction,
  language: string,
  countsIn: string,
  remembered: boolean,
): string {
  return t(
    remembered ? 'movements.countsIn.savedRemembered' : 'movements.countsIn.saved',
    { month: monthOfKey(countsIn, language) },
  );
}
