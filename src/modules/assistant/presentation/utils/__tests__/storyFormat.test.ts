import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';

import {
  dotGroups,
  formatMoneyShort,
  formatPct,
  highlightRuns,
  leadAfterHeadline,
  MINUS,
  NBSP,
  splitHeadline,
  splitMarkers,
  tidyText,
  withoutLeadIn,
} from '../storyFormat';

beforeAll(() => useCurrencyStore.setState({ currency: 'COP' }));

describe('formatPct', () => {
  it('says a fraction as a whole percent, non-breaking in Spanish', () => {
    expect(formatPct(0.19, 'es')).toBe(`19${NBSP}%`);
    expect(formatPct(0.186, 'es')).toBe(`19${NBSP}%`);
    expect(formatPct(0.19, 'en')).toBe('19%');
  });

  it('signs a change with the typographic minus, never a share', () => {
    expect(formatPct(-0.12, 'es', { signed: true })).toBe(`${MINUS}12${NBSP}%`);
    expect(formatPct(0.42, 'en', { signed: true })).toBe('+42%');
    expect(formatPct(-0.12, 'es')).toBe(`12${NBSP}%`);
    expect(formatPct(0.001, 'es', { signed: true })).toBe(`0${NBSP}%`);
  });
});

describe('formatMoneyShort', () => {
  it('says big amounts the short way: the word is the language, the mark the currency', () => {
    expect(formatMoneyShort(2_846_300, 'es', 'COP')).toBe(`$2,8${NBSP}M`);
    expect(formatMoneyShort(3_000_000, 'en', 'COP')).toBe('$3,0M');
    expect(formatMoneyShort(3_000_000_00, 'en', 'USD')).toBe('$3.0M');
    expect(formatMoneyShort(2_846_300_00, 'es', 'USD')).toBe(`$2.8${NBSP}M`);
    expect(formatMoneyShort(386_400, 'es', 'COP')).toBe(`$386${NBSP}mil`);
    expect(formatMoneyShort(386_400, 'en', 'COP')).toBe('$386k');
    expect(formatMoneyShort(900, 'es', 'COP')).toBe('$900');
  });

  it('reads a currency with cents in its major unit', () => {
    expect(formatMoneyShort(250_000_00, 'en', 'USD')).toBe('$250k');
  });
});

describe('formatMoneyShort · symbol', () => {
  it('puts the symbol of the currency where the currency writes it', () => {
    expect(formatMoneyShort(2_846_300_00, 'es', 'EUR')).toBe(`2,8${NBSP}M${NBSP}€`);
    expect(formatMoneyShort(386_400_00, 'en', 'EUR')).toBe(`386k${NBSP}€`);
    expect(formatMoneyShort(900_00, 'es', 'EUR')).toBe(`900${NBSP}€`);
    expect(formatMoneyShort(-386_400_00, 'es', 'MXN')).toBe(`-$386${NBSP}mil`);
    expect(formatMoneyShort(386_400_00, 'es', 'PEN')).toBe(`S/ 386${NBSP}mil`);
    expect(formatMoneyShort(-386_400_00, 'es', 'EUR')).toBe(`-386${NBSP}mil${NBSP}€`);
  });
});

describe('amounts in every currency the app writes', () => {
  const money = (text: string) =>
    highlightRuns(text)
      .filter((run) => run.kind === 'money')
      .map((run) => run.text);

  it('finds the euro behind its number, the way the formatter prints it', () => {
    expect(money(`Son 1.234,50${NBSP}€ cada mes y -5 € más.`)).toEqual([
      `1.234,50${NBSP}€`,
      '-5 €',
    ]);
  });

  it('finds the symbols of more than one character, and the spaced ones', () => {
    expect(
      money(
        'S/ 1,234.50, R$ 99,90, Bs 7,00, ₲ 1.234.500, ₡500,00, Q8.50, RD$60.00 y £1.50',
      ),
    ).toEqual([
      'S/ 1,234.50',
      'R$ 99,90',
      'Bs 7,00',
      '₲ 1.234.500',
      '₡500,00',
      'Q8.50',
      'RD$60.00',
      '£1.50',
    ]);
  });

  it('reads a dollar amount whole, with comma groups and cents', () => {
    expect(money('Fueron $1,234.50 en total.')).toEqual(['$1,234.50']);
  });

  it('does not take letters inside a word for a symbol', () => {
    expect(money('El plan ABs 7 y la sala Q no son plata.')).toEqual([]);
  });

  it('drops a lead-in whose amount has the symbol behind', () => {
    expect(
      withoutLeadIn(`Te quedaron 797,75${NBSP}€: guardaste el 23 % de lo que entró.`),
    ).toBe(`Guardaste el 23${NBSP}% de lo que entró.`);
  });
});

