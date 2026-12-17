import type { NotificationsRepository } from './NotificationsRepository';
import type { PushGateway } from './PushGateway';

/**
 * Keeps the server's idea of "this phone" true.
 *
 * Registering is quiet on purpose: it never asks for permission, it only acts
 * when the phone already allows notifications. So it can run on every start
 * without the person noticing, and a refreshed token or a changed time zone
 * reaches the server on its own.
 */
export class DeviceRegistrar {
  private lastToken: string | null = null;

  constructor(
    private readonly repository: NotificationsRepository,
    private readonly gateway: PushGateway,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** `true` when the phone is now registered. Never throws. */
  async register(channelName: string): Promise<boolean> {
    const platform = this.gateway.platform;
    if (platform === null) return false;
    try {
      if ((await this.gateway.getPermission()) !== 'granted') return false;
      await this.gateway.ensureChannel(channelName);
      const token = await this.gateway.getDeviceToken();
      await this.repository.registerDevice({
        token,
        platform,
        // `getTimezoneOffset` counts minutes WEST of UTC; the server wants east.
        utcOffsetMinutes: -this.now().getTimezoneOffset(),
      });
      this.lastToken = token;
      return true;
    } catch {
      return false;
    }
  }

  /** Signing out: this phone stops receiving this account's reminders. Best effort. */
  async unregister(): Promise<void> {
    if (this.gateway.platform === null) return;
    try {
      let token = this.lastToken;
      if (token === null) {
        if ((await this.gateway.getPermission()) !== 'granted') return;
        token = await this.gateway.getDeviceToken();
      }
      await this.repository.unregisterDevice(token);
      this.lastToken = null;
    } catch {
      // The session ends either way; a stale token is cleaned up by the server.
    }
  }
}
