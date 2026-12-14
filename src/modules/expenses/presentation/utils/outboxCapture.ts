import type { CaptureSource } from '@/modules/assistant/domain/types/Assistant';
import { useAuthStore } from '@/modules/auth/presentation/stores/useAuthStore';
import type { NewMovement } from '@/modules/movements/domain';
import { toIsoDate } from '@/shared/presentation/utils/dates';

import { useOutboxStore } from '../stores/useOutboxStore';

const newId = () => `outbox-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Keeps a typed or spoken phrase for later. Returns its id, or `null` when nobody
 * is signed in — an entry without an owner could never be sent, so it is not made.
 */
export function queuePhrase(text: string, source: CaptureSource): string | null {
  const userId = useAuthStore.getState().session?.userId;
  if (!userId) return null;
  const now = new Date();
  const id = newId();
  useOutboxStore.getState().enqueue({
    id,
    userId,
    kind: 'phrase',
    text,
    source,
    // The device's day, now: «ayer» said offline must still mean the day before
    // this one when the retry happens tomorrow.
    capturedOn: toIsoDate(now),
    capturedAt: now.toISOString(),
    parsed: null,
    attempts: 0,
    blocked: null,
  });
  return id;
}

/** Keeps a movement from the manual form. See `queuePhrase` for the `null`. */
export function queueMovement(
  movement: NewMovement,
  idempotencyKey: string,
): string | null {
  const userId = useAuthStore.getState().session?.userId;
  if (!userId) return null;
  const id = newId();
  useOutboxStore.getState().enqueue({
    id,
    userId,
    kind: 'movement',
    movement,
    idempotencyKey,
    capturedAt: new Date().toISOString(),
    attempts: 0,
    blocked: null,
  });
  return id;
}
