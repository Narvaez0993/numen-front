import { useQuery, useQueryClient } from '@tanstack/react-query';

import { container } from '@/core/di/container';
import { lastKnown } from '@/shared/presentation/query/lastKnown';
import { MONEY_VIEW_KEYS } from '@/shared/presentation/query/moneyViews';

import type { DebtsSnapshot } from '../../domain';

export const DEBTS_KEY = MONEY_VIEW_KEYS.debts;

/**
 * `today` is part of the key: `status` — and with it `overdue` — is derived by the
 * server for that day, so crossing midnight is a different question, not a stale
 * answer to the same one.
 */
export function useDeudas(today: string) {
  const queryClient = useQueryClient();
  return useQuery<DebtsSnapshot>({
    queryKey: [...DEBTS_KEY, 'snapshot', today],
    queryFn: () => container.getDeudasUseCase.execute(today),
    // A new day has no snapshot of its own yet: show the last one meanwhile, so a
    // cold start without signal opens on figures instead of a skeleton.
    placeholderData: () =>
      lastKnown<DebtsSnapshot>(queryClient, [...DEBTS_KEY, 'snapshot']),
  });
}
