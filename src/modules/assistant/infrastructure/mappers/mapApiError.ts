import axios from 'axios';

import {
  ActionDraftRejectedError,
  AgentUnavailableError,
  ChatLimitReachedError,
  DebtPaymentAccountRequiredError,
  DraftNotFoundError,
  DraftNotPendingError,
  DuplicateMessageError,
  RegistrationLimitReachedError,
} from '../../domain';

const BY_CODE: Record<string, () => Error> = {
  'assistant.chat_limit_reached': () => new ChatLimitReachedError(),
  'assistant.registration_limit_reached': () => new RegistrationLimitReachedError(),
  'assistant.draft_not_found': () => new DraftNotFoundError(),
  'assistant.debt_payment_account_required': () => new DebtPaymentAccountRequiredError(),
  'assistant.draft_not_pending': () => new DraftNotPendingError(),
  'assistant.duplicate_message': () => new DuplicateMessageError(),
  'assistant.upstream_unavailable': () => new AgentUnavailableError(),
};

/** Translate a backend `{ code, message }` error into a domain error. */
export function mapApiError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { code?: string; message?: string } | undefined;
    const factory = data?.code ? BY_CODE[data.code] : undefined;
    if (factory) {
      return factory();
    }
    return new Error(data?.message ?? error.message);
  }
  return error instanceof Error ? error : new Error('Network error');
}

/**
 * Confirming an action runs another module's rules, so its refusals carry that
 * module's code. The assistant's own codes keep their classes; every other 4xx
 * with a code becomes one error that remembers which rule said no.
 */
export function mapActionApiError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { code?: string; message?: string } | undefined;
    const status = error.response?.status ?? 0;
    if (data?.code && !BY_CODE[data.code] && status >= 400 && status < 500) {
      return new ActionDraftRejectedError(data.code, data.message);
    }
  }
  return mapApiError(error);
}
