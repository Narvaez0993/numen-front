/**
 * The week's calendar: which seven days a review covers, how they are said, and
 * how a cap is drawn at the week's pace.
 */
import {
  capBar,
  dayInMonth,
  nextWeekArrives,
  weekBounds,
  weekLabel,
  weekMonth,
  weekRangeLabel,
} from '../weekStory';

describe('weekBounds', () => {
  it('turns an ISO week into its Monday and Sunday', () => {
    expect(weekBounds('2026-W49')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
  });

  it('is null for a period that is not a week', () => {
    expect(weekBounds('2026-11')).toBeNull();
  });
});

describe('weekRangeLabel', () => {
  it('says the month once inside one month, both across two', () => {
    expect(weekRangeLabel({ from: '2026-11-23', to: '2026-11-29' }, 'es')).toBe(
      '23–29 nov',
    );
    expect(weekRangeLabel({ from: '2026-11-30', to: '2026-12-06' }, 'es')).toBe(
      '30 nov – 6 dic',
    );
  });

  it('falls back to the key when it is not a week', () => {
    expect(weekLabel('2026-W49', 'es')).toBe('30 nov – 6 dic');
    expect(weekLabel('weird', 'es')).toBe('weird');
  });
});

describe('weekMonth', () => {
  it('is the month of the week’s Thursday', () => {
    expect(weekMonth('2026-W49')).toBe('2026-12');
    expect(weekMonth('2026-W44')).toBe('2026-10');
  });
});

describe('the next review', () => {
  it('lands the Monday after the following week ends', () => {
    expect(nextWeekArrives({ from: '2026-11-30', to: '2026-12-06' })).toBe('2026-12-14');
  });
});

describe('capBar', () => {
  const weekEnd = '2026-12-06';

  it('fills to what was spent, marks the week’s last day, projects a pace', () => {
    const bar = capBar(
      { spent: 84_000, target: 300_000, runsOutOn: '2026-12-19', oneOff: false },
      weekEnd,
    );
    expect(bar.used).toBeCloseTo(0.28);
    expect(bar.now).toBeCloseTo(6 / 31);
    expect(bar.projects).toBe(true);
    expect(dayInMonth(weekEnd)).toEqual({ day: 6, days: 31 });
  });

  it('never projects a one-off, nor a cap that reaches the month’s end', () => {
    expect(
      capBar({ spent: 112_000, target: 250_000, runsOutOn: null, oneOff: true }, weekEnd)
        .projects,
    ).toBe(false);
    expect(
      capBar(
        { spent: 112_000, target: 250_000, runsOutOn: '2026-12-20', oneOff: true },
        weekEnd,
      ).projects,
    ).toBe(false);
  });

  it('caps the fill at the track — an overspent cap is a full bar', () => {
    expect(
      capBar({ spent: 400_000, target: 300_000, runsOutOn: null, oneOff: false }, weekEnd)
        .used,
    ).toBe(1);
  });
});
