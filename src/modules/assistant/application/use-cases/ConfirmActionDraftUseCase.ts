import type { Result } from '@/shared/domain';
import { err, ok } from '@/shared/domain';

import type { ActionDraft, ActionDraftOverrides } from '../../domain/types/Assistant';
import type { AssistantRepository } from '../ports/AssistantRepository';

/**
 * Confirming is when the action really happens — the category exists, the
 * payment is paused. Until then nothing in the app has changed.
 */
export class ConfirmActionDraftUseCase {
  constructor(private readonly repository: AssistantRepository) {}

  async execute(
    draftId: string,
    overrides: ActionDraftOverrides,
    today: string,
  ): Promise<Result<ActionDraft, Error>> {
    try {
      return ok(await this.repository.confirmActionDraft(draftId, overrides, today));
    } catch (error) {
      return err(error instanceof Error ? error : new Error('Unknown error'));
    }
  }
}
