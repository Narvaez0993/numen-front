import { type CurrencyCode, SUPPORTED_CURRENCIES } from '@/shared/domain';
import es from '@/shared/infrastructure/i18n/locales/es.json';
import en from '@/shared/infrastructure/i18n/locales/en.json';

import { formatMoney } from '../../utils/formatMoney';
import { sampleAmount, searchCurrencies } from '../currencyList';

const names: Record<string, string> = es.currency.names;
const options = SUPPORTED_CURRENCIES.map((code) => ({ code, name: names[code] ?? '' }));
const codes = (query: string) => searchCurrencies(options, query).map((o) => o.code);

describe('the currency names', () => {
  it('exist for every currency, in both languages', () => {
    expect(Object.keys(es.currency.names).sort()).toEqual(
      [...SUPPORTED_CURRENCIES].sort(),
    );
    expect(Object.keys(en.currency.names).sort()).toEqual(
      [...SUPPORTED_CURRENCIES].sort(),
    );
  });
});

describe('searchCurrencies', () => {
  it('shows every currency while nothing is typed', () => {
    expect(codes('')).toEqual([...SUPPORTED_CURRENCIES]);
    expect(codes('   ')).toEqual([...SUPPORTED_CURRENCIES]);
  });

  it('matches the name without minding accents or capitals', () => {
    expect(codes('dolar')).toEqual(['USD', 'CAD']);
    expect(codes('DÓLAR')).toEqual(['USD', 'CAD']);
    expect(codes('guarani')).toEqual(['PYG']);
    expect(codes('colon')).toEqual(['CRC']);
  });

  it('matches the code', () => {
    expect(codes('eur')).toEqual(['EUR']);
    expect(codes('MXN')).toEqual(['MXN']);
    expect(codes(' gbp ')).toEqual(['GBP']);
  });

  it('matches part of a name', () => {
    expect(codes('peso')).toEqual(['COP', 'MXN', 'CLP', 'ARS', 'UYU', 'DOP']);
  });

  it('finds nothing for what is not a currency', () => {
    expect(codes('yen')).toEqual([]);
  });
});

describe('sampleAmount', () => {
  const sample = (code: CurrencyCode) => formatMoney(sampleAmount(code), code);

  it('reads the way the currency writes its amounts', () => {
    expect(sample('COP')).toBe('$1.234.500');
    expect(sample('USD')).toBe('$1,234.50');
    expect(sample('EUR')).toBe('1.234,50\u00A0€');
    expect(sample('MXN')).toBe('$1,234.50');
    expect(sample('CLP')).toBe('$1.234');
    expect(sample('ARS')).toBe('$1.234,50');
    expect(sample('PEN')).toBe('S/ 1,234.50');
    expect(sample('PYG')).toBe('₲ 1.234.500');
  });
});
