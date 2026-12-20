import type { TFunction } from 'i18next';

import i18n from 'i18next';
import { MINOR_UNIT_EXPONENT } from '@/shared/domain';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { currencySymbol, formatMoney } from '@/shared/presentation/utils/formatMoney';

/** «diciembre de 2040» */
export function monthYear(day: string): string {
  const [year, month] = day.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, 1).toLocaleDateString(
    i18n.language || 'es',
    { month: 'long', year: 'numeric' },
  );
}

/** «5 de enero» */
export function dayMonth(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1).toLocaleDateString(
    i18n.language || 'es',
    { day: 'numeric', month: 'long' },
  );
}

/** «2 años y 11 meses» */
export function span(months: number, t: TFunction): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const pieces = [
    years > 0 ? t('loans.span.years', { count: years }) : '',
    rest > 0 || years === 0 ? t('loans.span.months', { count: rest }) : '',
  ].filter(Boolean);
  return pieces.join(t('loans.span.and'));
}

export const money = (value: number) => formatMoney(Math.round(value));

/**
 * «$15,9 M»: for figures that only need to be weighed, not read to the peso.
 * `value` is in the minor unit of the home currency, so the million is counted
 * in whole units: 25.000.000 cents are $250,000.00, not «$25,0 M».
 */
export function millions(value: number): string {
  const currency = useCurrencyStore.getState().currency;
  const major = value / 10 ** MINOR_UNIT_EXPONENT[currency];
  if (Math.abs(major) < 1_000_000) return money(value);
  const text = (major / 1_000_000).toFixed(1);
  const figure = i18n.language?.startsWith('en') ? text : text.replace('.', ',');
  return `${currencySymbol(currency)}${figure} M`;
}

export const digitsOf = (text: string) => text.replace(/\D/g, '');
