/**
 * «Avisos de pagos»: the switch saves the account's setting (asking the phone
 * first), and each payment's reminder is saved on that payment.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Loan } from '@/modules/loans/domain';
import type { Subscription, SubscriptionPatch } from '@/modules/subscriptions/domain';
import { i18n } from '@/shared/infrastructure/i18n';
import { ThemeProvider } from '@/shared/presentation/theme/ThemeProvider';

import type { PushPermission, ReminderSettings } from '../../domain';
import { PaymentRemindersScreen } from '../screens/PaymentRemindersScreen';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));

const subscription = (over: Partial<Subscription> = {}): Subscription => ({
  id: 's1',
  name: 'Netflix',
  amount: 16_900,
  currency: 'COP',
  frequency: 'monthly',
  firstChargeOn: '2026-11-15',
  nextChargeOn: '2027-01-15',
  source: { type: 'account', id: 'a1' },
  categoryId: 'subs',
  icon: 'tv',
  color: 'purple',
  active: true,
  remind: 'day_before',
  ...over,
});

const loan: Loan = {
  id: 'l1',
  name: 'Crédito de vivienda',
  bank: 'BBVA',
  kind: 'fixed',
  rateEA: 0.112,
  inflationEA: 0,
  balance: 142_350_000,
  asOf: '2026-12-16',
  payment: 1_800_000,
  insurance: 86_000,
  payDay: 5,
  extraMonthly: 0,
  adjustedOn: null,
  prepayments: [],
  remind: 'week_before',
};

const mockServer: {
  settings: ReminderSettings;
  subscriptions: Subscription[];
  loans: Loan[];
} = {
  settings: { enabled: false, hour: 8, defaultRemind: 'day_before' },
  subscriptions: [],
  loans: [],
};
const mockPhone: { permission: PushPermission; answer: PushPermission } = {
  permission: 'undetermined',
  answer: 'granted',
};
const mockSaveSettings = jest.fn();
const mockRequest = jest.fn();
const mockRegister = jest.fn();
const mockUpdateSubscription = jest.fn();
const mockSaveLoan = jest.fn();

jest.mock('@/core/di/container', () => ({
  notificationsRepository: {
    getSettings: async () => mockServer.settings,
    saveSettings: async (settings: ReminderSettings) => {
      mockSaveSettings(settings);
      mockServer.settings = settings;
      return settings;
    },
  },
  pushGateway: {
    platform: 'android',
    getPermission: async () => mockPhone.permission,
    requestPermission: async () => {
      mockRequest();
      mockPhone.permission = mockPhone.answer;
      return mockPhone.answer;
    },
  },
  deviceRegistrar: {
    register: async (channel: string) => {
      mockRegister(channel);
      return true;
    },
  },
  container: {
    getSubscriptionsUseCase: {
      execute: async () => ({
        currency: 'COP',
        subscriptions: mockServer.subscriptions,
        monthly: 0,
        yearly: 0,
        count: mockServer.subscriptions.length,
      }),
    },
  },
  updateSubscriptionUseCase: {
    execute: async (id: string, patch: SubscriptionPatch) => {
      mockUpdateSubscription(id, patch);
      const current = mockServer.subscriptions.find((one) => one.id === id);
      const next = { ...(current as Subscription), ...patch } as Subscription;
      mockServer.subscriptions = mockServer.subscriptions.map((one) =>
        one.id === id ? next : one,
      );
      return { ok: true, value: next };
    },
  },
  loansRepository: {
    list: async () => mockServer.loans,
    save: async (next: Loan) => {
      mockSaveLoan(next);
      mockServer.loans = mockServer.loans.map((one) => (one.id === next.id ? next : one));
      return next;
    },
  },
}));

function show() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <PaymentRemindersScreen />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

const theSwitch = () => screen.getByRole('switch');
/** The switch is usable once the phone has said where its permission stands. */
const ready = () => waitFor(() => expect(theSwitch().props.disabled).toBeFalsy());

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

beforeEach(() => {
  jest.clearAllMocks();
  mockServer.settings = { enabled: false, hour: 8, defaultRemind: 'day_before' };
  mockServer.subscriptions = [subscription()];
  mockServer.loans = [loan];
  mockPhone.permission = 'undetermined';
  mockPhone.answer = 'granted';
});

