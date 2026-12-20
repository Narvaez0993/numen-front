import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';

import { millions } from '../format';

// Amounts are integers in the minor unit of the home currency.
describe('millions', () => {
  afterAll(async () => {
    useCurrencyStore.setState({ currency: 'COP' });
    await i18n.changeLanguage('es');
  });

  describe('COP', () => {
    beforeAll(() => useCurrencyStore.setState({ currency: 'COP' }));

    it('says a big figure in millions, as it always has', async () => {
      await i18n.changeLanguage('es');
      expect(millions(15_900_000)).toBe('$15,9 M');
      expect(millions(1_000_000)).toBe('$1,0 M');
      expect(millions(250_000_000)).toBe('$250,0 M');
      // The decimal mark is the currency's, not the language's.
      await i18n.changeLanguage('en');
      expect(millions(15_900_000)).toBe('$15,9 M');
    });

    it('reads a figure under a million to the peso', async () => {
      await i18n.changeLanguage('es');
      expect(millions(999_999)).toBe('$999.999');
      expect(millions(0)).toBe('$0');
    });
  });

  describe('a currency with cents', () => {
    beforeAll(async () => {
      await i18n.changeLanguage('en');
    });

    it('counts the million in whole units, not in cents', () => {
      useCurrencyStore.setState({ currency: 'USD' });
      // $250,000.00 is not «$25.0 M».
      expect(millions(25_000_000)).toBe('$250,000.00');
      expect(millions(150_000_000)).toBe('$1.5 M');
    });

    it('uses the symbol of the home currency', async () => {
      useCurrencyStore.setState({ currency: 'EUR' });
      expect(millions(150_000_000)).toBe('1,5 M\u00A0€');
      expect(millions(25_000_000)).toBe('250.000,00\u00A0€');
      await i18n.changeLanguage('es');
      expect(millions(150_000_000)).toBe('1,5 M\u00A0€');
    });
  });
});
