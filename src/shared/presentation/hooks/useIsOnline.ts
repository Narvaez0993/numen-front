import { useSyncExternalStore } from 'react';

import { isOnline, subscribe } from '@/shared/infrastructure/network/connectivity';

/** Whether the API can be reached right now; re-renders when that changes. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, isOnline, isOnline);
}
