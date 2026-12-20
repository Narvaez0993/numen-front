import { CURRENCIES, type CurrencyCode } from '@/shared/domain';

/** Lower case and no accents: «dolar» finds Dólar. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export type CurrencyOption = {
  code: CurrencyCode;
  /** The name in the app language. */
  name: string;
};

/** The currencies whose name or code contains what was typed. */
export function searchCurrencies(
  options: CurrencyOption[],
  query: string,
): CurrencyOption[] {
  const needle = fold(query.trim());
  if (!needle) return options;
  return options.filter(
    (option) => fold(option.name).includes(needle) || fold(option.code).includes(needle),
  );
}

/**
 * The amount each row of the picker shows written in its own currency, so the
 * list teaches how the figures will read: «$1.234.500», «$1,234.50»,
 * «1.234,50 €». In minor units. A currency counted in thousands shows a sum of
 * that size; the others show one with the decimals they have.
 */
export function sampleAmount(code: CurrencyCode): number {
  const { exponent, perUsd } = CURRENCIES[code];
  if (exponent > 0) return 123_450;
  return perUsd >= 1000 ? 1_234_500 : 1_234;
}
