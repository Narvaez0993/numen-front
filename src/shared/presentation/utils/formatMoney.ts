import { CURRENCIES, type CurrencyCode, SUPPORTED_CURRENCIES } from '@/shared/domain';

import { useCurrencyStore } from '../currency/useCurrencyStore';

/** Keeps «1.234,50 €» on one line: the symbol never wraps away from its number. */
const NBSP = '\u00A0';

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** A symbol made of letters («Bs», «Q», «RD$») only counts at the start of a
 *  word: «CABs 5» is not bolivianos. */
const AFTER_NO_LETTER = '(?<![A-Za-z\\u00C0-\\u024F])';

function symbolAlternation(symbols: string[]): string {
  // Longest first, so «RD$» and «R$» are read whole before a bare «$» is.
  const unique = [...new Set(symbols)].sort((a, b) => b.length - a.length);
  const parts = unique.map((symbol) =>
    /^[A-Za-z]/.test(symbol)
      ? `${AFTER_NO_LETTER}${escapeRegex(symbol)}`
      : escapeRegex(symbol),
  );
  return `(?:${parts.join('|')})`;
}

/**
 * Every symbol `formatMoney` can print, as a regex group
 * («(?:RD\$|R\$|S\/|Bs|\$|€|…)»). Whatever looks for amounts inside a sentence
 * builds on this, so a currency added to the table is found (and hidden in
 * privacy mode) without a second list.
 */
export const MONEY_SYMBOL_CLASS = symbolAlternation(
  SUPPORTED_CURRENCIES.map((code) => CURRENCIES[code].symbol),
);

const FIGURE = '\\d(?:[\\d.,]*\\d)?';
const GAP = '[ \\u00A0]?';
const TRAILING_SYMBOLS = symbolAlternation(
  SUPPORTED_CURRENCIES.filter((code) => CURRENCIES[code].placement === 'suffix').map(
    (code) => CURRENCIES[code].symbol,
  ),
);

/**
 * An amount as it reads inside a sentence, in any currency the app writes:
 * «$1.234.567», «S/ 1,234.50», «1.234,50 €» — and «€1.234,50» too, the way a
 * person types it. A regex source with no capturing group and no sign.
 */
export const MONEY_PATTERN = `(?:${MONEY_SYMBOL_CLASS}${GAP}${FIGURE}|${FIGURE}${GAP}${TRAILING_SYMBOLS}(?!\\d))`;

function groupDigits(digits: string, separator: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

function activeCurrency(currency?: CurrencyCode): CurrencyCode {
  return currency ?? useCurrencyStore.getState().currency;
}

/** Splits a minor-unit amount into its grouped integer part and decimals. */
function splitMinor(minor: number, currency: CurrencyCode): string {
  const { exponent, group, decimal } = CURRENCIES[currency];
  const digits = Math.abs(Math.trunc(minor))
    .toString()
    .padStart(exponent + 1, '0');
  const cut = digits.length - exponent;
  const grouped = groupDigits(digits.slice(0, cut), group);
  return exponent > 0 ? `${grouped}${decimal}${digits.slice(cut)}` : grouped;
}

/**
 * A figure with the symbol where its currency puts it: «$1.234», «S/ 1,234.50»,
 * «1.234,50 €». `figure` is whatever goes next to the symbol — the full amount
 * or a short «2,8 M» — and carries no sign.
 */
export function withSymbol(figure: string, currency?: CurrencyCode): string {
  const { symbol, placement } = CURRENCIES[activeCurrency(currency)];
  if (placement === 'suffix') return `${figure}${NBSP}${symbol}`;
  return placement === 'prefix-space' ? `${symbol} ${figure}` : `${symbol}${figure}`;
}

/**
 * Deterministic money formatter. `minor` is an integer in the minor unit of
 * `currency` (defaults to the user's home currency), and the separators and the
 * place of the symbol are the currency's own, whatever the app language:
 * COP → `$1.234.567` · USD → `$1,234.56` · EUR → `1.234,56 €`.
 * Intentionally not Intl-based so output is identical across devices and tests.
 */
export function formatMoney(minor: number, currency?: CurrencyCode): string {
  const code = activeCurrency(currency);
  const sign = minor < 0 ? '-' : '';
  return `${sign}${withSymbol(splitMinor(minor, code), code)}`;
}

/**
 * Formats the raw digits of a money input. Digits are typed left to right into
 * the minor unit (ATM style): in USD `45000` reads `450.00`, in COP `450000`
 * reads `450.000`. Returns '' for empty input so the placeholder can show.
 */
export function formatAmountDigits(digits: string, currency?: CurrencyCode): string {
  if (!digits) return '';
  return splitMinor(Number(digits), activeCurrency(currency));
}

/** The currency symbol to render next to an amount input. */
export function currencySymbol(currency?: CurrencyCode): string {
  return CURRENCIES[activeCurrency(currency)].symbol;
}

/** Whether the symbol goes after the number («1.234,50 €») instead of before. */
export function symbolTrails(currency?: CurrencyCode): boolean {
  return CURRENCIES[activeCurrency(currency)].placement === 'suffix';
}

/** The decimal mark of the currency, for the figures written by hand («2,8 M»). */
export function decimalMark(currency?: CurrencyCode): string {
  return CURRENCIES[activeCurrency(currency)].decimal;
}

/**
 * The grouped digits alone, for the big figures that draw their own `$`.
 *
 * Every hero in the redesign sets the symbol small and light beside the number
 * instead of letting it ride at 43px, so each one was stripping it by hand — and
 * two of the five copies used a pattern that ate a leading minus along with it.
 * A negative balance that silently prints as a positive one is not a rounding
 * difference, so the sign is part of what this returns.
 */
export function amountDigits(minor: number, currency?: CurrencyCode): string {
  const sign = minor < 0 ? '-' : '';
  return `${sign}${splitMinor(minor, activeCurrency(currency))}`;
}
