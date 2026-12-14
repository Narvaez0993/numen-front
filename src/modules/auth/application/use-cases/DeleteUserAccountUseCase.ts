import { Result, err, ok } from '@/shared/domain';

import { AuthRepository } from '../../domain';
import type { DeleteAccountInputDTO } from '../dto/DeleteAccountDTO';

export class DeleteUserAccountUseCase {
  constructor(private readonly authRepository: AuthRepository) {}

  async execute(input: DeleteAccountInputDTO): Promise<Result<void, Error>> {
    try {
      await this.authRepository.deleteAccount(input.password);
      return ok(undefined);
    } catch (error) {
      return err(error instanceof Error ? error : new Error('Unknown delete error'));
    }
  }
}
