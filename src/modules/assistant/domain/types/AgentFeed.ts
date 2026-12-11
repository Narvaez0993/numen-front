/**
 * The agent's feed — mirror of the server's `insights.py` (and, in the next
 * stage, `outputs.py`). Rule insights arrive as data plus a deterministic
 * `key`; the copy is the client's job (i18n), so the server never speaks.
 */

export type CapAlertInsight = {
  kind: 'cap_alert';
  key: string;
  scope: 'global' | 'category';
  categoryId: string | null;
  categoryName: string | null;
  /** `spent / target`, unclamped — >1 means broken. */
  used: number;
  target: number;
  spent: number;
  over: number | null;
};

export type UpcomingChargeInsight = {
  kind: 'upcoming_charge';
  key: string;
  subscriptionId: string;
  name: string;
  amount: number;
  dueOn: string;
  chargeId: string | null;
};

export type UncategorizedInsight = {
  kind: 'uncategorized';
  key: string;
  count: number;
  spent: number;
};

export type FeedInsight = CapAlertInsight | UpcomingChargeInsight | UncategorizedInsight;

/**
 * El Corte's stories — contract v2 (`payload.version === 2`).
 *
 * Every slide is a frozen snapshot of a closed month: the server measured the
 * numbers and wrote `text` from a template, so the client only formats and
 * animates them — it never recomputes a figure. A month without something to say
 * simply has no slide of that type; nothing here is optional "just in case".
 *
 * Conventions shared by every type:
 * - money is an integer in the currency's minor unit, like everywhere else;
 * - a `pct` / `*Pct` is a signed fraction (−0.12 = 12 % less, 0.19 = 19 %);
 * - a weekday is an index with Monday = 0 … Sunday = 6;
 * - `period` is `YYYY-MM`, dates are `YYYY-MM-DD`.
 */

/** One month of the cover's continuous line. `daily` has one entry per day. */
export type MonthLineMonth = {
  period: string;
  total: number;
  daily: number[];
  avgPerDay: number;
};

/** The Corte's month against a previous one. */
export type MonthDelta = { period: string; pct: number };

/** 1 · The cover: up to three months drawn as one line, oldest first. */
export type MonthLineSlide = {
  type: 'month_line';
  id: string;
  months: MonthLineMonth[];
  deltas: MonthDelta[];
  text: string;
};

/** 2 · What came in and what went out — only when the month's income exists. */
export type IncomeVsSpendSlide = {
  type: 'income_vs_spend';
  id: string;
  income: number;
  expense: number;
  /** `income − expense`; negative when the month spent more than it earned. */
  left: number;
  leftPct: number;
  previousLeftPct: number | null;
  text: string;
};

export type CategoryStoryItem = {
  categoryId: string;
  name: string;
  /** The category's icon name; null for one without an icon. */
  icon: string | null;
  amount: number;
  /** The category's average over the last three months; null without history. */
  avg3m: number | null;
  deltaPct: number | null;
};

/** 3 · Where it went: the top categories (≤3) against their own average. */
export type CategoriesSlide = {
  type: 'categories';
  id: string;
  items: CategoryStoryItem[];
  text: string;
};

export type SmallPurchaseGroup = { name: string; count: number; total: number };

export type TopRepeated = { label: string; count: number; total: number };

/** 4 · The small purchases («lo hormiga»). */
export type SmallPurchasesSlide = {
  type: 'small_purchases';
  id: string;
  /** The ceiling that made a purchase «small» this month. */
  threshold: number;
  count: number;
  total: number;
  /** How many of the month's average days the small purchases add up to. */
  daysEquiv: number;
  groups: SmallPurchaseGroup[];
  topRepeated: TopRepeated | null;
  text: string;
};

/** 5 · The weekdays, as averages (Monday first) — the quiz story. */
export type WeekdaysSlide = {
  type: 'weekdays';
  id: string;
  avg: number[];
  topDay: number;
  lowDay: number;
  /** `avg[topDay] / avg[lowDay]`; null when the cheapest day is a zero. */
  ratio: number | null;
  text: string;
};

export type CapScope = 'category' | 'pocket' | 'account';

export type CapStoryItem = {
  name: string;
  scope: CapScope;
  target: number;
  spent: number;
  held: boolean;
  /** How far past the target it ended; 0 when it held. */
  overBy: number;
};

/** 6 · The month's caps — only when there are caps. */
export type CapsSlide = { type: 'caps'; id: string; items: CapStoryItem[]; text: string };

export type FixedChargeItem = { name: string; amount: number; isNew: boolean };

/** 7 · What charges itself every month. */
export type FixedChargesSlide = {
  type: 'fixed_charges';
  id: string;
  monthlyTotal: number;
  yearlyTotal: number;
  pctOfSpend: number;
  items: FixedChargeItem[];
  text: string;
};

/** A measured fact behind the month's mode; `text` is its ready label
 *  («47 compras pequeñas»). */
export type ModeTrait = { key: string; value: number; text: string };

/**
 * 8 · The month's mode. `key` is one of `hormiga`, `mano_firme`,
 * `fin_de_semana`, `piloto_automatico`, `antojos`, `ahorro`; the client names
 * it («Modo hormiga»). `text` is only the description sentence.
 */
