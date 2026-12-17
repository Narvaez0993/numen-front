import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { pushGateway } from '@/core/di/container';

import type { PushPermission } from '../../domain';

/**
 * Whether the phone lets Deshka notify, right now.
 *
 * The person can change it in the system settings at any time, so it is asked
 * again every time the app comes back to the front. `null` until first known.
 */
export function usePushPermission(): {
  permission: PushPermission | null;
  /** Shows the system's question and returns what the person answered. */
  request: () => Promise<PushPermission>;
} {
  const [permission, setPermission] = useState<PushPermission | null>(null);

  useEffect(() => {
    let alive = true;
    const read = () =>
      pushGateway
        .getPermission()
        .then((next) => {
          if (alive) setPermission(next);
        })
        .catch(() => undefined);
    void read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read();
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  const request = useCallback(async () => {
    const next = await pushGateway.requestPermission();
    setPermission(next);
    return next;
  }, []);

  return { permission, request };
}
