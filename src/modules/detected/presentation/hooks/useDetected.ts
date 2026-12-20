import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';

import { noticesSource } from '@/core/di/container';
import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { useAuthStore } from '@/modules/auth/presentation';
import { buildCaptureMemory } from '@/modules/expenses/presentation/utils/captureMemory';
import { useMovements } from '@/modules/movements/presentation/hooks/useMovements';
import { useCurrencyStore } from '@/shared/presentation/currency/useCurrencyStore';
import { addDays, toIsoDate } from '@/shared/presentation/utils/dates';

import { collect, splitSuggestions, suggest, type Suggestion } from '../../domain';
import { useDetectedStore } from '../stores/useDetectedStore';

/** Same window the capture's memory reads, so both share one request. */
const LOOKBACK_DAYS = 90;
const LOOKBACK_LIMIT = 300;

/** Moves what the phone kept into the app. Safe to call as often as wanted. */
export function syncDetected(): void {
  const userId = useAuthStore.getState().session?.userId;
  const { hydrated, waiting, seen, add } = useDetectedStore.getState();
  if (!userId || !hydrated || !noticesSource.supported || !noticesSource.hasAccess())
    return;
  const raw = noticesSource.pending();
  if (raw.length === 0) return;
  const mine = waiting.filter((payment) => payment.userId === userId);
  const added = collect(raw, mine, new Set(seen), useCurrencyStore.getState().currency);
  const keys = raw.map((notice) => notice.key);
  add(
    added.map((payment) => ({ ...payment, userId })),
    keys,
  );
  // Only now: the store has them, so the phone can let go.
  noticesSource.acknowledge(keys);
}

/** Reads new notices when the app opens and every time it comes back to the front. */
export function useDetectedSync(): void {
  const userId = useAuthStore((s) => s.session?.userId ?? null);
  const hydrated = useDetectedStore((s) => s.hydrated);
  useEffect(() => {
    if (!userId || !hydrated) return;
    syncDetected();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncDetected();
    });
    return () => subscription.remove();
  }, [userId, hydrated]);
}

export type Detected = {
  /** Android only: elsewhere the phone does not let an app read notices. */
  supported: boolean;
  ready: boolean;
  clear: Suggestion[];
  doubtful: Suggestion[];
  count: number;
};

/** The payments waiting for this person, each with how it would be written down. */
export function useDetected(): Detected {
  const userId = useAuthStore((s) => s.session?.userId ?? null);
  const waiting = useDetectedStore((s) => s.waiting);
  const accounts = useAccounts();
  const today = useMemo(() => toIsoDate(new Date()), []);
  const movements = useMovements({
    from: addDays(today, -LOOKBACK_DAYS),
    to: today,
    limit: LOOKBACK_LIMIT,
  });

  return useMemo(() => {
    const mine = waiting.filter((payment) => payment.userId === userId);
    const ready = accounts.data !== undefined && movements.data !== undefined;
    if (!ready || mine.length === 0) {
      return {
        supported: noticesSource.supported,
        ready,
        clear: [],
        doubtful: [],
        count: ready ? 0 : mine.length,
      };
    }
    const memory = buildCaptureMemory(movements.data ?? []);
    const suggestions = mine.map((payment) =>
      suggest(payment, {
        accounts: accounts.data?.accounts ?? [],
        creditCards: accounts.data?.creditCards ?? [],
        movements: movements.data ?? [],
        memory,
      }),
    );
    return {
      supported: noticesSource.supported,
      ready,
      ...splitSuggestions(suggestions),
      count: mine.length,
    };
  }, [waiting, userId, accounts.data, movements.data]);
}
