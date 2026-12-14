import { Result, err, ok } from '@/shared/domain';

import { AuthRepository, Email, Password } from '../../domain';
import type { ResetPasswordInputDTO } from '../dto/ForgotPasswordDTO';
import { AuthSessionDTO, toAuthSessionDTO } from '../dto/SessionDTO';

export class ResetPasswordUseCase {
  constructor(private readonly authRepository: AuthRepository) {}

  async execute(input: ResetPasswordInputDTO): Promise<Result<AuthSessionDTO, Error>> {
    try {
      const session = await this.authRepository.resetPassword(
        Email.create(input.email),
        input.code.trim(),
        // The same rule as signup, checked before anything leaves the phone.
        Password.create(input.newPassword),
      );
      return ok(toAuthSessionDTO(session));
    } catch (error) {
      return err(error instanceof Error ? error : new Error('Unknown reset error'));
    }
  }
}
