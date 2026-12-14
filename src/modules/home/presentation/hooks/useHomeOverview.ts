import { useQuery, useQueryClient } from '@tanstack/react-query';

import { container } from '@/core/di/container';
import { lastKnown } from '@/shared/presentation/query/lastKnown';

import type { HomeOverview } from '../../domain/types/HomeOverview';

/** Anything that mutates money invalidates this key (see `invalidateMoneyViews`). */
export const HOME_KEY = ['home'] as const;

/**
 * `today` is part of the key: crossing midnight is a different question, not a
 * stale answer to the same one.
 */
export function useHomeOverview(today: string) {
  const queryClient = useQueryClient();
  return useQuery<HomeOverview>({
    queryKey: [...HOME_KEY, 'overview', today],
    queryFn: () => container.getHomeOverviewUseCase.execute(today),
    // A new day has no snapshot of its own yet: show the last one meanwhile, so a
    // cold start without signal opens on figures instead of a skeleton.
    placeholderData: () =>
      lastKnown<HomeOverview>(queryClient, [...HOME_KEY, 'overview']),
  });
}
