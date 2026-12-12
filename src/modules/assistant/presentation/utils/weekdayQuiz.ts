/**
 * «¿Qué día de la semana crees que gastas más?» — the one story that asks before
 * it tells. The verdict depends on the tap, so it is worded here and not by the
 * server: right on the day, the runner-up, or not even close.
 *
 * Days are indexes, Monday = 0, matching the payload's `avg`.
 */

export type QuizVerdict = 'hit' | 'close' | 'miss' | 'skipped';

/** The days from most to least expensive; ties keep the week's order. */
export function rankDays(avg: number[]): number[] {
  return avg
    .map((value, day) => ({ value, day }))
    .sort((a, b) => b.value - a.value || a.day - b.day)
    .map((entry) => entry.day);
}

export function quizVerdict(
  guess: number | null,
  avg: number[],
  topDay: number,
): QuizVerdict {
  if (guess === null) return 'skipped';
  const top = avg[topDay] ?? 0;
  // A guess that costs as much as the top day IS the top day, whatever the
  // server picked to break the tie.
  if (guess === topDay || (avg[guess] ?? -1) === top) return 'hit';
  const runnerUp = rankDays(avg).find((day) => day !== topDay);
  return guess === runnerUp ? 'close' : 'miss';
}
