import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  confirmActionDraftUseCase,
  confirmDebtDraftUseCase,
  confirmDraftUseCase,
  discardActionDraftUseCase,
  discardDebtDraftUseCase,
  discardDraftUseCase,
  parseCaptureUseCase,
  sendChatMessageUseCase,
} from '@/core/di/container';
import { LOANS_KEY } from '@/modules/loans/presentation/hooks/useLoans';
import { REMINDER_SETTINGS_KEY } from '@/modules/notifications/presentation/hooks/useReminderSettings';
import { invalidateMoneyViews } from '@/shared/presentation/query/moneyViews';

import { ChatLimitReachedError } from '../../domain';
import type {
  ActionDraft,
  ActionDraftOverrides,
  CaptureSource,
  ChatHistory,
  ChatTurn,
  ConfirmedDebtDraft,
  ConfirmedDraft,
  DebtDraft,
  DebtDraftOverrides,
  DraftOverrides,
  MovementDraft,
  ParseOutcome,
} from '../../domain/types/Assistant';
import {
  appendMessages,
  localUserMessage,
  removeMessage,
  replaceActionDraft,
  replaceDebtDraft,
  replaceDraft,
} from '../utils/chatCache';
import { ASSISTANT_USAGE_KEY } from './useAssistantUsage';
import { CHAT_HISTORY_KEY } from './useChatHistory';

function newClientMessageId(): string {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * The user's bubble appears optimistically and STAYS on failure — the server
 * also kept their words (it persists the message before calling the model).
 * The one exception is the limit gate: that rejection happens before anything
 * is stored, so the bubble comes back out.
 */
export function useSendMessage(today: string) {
  const queryClient = useQueryClient();
  return useMutation<ChatTurn, Error, string, { optimisticId: string }>({
    mutationFn: async (text) => {
      const result = await sendChatMessageUseCase.execute(
        text,
        today,
        newClientMessageId(),
      );
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onMutate: (text) => {
      const optimisticId = `local-${Date.now()}`;
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        appendMessages(old, [localUserMessage(text, optimisticId)]),
      );
      return { optimisticId };
    },
    onSuccess: (turn) => {
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        appendMessages(old, [turn.message]),
      );
      queryClient.setQueryData(ASSISTANT_USAGE_KEY, turn.usage);
    },
    onError: (error, _text, context) => {
      if (error instanceof ChatLimitReachedError && context) {
        queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
          removeMessage(old, context.optimisticId),
        );
      }
    },
  });
}

/**
 * One capture from the sheet (voice or typed). Deliberately silent for the
 * chat: no message is written and the thread cache is never touched — only
 * the usage meter learns about the spent registration.
 */
export function useParseCapture(today: string) {
  const queryClient = useQueryClient();
  return useMutation<
    ParseOutcome,
    Error,
    // `today` per call: a capture made offline is read on the day it was said.
    { text: string; source: CaptureSource; today?: string }
  >({
    mutationFn: async ({ text, source, today: capturedOn }) => {
      const result = await parseCaptureUseCase.execute(text, source, capturedOn ?? today);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: (outcome) => {
      queryClient.setQueryData(ASSISTANT_USAGE_KEY, outcome.usage);
    },
  });
}

/** Confirming moves real money — every money view repaints. */
export function useConfirmDraft(today: string) {
  const queryClient = useQueryClient();
  return useMutation<
    ConfirmedDraft,
    Error,
    { draftId: string; overrides?: DraftOverrides }
  >({
    mutationFn: async ({ draftId, overrides }) => {
      const result = await confirmDraftUseCase.execute(draftId, overrides ?? {}, today);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: ({ draft }) => {
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        replaceDraft(old, draft),
      );
      invalidateMoneyViews(queryClient);
    },
  });
}

export function useDiscardDraft() {
  const queryClient = useQueryClient();
  return useMutation<MovementDraft, Error, string>({
    mutationFn: async (draftId) => {
      const result = await discardDraftUseCase.execute(draftId);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: (draft) => {
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        replaceDraft(old, draft),
      );
    },
  });
}

/**
 * Confirming a debt moves real money too — the loan leaves the account as a
 * transfer, so the balance, the movements list and Home's figures all change.
 * What does NOT change is the month's expenses: lending is not spending.
 */
export function useConfirmDebtDraft(today: string) {
  const queryClient = useQueryClient();
  return useMutation<
    ConfirmedDebtDraft,
    Error,
    { draftId: string; overrides?: DebtDraftOverrides }
  >({
    mutationFn: async ({ draftId, overrides }) => {
      const result = await confirmDebtDraftUseCase.execute(
        draftId,
        overrides ?? {},
        today,
      );
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: ({ draft }) => {
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        replaceDebtDraft(old, draft),
      );
      invalidateMoneyViews(queryClient);
    },
  });
}

export function useDiscardDebtDraft() {
  const queryClient = useQueryClient();
  return useMutation<DebtDraft, Error, string>({
    mutationFn: async (draftId) => {
      const result = await discardDebtDraftUseCase.execute(draftId);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: (draft) => {
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        replaceDebtDraft(old, draft),
      );
    },
  });
}

/**
 * An action can touch anything the app has — a category, a payment, a credit,
 * the reminder settings — and the card does not know which screens show it. So
 * every view repaints, the same deliberately blunt rule as `invalidateMoneyViews`:
 * a spare refetch costs nothing next to a screen that still shows the old thing.
 */
export function useConfirmActionDraft(today: string) {
  const queryClient = useQueryClient();
  return useMutation<
    ActionDraft,
    Error,
    { draftId: string; overrides?: ActionDraftOverrides }
  >({
    mutationFn: async ({ draftId, overrides }) => {
      const result = await confirmActionDraftUseCase.execute(
        draftId,
        overrides ?? {},
        today,
      );
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: (draft) => {
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        replaceActionDraft(old, draft),
      );
      invalidateMoneyViews(queryClient);
      void queryClient.invalidateQueries({ queryKey: LOANS_KEY });
      void queryClient.invalidateQueries({ queryKey: REMINDER_SETTINGS_KEY });
    },
  });
}

export function useDiscardActionDraft() {
  const queryClient = useQueryClient();
  return useMutation<ActionDraft, Error, string>({
    mutationFn: async (draftId) => {
      const result = await discardActionDraftUseCase.execute(draftId);
      if (!result.ok) {
        throw result.error;
      }
      return result.value;
    },
    onSuccess: (draft) => {
      queryClient.setQueryData<ChatHistory>(CHAT_HISTORY_KEY, (old) =>
        replaceActionDraft(old, draft),
      );
    },
  });
}
