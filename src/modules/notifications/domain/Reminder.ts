/** How long before a payment the person wants to hear about it. */
export type RemindWhen =
  | 'same_day'
  | 'day_before'
  | 'three_days'
  | 'week_before'
  | 'none';

/** In the order the picker offers them: closest to the payment first, silence last. */
export const REMIND_OPTIONS: readonly RemindWhen[] = [
  'same_day',
  'day_before',
  'three_days',
  'week_before',
  'none',
];

/** What a payment gets when nobody chose. */
export const DEFAULT_REMIND: RemindWhen = 'day_before';

/** Anything the server sends that this build does not know reads as the default. */
export function toRemindWhen(value: unknown, fallback: RemindWhen = DEFAULT_REMIND) {
  return REMIND_OPTIONS.includes(value as RemindWhen) ? (value as RemindWhen) : fallback;
}

/**
 * The account's reminder preferences, kept by the server.
 *
 * `enabled` is the master switch: off, nothing is sent whatever each payment
 * says. `hour` is the local hour (0–23) every reminder goes out at, and
 * `defaultRemind` is what a new payment is born with.
 */
export type ReminderSettings = {
  enabled: boolean;
  hour: number;
  defaultRemind: RemindWhen;
};

/** The hours the picker offers: nobody wants a payment reminder at 3 a. m. */
export const REMINDER_HOURS: readonly number[] = Array.from(
  { length: 18 },
  (_, index) => index + 5,
);

export type DevicePlatform = 'android' | 'ios';

/** A phone that can receive reminders, as the server knows it. */
export type PushDevice = {
  token: string;
  platform: DevicePlatform;
  /** Minutes east of UTC, so «8 a. m.» means the person's morning. */
  utcOffsetMinutes: number;
};

/** What the phone answers when asked whether it lets the app notify. */
export type PushPermission = 'granted' | 'denied' | 'undetermined';
