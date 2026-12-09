import { Result, err, ok } from '@/shared/domain';

import type { Pocket, PocketPatch } from '../../domain';
import type { AccountsRepository } from '../ports/AccountsRepository';

export class UpdatePocketUseCase {
  constructor(private readonly accountsRepository: AccountsRepository) {}

  async execute(id: string, patch: PocketPatch): Promise<Result<Pocket, Error>> {
    try {
      return ok(await this.accountsRepository.updatePocket(id, patch));
    } catch (error) {
      return err(error instanceof Error ? error : new Error('Unknown pocket error'));
    }
  }
}
