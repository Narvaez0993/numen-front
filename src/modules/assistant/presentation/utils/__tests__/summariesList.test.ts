import type { AgentOutput } from '../../../domain/types/AgentFeed';
import { corteV2, firstMonthCorte } from '../../../infrastructure/__fixtures__/corteV2';
import { weekV2 } from '../../../infrastructure/__fixtures__/weekV2';
import {
  corteDelta,
  corteTotal,
  forTab,
  groupByWeekMonth,
  groupByYear,
  monthInProgress,
  weekInProgress,
  weekTotal,
} from '../summariesList';

function output(overrides: Partial<AgentOutput> = {}): AgentOutput {
  return {
    id: 'out-1',
    kind: 'monthly_summary',
    period: '2026-07',
    slides: [],
    plays: [],
    createdAt: '2026-08-01T06:00:00Z',
    readAt: null,
    dismissedAt: null,
    ...overrides,
  };
}

describe('forTab', () => {
  it('keeps only the tab’s kind, in the order it arrived', () => {
    const list = [
      output({ id: 'w31', kind: 'weekly_review', period: '2026-W31' }),
      output({ id: 'jul' }),
      output({ id: 'w30', kind: 'weekly_review', period: '2026-W30' }),
    ];

    expect(forTab(list, 'monthly').map((o) => o.id)).toEqual(['jul']);
    expect(forTab(list, 'weekly').map((o) => o.id)).toEqual(['w31', 'w30']);
  });
});

describe('groupByYear', () => {
  it('groups by the period’s year, not by when it was written', () => {
    // December's Corte is composed on January 1st — it still belongs to 2025.
    const december = output({
      id: 'dec',
      period: '2025-12',
      createdAt: '2026-01-01T06:00:00Z',
    });
    const groups = groupByYear([output({ id: 'jul' }), december]);

    expect(groups).toEqual([
      { year: '2026', items: [expect.objectContaining({ id: 'jul' })] },
      { year: '2025', items: [expect.objectContaining({ id: 'dec' })] },
    ]);
  });

  it('keeps one group while a single year runs', () => {
    const groups = groupByYear([
      output({ id: 'jul', period: '2026-07' }),
      output({ id: 'jun', period: '2026-06' }),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0]!.items.map((o) => o.id)).toEqual(['jul', 'jun']);
  });

  it('tolerates an empty list', () => {
    expect(groupByYear([])).toEqual([]);
  });
});

describe('corteTotal', () => {
  it("reads the month from the cover's line — its last month is the Corte's", () => {
    const corte = output({
      slides: [
        {
          type: 'month_line',
          id: 'month_line',
          months: [
            { period: '2026-06', total: 910_000, daily: [], avgPerDay: 30_333 },
            { period: '2026-07', total: 830_000, daily: [], avgPerDay: 26_774 },
          ],
          deltas: [{ period: '2026-06', pct: -0.09 }],
          text: 'Julio.',
        },
      ],
    });

    expect(corteTotal(corte)).toBe(830_000);
  });

  it('is null without a cover — no invented zero', () => {
    expect(corteTotal(output({ slides: [] }))).toBeNull();
  });
});

describe('corteDelta', () => {
  it('compares the month with the one before it, from the cover', () => {
    expect(corteDelta(corteV2())).toEqual({ pct: 0.1277, previous: '2026-10' });
  });

  it('is null on a first month — nothing to compare', () => {
    expect(corteDelta(firstMonthCorte())).toBeNull();
  });
});

describe('weekTotal', () => {
  it('reads what the week cost from its cover', () => {
    expect(weekTotal(weekV2())).toBe(728_000);
  });

  it('is null without a cover', () => {
    expect(weekTotal({ ...weekV2(), slides: [] })).toBeNull();
  });
});

describe('groupByWeekMonth', () => {
  it('files a week under the month its Thursday falls in', () => {
    const groups = groupByWeekMonth([
      output({ id: 'w49', kind: 'weekly_review', period: '2026-W49' }), // 30 nov – 6 dic
      output({ id: 'w48', kind: 'weekly_review', period: '2026-W48' }), // 23–29 nov
      output({ id: 'w44', kind: 'weekly_review', period: '2026-W44' }), // 26 oct – 1 nov
    ]);

    expect(groups.map((g) => [g.month, g.items.map((o) => o.id)])).toEqual([
      ['2026-12', ['w49']],
      ['2026-11', ['w48']],
      ['2026-10', ['w44']],
    ]);
  });
});

describe('what is in progress', () => {
  it('the month: its day, and its Corte on the 1st of the next', () => {
    expect(monthInProgress('2026-12-08')).toEqual({
      day: 8,
      days: 31,
      corteOn: '2027-01-01',
    });
  });

  it('the week: Monday to Sunday, its review the Monday after', () => {
    expect(weekInProgress('2026-12-08')).toEqual({
      day: 2,
      from: '2026-12-07',
      to: '2026-12-13',
      arrives: '2026-12-14',
    });
    expect(weekInProgress('2026-12-13').day).toBe(7);
  });
});
