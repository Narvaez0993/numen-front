import { CURRENCIES, type CurrencyCode } from './Currency';

/** The currency the app's built-in amounts were first written in. */
const BASE: CurrencyCode = 'COP';

/** The closest of 1, 2, 5 × 10ⁿ; halfway between two, the smaller one. */
function niceNumber(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  let best = magnitude;
  for (const step of [2, 5, 10]) {
    const candidate = step * magnitude;
    if (Math.abs(candidate - value) < Math.abs(best - value)) best = candidate;
  }
  return best;
}

/**
 * A peso-sized constant, at the size it should have in `currency`.
 *
 * The suggested and default amounts of the app («abonar $50.000», a slider that
 * moves in steps of $500.000) were written for Colombian pesos. In another
 * currency the same digits are a different sum altogether, so each one is brought
 * over by the rough size of the currency and rounded to a figure a person would
 * say: 1, 2 or 5 followed by zeros. `cop` is in pesos; the result is in the minor
 * unit of `currency`, and never under one of them.
 *
 * **This sizes, it does not convert**: the rates are approximate on purpose and
 * no amount a person owns ever goes through here. For COP it is the identity.
 */
export function sizedAmount(cop: number, currency: CurrencyCode): number {
  if (currency === BASE || cop <= 0) return cop;
  const { exponent, perUsd } = CURRENCIES[currency];
  const major = (cop / CURRENCIES[BASE].perUsd) * perUsd;
  return Math.max(1, Math.round(niceNumber(major) * 10 ** exponent));
}
