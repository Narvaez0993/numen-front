import type { Loan, LoanDraft, NewLoan, Prepayment } from './Loan';

/**
 * The arithmetic of a loan, and nothing else.
 *
 * Everything here is exact for a loan paid on time, month by month. What a bank
 * adds on top — interest by the real number of days, late fees, rounding — is
 * not guessed: the person matches the balance to the bank's with one number,
 * and the plan starts again from there.
 *
 * A UVR loan is a fixed loan counted in another unit: the unit grows with
 * inflation, so the balance and the payment in pesos grow with it every month.
 */

/** No loan runs this long; it stops a payment that never covers its interest. */
const MAX_MONTHS = 720;

export type Terms = {
  balance: number;
  /** Monthly rate. */
  rate: number;
  /** Monthly growth of the unit: 0 on a fixed loan. */
  inflation: number;
  payment: number;
  extra: number;
};

export type Row = {
  /** 1 for the next payment. */
  index: number;
  interest: number;
  principal: number;
  /** What leaves the pocket for the loan that month, insurance apart. */
  paid: number;
  balance: number;
};

export function monthlyRate(yearly: number): number {
  return Math.pow(1 + yearly, 1 / 12) - 1;
}

/** The fixed payment that ends `balance` in `months`. */
export function annuity(balance: number, rate: number, months: number): number {
  if (months <= 0) return balance;
  if (rate === 0) return balance / months;
  return (balance * rate) / (1 - Math.pow(1 + rate, -months));
}

/** Month by month until nothing is owed. `yearly` is a lump sum every twelfth month. */
export function schedule(terms: Terms, yearly = 0): Row[] {
  const rows: Row[] = [];
  let balance = terms.balance;
  let payment = terms.payment;
  for (let index = 1; balance > 0.5 && index <= MAX_MONTHS; index += 1) {
    balance *= 1 + terms.inflation;
    payment *= 1 + terms.inflation;
    const interest = balance * terms.rate;
    const lump = yearly > 0 && index % 12 === 0 ? yearly : 0;
    const wanted = payment + terms.extra + lump - interest;
    // A payment that does not cover the interest never ends the loan.
    if (wanted <= 0) return [];
    const principal = Math.min(balance, wanted);
    balance -= principal;
    rows.push({ index, interest, principal, paid: interest + principal, balance });
  }
  return balance > 0.5 ? [] : rows;
}

const total = (rows: readonly Row[], pick: (row: Row) => number) =>
  rows.reduce((sum, row) => sum + pick(row), 0);

// ---- Dates: plain 'YYYY-MM-DD', read in local time ----

const pad = (value: number) => String(value).padStart(2, '0');

function parts(day: string): [number, number, number] {
  const [year, month, date] = day.split('-').map(Number);
  return [year ?? 1970, month ?? 1, date ?? 1];
}

function dueIn(year: number, month: number, payDay: number): string {
  const last = new Date(year, month, 0).getDate();
  return `${year}-${pad(month)}-${pad(Math.min(payDay, last))}`;
}

/** The `count`-th due date after `from`; a payment due on `from` itself is already past. */
export function dueDate(from: string, payDay: number, count: number): string {
  const [year, month] = parts(from);
  const first = dueIn(year, month, payDay) > from ? 0 : 1;
  const months = year * 12 + (month - 1) + first + (count - 1);
  return dueIn(Math.floor(months / 12), (months % 12) + 1, payDay);
}

/** How many payments fell due after `from`, up to and including `to`. */
export function paymentsBetween(from: string, to: string, payDay: number): number {
  let count = 0;
  while (count < MAX_MONTHS && dueDate(from, payDay, count + 1) <= to) count += 1;
  return count;
}

// ---- A loan today ----

function termsAt(loan: Loan): Terms {
  return {
    balance: loan.balance,
    rate: monthlyRate(loan.rateEA),
    inflation: loan.kind === 'uvr' ? monthlyRate(loan.inflationEA) : 0,
    payment: loan.payment,
    extra: loan.extraMonthly,
  };
}

export type LoanState = {
  terms: Terms;
  /** What is left to pay, starting with the next payment. Empty when the payment cannot end it. */
  rows: Row[];
  monthsLeft: number;
  nextDue: string;
  endDate: string | null;
  /** Interest still to be paid if nothing changes. */
  interestLeft: number;
  /** Everything still to leave the pocket for the loan, insurance apart. */
  toPay: number;
  next: { interest: number; principal: number; insurance: number; total: number } | null;
  /** True once the balance rests on payments the app assumed were made. */
  estimated: boolean;
};

export function stateOf(loan: Loan, today: string): LoanState {
  const start = termsAt(loan);
  const passed = paymentsBetween(loan.asOf, today, loan.payDay);
  const before = passed > 0 ? schedule(start).slice(0, passed) : [];
  const last = before[before.length - 1];
  const terms: Terms = {
    ...start,
    balance: last ? last.balance : passed > 0 ? 0 : start.balance,
    payment: start.payment * Math.pow(1 + start.inflation, before.length),
  };
  const rows = terms.balance > 0.5 ? schedule(terms) : [];
  const first = rows[0];
  return {
    terms,
    rows,
    monthsLeft: rows.length,
    nextDue: dueDate(today, loan.payDay, 1),
    endDate: rows.length > 0 ? dueDate(today, loan.payDay, rows.length) : null,
    interestLeft: total(rows, (row) => row.interest),
    toPay: total(rows, (row) => row.paid),
    next: first
      ? {
          interest: first.interest,
          principal: first.principal,
          insurance: loan.insurance,
          total: first.paid + loan.insurance,
        }
      : null,
    estimated: passed > 0,
  };
}

