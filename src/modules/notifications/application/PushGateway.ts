import type { DevicePlatform, PushPermission } from '../domain';

/** The phone's side of notifications: its permission, its token, its taps. */
export interface PushGateway {
  /** `null` where there is nothing to register (the web build). */
  readonly platform: DevicePlatform | null;
  getPermission(): Promise<PushPermission>;
  /** Shows the system's own question. Only worth calling while undetermined. */
  requestPermission(): Promise<PushPermission>;
  /** The native push token (FCM on Android). */
  getDeviceToken(): Promise<string>;
  /** Android: the channel payment reminders arrive on. Safe to call every start. */
  ensureChannel(name: string): Promise<void>;
  /** A notification that arrives with the app open is still shown. */
  showWhileOpen(): void;
  /**
   * Calls back with the `data` of every notification the person taps, including
   * the one that opened the app. Returns how to stop listening.
   */
  onOpened(listener: (data: Record<string, unknown>) => void): () => void;
}
