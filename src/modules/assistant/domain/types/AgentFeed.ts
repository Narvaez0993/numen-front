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

/** El Corte's ten stories. */
export type CorteSlide =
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

/**
 * «Tu semana» — the weekly review, contract v2 too: the same `{ version: 2,
 * slides }` payload, six stories about a closed week (Monday–Sunday), with the
 * same conventions as the Corte's.
 */

/** 1 · The cover: what the week cost against a normal one (the last eight). */
export type WeekCoverSlide = {
  type: 'week_cover';
  id: string;
  total: number;
  /** The average of the last eight weeks; null without that history. */
  normal: number | null;
  deltaPct: number | null;
  text: string;
};

/** The week's single biggest movement, on its heaviest day. */
export type WeekTopMovement = {
  label: string;
  amount: number;
  /** How many other movements that day had. */
  more: number;
};

/** 2 · Day by day, Monday first. */
export type WeekDaysSlide = {
  type: 'week_days';
  id: string;
  byDay: number[];
  topDay: number;
  /** The heaviest day's share of the week. */
  topPct: number;
  topMovement: WeekTopMovement | null;
  /** The week without that movement, when it weighed ≥30 % of it; else null. */
  withoutTop: number | null;
  text: string;
};

export type WeekCategoryItem = {
  /** Null for the unclassified bucket. */
  categoryId: string | null;
  name: string;
  icon: string | null;
  amount: number;
  count: number;
  /** Share of the week. */
  pct: number;
};

/** 3 · What weighed the most (≤3), and the small purchases apart. */
export type WeekCategoriesSlide = {
  type: 'week_categories';
  id: string;
  items: WeekCategoryItem[];
  smallCount: number;
  smallTotal: number;
  text: string;
};

export type WeekCapItem = {
  name: string;
  scope: CapScope;
  target: number;
  /** Spent so far this month. */
  spent: number;
  /** When it runs out at this pace — null when it reaches the month's end. */
  runsOutOn: string | null;
  /** What it allows per day for the rest of the month — set with `runsOutOn`. */
  perDay: number | null;
  /** One expense was most of the month's cap: «ya está hecho», not projected. */
  oneOff: boolean;
};

/** 4 · The month's caps, at the week's pace. */
export type WeekCapsSlide = {
  type: 'week_caps';
  id: string;
  items: WeekCapItem[];
  text: string;
};

export type UpcomingItem = { name: string; amount: number; dueOn: string };

/** 5 · What charges itself this week, and what is free per day after it. */
export type UpcomingSlide = {
  type: 'upcoming';
  id: string;
  items: UpcomingItem[];
  /** What the accounts have free once those charges are out. */
  freeBalance: number;
  perDay: number;
  /** The last day `perDay` stretches to (`YYYY-MM-DD`). */
  until: string;
  text: string;
};

/** Last week's play, as it ended up. */
export type PreviousPlay = { text: string; status: PlayStatus };

/** 6 · The play: last week's, and this week's. */
export type WeekPlaySlide = {
  type: 'week_play';
  id: string;
  previous: PreviousPlay | null;
  /** Points into the same output's `plays` — resolved locally, never fetched. */
  playId: string | null;
  text: string;
};

export type WeekSlide =
  | WeekCoverSlide
  | WeekDaysSlide
  | WeekCategoriesSlide
  | WeekCapsSlide
  | UpcomingSlide
  | WeekPlaySlide;

export type Slide = CorteSlide | WeekSlide;

export type SlideType = Slide['type'];

const WEEK_SLIDE_TYPES: ReadonlySet<string> = new Set<WeekSlide['type']>([
  'week_cover',
  'week_days',
  'week_categories',
  'week_caps',
  'upcoming',
  'week_play',
]);

/** Whether a story type is one of the week's six (else it is a Corte's). */
export function isWeekSlideType(type: string): boolean {
  return WEEK_SLIDE_TYPES.has(type);
}

/** Which family a story belongs to — the week's six, or the Corte's ten. */
export function isWeekSlide(slide: Slide): slide is WeekSlide {
  return isWeekSlideType(slide.type);
}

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

export type AgentOutput = {
  id: string;
  kind: AgentOutputKind;
  /** `2026-07` for a Corte, `2026-W31` for a weekly review. */
  period: string;
  /** The stories (contract v2): the Corte's ten or the week's six. Empty for
   *  anything older — v1 is not drawn any more. */
  slides: Slide[];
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
