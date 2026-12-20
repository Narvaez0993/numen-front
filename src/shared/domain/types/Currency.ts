export const SUPPORTED_CURRENCIES = [
  'COP',
  'USD',
  'EUR',
  'MXN',
  'CLP',
  'ARS',
  'PEN',
  'BRL',
  'UYU',
  'BOB',
  'PYG',
  'CRC',
  'GTQ',
  'DOP',
  'GBP',
  'CAD',
] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

/**
 * Where the symbol sits: glued in front («$1.234»), in front with a space
 * («S/ 1,234.50») or behind the number after a non-breaking space («1.234,50 €»).
 */
export type SymbolPlacement = 'prefix' | 'prefix-space' | 'suffix';

export type CurrencySpec = {
  /** Digits after the decimal point (ISO 4217 minor unit). */
  exponent: number;
  symbol: string;
  placement: SymbolPlacement;
  /** Thousands separator. */
  group: string;
  decimal: string;
  /**
   * About how many whole units one US dollar is. **Only for sizing** suggested
   * and default amounts into round figures (see `sizedAmount`) — never for
   * converting money.
   */
  perUsd: number;
  flag: string;
};

type Marks = Pick<CurrencySpec, 'group' | 'decimal'>;
const DOT: Marks = { group: '.', decimal: ',' };
const COMMA: Marks = { group: ',', decimal: '.' };

/** One row of the table, in the order the contract with the backend lists it. */
const row = (
  exponent: number,
  symbol: string,
  placement: SymbolPlacement,
  marks: Marks,
  perUsd: number,
  flag: string,
): CurrencySpec => ({ exponent, symbol, placement, ...marks, perUsd, flag });

/**
 * Everything the app knows about a currency. Twin of the backend's
 * `shared/domain/money.py`: **every amount in the app is an integer in the minor
 * unit** (USD cents, COP pesos), and how one is written follows the currency —
 * not the app language and not the device.
 */
export const CURRENCIES: Record<CurrencyCode, CurrencySpec> = {
  COP: row(0, '$', 'prefix', DOT, 4000, '🇨🇴'),
  USD: row(2, '$', 'prefix', COMMA, 1, '🇺🇸'),
  EUR: row(2, '€', 'suffix', DOT, 1, '🇪🇺'),
  MXN: row(2, '$', 'prefix', COMMA, 20, '🇲🇽'),
  CLP: row(0, '$', 'prefix', DOT, 950, '🇨🇱'),
  ARS: row(2, '$', 'prefix', DOT, 1000, '🇦🇷'),
  PEN: row(2, 'S/', 'prefix-space', COMMA, 4, '🇵🇪'),
  BRL: row(2, 'R$', 'prefix-space', DOT, 5, '🇧🇷'),
  UYU: row(2, '$', 'prefix', DOT, 40, '🇺🇾'),
  BOB: row(2, 'Bs', 'prefix-space', DOT, 7, '🇧🇴'),
  PYG: row(0, '₲', 'prefix-space', DOT, 7500, '🇵🇾'),
  CRC: row(2, '₡', 'prefix', DOT, 500, '🇨🇷'),
  GTQ: row(2, 'Q', 'prefix', COMMA, 8, '🇬🇹'),
  DOP: row(2, 'RD$', 'prefix', COMMA, 60, '🇩🇴'),
  GBP: row(2, '£', 'prefix', COMMA, 1, '🇬🇧'),
  CAD: row(2, '$', 'prefix', COMMA, 1, '🇨🇦'),
};

/** Digits after the decimal point per currency, read off the table above. */
export const MINOR_UNIT_EXPONENT = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((code) => [code, CURRENCIES[code].exponent]),
) as Record<CurrencyCode, number>;

export function isSupportedCurrency(code: string): code is CurrencyCode {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(code);
}

/**
 * `code` when this build can format it, `fallback` otherwise. Codes arrive from
 * the API as plain strings; one outside the table above has no symbol and no
 * exponent, so it must never be cast and passed along.
 */
export function currencyOr(
  code: string | null | undefined,
  fallback: CurrencyCode,
): CurrencyCode {
  return typeof code === 'string' && isSupportedCurrency(code) ? code : fallback;
}
