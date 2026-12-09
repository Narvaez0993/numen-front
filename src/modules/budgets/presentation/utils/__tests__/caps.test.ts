import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { BudgetsSnapshot, Cap } from '../../../domain';
import {
  capStatus,
  capStatusLine,
  capsOf,
  monthEndOf,
  monthPace,
  previewCap,
  runsOutLabel,
  runsOutTile,
  toneCounts,
  topesLine,
  touchedByAll,
  touchedCaps,
} from '../caps';

const cap = (over: Partial<Cap> = {}): Cap => ({
  id: 'cap',
  target: 300_000,
  spent: 210_000,
  remaining: 90_000,
  used: 0.7,
  perDay: 3_750,
  projected: null,
  over: null,
  runsOutOn: null,
  ...over,
});

const snapshot = (over: Partial<BudgetsSnapshot> = {}): BudgetsSnapshot => ({
  currency: 'COP',
  period: '2026-12',
  daysLeft: 23,
  daysElapsed: 8,
  totalDays: 31,
  month: null,
  categories: [
    { ...cap({ id: 'c-food' }), categoryId: 'food', count: 12, topMerchants: [] },
  ],
  pockets: [
    { ...cap({ id: 'p-month' }), pocketId: 'pocket-month', accountId: 'bank', count: 4 },
  ],
  accounts: [{ ...cap({ id: 'a-bank' }), accountId: 'bank', count: 9 }],
  ...over,
});

describe('capStatus', () => {
  it('is over as soon as remaining goes below zero, and says by how much', () => {
    const status = capStatus(cap({ remaining: -15_000, used: 1.125 }));
    expect(status).toMatchObject({ tone: 'over', overBy: 15_000, usedPercent: 113 });
  });

  it('is fast when the server dated the end, and carries that date', () => {
    const status = capStatus(cap({ runsOutOn: '2026-12-11' }));
    expect(status).toMatchObject({ tone: 'fast', runsOutOn: '2026-12-11', overBy: null });
  });

  it('over wins over fast: a cap already past has no date worth saying', () => {
    const status = capStatus(cap({ remaining: -1, runsOutOn: '2026-12-11' }));
    expect(status.tone).toBe('over');
    expect(status.runsOutOn).toBeNull();
  });

  it('is quiet otherwise, and tells an untouched cap from a used one', () => {
    expect(capStatus(cap({ used: 0.24 }))).toMatchObject({
      tone: 'ok',
      usedPercent: 24,
      empty: false,
    });
    expect(capStatus(cap({ spent: 0, used: 0, remaining: 200_000 }))).toMatchObject({
      tone: 'ok',
      empty: true,
    });
  });

  it('a cap spent to the cent is not over', () => {
    expect(capStatus(cap({ remaining: 0, used: 1 })).tone).toBe('ok');
  });
});

describe('capStatusLine', () => {
  it('reads «se acaba el» with the short date, in both styles', () => {
    const status = capStatus(cap({ runsOutOn: '2026-12-11' }));
    expect(capStatusLine(status, 'long')).toEqual({
      key: 'topes.status.fastLong',
      vars: { date: '11 dic' },
    });
    expect(capStatusLine(status, 'short')).toEqual({
      key: 'topes.status.fastShort',
      vars: { date: '11 dic' },
    });
  });

  it('says the date in English when the app is in English', () => {
    expect(runsOutLabel('2026-12-11', 'en')).toBe('11 dec');
  });

  it('puts the amount past the cap on an over cap', () => {
    const line = capStatusLine(capStatus(cap({ remaining: -15_000 })), 'long');
    expect(line.key).toBe('topes.status.over');
    expect(line.vars.amount).toBe(formatMoney(15_000));
  });

  it('a calm category shows its percent, an untouched one says so; a pocket fits', () => {
    expect(capStatusLine(capStatus(cap({ used: 0.24 })), 'long')).toEqual({
      key: 'topes.status.used',
      vars: { pct: 24 },
    });
    expect(
      capStatusLine(capStatus(cap({ spent: 0, used: 0, remaining: 1 })), 'long').key,
    ).toBe('topes.status.empty');
    expect(capStatusLine(capStatus(cap()), 'short').key).toBe('topes.status.fits');
  });
});

describe('runsOutTile', () => {
  it('counts the days it runs out before the month does', () => {
    const tile = runsOutTile(cap({ runsOutOn: '2026-12-11' }), '2026-12-31');
    expect(tile).toEqual({ kind: 'date', date: '2026-12-11', daysBefore: 20 });
  });

  it('says it fits, or that it was passed', () => {
    expect(runsOutTile(cap(), '2026-12-31')).toEqual({ kind: 'fits' });
    expect(runsOutTile(cap({ remaining: -5_000 }), '2026-12-31')).toEqual({
      kind: 'over',
      overBy: 5_000,
    });
  });
});

