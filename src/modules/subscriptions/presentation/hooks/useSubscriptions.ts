import { useQuery, useQueryClient } from '@tanstack/react-query';

import { container } from '@/core/di/container';
import { lastKnown } from '@/shared/presentation/query/lastKnown';
import { MONEY_VIEW_KEYS } from '@/shared/presentation/query/moneyViews';

import type { SubscriptionsOverview } from '../../domain';

export const SUBSCRIPTIONS_KEY = MONEY_VIEW_KEYS.subscriptions;

/**
 * `today` is part of the key: `nextChargeOn` is derived by the server for that day,
 * so crossing midnight is a different question, not a stale answer to the same one.
 */
export function useSubscriptions(today: string) {
  const queryClient = useQueryClient();
  return useQuery<SubscriptionsOverview>({
    queryKey: [...SUBSCRIPTIONS_KEY, 'overview', today],
    queryFn: () => container.getSubscriptionsUseCase.execute(today),
    // A new day has no snapshot of its own yet: show the last one meanwhile, so a
    // cold start without signal opens on figures instead of a skeleton.
    placeholderData: () =>
      lastKnown<SubscriptionsOverview>(queryClient, [...SUBSCRIPTIONS_KEY, 'overview']),
  });
}
