import type { RemindWhen } from '@/modules/notifications/domain';

/** A loan in pesos with a fixed payment, or one tied to the UVR (it grows with inflation). */
export type LoanKind = 'fixed' | 'uvr';

/** A payment to the principal, beyond the monthly one. */
export type Prepayment = {
  id: string;
  on: string;
  amount: number;
  /** What the bank was told to do with it: finish sooner, or pay less each month. */
  mode: 'term' | 'payment';
};

export type Loan = {
  id: string;
  name: string;
  /** Empty when the person did not say. */
  bank: string;
  kind: LoanKind;
  /** Yearly effective rate: 0.112 is 11,2 % E.A. On a UVR loan, the points over the UVR. */
  rateEA: number;
  /** UVR only: the yearly inflation the plan assumes. 0 on a fixed loan. */
  inflationEA: number;
  /** What was owed on `asOf`: the last figure known to be true. */
  balance: number;
  asOf: string;
  /** What goes to the loan each month, insurance apart, as of `asOf`. */
  payment: number;
  /** Rides inside the monthly payment and never lowers the debt. */
  insurance: number;
  /** Day of the month the payment is due, 1 to 31. */
  payDay: number;
  /** What the person decided to add every month. */
  extraMonthly: number;
  /** The last day the balance was matched to the bank's; `null` if never. */
  adjustedOn: string | null;
  prepayments: Prepayment[];
  /** How long before each payment day the person is told it is coming. */
  remind: RemindWhen;
};

/** A loan before the server has given it an id. */
export type LoanDraft = Omit<Loan, 'id'>;

/** What the person is asked: what they remember without opening a statement. */
export type NewLoan = {
  name: string;
  kind: LoanKind;
  /** What the bank lent. */
  amount: number;
  rateEA: number;
  inflationEA: number;
  /** The term the loan was taken for. */
  years: number;
  /** The day the money was handed over: the payments start a month later. */
  disbursedOn: string;
};
