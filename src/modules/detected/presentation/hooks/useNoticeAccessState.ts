import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { noticesSource } from '@/core/di/container';

/**
 * Whether the phone lets Deshka read bank notices right now.
 *
 * Only the person can change it, and only in the system's own settings, so it
 * is asked again every time the app comes back to the front.
 */
export function useNoticeAccessState(): {
  supported: boolean;
  granted: boolean;
  openSettings: () => void;
} {
  const [granted, setGranted] = useState(() => noticesSource.hasAccess());
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setGranted(noticesSource.hasAccess());
    });
    return () => subscription.remove();
  }, []);
  return {
    supported: noticesSource.supported,
    granted,
    openSettings: () => noticesSource.openAccessSettings(),
  };
}
