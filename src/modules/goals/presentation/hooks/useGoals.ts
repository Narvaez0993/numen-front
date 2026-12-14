import { useQuery, useQueryClient } from '@tanstack/react-query';

import { container } from '@/core/di/container';
import { lastKnown } from '@/shared/presentation/query/lastKnown';
import { MONEY_VIEW_KEYS } from '@/shared/presentation/query/moneyViews';

import type { GoalsSnapshot } from '../../domain';

export const GOALS_KEY = MONEY_VIEW_KEYS.goals;

/**
 * `today` is part of the key: the pace projection is derived by the server for that
 * day, so crossing midnight is a different question, not a stale answer.
 */
export function useGoals(today: string) {
  const queryClient = useQueryClient();
  return useQuery<GoalsSnapshot>({
    queryKey: [...GOALS_KEY, 'snapshot', today],
    queryFn: () => container.getGoalsUseCase.execute(today),
    // A new day has no snapshot of its own yet: show the last one meanwhile, so a
    // cold start without signal opens on figures instead of a skeleton.
    placeholderData: () =>
      lastKnown<GoalsSnapshot>(queryClient, [...GOALS_KEY, 'snapshot']),
  });
}
