import { requireOptionalNativeModule } from 'expo-modules-core';

import type { NoticesSource } from '../application/ports/NoticesSource';
import type { RawNotice } from '../domain';

type NativeNotices = {
  hasAccess: () => boolean;
  openAccessSettings: () => void;
  pending: () => RawNotice[];
  acknowledge: (keys: string[]) => void;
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
};