describe('PaymentRemindersScreen', () => {
  it('shows the three settings and one row per payment', async () => {
    show();

    expect(await screen.findByText('Avisos de pagos')).toBeTruthy();
    expect(screen.getByText('Para que ningún pago te tome por sorpresa.')).toBeTruthy();
    expect(screen.getByText('8:00 a. m.')).toBeTruthy();
    expect(await screen.findByText('Netflix')).toBeTruthy();
    expect(screen.getByText('El 15 de cada mes')).toBeTruthy();
    expect(await screen.findByText('Crédito de vivienda')).toBeTruthy();
    expect(screen.getByText('El 5 de cada mes')).toBeTruthy();
    expect(screen.getByText('Una semana antes')).toBeTruthy();
  });

  it('turning it on asks the phone, registers it and saves the setting', async () => {
    show();
    await screen.findByText('Avisos de pagos');
    await ready();

    fireEvent(theSwitch(), 'valueChange', true);

    await waitFor(() =>
      expect(mockSaveSettings).toHaveBeenCalledWith({
        enabled: true,
        hour: 8,
        defaultRemind: 'day_before',
      }),
    );
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockRegister).toHaveBeenCalledWith('Pagos');
    await waitFor(() => expect(theSwitch().props.value).toBe(true));
  });

  it('turning it off saves the setting without asking anything', async () => {
    mockServer.settings = { enabled: true, hour: 8, defaultRemind: 'day_before' };
    mockPhone.permission = 'granted';
    show();
    await screen.findByText('Avisos de pagos');
    await waitFor(() => expect(theSwitch().props.value).toBe(true));

    fireEvent(theSwitch(), 'valueChange', false);

    await waitFor(() =>
      expect(mockSaveSettings).toHaveBeenCalledWith({
        enabled: false,
        hour: 8,
        defaultRemind: 'day_before',
      }),
    );
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('a phone that refuses is sent to its settings, and nothing is saved', async () => {
    mockPhone.permission = 'denied';
    show();

    expect(await screen.findByText('Abrir ajustes')).toBeTruthy();
    await ready();
    fireEvent(theSwitch(), 'valueChange', true);

    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockSaveSettings).not.toHaveBeenCalled();
    expect(theSwitch().props.value).toBe(false);
  });

  it('changing the hour saves it', async () => {
    show();
    fireEvent.press(await screen.findByRole('button', { name: /^Hora/ }));

    fireEvent.press(screen.getByRole('radio', { name: '7:00 a. m.' }));

    await waitFor(() =>
      expect(mockSaveSettings).toHaveBeenCalledWith({
        enabled: false,
        hour: 7,
        defaultRemind: 'day_before',
      }),
    );
  });

  it('the default for new payments cannot be silence', async () => {
    show();
    fireEvent.press(await screen.findByRole('button', { name: /^Pagos nuevos/ }));

    expect(screen.queryByRole('radio', { name: 'No avisarme de este' })).toBeNull();
    fireEvent.press(screen.getByRole('radio', { name: 'Tres días antes' }));

    await waitFor(() =>
      expect(mockSaveSettings).toHaveBeenCalledWith({
        enabled: false,
        hour: 8,
        defaultRemind: 'three_days',
      }),
    );
  });

  it("changing a subscription's reminder updates that subscription", async () => {
    show();
    fireEvent.press(await screen.findByRole('button', { name: /^Netflix/ }));

    fireEvent.press(screen.getByRole('radio', { name: 'No avisarme de este' }));

    await waitFor(() =>
      expect(mockUpdateSubscription).toHaveBeenCalledWith('s1', { remind: 'none' }),
    );
    expect(await screen.findByText('No avisar')).toBeTruthy();
  });

  it("changing a loan's reminder saves the loan with it", async () => {
    show();
    fireEvent.press(await screen.findByRole('button', { name: /^Crédito de vivienda/ }));

    fireEvent.press(screen.getByRole('radio', { name: 'El mismo día' }));

    await waitFor(() =>
      expect(mockSaveLoan).toHaveBeenCalledWith({ ...loan, remind: 'same_day' }),
    );
  });

  it('leaves paused subscriptions out, and says so quietly when there is nothing', async () => {
    mockServer.subscriptions = [subscription({ active: false })];
    mockServer.loans = [];
    show();

    expect(await screen.findByText('Aún no tienes pagos que se repitan.')).toBeTruthy();
    expect(screen.queryByText('Netflix')).toBeNull();
  });
});
