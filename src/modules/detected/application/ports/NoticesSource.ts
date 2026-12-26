import type { RawNotice, ReaderGap } from '../../domain';

/** Where bank notices come from: the phone, when it lets an app read them. */
export interface NoticesSource {
  /** `false` where the system offers no way to read another app's notices. */
  readonly supported: boolean;
  hasAccess(): boolean;
  /** Opens the system screen where access is given; only the person can give it. */
  openAccessSettings(): void;
  /** Kept notices. Reading does not remove them. */
  pending(): RawNotice[];
  /** The app has them: the phone can let go. */
  acknowledge(keys: string[]): void;
  /** Who made the phone, as the system says it («Xiaomi»). Empty when unknown. */
  manufacturer(): string;
  /** Opens the maker's screen where an app is allowed to start by itself. */
  openAutostartSettings(): void;
  /** The last long stretch the reader was gone while allowed, if any. */
  lastGap(): ReaderGap | null;
}
