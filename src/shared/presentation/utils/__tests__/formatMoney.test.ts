import { type CurrencyCode, SUPPORTED_CURRENCIES } from '@/shared/domain';
import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';

import {
  MONEY_PATTERN,
  amountDigits,
  currencySymbol,
  formatAmountDigits,
  formatMoney,
  symbolTrails,
  withSymbol,
} from '../formatMoney';

const NBSP = '\u00A0';

// Amounts are integers in the minor unit of the currency (COP pesos, USD cents).
// The currency decides the separators and where the symbol goes; the language
// decides nothing.
describe('formatMoney', () => {
  beforeAll(() => {
    useCurrencyStore.setState({ currency: 'COP' });
  });

  describe('COP, exactly as it has always read in Spanish', () => {
    beforeAll(async () => {
      await i18n.changeLanguage('es');
    });

    it('formats with dot thousand separators and no decimals', () => {
      expect(formatMoney(1234567)).toBe('$1.234.567');
    });

    it('keeps the minus sign for negatives', () => {
      expect(formatMoney(-1234567)).toBe('-$1.234.567');
    });

    it('handles zero and small amounts', () => {
      expect(formatMoney(0)).toBe('$0');
      expect(formatMoney(950)).toBe('$950');
    });

    it('honors an explicit currency over the store', () => {
      expect(formatMoney(45000, 'USD')).toBe('$450.00');
      expect(formatMoney(45000, 'COP')).toBe('$45.000');
    });

    it('gives the heroes and the inputs the same digits', () => {
      expect(amountDigits(1234567)).toBe('1.234.567');
      expect(amountDigits(-1234567)).toBe('-1.234.567');
      expect(formatAmountDigits('450000')).toBe('450.000');
      expect(currencySymbol()).toBe('$');
      expect(symbolTrails()).toBe(false);
    });
  });

  describe('the app language', () => {
    afterAll(async () => {
      await i18n.changeLanguage('es');
    });

    it('does not move a separator', async () => {
      await i18n.changeLanguage('en');
      expect(formatMoney(1234567)).toBe('$1.234.567');
      expect(formatMoney(123450, 'USD')).toBe('$1,234.50');
      await i18n.changeLanguage('es');
      expect(formatMoney(123450, 'USD')).toBe('$1,234.50');
      expect(formatMoney(123450, 'EUR')).toBe(`1.234,50${NBSP}€`);
    });
  });

  describe('USD as the home currency', () => {
    beforeAll(() => {
      useCurrencyStore.setState({ currency: 'USD' });
    });

    afterAll(() => {
      useCurrencyStore.setState({ currency: 'COP' });
    });

    it('reads the amount as cents', () => {
      expect(formatMoney(123450)).toBe('$1,234.50');
    });

    it('pads amounts below one unit', () => {
      expect(formatMoney(5)).toBe('$0.05');
      expect(formatMoney(0)).toBe('$0.00');
    });
  });

  describe('every currency of the table', () => {
    // 1.234.567 units, or 12.345,67 where there are cents — and its negative.
    const cases: [CurrencyCode, string, string][] = [
      ['COP', '$1.234.567', '-$1.234.567'],
      ['USD', '$12,345.67', '-$12,345.67'],
      ['EUR', `12.345,67${NBSP}€`, `-12.345,67${NBSP}€`],
      ['MXN', '$12,345.67', '-$12,345.67'],
      ['CLP', '$1.234.567', '-$1.234.567'],
      ['ARS', '$12.345,67', '-$12.345,67'],
      ['PEN', 'S/ 12,345.67', '-S/ 12,345.67'],
      ['BRL', 'R$ 12.345,67', '-R$ 12.345,67'],
      ['UYU', '$12.345,67', '-$12.345,67'],
      ['BOB', 'Bs 12.345,67', '-Bs 12.345,67'],
      ['PYG', '₲ 1.234.567', '-₲ 1.234.567'],
      ['CRC', '₡12.345,67', '-₡12.345,67'],
      ['GTQ', 'Q12,345.67', '-Q12,345.67'],
      ['DOP', 'RD$12,345.67', '-RD$12,345.67'],
      ['GBP', '£12,345.67', '-£12,345.67'],
      ['CAD', '$12,345.67', '-$12,345.67'],
    ];

    it('has a case for each one', () => {
      expect(cases.map(([code]) => code)).toEqual([...SUPPORTED_CURRENCIES]);
    });

    it.each(cases)('%s', (code, positive, negative) => {
      expect(formatMoney(1234567, code)).toBe(positive);
      expect(formatMoney(-1234567, code)).toBe(negative);
    });

    it.each(cases)('%s is found whole inside a sentence', (_code, positive) => {
      const found = new RegExp(MONEY_PATTERN).exec(`Fueron ${positive} este mes.`);
      expect(found?.[0]).toBe(positive);
    });
  });

  describe('the symbol on its own', () => {
    it('goes behind the number only where the currency writes it there', () => {
      expect(symbolTrails('EUR')).toBe(true);
      expect(SUPPORTED_CURRENCIES.filter((code) => symbolTrails(code))).toEqual(['EUR']);
      expect(currencySymbol('EUR')).toBe('€');
      expect(currencySymbol('PEN')).toBe('S/');
      expect(amountDigits(-123450, 'EUR')).toBe('-1.234,50');
    });

    it('is put around a figure written by hand', () => {
      expect(withSymbol('2,8 M', 'COP')).toBe('$2,8 M');
      expect(withSymbol('2,8 M', 'EUR')).toBe(`2,8 M${NBSP}€`);
      expect(withSymbol('2.8 M', 'PEN')).toBe('S/ 2.8 M');
    });
  });
});

describe('formatAmountDigits', () => {
  beforeAll(() => {
    useCurrencyStore.setState({ currency: 'COP' });
  });

  it('is empty for empty input so the placeholder shows', () => {
    expect(formatAmountDigits('')).toBe('');
  });

  it('groups keystrokes in a zero-decimal currency', () => {
    expect(formatAmountDigits('450000')).toBe('450.000');
    expect(formatAmountDigits('450000', 'CLP')).toBe('450.000');
  });

  it('inserts the decimals from the right in a two-decimal currency', () => {
    expect(formatAmountDigits('45000', 'USD')).toBe('450.00');
    expect(formatAmountDigits('7', 'USD')).toBe('0.07');
    expect(formatAmountDigits('45000', 'EUR')).toBe('450,00');
    expect(formatAmountDigits('123456', 'ARS')).toBe('1.234,56');
  });
});
