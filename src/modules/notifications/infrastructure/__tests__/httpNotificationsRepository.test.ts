/**
 * The reminder endpoints, as the server expects them: snake_case on the wire,
 * the app's own names inside.
 */
import type { AxiosInstance } from 'axios';

import { HttpNotificationsRepository } from '../HttpNotificationsRepository';

const http = { get: jest.fn(), put: jest.fn(), delete: jest.fn() };
const repository = new HttpNotificationsRepository(http as unknown as AxiosInstance);

beforeEach(() => jest.clearAllMocks());

describe('HttpNotificationsRepository', () => {
  it('registers the phone with its token, platform and offset', async () => {
    http.put.mockResolvedValue({ status: 204 });

    await repository.registerDevice({
      token: 'fcm-1',
      platform: 'android',
      utcOffsetMinutes: -300,
    });

    expect(http.put).toHaveBeenCalledWith('/notifications/devices', {
      token: 'fcm-1',
      platform: 'android',
      utc_offset_minutes: -300,
    });
  });

  it('unregisters by token, escaped for the path', async () => {
    http.delete.mockResolvedValue({ status: 204 });

    await repository.unregisterDevice('abc:123/x');

    expect(http.delete).toHaveBeenCalledWith('/notifications/devices/abc%3A123%2Fx');
  });

  it('reads the settings', async () => {
    http.get.mockResolvedValue({
      data: { enabled: false, hour: 8, default_remind: 'day_before' },
    });

    await expect(repository.getSettings()).resolves.toEqual({
      enabled: false,
      hour: 8,
      defaultRemind: 'day_before',
    });
    expect(http.get).toHaveBeenCalledWith('/notifications/settings');
  });

  it('saves the settings and answers with what the server stored', async () => {
    http.put.mockResolvedValue({
      data: { enabled: true, hour: 7, default_remind: 'three_days' },
    });

    const saved = await repository.saveSettings({
      enabled: true,
      hour: 7,
      defaultRemind: 'three_days',
    });

    expect(http.put).toHaveBeenCalledWith('/notifications/settings', {
      enabled: true,
      hour: 7,
      default_remind: 'three_days',
    });
    expect(saved).toEqual({ enabled: true, hour: 7, defaultRemind: 'three_days' });
  });

  it('reads a default it does not know as a day before', async () => {
    http.get.mockResolvedValue({
      data: { enabled: true, hour: 8, default_remind: 'a_month_before' },
    });

    expect((await repository.getSettings()).defaultRemind).toBe('day_before');
  });

  it('turns a failed call into a plain error', async () => {
    http.get.mockRejectedValue(new Error('offline'));

    await expect(repository.getSettings()).rejects.toThrow('offline');
  });
});
