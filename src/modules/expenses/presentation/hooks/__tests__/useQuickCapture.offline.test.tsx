/**
 * The capture without signal, at the conductor: the words are kept instead of sent,
 * the card says so, and when the signal is back the outbox goes out through the
 * same saving path — a draft the server already settled is not a failure.
 */

import { act, renderHook, waitFor } from '@testing-library/react-native';

import { DraftNotPendingError } from '@/modules/assistant/domain';
import type { ParseOutcome } from '@/modules/assistant/domain/types/Assistant';
import { useAuthStore } from '@/modules/auth/presentation/stores/useAuthStore';
import { i18n } from '@/shared/infrastructure/i18n';
import {
  reportReachable,
  reportUnreachable,
} from '@/shared/infrastructure/network/connectivity';

import { useExpenseSheetStore } from '../../stores/useExpenseSheetStore';
import { useOutboxStore } from '../../stores/useOutboxStore';
import { useQuickCapture } from '../useQuickCapture';

const mockParse = jest.fn();
const mockConfirm = jest.fn();

jest.mock('@/modules/assistant/presentation/hooks/useAssistantMutations', () => ({
  useParseCapture: () => ({ mutateAsync: mockParse }),
  useConfirmDraft: () => ({ mutateAsync: mockConfirm, mutate: jest.fn() }),
  useConfirmDebtDraft: () => ({ mutateAsync: jest.fn(), mutate: jest.fn() }),
  useDiscardDraft: () => ({ mutate: jest.fn() }),
  useDiscardDebtDraft: () => ({ mutate: jest.fn() }),
}));
jest.mock('@/modules/deudas/presentation/hooks/useDebtMutations', () => ({
  useDeleteDebt: () => ({ mutate: jest.fn() }),
  useRemoveDebtPayment: () => ({ mutate: jest.fn() }),
}));
jest.mock('@/modules/movements/presentation/hooks/useMovementMutations', () => ({
  useDeleteMovement: () => ({ mutate: jest.fn() }),
  useUpdateMovement: () => ({ mutate: jest.fn(), mutateAsync: jest.fn() }),
}));
jest.mock('@/modules/movements/presentation/hooks/useCreateMovement', () => ({
  useCreateMovement: () => ({ mutateAsync: jest.fn() }),
}));
jest.mock('@/modules/movements/presentation/hooks/useMovementCatalogs', () => ({
  useMovementCatalogs: () => ({ sourceById: {}, categoryById: {} }),
}));
jest.mock('@/modules/accounts/presentation/hooks/useAccounts', () => ({
  useAccounts: () => ({
    data: { currency: 'COP', accounts: [{ id: 'acc-1', pockets: [] }], creditCards: [] },
  }),
}));
jest.mock('../useCaptureMemory', () => {
  const { buildCaptureMemory } = jest.requireActual('../../utils/captureMemory');
  return { useCaptureMemory: () => buildCaptureMemory([]) };
});
jest.mock('@/shared/presentation/voice/useSpeechRecognition', () => ({
  useSpeechRecognition: () => ({
    status: 'idle',
    permission: 'granted',
    transcript: '',
    level: 0,
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  }),
}));

const outcome = {
  drafts: [
    {
      id: 'd-1',
      type: 'expense',
      description: 'Almuerzo',
      amount: 15_000,
      currency: 'COP',
      sourceType: 'account',
      sourceId: 'acc-1',
      destinationType: null,
      destinationId: null,
      categoryId: null,
      occurredOn: '2026-12-12',
      status: 'pending',
      movementId: null,
    },
  ],
  debtDrafts: [],
  clarification: null,
  notice: null,
} as unknown as ParseOutcome;

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

beforeEach(() => {
  mockParse.mockReset();
  mockConfirm.mockReset();
  reportReachable();
  useAuthStore.setState({ session: { userId: 'ana' } as never });
  useOutboxStore.setState({ entries: [], hydrated: true, sending: false });
  useExpenseSheetStore.setState({ open: false, result: null, items: [] });
});

describe('capturing without signal', () => {
  it('keeps a typed phrase instead of sending it, and the card says so', () => {
    reportUnreachable();
    const { result } = renderHook(() => useQuickCapture());

    act(() => result.current.submitTyped('background', 'almuerzo 15 mil'));

    expect(mockParse).not.toHaveBeenCalled();
    expect(useOutboxStore.getState().entries).toMatchObject([
      { kind: 'phrase', userId: 'ana', text: 'almuerzo 15 mil', source: 'text' },
    ]);
    expect(useExpenseSheetStore.getState().result).toMatchObject({
      phase: 'queued',
      detail: '«almuerzo 15 mil»',
    });
  });

  it('keeps the words of the review too, and says so on the screen', () => {
    reportUnreachable();
    const { result } = renderHook(() => useQuickCapture());

    act(() => result.current.submitTyped('review', 'y un café de 3 mil'));

    expect(mockParse).not.toHaveBeenCalled();
    expect(useOutboxStore.getState().entries).toHaveLength(1);
    expect(result.current.inlineError).toBe(
      'Sin conexión. Lo anoto apenas vuelva la señal.',
    );
  });

  it('saves the outbox when the signal is back, and a settled draft is no failure', async () => {
    reportUnreachable();
    useOutboxStore.setState({
      entries: [
        {
          id: 'o-1',
          userId: 'ana',
          kind: 'phrase',
          text: 'almuerzo 15 mil',
          source: 'text',
          capturedOn: '2026-12-12',
          capturedAt: new Date().toISOString(),
          parsed: outcome,
          attempts: 0,
          blocked: null,
        },
      ],
    });
    mockConfirm.mockRejectedValue(new DraftNotPendingError());
    renderHook(() => useQuickCapture());

    act(() => reportReachable());

    await waitFor(() => expect(useOutboxStore.getState().entries).toEqual([]));
    expect(mockParse).not.toHaveBeenCalled();
    expect(useExpenseSheetStore.getState().result).toBeNull();
  });
});