// ---- What if ----

export type Outcome = {
  months: number;
  monthsEarlier: number;
  endDate: string | null;
  /** What stays in the pocket compared with changing nothing. */
  saved: number;
  /** The monthly payment after it, insurance included. */
  monthly: number;
  /** What is owed after each payment, for drawing it. */
  balances: number[];
};

function outcome(
  loan: Loan,
  state: LoanState,
  today: string,
  rows: Row[],
  lumps: number,
  monthly: number,
): Outcome {
  return {
    months: rows.length,
    monthsEarlier: state.monthsLeft - rows.length,
    endDate: rows.length > 0 ? dueDate(today, loan.payDay, rows.length) : null,
    saved: state.toPay - total(rows, (row) => row.paid) - lumps,
    monthly: monthly + loan.insurance,
    balances: rows.map((row) => row.balance),
  };
}

/** One payment to the principal today: the two things a bank lets it do. */
export function simulateOnce(
  loan: Loan,
  today: string,
  amount: number,
): { term: Outcome; payment: Outcome } {
  const state = stateOf(loan, today);
  const paid = Math.min(amount, state.terms.balance);
  const left = { ...state.terms, balance: state.terms.balance - paid };
  const lower = {
    ...left,
    payment: annuity(left.balance, left.rate, state.monthsLeft),
  };
  return {
    term: outcome(loan, state, today, schedule(left), paid, left.payment + left.extra),
    payment: outcome(
      loan,
      state,
      today,
      schedule(lower),
      paid,
      lower.payment + lower.extra,
    ),
  };
}

/** Adding the same amount to every payment. */
export function simulateMonthly(loan: Loan, today: string, extra: number): Outcome {
  const state = stateOf(loan, today);
  const terms = { ...state.terms, extra: state.terms.extra + extra };
  return outcome(loan, state, today, schedule(terms), 0, terms.payment + terms.extra);
}

/** A lump sum once a year, every year: the «prima». */
export function simulateYearly(loan: Loan, today: string, amount: number): Outcome {
  const state = stateOf(loan, today);
  return outcome(
    loan,
    state,
    today,
    schedule(state.terms, amount),
    0,
    state.terms.payment + state.terms.extra,
  );
}

// ---- Changes ----

/**
 * Splits the statement's payment into what pays the loan and what is insurance.
 * The loan's part follows from balance, rate and months; the rest is insurance.
 * If the figures do not fit that (a rate typed wrong, a grace period), nothing is
 * assumed: the whole payment is taken as the loan's.
 */
export function splitPayment(
  input: Pick<NewLoan, 'balance' | 'rateEA' | 'monthlyPayment' | 'installmentsLeft'>,
): { payment: number; insurance: number } {
  const own = annuity(input.balance, monthlyRate(input.rateEA), input.installmentsLeft);
  const insurance = input.monthlyPayment - own;
  if (insurance < 0 || insurance > input.monthlyPayment * 0.25)
    return { payment: input.monthlyPayment, insurance: 0 };
  return { payment: own, insurance: Math.round(insurance) };
}

export function draftLoan(input: NewLoan, today: string): LoanDraft {
  const { payment, insurance } = splitPayment(input);
  return {
    name: input.name.trim(),
    bank: input.bank.trim(),
    kind: input.kind,
    rateEA: input.rateEA,
    inflationEA: input.kind === 'uvr' ? input.inflationEA : 0,
    balance: input.balance,
    asOf: today,
    payment,
    insurance,
    payDay: input.payDay,
    extraMonthly: 0,
    adjustedOn: null,
    prepayments: [],
  };
}

/** The loan as it stands today, with the payments assumed so far folded in. */
function settled(loan: Loan, today: string): Loan {
  const state = stateOf(loan, today);
  return {
    ...loan,
    balance: state.terms.balance,
    payment: state.terms.payment,
    asOf: today,
  };
}

export function withPrepayment(
  loan: Loan,
  today: string,
  prepayment: Omit<Prepayment, 'on'>,
): Loan {
  const months = stateOf(loan, today).monthsLeft;
  const now = settled(loan, today);
  const balance = Math.max(0, now.balance - prepayment.amount);
  return {
    ...now,
    balance,
    payment:
      prepayment.mode === 'payment'
        ? annuity(balance, monthlyRate(loan.rateEA), months)
        : now.payment,
    prepayments: [...loan.prepayments, { ...prepayment, on: today }],
  };
}

/** The bank's figure wins: the plan starts again from it. */
export function withBankBalance(loan: Loan, today: string, balance: number): Loan {
  return { ...settled(loan, today), balance, adjustedOn: today };
}

export function withExtraMonthly(loan: Loan, extra: number): Loan {
  return { ...loan, extraMonthly: Math.max(0, extra) };
}

// ---- The plan, year by year ----

export type YearRow = {
  year: number;
  principal: number;
  interest: number;
  balance: number;
};

export function byYear(rows: readonly Row[], today: string, payDay: number): YearRow[] {
  const years: YearRow[] = [];
  rows.forEach((row) => {
    const year = parts(dueDate(today, payDay, row.index))[0];
    const last = years[years.length - 1];
    if (last && last.year === year) {
      last.principal += row.principal;
      last.interest += row.interest;
      last.balance = row.balance;
    } else {
      years.push({
        year,
        principal: row.principal,
        interest: row.interest,
        balance: row.balance,
      });
    }
  });
  return years;
}
