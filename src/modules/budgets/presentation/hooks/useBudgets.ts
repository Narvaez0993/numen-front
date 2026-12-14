import { useQuery, useQueryClient } from '@tanstack/react-query';

import { container } from '@/core/di/container';
import { lastKnown } from '@/shared/presentation/query/lastKnown';
import { MONEY_VIEW_KEYS } from '@/shared/presentation/query/moneyViews';

import type { BudgetsSnapshot } from '../../domain';

export const BUDGETS_KEY = MONEY_VIEW_KEYS.budgets;

/**
 * `today` is part of the key: the daily ceiling divides by the days that are left, so
 * crossing midnight is a different question, not a stale answer to the same one.
 */
export function useBudgets(today: string) {
  const queryClient = useQueryClient();
  return useQuery<BudgetsSnapshot>({
    queryKey: [...BUDGETS_KEY, 'snapshot', today],
    queryFn: () => container.getBudgetsUseCase.execute(today),
    // A new day has no snapshot of its own yet: show the last one meanwhile, so a
    // cold start without signal opens on figures instead of a skeleton.
    placeholderData: () =>
      lastKnown<BudgetsSnapshot>(queryClient, [...BUDGETS_KEY, 'snapshot']),
  });
}
