import { useEffect, useRef } from 'react';

import { updatePreferencesUseCase } from '@/core/di/container';

import { timezoneToSend } from '../../domain';
import { toSessionState } from '../stores/toSessionState';
import { useAuthStore } from '../stores/useAuthStore';

/** The phone's IANA zone, or null where the runtime cannot say. */
function deviceTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
}

/**
 * Keeps the server's idea of where this person is true, from the root layout.
 *
 * With someone signed in, the phone's zone is compared with the stored one and
 * sent when they differ — someone who travels, or who signed up before zones
 * were kept. It is silent on purpose: nothing on screen depends on the answer,
 * and a server that does not know the field yet (or no connection at all) is
 * simply asked again on the next start. One attempt per zone per run, so a
 * refusal cannot turn into a loop.
 */
export function useTimezoneSync(): void {
  const hydrated = useAuthStore((state) => state.hydrated);
  const userId = useAuthStore((state) => state.session?.userId ?? null);
  const stored = useAuthStore((state) => state.session?.timezone ?? null);
  const attempted = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || userId === null) {
      attempted.current = null;
      return;
    }
    const zone = timezoneToSend(deviceTimezone(), stored);
    if (zone === null) return;
    const attempt = `${userId}:${zone}`;
    if (attempted.current === attempt) return;
    attempted.current = attempt;

    void updatePreferencesUseCase.execute({ timezone: zone }).then((result) => {
      if (!result.ok) return;
      // Whoever was signed in when the answer left may not be any more.
      const { session, setSession } = useAuthStore.getState();
      if (session?.userId === result.value.userId) {
        setSession(toSessionState(result.value));
      }
    });
  }, [hydrated, userId, stored]);
}
