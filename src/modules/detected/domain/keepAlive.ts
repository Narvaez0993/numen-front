/** A stretch the reader was gone while allowed, as the phone measured it. */
export type ReaderGap = {
  /** How long nobody was reading, in milliseconds. */
  ms: number;
  /** Epoch milliseconds the reader came back at. Tells one gap from the next. */
  endedAt: number;
};

/** Shorter than this is the system restarting the reader, not the phone closing it. */
export const LONG_GAP_MS = 30 * 60_000;

/** Makers whose phones close background apps and do not let them come back. */
const CLOSING_MAKERS = [
  'xiaomi',
  'redmi',
  'poco',
  'huawei',
  'honor',
  'oppo',
  'realme',
  'oneplus',
  'vivo',
];

export function closesBackgroundApps(manufacturer: string): boolean {
  const maker = manufacturer.trim().toLowerCase();
  return CLOSING_MAKERS.some((name) => maker.includes(name));
}

export type KeepAliveInput = {
  /** Whether the phone lets Deshka read notices right now. */
  granted: boolean;
  manufacturer: string;
  gap: ReaderGap | null;
  /** When the person said autostart is on. The app cannot read that setting. */
  confirmedAt: number | null;
  /** `endedAt` of the last gap the person closed the notice for. */
  dismissedGapAt: number;
};

const isLong = (gap: ReaderGap | null): gap is ReaderGap =>
  gap !== null && gap.ms >= LONG_GAP_MS;

/**
 * The second step of turning the reading on: letting the phone keep Deshka alive.
 *
 * It only exists once the reading is allowed, and only where it is needed: on a
 * maker known to close apps, or on any phone that already did it once. A gap
 * after the person said «ya lo activé» means it did not take, so it is asked again.
 */
export function keepAliveStep(input: KeepAliveInput): 'hidden' | 'todo' | 'done' {
  if (!input.granted) return 'hidden';
  if (isLong(input.gap) && input.gap.endedAt > (input.confirmedAt ?? 0)) return 'todo';
  if (input.confirmedAt !== null) return 'done';
  return closesBackgroundApps(input.manufacturer) ? 'todo' : 'hidden';
}

/**
 * The gap worth telling the person about on Home, if any: long, not closed by
 * them, and newer than the last time they said autostart is on.
 */
export function gapToTell(input: KeepAliveInput): ReaderGap | null {
  if (!input.granted || !isLong(input.gap)) return null;
  if (input.gap.endedAt <= input.dismissedGapAt) return null;
  if (input.gap.endedAt <= (input.confirmedAt ?? 0)) return null;
  return input.gap;
}
