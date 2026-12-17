/**
 * The offer after a subscription is created: once per phone, only while the
 * system has not been asked, and a yes turns reminders on for the account.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { i18n } from '@/shared/infrastructure/i18n';

import type { PushPermission, ReminderSettings } from '../../domain';
import { useReminderAsk } from '../hooks/useReminderAsk';
import { REMINDER_SETTINGS_KEY } from '../hooks/useReminderSettings';
import { useReminderAskStore } from '../stores/useReminderAskStore';

const mockPhone: {
  platform: 'android' | null;
  permission: PushPermission;
  answer: PushPermission;
} = { platform: 'android', permission: 'undetermined', answer: 'granted' };
const mockRequest = jest.fn();
const mockRegister = jest.fn();
const mockSave = jest.fn();

jest.mock('@/core/di/container', () => ({
  pushGateway: {
    get platform() {
      return mockPhone.platform;
    },
    getPermission: async () => mockPhone.permission,
    requestPermission: async () => {
      mockRequest();
      return mockPhone.answer;
    },
  },
  deviceRegistrar: {
    register: async (channel: string) => {
      mockRegister(channel);
      return true;
    },
  },
  notificationsRepository: {
    getSettings: async (): Promise<ReminderSettings> => ({
      enabled: false,
      hour: 7,
      defaultRemind: 'three_days',
    }),
    saveSettings: async (settings: ReminderSettings) => {
      mockSave(settings);
      return settings;
    },
  },
}));

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const ask = () => renderHook(() => useReminderAsk<string>(), { wrapper });

beforeAll(async () => {
  await i18n.changeLanguage('es');
});

beforeEach(() => {
  jest.clearAllMocks();
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useReminderAskStore.setState({ asked: false });
  mockPhone.platform = 'android';
  mockPhone.permission = 'undetermined';
  mockPhone.answer = 'granted';
});

describe('useReminderAsk', () => {
  it('offers when the phone has never been asked', async () => {
    const { result } = ask();

    await act(() => result.current.offer('Netflix'));

    expect(result.current.subject).toBe('Netflix');
    expect(useReminderAskStore.getState().asked).toBe(true);
  });

  it('offers only once', async () => {
    const { result } = ask();
    await act(() => result.current.offer('Netflix'));
    act(() => result.current.dismiss());

    await act(() => result.current.offer('Gimnasio'));

    expect(result.current.subject).toBeNull();
  });

  it('does not offer when the phone already said no', async () => {
    mockPhone.permission = 'denied';
    const { result } = ask();

    await act(() => result.current.offer('Netflix'));

    expect(result.current.subject).toBeNull();
    // Not spent: the offer was never seen.
    expect(useReminderAskStore.getState().asked).toBe(false);
  });

  it('offers where the phone grants it without asking and reminders are off', async () => {
    mockPhone.permission = 'granted';
    const { result } = ask();

    await act(() => result.current.offer('Netflix'));

    expect(result.current.subject).toBe('Netflix');
  });

  it('does not offer where there is nothing to register', async () => {
    mockPhone.platform = null;
    const { result } = ask();

    await act(() => result.current.offer('Netflix'));

    expect(result.current.subject).toBeNull();
  });

  it('a yes asks the phone, registers it and turns reminders on, keeping the rest', async () => {
    const { result } = ask();
    await act(() => result.current.offer('Netflix'));

    await act(() => result.current.accept());

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockRegister).toHaveBeenCalledWith('Pagos');
    expect(mockSave).toHaveBeenCalledWith({
      enabled: true,
      hour: 7,
      defaultRemind: 'three_days',
    });
    expect(queryClient.getQueryData<ReminderSettings>(REMINDER_SETTINGS_KEY)).toEqual({
      enabled: true,
      hour: 7,
      defaultRemind: 'three_days',
    });
    expect(result.current.subject).toBeNull();
  });

  it('a yes the phone then refuses saves nothing', async () => {
    mockPhone.answer = 'denied';
    const { result } = ask();
    await act(() => result.current.offer('Netflix'));

    await act(() => result.current.accept());

    expect(mockRegister).not.toHaveBeenCalled();
    expect(mockSave).not.toHaveBeenCalled();
    expect(result.current.subject).toBeNull();
  });

  it('«Ahora no» never reaches the system question', async () => {
    const { result } = ask();
    await act(() => result.current.offer('Netflix'));

    act(() => result.current.dismiss());

    expect(mockRequest).not.toHaveBeenCalled();
    expect(result.current.subject).toBeNull();
  });
});
