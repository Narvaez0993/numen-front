import { RegistrationLimitReachedError } from '@/modules/assistant/domain';
import type { ParseOutcome } from '@/modules/assistant/domain/types/Assistant';
import type { NewMovement } from '@/modules/movements/domain';

import type { CaptureItem } from '../stores/useExpenseSheetStore';
import { sendable, useOutboxStore, type OutboxEntry } from '../stores/useOutboxStore';

/**
 * How many times an entry is tried while online before it stops and waits for the
 * person. A refusal and a server hiccup look the same from here, so both get them.
 */
const MAX_ATTEMPTS = 3;

export type FlushDeps = {
  /** Only this user's entries are sent. */
  userId: string;
  /** The result card these items will live under. */
  captureId: number;
  isOnline: () => boolean;
  /** The agent's reading of a phrase, for the day it was said. Throws on failure. */
  parse: (input: {
    text: string;
    source: 'voice' | 'text';
    today: string;
  }) => Promise<ParseOutcome>;
  /** The capture's own way of saving what was understood (memory, usual account…). */
  save: (outcome: ParseOutcome, captureId: number) => Promise<CaptureItem[]>;
  /** Creates a movement with the key it was captured with; resolves to the new one. */
  create: (movement: NewMovement, idempotencyKey: string) => Promise<{ id: string }>;
};

export type FlushResult = {
  /** What this flush saved. What it could not save stays in the outbox, blocked. */
  items: CaptureItem[];
  notice: string | null;
};

type Step = 'next' | 'stop';

const movementItem = (
  movement: NewMovement,
  movementId: string,
  captureId: number,
): CaptureItem => ({
  id: movementId,
  captureId,
  kind: 'movement',
  movementDraft: null,
  debtDraft: null,
  type: movement.type,
  incoming: movement.type === 'income',
  description: movement.description,
  amount: movement.amount,
  categoryId: movement.categoryId,
  source: movement.source,
  pocketId: movement.pocketId ?? null,
  occurredOn: movement.occurredOn,
  countsIn: movement.countsIn ?? null,
  countsInRemembered: false,
  record: { kind: 'movement', movementId },
  problem: null,
  note: null,
  fresh: false,
});

/**
 * Sends what was captured without signal, oldest first, one flush at a time.
 *
 * Stopping is the default answer to «it failed while offline»: nothing is lost,
 * nothing is blocked, and the next trigger tries again. Only a refusal that
 * arrives while online — a server that answered — counts against an entry.
 */
export async function flushOutbox(deps: FlushDeps): Promise<FlushResult> {
  const outbox = useOutboxStore.getState();
  const result: FlushResult = { items: [], notice: null };
  if (outbox.sending) return result;
  outbox.setSending(true);

  const store = () => useOutboxStore.getState();
  const stillQueued = (id: string) => store().entries.find((entry) => entry.id === id);

  const sendMovement = async (
    entry: Extract<OutboxEntry, { kind: 'movement' }>,
  ): Promise<Step> => {
    try {
      const created = await deps.create(entry.movement, entry.idempotencyKey);
      store().remove(entry.id);
      result.items.push(movementItem(entry.movement, created.id, deps.captureId));
      return 'next';
    } catch {
      if (!deps.isOnline()) return 'stop';
      // Safe to repeat: the key it was captured with makes the server answer with
      // the same movement if an earlier try did get through.
      const attempts = entry.attempts + 1;
      store().update(entry.id, { attempts });
      if (attempts >= MAX_ATTEMPTS) {
        store().block(entry.id, { reason: 'rejected', message: null });
      }
      return 'next';
    }
  };

  const sendPhrase = async (
    entry: Extract<OutboxEntry, { kind: 'phrase' }>,
  ): Promise<Step> => {
    let outcome = entry.parsed;
    if (outcome === null) {
      try {
        outcome = await deps.parse({
          text: entry.text,
          source: entry.source,
          today: entry.capturedOn,
        });
      } catch (error) {
        if (!deps.isOnline()) return 'stop';
        if (error instanceof RegistrationLimitReachedError) {
          store().block(entry.id, { reason: 'quota', message: null });
          return 'next';
        }
        const attempts = entry.attempts + 1;
        if (attempts >= MAX_ATTEMPTS) {
          store().update(entry.id, { attempts });
          store().block(entry.id, { reason: 'rejected', message: null });
        } else {
          store().update(entry.id, { attempts });
        }
        return 'next';
      }
      if (
        outcome.drafts.length +
          outcome.debtDrafts.length +
          // Entries queued before actions existed were stored without the list.
          (outcome.actionDrafts?.length ?? 0) ===
        0
      ) {
        store().block(entry.id, { reason: 'unclear', message: outcome.clarification });
        return 'next';
      }
      // Before anything is confirmed: if the confirm's answer is lost, the retry
      // starts from these drafts and never reads the words a second time.
      store().update(entry.id, { parsed: outcome });
    }

    const items = await deps.save(outcome, deps.captureId);
    const saved = items.filter((item) => item.record !== null);
    // A draft the server calls settled was saved by an earlier attempt: it counts
    // as saved, and there is nothing to show for it (its record id was lost).
    const unsaved = items.filter(
      (item) => item.record === null && item.confirmFailure !== 'already-saved',
    );
    // Told once: on a later try the server answers «already saved» for these.
    result.items.push(...saved);
    if (unsaved.length === 0) {
      store().remove(entry.id);
      if (outcome.notice !== null) result.notice = outcome.notice;
      return 'next';
    }
    if (unsaved.some((item) => item.confirmFailure === 'error')) {
      // The connection dropped mid-way: the entry keeps its drafts for next time.
      if (!deps.isOnline()) return 'stop';
      const attempts = entry.attempts + 1;
      store().update(entry.id, { attempts });
      if (attempts < MAX_ATTEMPTS) return 'next';
    }
    // It needs the person, who may not be looking. A card goes away by itself, so
    // it stays in the list instead, naming what was left out, until they delete it.
    store().block(entry.id, {
      reason: 'incomplete',
      message: unsaved.map((item) => item.description).join(', '),
    });
    return 'next';
  };

  try {
    for (const queued of sendable(store().entries, deps.userId)) {
      if (!deps.isOnline()) break;
      // Deleted from the sheet while an earlier entry was being sent.
      const entry = stillQueued(queued.id);
      if (entry === undefined || entry.blocked !== null) continue;
      const step =
        entry.kind === 'movement' ? await sendMovement(entry) : await sendPhrase(entry);
      if (step === 'stop') break;
    }
  } finally {
    store().setSending(false);
  }
  return result;
}
