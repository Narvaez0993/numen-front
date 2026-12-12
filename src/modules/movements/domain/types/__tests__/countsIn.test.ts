/**
 * «Cuenta en el mes siguiente»: a salary paid a few days before the month ends is
 * money for the next one. Only an income at the end of its month can be marked,
 * and it always counts in the month right after its date's.
 */

import { canCountInNextMonth, isMonthEnd, nextMonthKey } from '../Movement';

describe('isMonthEnd', () => {
  it('is the last 8 days of a 30-day month', () => {
    expect(isMonthEnd('2026-11-22')).toBe(false);
    expect(isMonthEnd('2026-11-23')).toBe(true);
    expect(isMonthEnd('2026-11-28')).toBe(true);
    expect(isMonthEnd('2026-11-30')).toBe(true);
  });

  it('counts back from the real last day of each month', () => {
    // 31 days: from the 24th.
    expect(isMonthEnd('2026-12-23')).toBe(false);
    expect(isMonthEnd('2026-12-24')).toBe(true);
    expect(isMonthEnd('2026-12-31')).toBe(true);
    // February of a common year ends on the 28th: from the 21st.
    expect(isMonthEnd('2026-02-20')).toBe(false);
    expect(isMonthEnd('2026-02-21')).toBe(true);
    // And of a leap year, on the 29th: from the 22nd.
    expect(isMonthEnd('2028-02-21')).toBe(false);
    expect(isMonthEnd('2028-02-22')).toBe(true);
  });

  it('is never the start or the middle of a month', () => {
    expect(isMonthEnd('2026-11-01')).toBe(false);
    expect(isMonthEnd('2026-11-15')).toBe(false);
  });
});

describe('nextMonthKey', () => {
  it('is the month right after the date’s', () => {
    expect(nextMonthKey('2026-11-24')).toBe('2026-12');
    expect(nextMonthKey('2026-09-30')).toBe('2026-10');
  });

  it('rolls December into January of the next year', () => {
    expect(nextMonthKey('2026-12-28')).toBe('2027-01');
  });
});

describe('canCountInNextMonth', () => {
  it('lets only an income at the end of its month be marked', () => {
    expect(canCountInNextMonth('income', '2026-11-28')).toBe(true);
    expect(canCountInNextMonth('income', '2026-11-10')).toBe(false);
    expect(canCountInNextMonth('expense', '2026-11-28')).toBe(false);
    expect(canCountInNextMonth('transfer', '2026-11-28')).toBe(false);
  });
});
