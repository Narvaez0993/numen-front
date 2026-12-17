/**
 * The figures below were worked out by hand for a real-looking mortgage:
 * $142.350.000 at 11,2 % E.A., 168 payments left, $86.000 of insurance.
 */
import type { Loan } from '../Loan';
import {
  annuity,
  byYear,
  draftLoan,
  dueDate,
  monthlyRate,
  paymentsBetween,
  schedule,
  simulateMonthly,
  simulateOnce,
  simulateYearly,
  stateOf,
  withBankBalance,
  withExtraMonthly,
  withPrepayment,
} from '../loanMath';

const TODAY = '2026-12-16';
const loan = (over: Partial<Loan> = {}): Loan => ({
  id: 'l1',
  name: 'Crédito de vivienda',
  bank: 'BBVA',
  kind: 'fixed',
  rateEA: 0.112,
  inflationEA: 0,
  balance: 142_350_000,
  asOf: TODAY,
  payment: annuity(142_350_000, monthlyRate(0.112), 168),
  insurance: 86_000,
  payDay: 5,
  extraMonthly: 0,
  adjustedOn: null,
  prepayments: [],
  remind: 'day_before',
  ...over,
});
const near = (value: number, expected: number, within = 2000) =>
  expect(Math.abs(value - expected)).toBeLessThan(within);

describe('a fixed loan', () => {
  it('finds the payment that ends it on time', () => {
    near(annuity(142_350_000, monthlyRate(0.112), 168), 1_634_720, 50);
  });

  it('knows when it ends and what it still costs', () => {
    const state = stateOf(loan(), TODAY);
    expect(state.monthsLeft).toBe(168);
    expect(state.nextDue).toBe('2027-01-05');
    expect(state.endDate).toBe('2040-12-05');
    near(state.interestLeft, 132_283_000, 20_000);
    expect(state.estimated).toBe(false);
  });

  it('splits the next payment into interest, principal and insurance', () => {
    const next = stateOf(loan(), TODAY).next;
    near(next?.interest ?? 0, 1_264_912, 100);
    near(next?.principal ?? 0, 369_808, 100);
    near(next?.total ?? 0, 1_720_720, 100);
  });

  it('never ends when the payment does not cover the interest', () => {
    const state = stateOf(loan({ payment: 1_000_000 }), TODAY);
    expect(state.rows).toEqual([]);
    expect(state.endDate).toBeNull();
  });
});

describe('time passing', () => {
  it('counts due dates, with the day clamped to short months', () => {
    expect(dueDate('2026-12-16', 5, 1)).toBe('2027-01-05');
    expect(dueDate('2026-12-03', 5, 1)).toBe('2026-12-05');
    expect(dueDate('2026-12-05', 5, 1)).toBe('2027-01-05');
    expect(dueDate('2027-01-31', 31, 1)).toBe('2027-02-28');
    expect(paymentsBetween('2026-12-16', '2027-03-05', 5)).toBe(3);
    expect(paymentsBetween('2026-12-16', '2027-01-04', 5)).toBe(0);
  });

  it('lowers the balance by itself as payments fall due, and says it is an estimate', () => {
    const later = stateOf(loan(), '2027-03-10');
    expect(later.monthsLeft).toBe(165);
    expect(later.estimated).toBe(true);
    expect(later.endDate).toBe('2040-12-05');
    const third = schedule(stateOf(loan(), TODAY).terms)[2];
    near(later.terms.balance, third?.balance ?? 0, 1);
  });
});

describe('what if', () => {
  it('a payment to principal: finishing sooner saves more than paying less', () => {
    const { term, payment } = simulateOnce(loan(), TODAY, 5_000_000);
    expect(term.monthsEarlier).toBe(12);
    expect(term.endDate).toBe('2039-12-05');
    near(term.saved, 15_963_716, 20_000);
    expect(payment.monthsEarlier).toBe(0);
    near(payment.monthly, 1_663_301, 100);
    near(payment.saved, 4_646_400, 5_000);
    expect(term.saved).toBeGreaterThan(payment.saved);
  });

  it('a little more every month', () => {
    const result = simulateMonthly(loan(), TODAY, 200_000);
    expect(result.monthsEarlier).toBe(35);
    expect(result.endDate).toBe('2038-01-05');
    near(result.saved, 32_119_916, 20_000);
  });

  it('a lump sum every year ends it sooner than nothing', () => {
    const result = simulateYearly(loan(), TODAY, 2_000_000);
    expect(result.monthsEarlier).toBeGreaterThan(12);
    expect(result.saved).toBeGreaterThan(0);
  });
});

