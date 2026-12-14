import { Result, err, ok } from '@/shared/domain';

import { AuthRepository, Email } from '../../domain';
import type { ForgotPasswordInputDTO } from '../dto/ForgotPasswordDTO';

export class ForgotPasswordUseCase {
  constructor(private readonly authRepository: AuthRepository) {}

  async execute(input: ForgotPasswordInputDTO): Promise<Result<void, Error>> {
    try {
      await this.authRepository.forgotPassword(Email.create(input.email));
      return ok(undefined);
    } catch (error) {
      return err(error instanceof Error ? error : new Error('Unknown forgot error'));
    }
  }
}
