/** What the server assumes for anyone it has no zone for. */
export const DEFAULT_TIMEZONE = 'America/Bogota';

/** «America/Bogota», «Europe/Madrid», «UTC», «Etc/GMT+5». */
const IANA_SHAPE = /^[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*$/;

/**
 * The zone to tell the server about, or `null` when there is nothing to say.
 *
 * The phone knows where the person is; the server only knows what it was last
 * told, and it uses that for «today», for when a charge opens and for the hour a
 * reminder goes out. So whenever the two disagree the phone's zone is sent — and
 * only then, so opening the app is not a write. A server that has never stored
 * one (`stored` empty) is taken at its default.
 */
export function timezoneToSend(
  device: string | null | undefined,
  stored: string | null | undefined,
): string | null {
  const zone = device?.trim();
  if (!zone || !IANA_SHAPE.test(zone)) return null;
  return zone === (stored || DEFAULT_TIMEZONE) ? null : zone;
}
