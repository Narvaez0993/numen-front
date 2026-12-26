import type { Movement } from '@/modules/movements/domain';
import type { CurrencyCode, Objective } from '@/shared/domain';

/**
 * Which figure the hero leads with. Chosen by the server from the user's objective
 * and the data they actually have — the objective says what is *preferred*, the data
 * says what is *possible*, and a figure is never shown without its data.
 *
 * - `start` — nothing registered yet: the getting-started checklist.
 * - `pace` — how fast the month is going and where it lands. The honest default.
 * - `debt` — what they owe on their cards, for whoever came to get out of debt.
 * - `saving` — the goal they are saving toward; without one, what they put aside
 *   this month. An active goal makes this face possible even before any income.
 * - `budget` — the month against the ceiling they set. It replaces the bare `pace`, but
 *   sits below a declared objective: `budget` never hides the debt someone asked to see.
 * - `invite` — they told us their objective and we cannot answer it yet: ask for the
 *   missing piece. Read it together with `objective`.
 */
export type HeroFocus = 'start' | 'pace' | 'debt' | 'saving' | 'budget' | 'invite';

/**
 * Where the month lands at the current rate. `null` in the month's first days, when a
 * projection would be noise rather than information.
 *
 * This replaced *"available today"*, which divided the leftover income by the days
 * remaining: that figure **rose whenever the user held back**, which is the opposite
 * of what an app that helps you reach a goal should say.
 */
export type SpendingPace = {
  dailyAverage: number;
  projected: number;
};

/**
 * The month against the ceiling the user set, `null` when they set none.
 *
 * `perDay` is the **only** daily figure in this payload, and the reason it is allowed to
 * exist is that it comes from a number the user chose: what is left of their own cap over
 * the days that are left. The figure it replaced divided their income, which made it a
 * permission the app had no business granting.
 */
export type BudgetCap = {
  target: number;
  spent: number;
  /** Negative once they are over the cap — shown as such, never clamped to 0. */
  remaining: number;
  /** `spent / target`, uncapped: `1.4` is 140%. */
  used: number;
  /** `null` once the cap is spent: nothing left to spread over the days. */
  perDay: number | null;
  projected: number | null;
  /** How much past the cap the month would close; `null` when it closes inside. */
  over: number | null;
};

/**
 * Money between the user and people, live balances only. Always present: owing nobody
 * is a measurement, not a missing block.
 */
export type PersonalDebts = {
  /** Joins the card debt in the hero's debt face. */
  iOwe: number;
  /** An asset — shown as its own line, never added to what the user owes. */
  owedToMe: number;
  openCount: number;
};

/**
 * The active goal closest to done, `null` without one. The saving face leads with it —
 * a pocket funded by real transfers — and demotes the month's saved figure to a
 * supporting line. `projectedOn` is `YYYY-MM`, derived from the contribution pace.
 */
export type HeroGoal = {
  name: string;
  target: number;
  saved: number;
  /** `saved / target`, uncapped. */
  pct: number;
  projectedOn: string | null;
};

/** The same stretch of last month — July 1–26 against June 1–26, never the whole month. */
export type PreviousMonth = {
  spent: number;
  income: number;
};

export type MonthSummary = {
  spent: number;
  income: number;
  /** `income - spent`. Negative when the month cost more than it brought in. */
  saved: number;
  /** 0..1 — share of the month's income not spent. 0 without income. */
  savingsRate: number;
  /** Transfers included: they are movements, they just are not spending. */
  movements: number;
  spentToday: number;
  previous: PreviousMonth | null;
  /** Signed share of change in spending. `null` on a first month. */
  change: number | null;
};

/**
 * A recurring charge about to land. `pending` means its day arrived and it is
 * waiting for an answer — `chargeId` is what confirm/skip act on. References only:
 * the name and icon come from the subscriptions catalog the client caches.
 */
export type UpcomingCharge = {
  subscriptionId: string;
  chargeOn: string;
  /** `null`: a payment whose amount is only known once it is paid. */
  amount: number | null;
  status: 'pending' | 'scheduled';
  chargeId: string | null;
};

/**
 * The cap on a category, measured by the module that owns it. `used` is `spent / target`
 * uncapped, so `1.4` is 140% and the bar draws the overflow.
 */
export type TopCategoryCap = {
  target: number;
  used: number;
};

/**
 * A category's weight in the month's expenses. `categoryId: null` = unclassified.
 *
 * With a `cap` the row measures against it, exactly as the budgets screen does. Without
 * one it falls back to `share` — as text, never as a bar: a filled bar in this app means
 * "you reached a limit you set", and a category that took every peso of the month used to
 * fill it while its own cap sat at 40% spent.
 */
export type TopCategory = {
  categoryId: string | null;
  spent: number;
  count: number;
  /** 0..1 — share of the month's expenses. */
  share: number;
  /** `null` unless the user put a cap on this category. */
  cap: TopCategoryCap | null;
};

/**
 * The whole Home screen in one read. Amounts are integers in the minor unit of
 * `currency`; `recent` carries plain movements, so renaming a category updates Home
 * for free — the client resolves every label from its own catalog.
 */
export type DaySpend = {
  /** `YYYY-MM-DD`. */
  day: string;
  spent: number;
};

export type HomeOverview = {
  currency: CurrencyCode;
  /** `2026-07` — the month every figure belongs to. */
  period: string;
  /** Days remaining in the month, today included. */
  daysLeft: number;
  /** Days gone in the month, today included — the denominator of the pace. */
  daysElapsed: number;
  objective: Objective | null;
  focus: HeroFocus;
  netBalance: number;
  accountsCount: number;
  creditCardsCount: number;
  /** What is owed on cards — the only debt figure that exists today. */
  cardDebt: number;
  cardLimit: number;
  month: MonthSummary;
  pace: SpendingPace | null;
  /**
   * Present whenever a global cap exists, whatever `focus` says: with an objective of
   * debt or saving the hero leads with that and keeps the cap as a secondary row.
   */
  budget: BudgetCap | null;
  debts: PersonalDebts;
  /** The active goal with the highest pct — the one closest to being reached. */
  goal: HeroGoal | null;
  topCategories: TopCategory[];
  recent: Movement[];
  upcoming: UpcomingCharge[];
  /** The month day by day, first to today — the rhythm strip Home draws as bars.
   *  Dense: a day that cost nothing is here at zero, because position is the date. */
  byDay: DaySpend[];
};