describe('amounts in euros', () => {
  it('are their own run, so privacy mode masks them like «$»', () => {
    expect(highlightRuns('Son €412,60 cada mes: el 14 % de lo que gastaste.')).toEqual([
      { text: 'Son ', kind: 'plain' },
      { text: '€412,60', kind: 'money' },
      { text: ' cada mes: el ', kind: 'plain' },
      { text: `14${NBSP}%`, kind: 'pct' },
      { text: ' de lo que gastaste.', kind: 'plain' },
    ]);
    expect(
      highlightRuns(`Bajó ${MINUS}€5 y -€1.234,50.`).filter((r) => r.kind === 'money'),
    ).toEqual([
      { text: `${MINUS}€5`, kind: 'money' },
      { text: '-€1.234,50', kind: 'money' },
    ]);
  });

  it('are dropped as a lead-in like «$»', () => {
    expect(withoutLeadIn('Te quedaron €797,75: guardaste el 23 % de lo que entró.')).toBe(
      `Guardaste el 23${NBSP}% de lo que entró.`,
    );
  });
});

describe('splitHeadline', () => {
  it('makes the first sentence the title and the rest the lead', () => {
    expect(
      splitHeadline('Domicilios creció 42 %. Mercado y Transporte quedaron por debajo.'),
    ).toEqual({
      title: `Domicilios creció 42${NBSP}%.`,
      lead: 'Mercado y Transporte quedaron por debajo.',
    });
  });

  it('never cuts inside an amount', () => {
    expect(splitHeadline('Ninguna pasó de $20.000 este mes.')).toEqual({
      title: 'Ninguna pasó de $20.000 este mes.',
      lead: null,
    });
  });

  it('a single sentence is all title', () => {
    expect(splitHeadline('Un sábado tuyo cuesta lo que tres martes.').lead).toBeNull();
  });
});

describe('highlightRuns', () => {
  it('picks out the amounts and the percents, in order', () => {
    expect(highlightRuns('Son $412.600 cada mes: el 14 % de lo que gastaste.')).toEqual([
      { text: 'Son ', kind: 'plain' },
      { text: '$412.600', kind: 'money' },
      { text: ' cada mes: el ', kind: 'plain' },
      { text: `14${NBSP}%`, kind: 'pct' },
      { text: ' de lo que gastaste.', kind: 'plain' },
    ]);
  });

  it('leaves a sentence without figures whole', () => {
    expect(highlightRuns('Este mes entró el Gimnasio.')).toEqual([
      { text: 'Este mes entró el Gimnasio.', kind: 'plain' },
    ]);
  });
});

describe('tidyText', () => {
  it('glues the percent sign to its number', () => {
    expect(tidyText('el 19 % y el 5 %')).toBe(`el 19${NBSP}% y el 5${NBSP}%`);
  });
});

describe('splitMarkers', () => {
  it('splits a translated sentence around its animated numbers', () => {
    expect(splitMarkers('§0§ compras pequeñas sumaron §1§.')).toEqual([
      0,
      ' compras pequeñas sumaron ',
      1,
      '.',
    ]);
    expect(splitMarkers('sin marcas')).toEqual(['sin marcas']);
  });
});

describe('dotGroups', () => {
  it('is one dot per purchase, by group, when they fit', () => {
    expect(dotGroups([3, 2], 60)).toEqual([0, 0, 0, 1, 1]);
  });

  it('scales a big pile down and keeps every group on the picture', () => {
    const dots = dotGroups([150, 40, 1], 60);
    expect(dots.length).toBeLessThanOrEqual(61);
    expect(new Set(dots)).toEqual(new Set([0, 1, 2]));
  });

  it('draws nothing for nothing', () => {
    expect(dotGroups([0, 0], 60)).toEqual([]);
  });
});

describe('leadAfterHeadline', () => {
  it('drops the opening sentence when it is the headline already drawn', () => {
    expect(
      leadAfterHeadline(
        '37 compras pequeñas sumaron $208.500. Juntas son 2 días de tu mes.',
        ['37'],
      ),
    ).toBe('Juntas son 2 días de tu mes.');
    expect(
      leadAfterHeadline('Diciembre ya tiene $412.600 comprometidos.', ['$412.600']),
    ).toBeNull();
  });

  it('keeps a sentence that opens differently whole', () => {
    expect(leadAfterHeadline('Tu mes tuvo hormigas. Muchas.', ['37'])).toBe(
      'Tu mes tuvo hormigas. Muchas.',
    );
  });
});

describe('withoutLeadIn', () => {
  it('drops a lead-in that is the big figure already on screen', () => {
    expect(
      withoutLeadIn('Te quedaron $797.750: guardaste el 23 % de lo que entró.'),
    ).toBe(`Guardaste el 23${NBSP}% de lo que entró.`);
  });

  it('leaves a colon without an amount, or no colon, alone', () => {
    expect(withoutLeadIn('Lo que más se movió: Suscripciones.')).toBe(
      'Lo que más se movió: Suscripciones.',
    );
    expect(withoutLeadIn('Guardaste el 23 %.')).toBe(`Guardaste el 23${NBSP}%.`);
  });

  it('does not reach past the first sentence for a colon', () => {
    expect(withoutLeadIn('Bien. En octubre: $20.000: mucho.')).toBe(
      'Bien. En octubre: $20.000: mucho.',
    );
  });
});
