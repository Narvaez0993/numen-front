/**
 * A cap the user set, and the month measured against it.
 *
 * Two things to keep in mind reading these types:
 *
 * - **Every figure below `target` is derived by the server.** The client divides nothing,
 *   so the ceiling shown here and the one in Home's hero are the same number by
 *   construction rather than by luck.
 * - **A cap is standing, not monthly.** `since` is the month its value was set in; it keeps
 *   applying to August and September until the user changes it.
 */

/**
 * What a cap watches. `global` is the old month ceiling: the server still keeps it (the
 * assistant reads it), but nothing in the app creates or shows it any more — the
 * ceiling gave way to several caps, each watching one thing.
 */
export type BudgetScope = 'global' | 'category' | 'pocket' | 'account';

/** The cap itself, as create/update return it. */
export type Budget = {
  id: string;
  scope: BudgetScope;
  categoryId: string | null;
  pocketId: string | null;
  accountId: string | null;
  target: number;
  since: string;
};

/** A cap plus the month against it. Nothing here is stored. */
export type Cap = {
  id: string;
  target: number;
  spent: number;
  /** Negative once the user is over the cap — shown as such, never clamped to 0. */
  remaining: number;
  /** `spent / target`, uncapped: `1.4` is 140% and the bar draws the overflow. */
  used: number;
  /**
   * What each remaining day gets, today included. `null` once the cap is spent: there is
   * nothing left to divide, and a negative "per day" is not a thing.
   */
  perDay: number | null;
  /** Where the month closes at this rate. `null` in the first days of the month. */
  projected: number | null;
  /** How much past the cap it would close; `null` when it closes inside. */
  over: number | null;
  /**
   * The day (`YYYY-MM-DD`) the cap runs out **at the pace of this month so far**; `null`
   * when there is no honest answer (the first days, nothing spent, already over) or when
   * it lasts the month. Derived by the server, so «se acaba el 11 dic» is one number
   * everywhere it shows.
   */
  runsOutOn: string | null;
};

export type Merchant = {
  /** What the user typed, in their most recent spelling. There is no catalog. */
  label: string;
  spent: number;
  count: number;
};

/** A watched category. Its name, icon and colour come from the categories catalog. */
export type CategoryCap = Cap & {
  categoryId: string;
  count: number;
  topMerchants: Merchant[];
};

/** A watched pocket. Its name comes from the accounts overview, which nests pockets. */
export type PocketCap = Cap & {
  pocketId: string;
  accountId: string;
  count: number;
};

/** A watched account: everything that left it this month, pockets included. */
export type AccountCap = Cap & {
  accountId: string;
  count: number;
};

export type BudgetsSnapshot = {
  currency: string;
  /** `YYYY-MM`, real: the month is never a hardcoded label. */
  period: string;
  daysLeft: number;
  daysElapsed: number;
  /** Days in the month: `daysElapsed / totalDays` is where today's pace sits. */
  totalDays: number;
  /** The month's ceiling; `null` when the user has not set one. */
  month: Cap | null;
  /**
   * Only the categories the user chose to watch, closest to their cap first.
   * **Not additive with `month`**: every expense counts against the ceiling anyway.
   */
  categories: CategoryCap[];
  /** Same order rule: the ones closest to their cap first. */
  pockets: PocketCap[];
  accounts: AccountCap[];
};

export type NewBudget = {
  scope: BudgetScope;
  categoryId?: string | null;
  pocketId?: string | null;
  accountId?: string | null;
  target: number;
};
