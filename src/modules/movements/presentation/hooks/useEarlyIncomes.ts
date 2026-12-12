import { monthKey } from '@/shared/presentation/utils/dates';

import { useMovements } from './useMovements';

/**
 * The incomes that arrived early for the month `month` (any day of it) falls in:
 * dated in the month before, marked to count in this one — the salary paid on
 * the 28th of November, at the top of December.
 */
export function useEarlyIncomes(month: string) {
  return useMovements({ countedIn: monthKey(month) });
}
