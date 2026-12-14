import { useMutation } from '@tanstack/react-query';

import { forgotPasswordUseCase } from '@/core/di/container';

import type { ForgotPasswordInputDTO } from '../../application';

type Options = {
  onSuccess?: () => void;
};

/** Asks for a reset code by email. The backend answers the same for any address. */
export function useForgotPassword(options?: Options) {
  return useMutation<void, Error, ForgotPasswordInputDTO>({
    mutationFn: async (input) => {
      const result = await forgotPasswordUseCase.execute(input);
      if (!result.ok) {
        throw result.error;
      }
    },
    onSuccess: () => options?.onSuccess?.(),
  });
}
