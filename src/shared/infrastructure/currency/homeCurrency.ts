import { type CurrencyCode, currencyOr } from '@/shared/domain';

/**
 * The person's home currency, mirrored here by the currency store so the layer
 * that reads the API can lean on it without reaching into the screens' state.
 * Until the store loads it matches the store's own default.
 */
let home: CurrencyCode = 'USD';

export function setHomeCurrency(currency: CurrencyCode): void {
  home = currency;
}

/**
 * A currency code off the wire, made safe to format with: a code this build does
 * not know (or none at all) reads as the home currency instead of reaching the
 * formatter, where it would print «undefined».
 */
export function safeCurrency(code: string | null | undefined): CurrencyCode {
  return currencyOr(code, home);
}
