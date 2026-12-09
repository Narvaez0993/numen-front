import { DomainError } from '@/shared/domain';

export class AccountLimitReachedError extends DomainError {
  readonly code = 'accounts.limit_reached';
  constructor() {
    super('Account limit reached');
  }
}

export class CreditCardLimitReachedError extends DomainError {
  readonly code = 'accounts.card_limit_reached';
  constructor() {
    super('Credit card limit reached');
  }
}

export class AccountNotFoundError extends DomainError {
  readonly code = 'accounts.not_found';
  constructor() {
    super('Account not found');
  }
}

export class InvalidAccountError extends DomainError {
  readonly code = 'accounts.invalid';
  constructor(message = 'Invalid account') {
    super(message);
  }
}

/** The pocket would hold more than the account's free money. */
export class PocketOverFreeError extends DomainError {
  readonly code = 'accounts.pocket_exceeds_free';
  constructor() {
    super('Not enough free money in the account');
  }
}

/** Returning more to free than the pocket still holds. */
export class PocketOverBalanceError extends DomainError {
  readonly code = 'accounts.pocket_exceeds_balance';
  constructor() {
    super('The pocket does not hold that much');
  }
}

export class PocketNotFoundError extends DomainError {
  readonly code = 'accounts.pocket_not_found';
  constructor() {
    super('Pocket not found');
  }
}