export type ModeSlide = {
  type: 'mode';
  id: string;
  key: string;
  traits: ModeTrait[];
  text: string;
};

export type CommittedItem = { name: string; amount: number; dueOn: string | null };

/** 9 · What next month already owes, and the play for it. */
export type NextMonthSlide = {
  type: 'next_month';
  id: string;
  committedTotal: number;
  items: CommittedItem[];
  /** Points into the same output's `plays` — resolved locally, never fetched. */
  playId: string | null;
  text: string;
};

export type ShareTop = { name: string; pct: number };

/** 10 · The share cards. They never carry money — only shares of it. */
export type ShareSlide = {
  type: 'share';
  id: string;
  /** Null when no mode story was emitted. */
  modeKey: string | null;
  /** The month against the previous one; null on a first month. */
  headlinePct: number | null;
  top3: ShareTop[];
  /** Every small purchase of the month, even when that story did not play. */
  smallCount: number;
  topDay: number | null;
  text: string;
};

export type Slide =
  | MonthLineSlide
  | IncomeVsSpendSlide
  | CategoriesSlide
  | SmallPurchasesSlide
  | WeekdaysSlide
  | CapsSlide
  | FixedChargesSlide
  | ModeSlide
  | NextMonthSlide
  | ShareSlide;

export type SlideType = Slide['type'];

/** A play's lifecycle. `treat` is advice — it never applies. */
export type PlayStatus = 'proposed' | 'applying' | 'applied' | 'failed';

type PlayBase = {
  id: string;
  text: string;
  status: PlayStatus;
  resultId: string | null;
  failureCode: string | null;
};

export type SetCategoryCapPlay = PlayBase & {
  action: 'set_category_cap';
  categoryId: string;
  categoryName: string;
  target: number;
  linkedGoalId: string | null;
};

export type RaiseCategoryCapPlay = PlayBase & {
  action: 'raise_category_cap';
  budgetId: string;
  categoryId: string;
  categoryName: string;
  currentTarget: number;
  target: number;
};

export type SetMonthCapPlay = PlayBase & { action: 'set_month_cap'; target: number };

export type ContributeGoalPlay = PlayBase & {
  action: 'contribute_goal';
  goalId: string;
  goalName: string;
  amount: number;
};

export type TreatPlay = PlayBase & { action: 'treat'; amount: number };

export type AgentPlay =
  | SetCategoryCapPlay
  | RaiseCategoryCapPlay
  | SetMonthCapPlay
  | ContributeGoalPlay
  | TreatPlay;

export type AgentOutputKind = 'monthly_summary' | 'weekly_review';

/**
 * What last week's proposals ended up doing. The coach shows this back before
 * proposing anything new — a plan nobody checks is not a plan.
 */
export type PlayFollowUp = {
  playId: string;
  action: AgentPlay['action'];
  text: string;
  status: PlayStatus;
};

/** One day of the week, sparse — days without spending are absent. */
export type WeeklyDaySpend = { day: string; spent: number };

/** A week category. `categoryId` and `name` both `null` = the unclassified
 * bucket; names arrive denormalized because the payload is a frozen snapshot. */
export type WeeklyCategorySpend = {
  categoryId: string | null;
  name: string | null;
  spent: number;
};

/** The month's global ceiling at review time. `used` is `spent / target`, uncapped. */
export type WeeklyCapStatus = { target: number; spent: number; used: number };

/** The goal worth pacing when the review was composed. */
export type WeeklyGoalStatus = {
  name: string;
  saved: number;
  target: number;
  pct: number;
};

export type WeeklyReview = {
  /** The coach's read of the week — narrated, never a number of its own. */
  diagnosisText: string;
  weekTotal: number;
  prevWeekTotal: number | null;
  /** Signed fraction vs the previous week; null on the first tracked week. */
  deltaPct: number | null;
  topCategoryId: string | null;
  topCategoryName: string | null;
  accountability: PlayFollowUp[];
  /**
   * The report blocks (ago 2026) — domain-measured, rendered by this client.
   * Every one tolerates absence: reviews stored before the blocks existed
   * simply render without them.
   */
  dateFrom: string | null;
  dateTo: string | null;
  movements: number | null;
  byDay: WeeklyDaySpend[];
  topCategories: WeeklyCategorySpend[];
  biggestMerchant: { label: string; spent: number } | null;
  cap: WeeklyCapStatus | null;
  goal: WeeklyGoalStatus | null;
};

export type AgentOutput = {
  id: string;
  kind: AgentOutputKind;
  /** `2026-07` for a Corte, `2026-W31` for a weekly review. */
  period: string;
  /** A Corte's stories (contract v2); empty for anything older or weekly. */
  slides: Slide[];
  /** Populated for a weekly review; null for a Corte. */
  weekly: WeeklyReview | null;
  plays: AgentPlay[];
  createdAt: string;
  readAt: string | null;
  dismissedAt: string | null;
};

export type AgentFeed = {
  insights: FeedInsight[];
  outputs: AgentOutput[];
  unseenCount: number;
};
