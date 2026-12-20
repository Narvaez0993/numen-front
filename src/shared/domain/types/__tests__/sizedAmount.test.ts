import { SUPPORTED_CURRENCIES } from '../Currency';
import { sizedAmount } from '../sizedAmount';

/** Every peso-sized constant the app sizes today. */
const CONSTANTS = [100, 1000, 50_000, 100_000, 500_000, 2_000_000];

describe('sizedAmount', () => {
  it('leaves pesos exactly as they were written, round or not', () => {
    for (const cop of [...CONSTANTS, 30_000, 12_345, 1]) {
      expect(sizedAmount(cop, 'COP')).toBe(cop);
    }
  });

  it('brings a constant to the size of the currency, in its minor unit', () => {
    // $50.000 COP is about 12,5 dollars: the round figure next to it is 10.
    expect(sizedAmount(50_000, 'USD')).toBe(10_00);
    expect(sizedAmount(100_000, 'USD')).toBe(20_00);
    expect(sizedAmount(500_000, 'USD')).toBe(100_00);
    expect(sizedAmount(2_000_000, 'EUR')).toBe(500_00);
    // 250 Mexican pesos → 200.
    expect(sizedAmount(50_000, 'MXN')).toBe(200_00);
    // No minor unit: the result is whole units.
    expect(sizedAmount(50_000, 'CLP')).toBe(10_000);
    expect(sizedAmount(50_000, 'PYG')).toBe(100_000);
    expect(sizedAmount(50_000, 'ARS')).toBe(10_000_00);
  });

  it('keeps the small rounding steps usable', () => {
    // $100 COP is two and a half cents.
    expect(sizedAmount(100, 'USD')).toBe(2);
    expect(sizedAmount(100, 'MXN')).toBe(50);
    expect(sizedAmount(100, 'CLP')).toBe(20);
  });

  it('always answers a round figure of at least one minor unit', () => {
    for (const currency of SUPPORTED_CURRENCIES) {
      if (currency === 'COP') continue;
      for (const cop of CONSTANTS) {
        const sized = sizedAmount(cop, currency);
        expect(Number.isInteger(sized)).toBe(true);
        expect(sized).toBeGreaterThanOrEqual(1);
        // 1, 2 or 5 followed by zeros.
        expect(String(sized)).toMatch(/^[125]0*$/);
      }
    }
  });

  it('grows with the constant', () => {
    for (const currency of SUPPORTED_CURRENCIES) {
      const sized = CONSTANTS.map((cop) => sizedAmount(cop, currency));
      expect([...sized].sort((a, b) => a - b)).toEqual(sized);
    }
  });
});
