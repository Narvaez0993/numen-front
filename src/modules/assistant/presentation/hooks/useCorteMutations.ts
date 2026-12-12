import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  applyPlayUseCase,
  dismissCorteUseCase,
  markCorteReadUseCase,
} from '@/core/di/container';
import { invalidateMoneyViews } from '@/shared/presentation/query/moneyViews';

import type { AgentFeed, AgentOutput } from '../../domain/types/AgentFeed';
import { markDismissed, replaceInList, replaceOutput } from '../utils/feedCache';
import { AGENT_FEED_KEY } from './useAgentFeed';
import { SUMMARIES_KEY, corteKey } from './useCortes';

/** The server's echo is the truth — patch every cache that holds this output. */
function patchEverywhere(
  queryClient: ReturnType<typeof useQueryClient>,
  output: AgentOutput,
) {
  queryClient.setQueryData<AgentFeed>(AGENT_FEED_KEY, (old) =>
    replaceOutput(old, output),
  );
  queryClient.setQueryData<AgentOutput[]>(SUMMARIES_KEY, (old) =>
    replaceInList(old, output),
  );
  queryClient.setQueryData<AgentOutput>(corteKey(output.id), output);
}

/** Fired when a Corte opens. Losing one is a shrug — the pill just stays. */
export function useMarkCorteRead() {
  const queryClient = useQueryClient();
  return useMutation<AgentOutput, Error, string>({
    mutationFn: async (outputId) => {
      const result = await markCorteReadUseCase.execute(outputId);
      if (!result.ok) throw result.error;
      return result.value;
    },
    onSuccess: (output) => patchEverywhere(queryClient, output),
  });
}

/**
 * The notice's ×, for a Corte or a week alike: it never comes back on Home
 * (`POST /outputs/:id/dismiss`), while «Resúmenes» keeps the history untouched
 * and the ring stays lit until the output is opened. Optimistic — the notice
 * leaves on tap — and put back if the server says no.
 */
export function useDismissOutput() {
  const queryClient = useQueryClient();
  return useMutation<AgentOutput, Error, string, { previous: AgentFeed | undefined }>({
    mutationFn: async (outputId) => {
      const result = await dismissCorteUseCase.execute(outputId);
      if (!result.ok) throw result.error;
      return result.value;
    },
    onMutate: async (outputId) => {
      await queryClient.cancelQueries({ queryKey: AGENT_FEED_KEY });
      const previous = queryClient.getQueryData<AgentFeed>(AGENT_FEED_KEY);
      queryClient.setQueryData<AgentFeed>(AGENT_FEED_KEY, (old) =>
        markDismissed(old, outputId, new Date().toISOString()),
      );
      return { previous };
    },
    onError: (_error, _outputId, context) => {
      if (context?.previous) queryClient.setQueryData(AGENT_FEED_KEY, context.previous);
    },
    onSuccess: (output) => patchEverywhere(queryClient, output),
  });
}

export type ApplyPlayVariables = {
  outputId: string;
  playId: string;
  accountId: string | null;
  today: string;
};

/**
 * Aplicar una jugada. The 200 may carry an `applied` play or a `failed` one —
 * both are truth, both land in the caches. Money views refresh either way:
 * an applied cap or contribution changed screens this module has never met.
 */
export function useApplyPlay() {
  const queryClient = useQueryClient();
  return useMutation<AgentOutput, Error, ApplyPlayVariables>({
    mutationFn: async (variables) => {
      const result = await applyPlayUseCase.execute(variables);
      if (!result.ok) throw result.error;
      return result.value;
    },
    onSuccess: (output) => {
      patchEverywhere(queryClient, output);
      invalidateMoneyViews(queryClient);
    },
  });
}
