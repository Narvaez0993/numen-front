import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  createPocketUseCase,
  deletePocketUseCase,
  updatePocketUseCase,
} from '@/core/di/container';
import { invalidateMoneyViews } from '@/shared/presentation/query/moneyViews';

import type { NewPocket, Pocket, PocketPatch } from '../../domain';

/**
 * Pockets change what the accounts overview shows (its `free`), what a cap on the pocket
 * measures and, through the pocket's expenses, Home. The same fan-out every money change
 * uses: one extra refetch costs nothing next to a screen showing a stale «Libre».
 */
export function useCreatePocket() {
  const queryClient = useQueryClient();
  return useMutation<Pocket, Error, NewPocket>({
    mutationFn: async (input) => {
      const result = await createPocketUseCase.execute(input);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: () => invalidateMoneyViews(queryClient),
  });
}

export function useUpdatePocket() {
  const queryClient = useQueryClient();
  return useMutation<Pocket, Error, { id: string; patch: PocketPatch }>({
    mutationFn: async ({ id, patch }) => {
      const result = await updatePocketUseCase.execute(id, patch);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: () => invalidateMoneyViews(queryClient),
  });
}

export function useDeletePocket() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      const result = await deletePocketUseCase.execute(id);
      if (!result.ok) {
        throw result.error;
      }
    },
    onSuccess: () => invalidateMoneyViews(queryClient),
  });
}
