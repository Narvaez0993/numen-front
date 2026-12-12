import {
  addDays,
  fromIsoDate,
  monthRange,
  shiftMonth,
} from '@/shared/presentation/utils/dates';

import type { AgentOutput, AgentOutputKind } from '../../domain/types/AgentFeed';
import { dayInMonth, weekMonth } from './weekStory';

export type SummaryTab = 'monthly' | 'weekly';

const KIND_BY_TAB: Record<SummaryTab, AgentOutputKind> = {
  monthly: 'monthly_summary',
  weekly: 'weekly_review',
};

/** The tab's deliveries, newest first — the list arrives sorted, this only filters. */
export function forTab(outputs: AgentOutput[], tab: SummaryTab): AgentOutput[] {
  return outputs.filter((output) => output.kind === KIND_BY_TAB[tab]);
}

export type YearGroup = { year: string; items: AgentOutput[] };

/**
 * The older deliveries, grouped by the year their period belongs to (not by
 * `createdAt`: December's Corte is written in January, and it is December's).
 *
 * Groups keep the incoming order, so newest year first. The screen only prints
 * the year heading when there is more than one group — a lone "2026" over a
 * single list is furniture, and this is why the year is a grouping instead of a
 * filter control that would sit empty for the first eleven months.
 */
export function groupByYear(outputs: AgentOutput[]): YearGroup[] {
  const groups: YearGroup[] = [];
  for (const output of outputs) {
    const year = output.period.slice(0, 4);
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.items.push(output);
    else groups.push({ year, items: [output] });
  }
  return groups;
}

/**
 * What the month cost, read from the Corte's own cover — the last month on its
 * line is the Corte's. `null` when there is no cover (an older Corte without
 * stories), and then the row shows no figure rather than a zero it did not
 * measure.
 */
export function corteTotal(corte: AgentOutput): number | null {
  const slide = corte.slides.find((s) => s.type === 'month_line');
  if (!slide || slide.type !== 'month_line') return null;
  return slide.months[slide.months.length - 1]?.total ?? null;
}

/**
 * The month against the one before it, from the Corte's own cover: `pct` is the
 * signed change, `previous` that month (`YYYY-MM`). `null` on a first month or
 * a Corte without a cover — no row invents a comparison it did not measure.
 */
export function corteDelta(corte: AgentOutput): { pct: number; previous: string } | null {
  const slide = corte.slides.find((s) => s.type === 'month_line');
  if (!slide || slide.type !== 'month_line') return null;
  const previous = shiftMonth(`${corte.period}-01`, -1).slice(0, 7);
  const delta = slide.deltas.find((d) => d.period === previous);
  return delta ? { pct: delta.pct, previous } : null;
}

/** What the week cost, from its cover; `null` without one. */
export function weekTotal(week: AgentOutput): number | null {
  const slide = week.slides.find((s) => s.type === 'week_cover');
  return slide && slide.type === 'week_cover' ? slide.total : null;
}

export type MonthGroup = { month: string; items: AgentOutput[] };

/**
 * The weeks, grouped by the month they belong to — the one their Thursday falls
 * in, so «30 nov – 6 dic» sits under December. Incoming order is kept, newest
 * month first.
 */
export function groupByWeekMonth(weeks: AgentOutput[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const week of weeks) {
    const month = weekMonth(week.period) ?? week.createdAt.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.items.push(week);
    else groups.push({ month, items: [week] });
  }
  return groups;
}

/** The month in progress: which day it is, and when its Corte arrives (the 1st). */
export function monthInProgress(today: string): {
  day: number;
  days: number;
  corteOn: string;
} {
  return { ...dayInMonth(today), corteOn: addDays(monthRange(today).to, 1) };
}

/**
 * The week in progress, Monday to Sunday: which day of it today is (Monday = 1)
 * and when its review arrives — the Monday after it ends.
 */
export function weekInProgress(today: string): {
  day: number;
  from: string;
  to: string;
  arrives: string;
} {
  const weekday = (fromIsoDate(today).getDay() + 6) % 7;
  const from = addDays(today, -weekday);
  const to = addDays(from, 6);
  return { day: weekday + 1, from, to, arrives: addDays(to, 1) };
}
