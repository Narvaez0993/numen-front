import type { Result } from '@/shared/domain';
import { err, ok } from '@/shared/domain';

import type { ActionDraft } from '../../domain/types/Assistant';
import type { AssistantRepository } from '../ports/AssistantRepository';

/** Discarding changes nothing in the app — the draft only ever existed in chat. */
export class DiscardActionDraftUseCase {
  constructor(private readonly repository: AssistantRepository) {}

  async execute(draftId: string): Promise<Result<ActionDraft, Error>> {
    try {
      return ok(await this.repository.discardActionDraft(draftId));
    } catch (error) {
      return err(error instanceof Error ? error : new Error('Unknown error'));
    }
  }
}
