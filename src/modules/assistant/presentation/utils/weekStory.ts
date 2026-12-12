/**
 * The week's calendar, without React: which seven days a weekly review covers,
 * how they are said («30 nov – 6 dic»), where the week's last day sits in its
 * month, and how a cap's bar is drawn at the week's pace. The server measured
 * every amount; these only place it on the calendar.
 */
import {
  addDays,
  isoWeekMonday,
  monthRange,
  shortDate,
} from '@/shared/presentation/utils/dates';

import type { WeekCapItem } from '../../domain/types/AgentFeed';

/** Monday and Sunday of a reviewed week (`YYYY-MM-DD`). */
export type WeekBounds = { from: string; to: string };

/** `2026-W49` → 30 Nov … 6 Dec. `null` when the period is not an ISO week. */
export function weekBounds(period: string): WeekBounds | null {
  const from = isoWeekMonday(period);
  return from ? { from, to: addDays(from, 6) } : null;
}

/** «23–29 nov» inside one month, «30 nov – 6 dic» across two. */
export function weekRangeLabel(bounds: WeekBounds, language: string): string {
  if (bounds.from.slice(0, 7) === bounds.to.slice(0, 7)) {
    return `${Number(bounds.from.slice(8, 10))}–${shortDate(bounds.to, language)}`;
  }
  return `${shortDate(bounds.from, language)} – ${shortDate(bounds.to, language)}`;
}

/** The week's label from its key — or the key itself when it is not one. */
export function weekLabel(period: string, language: string): string {
  const bounds = weekBounds(period);
  return bounds ? weekRangeLabel(bounds, language) : period;
}

/**
 * The month a week belongs to (`YYYY-MM`): the one its Thursday falls in, the
 * ISO rule — «30 nov – 6 dic» is December's, «26 oct – 1 nov» October's.
 */
export function weekMonth(period: string): string | null {
  const bounds = weekBounds(period);
  return bounds ? addDays(bounds.from, 3).slice(0, 7) : null;
}

/** Where a day sits in its month: the 6th of a 31-day month → `{ day: 6, days: 31 }`. */
export function dayInMonth(iso: string): { day: number; days: number } {
  return {
    day: Number(iso.slice(8, 10)),
    days: Number(monthRange(iso).to.slice(8, 10)),
  };
}

/** The next weekly review lands the Monday after the following week ends. */
export function nextWeekArrives(bounds: WeekBounds): string {
  return addDays(bounds.to, 8);
}

/**
 * A cap's bar at the week's pace, as fractions of its track: `used` is what the
 * month has spent of it, `now` the week's last day across the month, and
 * `projects` whether the dashed «a este ritmo» stretch follows — only for a cap
 * the server said runs out before the month ends, never for a one-off.
 */
export function capBar(
  item: Pick<WeekCapItem, 'spent' | 'target' | 'runsOutOn' | 'oneOff'>,
  weekEnd: string,
): { used: number; now: number; projects: boolean } {
  const used = item.target > 0 ? Math.min(1, Math.max(0, item.spent / item.target)) : 1;
  const { day, days } = dayInMonth(weekEnd);
  return {
    used,
    now: Math.min(1, day / days),
    projects: item.runsOutOn !== null && !item.oneOff && used < 1,
  };
}
