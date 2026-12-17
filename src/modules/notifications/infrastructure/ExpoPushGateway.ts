import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PushGateway } from '../application';
import type { DevicePlatform, PushPermission } from '../domain';

/** The channel id the server addresses payment reminders to. */
export const PAYMENTS_CHANNEL = 'payments';

const toPermission = (answer: {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
}): PushPermission => {
  if (answer.granted) return 'granted';
  // Android reports "denied" before it has ever asked; only when it can no
  // longer ask is the answer really a no.
  if (answer.status === 'undetermined' || answer.canAskAgain) return 'undetermined';
  return 'denied';
};

const dataOf = (response: Notifications.NotificationResponse) =>
  (response.notification.request.content.data ?? {}) as Record<string, unknown>;

export class ExpoPushGateway implements PushGateway {
  readonly platform: DevicePlatform | null =
    Platform.OS === 'android' || Platform.OS === 'ios' ? Platform.OS : null;

  async getPermission(): Promise<PushPermission> {
    return toPermission(await Notifications.getPermissionsAsync());
  }

  async requestPermission(): Promise<PushPermission> {
    return toPermission(await Notifications.requestPermissionsAsync());
  }

  async getDeviceToken(): Promise<string> {
    const token = await Notifications.getDevicePushTokenAsync();
    return String(token.data);
  }

  async ensureChannel(name: string): Promise<void> {
    if (Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync(PAYMENTS_CHANNEL, {
      name,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  showWhileOpen(): void {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  }

  onOpened(listener: (data: Record<string, unknown>) => void): () => void {
    if (this.platform === null) return () => undefined;
    // The tap that started the app can arrive twice: once as "the last response"
    // and once through the listener. Each notification is handed over once.
    let handled: string | null = null;
    const deliver = (response: Notifications.NotificationResponse) => {
      const id = response.notification.request.identifier;
      if (id === handled) return;
      handled = id;
      listener(dataOf(response));
    };
    const first = Notifications.getLastNotificationResponse();
    if (first) {
      Notifications.clearLastNotificationResponse();
      deliver(first);
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(deliver);
    return () => subscription.remove();
  }
}
