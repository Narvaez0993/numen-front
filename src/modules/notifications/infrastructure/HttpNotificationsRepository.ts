import axios, { type AxiosInstance } from 'axios';

import type { NotificationsRepository } from '../application';
import { toRemindWhen, type PushDevice, type ReminderSettings } from '../domain';

type SettingsBody = {
  enabled: boolean;
  hour: number;
  default_remind: string;
};

const toSettings = (data: SettingsBody): ReminderSettings => ({
  enabled: data.enabled,
  hour: data.hour,
  // The default can never be "none": a new payment is born with a reminder.
  defaultRemind: toRemindWhen(
    data.default_remind === 'none' ? undefined : data.default_remind,
  ),
});

function asError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    return new Error(data?.message ?? error.message);
  }
  return error instanceof Error ? error : new Error('Network error');
}

export class HttpNotificationsRepository implements NotificationsRepository {
  constructor(private readonly http: AxiosInstance) {}

  async registerDevice(device: PushDevice): Promise<void> {
    try {
      await this.http.put('/notifications/devices', {
        token: device.token,
        platform: device.platform,
        utc_offset_minutes: device.utcOffsetMinutes,
      });
    } catch (error) {
      throw asError(error);
    }
  }

  async unregisterDevice(token: string): Promise<void> {
    try {
      await this.http.delete(`/notifications/devices/${encodeURIComponent(token)}`);
    } catch (error) {
      throw asError(error);
    }
  }

  async getSettings(): Promise<ReminderSettings> {
    try {
      const { data } = await this.http.get<SettingsBody>('/notifications/settings');
      return toSettings(data);
    } catch (error) {
      throw asError(error);
    }
  }

  async saveSettings(settings: ReminderSettings): Promise<ReminderSettings> {
    try {
      const { data } = await this.http.put<SettingsBody>('/notifications/settings', {
        enabled: settings.enabled,
        hour: settings.hour,
        default_remind: settings.defaultRemind,
      });
      return toSettings(data);
    } catch (error) {
      throw asError(error);
    }
  }
}
