import { currencyOr } from '@/shared/domain';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import { safeCurrency } from '../homeCurrency';

describe('currencyOr', () => {
  it('keeps a currency this build supports', () => {
    expect(currencyOr('COP', 'USD')).toBe('COP');
    expect(currencyOr('EUR', 'COP')).toBe('EUR');
  });

  it.each(['JPY', 'cop', '', null, undefined])('falls back on %p', (code) => {
    expect(currencyOr(code, 'MXN')).toBe('MXN');
  });
});

describe('safeCurrency', () => {
  afterAll(() => useCurrencyStore.setState({ currency: 'COP' }));

  it('passes a supported code through, whatever the home currency', () => {
    useCurrencyStore.setState({ currency: 'COP' });
    expect(safeCurrency('USD')).toBe('USD');
    expect(safeCurrency('COP')).toBe('COP');
  });

  it('reads an unknown code as the home currency, and follows it when it changes', () => {
    useCurrencyStore.setState({ currency: 'COP' });
    expect(safeCurrency('JPY')).toBe('COP');
    expect(safeCurrency(undefined)).toBe('COP');
    useCurrencyStore.getState().setCurrency('EUR');
    expect(safeCurrency('JPY')).toBe('EUR');
  });

  it('never lets «undefined» reach an amount', () => {
    useCurrencyStore.setState({ currency: 'COP' });
    expect(formatMoney(1500, safeCurrency('JPY'))).not.toContain('undefined');
  });
});
