import { useMutation } from '@tanstack/react-query';

import { deleteUserAccountUseCase } from '@/core/di/container';

import type { DeleteAccountInputDTO } from '../../application';
import { useAuthStore } from '../stores/useAuthStore';

type Options = {
  /** `userId`: who was just deleted, read before the session is cleared. */
  onSuccess?: (userId: string | null) => void;
};

/**
 * Deletes the account and clears the local session, exactly as signing out does:
 * the gate then sends the person to login. A failure leaves the session alone.
 */
export function useDeleteAccount(options?: Options) {
  const clear = useAuthStore((state) => state.clear);

  return useMutation<void, Error, DeleteAccountInputDTO, { userId: string | null }>({
    // Read before the call: when its answer gets lost, the session may already be
    // closed by the time it ends.
    onMutate: () => ({ userId: useAuthStore.getState().session?.userId ?? null }),
    mutationFn: async (input) => {
      const result = await deleteUserAccountUseCase.execute(input);
      if (!result.ok) {
        throw result.error;
      }
    },
    onSuccess: (_data, _input, started) => {
      clear();
      options?.onSuccess?.(started.userId);
    },
  });
}
