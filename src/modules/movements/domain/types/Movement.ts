import type { CurrencyCode } from '@/shared/domain';

export type MovementType = 'expense' | 'income' | 'transfer';
/** `goal` is a pocket: a valid transfer endpoint, never something you spend from.
 * The capture forms only ever offer accounts and cards — pocket transfers are born
 * in the Metas screen. */
export type SourceType = 'account' | 'credit_card' | 'goal';
/** `recurring` is a charge the subscription engine registered, not a user capture. */
export type CapturedVia = 'manual' | 'voice' | 'photo' | 'text' | 'recurring';

/** Where the money sits: an account, a card or a goal's pocket — both parts needed. */
export type SourceRef = {
  type: SourceType;
  id: string;
};

/**
 * A registered movement of money. `amount` is always **positive** in the minor
 * unit of `currency` — the sign is a consequence of `type`, never stored.
 * `occurredOn` is a day (`YYYY-MM-DD`), not an instant, and its display label is
 * derived at render time (a stored "sáb 11 may" is a lie the next day).
 */
export type Movement = {
  id: string;
  type: MovementType;
  description: string;
  amount: number;
  currency: CurrencyCode;
  source: SourceRef;
  destination: SourceRef | null;
  categoryId: string | null;
  /**
   * The pocket this expense came out of, when it did. Only an expense from an account can
   * carry one, and the pocket must be that account's — the API refuses anything else.
   */
  pocketId: string | null;
  occurredOn: string;
  /**
   * The month (`YYYY-MM`) an income counts in when it is not its date's month: a
   * salary paid on the 24th of November is money for December. Only an income
   * carries one, and only the month right after its date's (see
   * `canCountInNextMonth`). The date never moves; the totals of that month do.
   */
  countsIn: string | null;
  capturedVia: CapturedVia;
  /** Set when a subscription's charge produced it — that is where the "recurring"
   * badge comes from. Read-only: only the server sets it. */
  subscriptionId: string | null;
};

export type NewMovement = {
  type: MovementType;
  description: string;
  amount: number;
  source: SourceRef;
  destination: SourceRef | null;
  categoryId: string | null;
  /** Omitted or `null`: the money comes out of the account's free part. */
  pocketId?: string | null;
  occurredOn: string;
  /** Omitted or `null`: it counts in its date's month. */
  countsIn?: string | null;
  capturedVia?: CapturedVia;
};

/**
 * Absent keys keep their stored value. `type` is not here: turning an expense into
 * a transfer changes the whole shape, so it is a different movement, not an edit.
 */
export type MovementPatch = {
  description?: string;
  amount?: number;
  source?: SourceRef;
  destination?: SourceRef;
  categoryId?: string;
  /** `null` takes the expense out of its pocket; absent leaves it where it is. */
  pocketId?: string | null;
  occurredOn?: string;
  /** `null` takes the mark off (back to its date's month); absent leaves it. */
  countsIn?: string | null;
};

/** The last days of a month, counted back from its last one: when a payment that
 *  is really for next month usually lands. */
export const MONTH_END_DAYS = 8;

const dayParts = (iso: string) => {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return { year, month, day };
};

/** Whether `occurredOn` (`YYYY-MM-DD`) falls in the last 8 days of its month. */
export function isMonthEnd(occurredOn: string): boolean {
  const { year, month, day } = dayParts(occurredOn);
  // Day 0 of the next month is the last day of this one, in any year.
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day >= lastDay - (MONTH_END_DAYS - 1);
}

/** `2026-12` for any day of November 2026; December rolls into January. */
export function nextMonthKey(occurredOn: string): string {
  const { year, month } = dayParts(occurredOn);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

/**
 * Whether a movement may be marked to count in the next month: an income, dated
 * at the end of its month. Anything else counts where its date says.
 */
export function canCountInNextMonth(type: MovementType, occurredOn: string): boolean {
  return type === 'income' && isMonthEnd(occurredOn);
}

/**
 * How this movement changed your position, for totals: an expense subtracts, an
 * income adds and a **transfer is zero** — moving money between your own sources
 * never makes you richer or poorer (see the cash-basis rule).
 */
export function signedAmount(movement: Movement): number {
  if (movement.type === 'expense') return -movement.amount;
  if (movement.type === 'income') return movement.amount;
  return 0;
}

/** Expenses of a period grouped by category. `categoryId: null` = unclassified. */
export type CategorySpend = {
  categoryId: string | null;
  spent: number;
  count: number;
};

/**
 * What a period added up to, aggregated by the API. Transfers are in `count` but
 * in neither total: moving money between your own sources is not spending.
 */
export type MovementsSummary = {
  from: string;
  to: string;
  expenseTotal: number;
  incomeTotal: number;
  count: number;
  byCategory: CategorySpend[];
};
