import type { PushDevice, ReminderSettings } from '../domain';

/** Where reminder preferences and the phones that receive them are kept: the server. */
export interface NotificationsRepository {
  registerDevice(device: PushDevice): Promise<void>;
  unregisterDevice(token: string): Promise<void>;
  getSettings(): Promise<ReminderSettings>;
  saveSettings(settings: ReminderSettings): Promise<ReminderSettings>;
}
