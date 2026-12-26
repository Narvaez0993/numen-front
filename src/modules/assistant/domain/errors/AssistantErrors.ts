import { DomainError } from '@/shared/domain';

/** Past the grace window: the screen turns this into the gate, not a toast. */
export class ChatLimitReachedError extends DomainError {
  readonly code = 'assistant.chat_limit_reached';
  constructor() {
    super('Monthly chat message limit reached for your plan');
  }
}

export class DraftNotFoundError extends DomainError {
  readonly code = 'assistant.draft_not_found';
  constructor() {
    super('Draft not found');
  }
}

/** Being paid back IS money changing hands, so a repayment always names an
 *  account — unlike a loan, which may honestly never have moved any. */
export class DebtPaymentAccountRequiredError extends DomainError {
  readonly code = 'assistant.debt_payment_account_required';
  constructor() {
    super('A debt payment has to name the account the money moves on');
  }
}

export class DraftNotPendingError extends DomainError {
  readonly code = 'assistant.draft_not_pending';
  constructor() {
    super('This draft was already confirmed or discarded');
  }
}

export class DuplicateMessageError extends DomainError {
  readonly code = 'assistant.duplicate_message';
  constructor() {
    super('This message was already received');
  }
}

/** Capture never hard-blocks the habit: the screen answers this by opening
 * the manual form, which is always there. */
export class RegistrationLimitReachedError extends DomainError {
  readonly code = 'assistant.registration_limit_reached';
  constructor() {
    super('Monthly AI-capture limit reached for your plan');
  }
}

/** The model provider failed; nothing was charged and the text survives. */
export class AgentUnavailableError extends DomainError {
  readonly code = 'assistant.upstream_unavailable';
  constructor() {
    super('The assistant is unavailable right now, try again');
  }
}

/**
 * Confirming an action draft was refused — by the assistant (something is still
 * missing) or by the module that owns the thing (the plan's limit, an account
 * that still has movements). The draft stays pending; `reason` is the server's
 * code, which the card turns into a sentence when it knows one.
 */
export class ActionDraftRejectedError extends DomainError {
  readonly code = 'assistant.action_draft_rejected';
  constructor(
    readonly reason: string,
    message = 'This action could not be applied',
  ) {
    super(message);
  }
}