describe('changes', () => {
  it('a prepayment to shorten the term keeps the payment', () => {
    const after = withPrepayment(loan(), TODAY, {
      id: 'p1',
      amount: 5_000_000,
      mode: 'term',
    });
    expect(after.balance).toBe(137_350_000);
    expect(stateOf(after, TODAY).monthsLeft).toBe(156);
    expect(after.prepayments).toHaveLength(1);
  });

  it('a prepayment to lower the payment keeps the term', () => {
    const after = withPrepayment(loan(), TODAY, {
      id: 'p1',
      amount: 5_000_000,
      mode: 'payment',
    });
    expect(stateOf(after, TODAY).monthsLeft).toBe(168);
    near(after.payment + after.insurance, 1_663_301, 100);
  });

  it('the bank’s balance wins and the plan restarts from it', () => {
    const after = withBankBalance(loan(), '2027-03-10', 141_500_000);
    expect(after.balance).toBe(141_500_000);
    expect(after.adjustedOn).toBe('2027-03-10');
    expect(stateOf(after, '2027-03-10').estimated).toBe(false);
  });

  it('adding to the payment every month shortens it', () => {
    const state = stateOf(withExtraMonthly(loan(), 200_000), TODAY);
    expect(state.monthsLeft).toBe(133);
  });
});

describe('a UVR loan', () => {
  const uvr = loan({ kind: 'uvr', rateEA: 0.075, inflationEA: 0.05, payment: 1_300_000 });

  it('grows with inflation: the balance rises before it falls, and the payment climbs', () => {
    const rows = schedule(stateOf(uvr, TODAY).terms);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[11]?.paid ?? 0).toBeGreaterThan((rows[0]?.paid ?? 0) * 1.04);
  });

  it('ends sooner with a prepayment too', () => {
    expect(simulateOnce(uvr, TODAY, 5_000_000).term.monthsEarlier).toBeGreaterThan(0);
  });
});

describe('the plan by year', () => {
  it('adds up to the whole debt', () => {
    const state = stateOf(loan(), TODAY);
    const years = byYear(state.rows, TODAY, 5);
    expect(years[0]?.year).toBe(2027);
    expect(years[years.length - 1]?.year).toBe(2040);
    near(
      years.reduce((sum, year) => sum + year.principal, 0),
      142_350_000,
      5,
    );
  });
});

describe('a loan from what the person remembers', () => {
  const draft = draftLoan({
    name: 'Crédito de vivienda',
    kind: 'fixed',
    amount: 160_000_000,
    rateEA: 0.112,
    inflationEA: 0,
    years: 20,
    disbursedOn: '2020-12-05',
  });
  const mine: Loan = { id: 'l2', ...draft };

  it('works out the payment and the pay day', () => {
    near(draft.payment, annuity(160_000_000, monthlyRate(0.112), 240), 1);
    expect(draft.payDay).toBe(5);
    expect(draft.insurance).toBe(0);
  });

  it('counts the payments made since and ends on the term', () => {
    const state = stateOf(mine, TODAY);
    expect(state.monthsLeft).toBe(240 - 72);
    expect(state.endDate).toBe('2040-12-05');
    expect(state.estimated).toBe(true);
    expect(state.terms.balance).toBeLessThan(160_000_000);
    expect(state.terms.balance).toBeGreaterThan(130_000_000);
  });

  it('a loan handed over today has every payment ahead', () => {
    const fresh: Loan = {
      id: 'l3',
      ...draftLoan({
        ...{
          name: 'x',
          kind: 'fixed' as const,
          amount: 50_000_000,
          rateEA: 0.15,
          inflationEA: 0,
          years: 5,
        },
        disbursedOn: TODAY,
      }),
    };
    const state = stateOf(fresh, TODAY);
    expect(state.monthsLeft).toBe(60);
    expect(state.terms.balance).toBe(50_000_000);
    expect(state.nextDue).toBe('2027-01-16');
  });
});
