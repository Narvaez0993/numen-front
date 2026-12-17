import { useMutation } from '@tanstack/react-query';

import { deviceRegistrar, logoutUseCase } from '@/core/di/container';

import { useAuthStore } from '../stores/useAuthStore';

type Options = {
  onSuccess?: () => void;
};

/**
 * Unregisters this phone from push, revokes the refresh token (both
 * best-effort) and clears local session state.
 * Onboarding stays marked complete so the gate routes to login, not signup.
 */
export function useLogout(options?: Options) {
  const clear = useAuthStore((state) => state.clear);

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      // While the session is still good: this phone stops receiving this
      // account's payment reminders. It never blocks the sign-out.
      await deviceRegistrar.unregister();
      await logoutUseCase.execute();
    },
    onSettled: () => {
      clear();
      options?.onSuccess?.();
    },
  });
}
