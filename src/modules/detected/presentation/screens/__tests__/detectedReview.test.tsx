/**
 * The review, end to end on the phone's side: what waits becomes a list of the
 * clear ones and a card for each doubtful one, and only what the person
 * accepted is saved — once, with the bank's own figures.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { useDetectedStore, type WaitingPayment } from '../../stores/useDetectedStore';
import { DetectedReviewScreen } from '../DetectedReviewScreen';

const mockCreate = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), canGoBack: () => true, replace: jest.fn() },
}));
jest.mock('@/core/di/container', () => ({
  noticesSource: {
    supported: true,
    hasAccess: () => true,
    openAccessSettings: jest.fn(),
    pending: () => [],
    acknowledge: jest.fn(),
  },
}));
jest.mock('@/modules/auth/presentation', () => {
  const state = { session: { userId: 'u1' } };
  const useAuthStore = (selector: (s: typeof state) => unknown) => selector(state);
  useAuthStore.getState = () => state;
  return { useAuthStore };
});
jest.mock('@/modules/accounts/presentation/hooks/useAccounts', () => ({
  useAccounts: () => ({
    data: {
      accounts: [
        { id: 'bc', name: 'Bancolombia', kind: 'debit' },
        { id: 'nq', name: 'Nequi', kind: 'debit' },
      ],
      creditCards: [],
    },
  }),
}));
jest.mock('@/modules/movements/presentation/hooks/useMovements', () => ({
  useMovements: () => ({
    data: [
      {
        id: 'm1',
        type: 'expense',
        description: 'Rappi',
        amount: 20000,
        source: { type: 'account', id: 'bc' },
        categoryId: 'delivery',
        occurredOn: '2026-12-01',
        countsIn: null,
      },
      {
        id: 'm2',
        type: 'expense',
        description: 'Uber',
        amount: 9000,
        source: { type: 'account', id: 'bc' },
        categoryId: 'transport',
        occurredOn: '2026-12-02',
        countsIn: null,
      },
    ],
  }),
}));
jest.mock('@/modules/loans/presentation/hooks/useInstallment', () => ({
  useInstallment: () => () => null,
}));
jest.mock('@/modules/categories/presentation/hooks/useCategories', () => ({
  useCategories: () => ({
    data: [
      { id: 'delivery', name: 'Domicilios', icon: 'tag', flow: 'expense' },
      { id: 'transport', name: 'Transporte', icon: 'tag', flow: 'expense' },
    ],
  }),
}));
jest.mock('@/modules/movements/presentation/hooks/useCreateMovement', () => ({
  useCreateMovement: () => ({ mutateAsync: mockCreate }),
}));
jest.mock('@/modules/categories/presentation/components/CategoryPicker', () => ({
  CategoryPicker: () => null,
}));

const waiting = (over: Partial<WaitingPayment>): WaitingPayment => ({
  id: 'n',
  userId: 'u1',
  bank: 'bancolombia',
  sender: null,
  confidence: 'known',
  kind: 'purchase',
  amount: 38900,
  counterpart: 'Rappi',
  productHint: '1234',
  cardHint: null,
  occurredOn: '2026-12-15',
  postedAt: new Date(2026, 11, 15, 13, 12).getTime(),
  ...over,
});

const open = (payments: WaitingPayment[]) => {
  useDetectedStore.setState({
    waiting: payments,
    seen: [],
    lastReview: null,
    hydrated: true,
  });
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <DetectedReviewScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
};

beforeAll(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
});

beforeEach(() => {
  mockCreate.mockReset();
  mockBack.mockReset();
  let next = 0;
  mockCreate.mockImplementation(async () => ({ id: `saved-${(next += 1)}` }));
});

describe('DetectedReviewScreen', () => {
  it('saves the clear ones that stay ticked and drops the rest', async () => {
    open([
      waiting({ id: 'a' }),
      waiting({ id: 'b', counterpart: 'Uber', amount: 17200, postedAt: 5 }),
    ]);
    expect(screen.getByText('2 están claros.')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Uber'));
    expect(screen.getByText('No se anota')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText('Anotar 1'));
    });

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls[0][0].movement).toEqual({
      type: 'expense',
      description: 'Rappi',
      amount: 38900,
      source: { type: 'account', id: 'bc' },
      destination: null,
      categoryId: 'delivery',
      occurredOn: '2026-12-15',
      capturedVia: 'text',
    });
    expect(useDetectedStore.getState().waiting).toEqual([]);
    expect(useDetectedStore.getState().lastReview).toMatchObject({
      movementIds: ['saved-1'],
      reviewed: 2,
    });
  });

  it('asks about a shop it has never seen and will not save it without a category', () => {
    open([waiting({ id: 'c', counterpart: 'Tienda Nueva' })]);
    expect(screen.getByDisplayValue('Tienda Nueva')).toBeTruthy();
    expect(screen.getByText('Elige categoría')).toBeTruthy();
    fireEvent.press(screen.getByText('Anotar gasto'));
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('keeps the payment waiting when saving fails', async () => {
    mockCreate.mockRejectedValueOnce(new Error('offline'));
    open([waiting({ id: 'a' })]);
    await act(async () => {
      fireEvent.press(screen.getByText('Anotar 1'));
    });
    await waitFor(() => expect(screen.getByText(/No se pudo anotar/)).toBeTruthy());
    expect(useDetectedStore.getState().waiting).toHaveLength(1);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('offers a transfer between own accounts as a transfer, never as spending', async () => {
    open([
      waiting({ id: 't', kind: 'transfer_out', counterpart: 'Nequi', amount: 200000 }),
    ]);
    expect(screen.getByText('Parece plata que moviste entre tus cuentas.')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByText('Sí, es un traslado'));
    });
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate.mock.calls[0][0].movement).toMatchObject({
      type: 'transfer',
      amount: 200000,
      source: { type: 'account', id: 'bc' },
      destination: { type: 'account', id: 'nq' },
      categoryId: null,
    });
  });
});
