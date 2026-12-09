import { Result, err, ok } from '@/shared/domain';

import type { NewPocket, Pocket } from '../../domain';
import type { AccountsRepository } from '../ports/AccountsRepository';

export class CreatePocketUseCase {
  constructor(private readonly accountsRepository: AccountsRepository) {}

  async execute(input: NewPocket): Promise<Result<Pocket, Error>> {
    try {
      return ok(await this.accountsRepository.createPocket(input));
    } catch (error) {
      return err(error instanceof Error ? error : new Error('Unknown pocket error'));
    }
  }
}
