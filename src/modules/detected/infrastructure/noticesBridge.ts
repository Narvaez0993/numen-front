import { requireOptionalNativeModule } from 'expo-modules-core';

import type { NoticesSource } from '../application/ports/NoticesSource';
import type { RawNotice, ReaderGap } from '../domain';

type NativeNotices = {
  hasAccess: () => boolean;
  openAccessSettings: () => void;
  pending: () => RawNotice[];
  acknowledge: (keys: string[]) => void;
  manufacturer: () => string;
  openAutostartSettings: () => boolean;
  lastGap: () => ReaderGap | null;
};

/** Only Android can read another app's notifications; elsewhere this is `null`. */
const native = requireOptionalNativeModule<NativeNotices>('DeshkaNotices');

export const noticesBridge: NoticesSource = {
  supported: native !== null,
  hasAccess: (): boolean => native?.hasAccess() ?? false,
  openAccessSettings: (): void => native?.openAccessSettings(),
  pending: (): RawNotice[] => native?.pending() ?? [],
  acknowledge: (keys: string[]): void => {
    if (keys.length > 0) native?.acknowledge(keys);
  },
  manufacturer: (): string => native?.manufacturer() ?? '',
  openAutostartSettings: (): void => {
    native?.openAutostartSettings();
  },
  lastGap: (): ReaderGap | null => native?.lastGap() ?? null,
};
