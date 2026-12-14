import { useMutation } from '@tanstack/react-query';

import { resetPasswordUseCase } from '@/core/di/container';

import type { AuthSessionDTO, ResetPasswordInputDTO } from '../../application';
import { toSessionState } from '../stores/toSessionState';
import { useAuthStore } from '../stores/useAuthStore';

type Options = {
  onSuccess?: (session: AuthSessionDTO) => void;
};

/**
 * Sets the new password and, like verifying an email, leaves the person signed
 * in. Navigation and onboarding completion are left to the caller.
 */
export function useResetPassword(options?: Options) {
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation<AuthSessionDTO, Error, ResetPasswordInputDTO>({
    mutationFn: async (input) => {
      const result = await resetPasswordUseCase.execute(input);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: (session) => {
      setSession(toSessionState(session));
      options?.onSuccess?.(session);
    },
  });
}
