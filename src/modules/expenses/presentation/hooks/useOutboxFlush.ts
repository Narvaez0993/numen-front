import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef } from 'react';

import type {
  CaptureSource,
  ParseOutcome,
} from '@/modules/assistant/domain/types/Assistant';
import { useAuthStore } from '@/modules/auth/presentation/stores/useAuthStore';
import { useCreateMovement } from '@/modules/movements/presentation/hooks/useCreateMovement';
import { useIsOnline } from '@/shared/presentation/hooks/useIsOnline';
import { isOnline } from '@/shared/presentation/network/connectivity';

import {
  nextResultId,
  useExpenseSheetStore,
  type CaptureItem,
} from '../stores/useExpenseSheetStore';
import { sendable, useOutboxStore } from '../stores/useOutboxStore';
import { flushOutbox, type FlushResult } from '../utils/flushOutbox';

/** How often a pending capture is tried again while online, with no other trigger. */
const RETRY_EVERY_MS = 15_000;

type Deps = {
  parse: (input: {
    text: string;
    source: CaptureSource;
    today: string;
  }) => Promise<ParseOutcome>;
  save: (outcome: ParseOutcome, captureId: number) => Promise<CaptureItem[]>;
  /** The accounts are loaded: saving earlier would find nowhere to put the money. */
  ready: boolean;
};

/** The screen is busy with a capture of its own: wait for the next trigger. */
function busy(): boolean {
  const sheet = useExpenseSheetStore.getState();
  return sheet.open || sheet.result?.phase === 'thinking';
}

/**
 * Sends the captures made without signal, and tells the person what became of them.
 *
 * Three things start a flush: the connection coming back, the outbox finishing its
 * read of the phone at launch, and a 15 s clock that only exists while something is
 * waiting and the app is online.
 */
export function useOutboxFlush({ parse, save, ready }: Deps): void {
  const createMovement = useCreateMovement();
  const online = useIsOnline();
  const hydrated = useOutboxStore((s) => s.hydrated);
  const userId = useAuthStore((s) => s.session?.userId ?? null);
  const waiting = useOutboxStore((s) => sendable(s.entries, userId).length > 0);

  // Live reads: the flush runs long after the render that created these.
  const live = useRef({ parse, save, createMovement });
  live.current = { parse, save, createMovement };

  const run = useCallback(async () => {
    const user = useAuthStore.getState().session?.userId;
    if (!user || !isOnline() || busy()) return;
    if (sendable(useOutboxStore.getState().entries, user).length === 0) return;

    const captureId = nextResultId();
    let flushed: FlushResult;
    try {
      flushed = await flushOutbox({
        userId: user,
        captureId,
        isOnline,
        parse: (input) => live.current.parse(input),
        save: (outcome, id) => live.current.save(outcome, id),
        create: (movement, idempotencyKey) =>
          live.current.createMovement.mutateAsync({ movement, idempotencyKey }),
      });
    } catch {
      // Whatever it was, the entries are still in the outbox: the next trigger
      // picks them up.
      return;
    }
    // Only what got saved comes back, so a card nobody sees loses nothing: what
    // needs the person stays in the outbox, where the chip points at it.
    const { items, notice } = flushed;
    if (items.length === 0 || busy()) return;

    const sheet = useExpenseSheetStore.getState();
    sheet.setPhrase(null);
    sheet.setNotice(notice);
    sheet.setItems(items);
    sheet.setResult({ id: captureId, phase: 'saved', fromOutbox: true });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  // The connection came back, or the outbox finished reading the phone at launch.
  useEffect(() => {
    if (online && hydrated && ready) void run();
  }, [online, hydrated, ready, userId, run]);

  // Nothing to wait for otherwise, so no timer exists unless something is waiting.
  useEffect(() => {
    if (!online || !hydrated || !ready || !waiting) return;
    const timer = setInterval(() => void run(), RETRY_EVERY_MS);
    return () => clearInterval(timer);
  }, [online, hydrated, ready, waiting, run]);
}
