/**
 * A loan from the statement to the plan: created with six figures, shown with
 * its end date, simulated, paid ahead and matched to the bank. Every change goes
 * to the server, kept here in memory.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { i18n } from '@/shared/infrastructure/i18n';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import { annuity, monthlyRate, type Loan, type LoanDraft } from '../../../domain';
import { LOANS_KEY, today } from '../../hooks/useLoans';
import { useLoansStore } from '../../stores/useLoansStore';
import { LoanCreateScreen } from '../LoanCreateScreen';
import { LoanPlanScreen } from '../LoanPlanScreen';
import { LoanScreen } from '../LoanScreen';
import { LoanSimulateScreen } from '../LoanSimulateScreen';

const mockBack = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  Redirect: () => null,
  router: {
    back: () => mockBack(),
    replace: (to: string) => mockReplace(to),
    push: jest.fn(),
    dismissAll: jest.fn(),
  },
}));

const mockServer: { loans: Loan[]; fail: boolean } = { loans: [], fail: false };
jest.mock('@/core/di/container', () => ({
  loansRepository: {
    list: async () => mockServer.loans,
    create: async (draft: LoanDraft) => {
      if (mockServer.fail) throw new Error('offline');
      const loan = { ...draft, id: 'l1' };
      mockServer.loans = [...mockServer.loans, loan];
      return loan;
    },
    save: async (loan: Loan) => {
      if (mockServer.fail) throw new Error('offline');
      mockServer.loans = mockServer.loans.map((one) => (one.id === loan.id ? loan : one));
      return loan;
    },
    remove: async (id: string) => {
      mockServer.loans = mockServer.loans.filter((one) => one.id !== id);
    },
  },
}));

const mockPickDay: { current: ((day: string) => void) | null } = { current: null };
jest.mock('@/shared/presentation/components/DatePickerSheet', () => ({
  DatePickerSheet: ({ onSelect }: { onSelect: (day: string) => void }) => {
    mockPickDay.current = onSelect;
    return null;
  },
}));

let queryClient: QueryClient;

const show = (ui: ReactElement) =>
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>{ui}</ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );

const seed = () => {
  const loan: Loan = {
    id: 'l1',
    name: 'Crédito de vivienda',
    bank: 'BBVA',
    kind: 'fixed',
    rateEA: 0.112,
    inflationEA: 0,
    balance: 142_350_000,
    asOf: today(),
    payment: annuity(142_350_000, monthlyRate(0.112), 168),
    insurance: 86_000,
    payDay: 5,
    extraMonthly: 0,
    adjustedOn: null,
    prepayments: [],
    remind: 'day_before',
  };
  mockServer.loans = [loan];
  queryClient.setQueryData(LOANS_KEY, [loan]);
};
const stored = () => mockServer.loans[0];

beforeEach(async () => {
  await i18n.changeLanguage('es');
  useCurrencyStore.setState({ currency: 'COP' });
  mockServer.loans = [];
  mockServer.fail = false;
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  useLoansStore.setState({ flash: null });
  jest.clearAllMocks();
});

describe('creating a loan', () => {
  // The date sheet is a calendar: the test takes the day it would hand back.
  const fill = () => {
    fireEvent.changeText(screen.getByTestId('loan-amount'), '160.000.000');
    fireEvent.changeText(screen.getByTestId('loan-rate'), '11,2');
    fireEvent.changeText(screen.getByTestId('loan-years'), '20');
    fireEvent.press(screen.getByTestId('loan-disbursed'));
    act(() => mockPickDay.current?.(`${Number(today().slice(0, 4)) - 6}-12-05`));
  };

  it('asks four things, shows the payment and saves it on the server', async () => {
    show(<LoanCreateScreen />);
    expect(screen.queryByTestId('loan-preview')).toBeNull();
    fill();
    expect(screen.getByTestId('loan-preview')).toHaveTextContent(
      /Tu cuota sale en \$1\.614\.977, sin seguros, y terminas en diciembre de \d{4}\./,
    );
    fireEvent.press(screen.getByText('Ver mi plan'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/loans/l1'));
    expect(stored()).toMatchObject({
      balance: 160_000_000,
      payDay: 5,
      insurance: 0,
      bank: '',
    });
  });

  it('does not save until everything is there', () => {
    show(<LoanCreateScreen />);
    fireEvent.changeText(screen.getByTestId('loan-amount'), '160.000.000');
    fireEvent.press(screen.getByText('Ver mi plan'));
    expect(stored()).toBeUndefined();
  });

  it('says so when the server cannot be reached, and stays on the form', async () => {
    mockServer.fail = true;
    show(<LoanCreateScreen />);
    fill();
    fireEvent.press(screen.getByText('Ver mi plan'));
    await waitFor(() =>
      expect(useLoansStore.getState().flash).toMatch(/No se pudo guardar/),
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('the loan', () => {
  it('says when it ends and what the next payment is made of', () => {
    seed();
    show(<LoanScreen id="l1" />);
    expect(screen.getByTestId('loan-ends')).toHaveTextContent(
      /^Terminas en .+ de \d{4}\.$/,
    );
    expect(screen.getByTestId('loan-balance-now')).toHaveTextContent('$142.350.000');
    expect(screen.getByText('Baja tu deuda')).toBeTruthy();
    expect(screen.getByText('$86.000')).toBeTruthy();
    expect(screen.getByTestId('loan-nudge')).toHaveTextContent(
      /más al mes terminas .+ antes/,
    );
  });

  it('shows nothing for a loan the account does not have', async () => {
    show(<LoanScreen id="someone-elses" />);
    await waitFor(() => expect(queryClient.getQueryData(LOANS_KEY)).toEqual([]));
    expect(screen.queryByTestId('loan-ends')).toBeNull();
  });

  it('takes the bank’s balance and stores it', async () => {
    seed();
    show(<LoanScreen id="l1" />);
    fireEvent.press(screen.getByTestId('loan-header-action'));
    expect(screen.getByText('¿Cuánto dice tu banco que debes?')).toBeTruthy();
    fireEvent.press(screen.getByText('Ajustar'));
    await waitFor(() => expect(stored()?.adjustedOn).toBe(today()));
  });
});

describe('simulating', () => {
  it('compares finishing sooner with paying less, and records the payment', async () => {
    seed();
    show(<LoanSimulateScreen id="l1" amount={5_000_000} />);
    expect(screen.getByTestId('simulate-term')).toHaveTextContent(/1 año antes/);
    expect(screen.getByTestId('simulate-term')).toHaveTextContent(/ahorras \$16,0 M/);
    expect(screen.getByTestId('simulate-payment')).toHaveTextContent(/ahorras \$4,6 M/);
    fireEvent.press(screen.getByText('Ya hice este abono'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(stored()?.balance).toBe(137_350_000);
    expect(stored()?.prepayments).toHaveLength(1);
    expect(useLoansStore.getState().flash).toMatch(
      /Abono de \$5\.000\.000 · terminas 1 año antes/,
    );
  });

  it('adds a little more every month', async () => {
    seed();
    show(<LoanSimulateScreen id="l1" initial="monthly" />);
    expect(screen.getByTestId('simulate-result')).toHaveTextContent(/^Terminas en /);
    fireEvent.press(screen.getByText('Sumarlo a mi cuota'));
    await waitFor(() => expect(stored()?.extraMonthly).toBe(150_000));
  });

  it('keeps the loan as it was when saving fails', async () => {
    seed();
    mockServer.fail = true;
    show(<LoanSimulateScreen id="l1" amount={5_000_000} />);
    fireEvent.press(screen.getByText('Ya hice este abono'));
    await waitFor(() =>
      expect(useLoansStore.getState().flash).toMatch(/No se pudo guardar/),
    );
    expect(stored()?.balance).toBe(142_350_000);
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('the plan', () => {
  it('says what the interest adds up to and lists the years', () => {
    seed();
    show(<LoanPlanScreen id="l1" />);
    expect(screen.getByTestId('loan-plan-interest')).toHaveTextContent(
      /\$132\.28\d\.\d{3} en intereses/,
    );
    expect(screen.getAllByText(/^Baja \$/).length).toBeGreaterThan(10);
  });
});
