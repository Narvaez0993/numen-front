/**
 * Registering this phone: only when it already allows notifications, with the
 * native token and the offset of the person's clock. Signing out takes it back.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { ExpoPushGateway } from '../../infrastructure/ExpoPushGateway';
import type { NotificationsRepository } from '../NotificationsRepository';
import { DeviceRegistrar } from '../DeviceRegistrar';

const repository: jest.Mocked<NotificationsRepository> = {
  registerDevice: jest.fn().mockResolvedValue(undefined),
  unregisterDevice: jest.fn().mockResolvedValue(undefined),
  getSettings: jest.fn(),
  saveSettings: jest.fn(),
};

const permissions = Notifications.getPermissionsAsync as jest.Mock;
const allow = () =>
  permissions.mockResolvedValue({ granted: true, canAskAgain: true, status: 'granted' });

/** A clock five hours behind UTC, as in Bogotá. */
const bogota = () => ({ getTimezoneOffset: () => 300 }) as Date;

const registrar = () =>
  new DeviceRegistrar(repository, new ExpoPushGateway(), () => bogota());

beforeEach(() => {
  jest.clearAllMocks();
  repository.registerDevice.mockResolvedValue(undefined);
  repository.unregisterDevice.mockResolvedValue(undefined);
  Platform.OS = 'android';
  permissions.mockResolvedValue({
    granted: false,
    canAskAgain: true,
    status: 'undetermined',
  });
});

describe('DeviceRegistrar', () => {
  it('sends the token, the platform and the offset east of UTC', async () => {
    allow();

    await expect(registrar().register('Pagos')).resolves.toBe(true);

    expect(repository.registerDevice).toHaveBeenCalledWith({
      token: 'test-token',
      platform: 'android',
      utcOffsetMinutes: -300,
    });
  });

  it('creates the payments channel before registering', async () => {
    allow();

    await registrar().register('Pagos');

    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith('payments', {
      name: 'Pagos',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  });

  it('does nothing, and never asks, while the phone has not allowed it', async () => {
    await expect(registrar().register('Pagos')).resolves.toBe(false);

    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.getDevicePushTokenAsync).not.toHaveBeenCalled();
    expect(repository.registerDevice).not.toHaveBeenCalled();
  });

  it('does not throw when the server is unreachable', async () => {
    allow();
    repository.registerDevice.mockRejectedValueOnce(new Error('offline'));

    await expect(registrar().register('Pagos')).resolves.toBe(false);
  });

  it('removes the registered token on sign out', async () => {
    allow();
    const one = registrar();
    await one.register('Pagos');

    await one.unregister();

    expect(repository.unregisterDevice).toHaveBeenCalledWith('test-token');
  });

  it('signs out quietly when the removal fails', async () => {
    allow();
    repository.unregisterDevice.mockRejectedValueOnce(new Error('offline'));

    await expect(registrar().unregister()).resolves.toBeUndefined();
  });

  it('has nothing to remove on a phone that never allowed notifications', async () => {
    await registrar().unregister();

    expect(repository.unregisterDevice).not.toHaveBeenCalled();
  });
});
