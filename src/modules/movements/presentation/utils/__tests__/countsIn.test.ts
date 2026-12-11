/**
 * What the month-end mark says: the pill, the line under it, and the saved
 * pill's second line — in both languages.
 */

import { i18n } from '@/shared/infrastructure/i18n';

import { countsInCopy, countsInLabel, countsInSavedLine } from '../countsIn';

const t = i18n.t.bind(i18n);

afterEach(async () => {
  await i18n.changeLanguage('es');
});

describe('countsInCopy', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('es');
  });

  it('names the date’s month until it is marked, and says what a tap does', () => {
    expect(
      countsInCopy(t, 'es', {
        occurredOn: '2026-11-28',
        countsIn: null,
        description: 'Nómina',
      }),
    ).toEqual({
      pill: 'Cuenta en noviembre',
      hint: 'Es fin de mes. Si es tu pago, toca «Cuenta en noviembre» para pasarlo a diciembre.',
    });
  });

  it('names the next month once marked, and why the date did not move', () => {
    expect(
      countsInCopy(t, 'es', {
        occurredOn: '2026-11-28',
        countsIn: '2026-12',
        description: ' Nómina ',
      }),
    ).toEqual({
      pill: 'Cuenta en diciembre',
      hint: 'Se suma a diciembre aunque la fecha diga 28 de noviembre. La próxima «Nómina» llegará marcada.',
    });
  });

  it('crosses the year from December to January', () => {
    const copy = countsInCopy(t, 'es', {
      occurredOn: '2026-12-30',
      countsIn: '2027-01',
      description: '',
    });
    expect(copy.pill).toBe('Cuenta en enero');
    expect(copy.hint).toBe('Se suma a enero aunque la fecha diga 30 de diciembre.');
  });

  it('says it in English too', async () => {
    await i18n.changeLanguage('en');
    expect(
      countsInCopy(t, 'en', {
        occurredOn: '2026-11-28',
        countsIn: null,
        description: 'Payroll',
      }).hint,
    ).toBe(
      "It's the end of the month. If this is your pay, tap «Counts in November» to move it to December.",
    );
    expect(countsInLabel(t, '2026-12', 'en')).toBe('Counts in December');
  });
});

describe('countsInSavedLine', () => {
  it('says «como el mes pasado» only when the mark came from memory', () => {
    expect(countsInSavedLine(t, 'es', '2026-12', true)).toBe(
      'Va a diciembre, como el mes pasado',
    );
    expect(countsInSavedLine(t, 'es', '2026-12', false)).toBe('Va a diciembre');
  });

  it('says it in English too', async () => {
    await i18n.changeLanguage('en');
    expect(countsInSavedLine(t, 'en', '2027-01', true)).toBe(
      'Goes to January, like last month',
    );
  });
});