describe('month helpers', () => {
  it('pace is where today sits in the month', () => {
    expect(monthPace({ daysElapsed: 8, totalDays: 31 })).toBeCloseTo(0.258, 3);
    expect(monthPace({ daysElapsed: 40, totalDays: 31 })).toBe(1);
    expect(monthPace({ daysElapsed: 3, totalDays: 0 })).toBe(0);
  });

  it('finds the last day of any month, leap years and December included', () => {
    expect(monthEndOf('2026-12-08')).toBe('2026-12-31');
    expect(monthEndOf('2028-02-10')).toBe('2028-02-29');
    expect(monthEndOf('2026-04-30')).toBe('2026-04-30');
  });
});

describe('touchedCaps', () => {
  const expense = {
    type: 'expense',
    categoryId: 'food',
    source: { type: 'account', id: 'bank' },
    pocketId: 'pocket-month',
    occurredOn: '2026-12-08',
  };

  it('lists the category, the pocket and the account, in that order', () => {
    expect(touchedCaps(snapshot(), expense).map((c) => [c.kind, c.id])).toEqual([
      ['category', 'c-food'],
      ['pocket', 'p-month'],
      ['account', 'a-bank'],
    ]);
  });

  it('a movement without a pocket only touches the other two', () => {
    const kinds = touchedCaps(snapshot(), { ...expense, pocketId: null }).map(
      (c) => c.kind,
    );
    expect(kinds).toEqual(['category', 'account']);
  });

  it('a card is not an account: only the category matches', () => {
    const kinds = touchedCaps(snapshot(), {
      ...expense,
      pocketId: null,
      source: { type: 'credit_card', id: 'bank' },
    }).map((c) => c.kind);
    expect(kinds).toEqual(['category']);
  });

  it('incomes, transfers and other months touch nothing', () => {
    expect(touchedCaps(snapshot(), { ...expense, type: 'income' })).toEqual([]);
    expect(touchedCaps(snapshot(), { ...expense, type: 'transfer' })).toEqual([]);
    expect(touchedCaps(snapshot(), { ...expense, occurredOn: '2026-11-30' })).toEqual([]);
  });

  it('an uncategorised expense does not match a category cap', () => {
    const kinds = touchedCaps(snapshot(), { ...expense, categoryId: null }).map(
      (c) => c.kind,
    );
    expect(kinds).toEqual(['pocket', 'account']);
  });

  it('a whole capture lists each cap once', () => {
    const found = touchedByAll(snapshot(), [expense, { ...expense, pocketId: null }]);
    expect(found.map((c) => c.id)).toEqual(['c-food', 'p-month', 'a-bank']);
  });
});

describe('toneCounts and capsOf', () => {
  it('flattens the three lists and counts the tones', () => {
    const snap = snapshot({
      pockets: [
        {
          ...cap({ id: 'p1', remaining: -1 }),
          pocketId: 'x',
          accountId: 'bank',
          count: 1,
        },
      ],
    });
    const all = capsOf(snap);
    expect(all.map((c) => c.kind)).toEqual(['category', 'pocket', 'account']);
    expect(toneCounts(all)).toEqual({ over: 1, fast: 0, ok: 2 });
  });
});

describe('topesLine', () => {
  it('asks for a first cap when there are none', () => {
    expect(topesLine([])).toEqual({ kind: 'none' });
  });

  it('is calm when nothing is wrong', () => {
    expect(topesLine([{ name: 'Mercado', tone: 'ok' }])).toEqual({ kind: 'calm' });
  });

  it('names the one that went over, and counts the ones going fast', () => {
    expect(
      topesLine([
        { name: 'Domicilios', tone: 'over' },
        { name: 'A', tone: 'fast' },
        { name: 'B', tone: 'fast' },
        { name: 'C', tone: 'fast' },
        { name: 'D', tone: 'ok' },
      ]),
    ).toEqual({ kind: 'issues', over: { count: 1, name: 'Domicilios' }, fast: 3 });
  });

  it('with several over, only counts them', () => {
    expect(
      topesLine([
        { name: 'A', tone: 'over' },
        { name: 'B', tone: 'over' },
      ]),
    ).toEqual({ kind: 'issues', over: { count: 2, name: null }, fast: 0 });
  });
});

describe('previewCap', () => {
  it('matches the server on its own example: 210.000 spent, 90.000 left on Dec 8', () => {
    const preview = previewCap({
      spent: 210_000,
      target: 300_000,
      daysElapsed: 8,
      today: '2026-12-08',
    });
    expect(preview).toMatchObject({ remaining: 90_000, runsOutOn: '2026-12-11' });
  });

  it('has no date in the first days, with nothing spent, or once over', () => {
    const base = { target: 300_000, today: '2026-12-02' };
    expect(previewCap({ ...base, spent: 100_000, daysElapsed: 2 }).runsOutOn).toBeNull();
    expect(
      previewCap({ ...base, spent: 0, daysElapsed: 8, today: '2026-12-08' }).runsOutOn,
    ).toBeNull();
    expect(
      previewCap({ ...base, spent: 400_000, daysElapsed: 8, today: '2026-12-08' })
        .runsOutOn,
    ).toBeNull();
  });

  it('a cap that lasts the month has no date', () => {
    expect(
      previewCap({ spent: 41_000, target: 180_000, daysElapsed: 8, today: '2026-12-08' })
        .runsOutOn,
    ).toBeNull();
  });
});
