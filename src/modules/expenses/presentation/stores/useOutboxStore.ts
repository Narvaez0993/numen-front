import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type {
  CaptureSource,
  ParseOutcome,
} from '@/modules/assistant/domain/types/Assistant';
import type { NewMovement } from '@/modules/movements/domain';

/** Why an entry stopped being retried and now waits for the person. */
export type OutboxBlock = {
  /** `incomplete`: part of it could not be saved; `message` names that part. */
  reason: 'quota' | 'unclear' | 'rejected' | 'incomplete';
  message: string | null;
};

/**
 * A capture made without signal, kept on the phone until it can be saved.
 *
 * Every entry carries the user who made it: it is only ever sent while that same
 * user is signed in, and another account's entries are left alone — never sent
 * into someone else's data, never deleted.
 */
export type OutboxEntry =
  | {
      id: string;
      userId: string;
      kind: 'phrase';
      text: string;
      source: CaptureSource;
      /** The device's day at capture: «ayer» and «hoy» keep their meaning on retry. */
      capturedOn: string;
      capturedAt: string;
      /** The agent's reading, stored before anything is confirmed: a lost answer
       *  to the confirm can then never cause a second parse of the same words. */
      parsed: ParseOutcome | null;
      attempts: number;
      blocked: OutboxBlock | null;
    }
  | {
      id: string;
      userId: string;
      kind: 'movement';
      movement: NewMovement;
      /** Reused on every retry: the server de-duplicates by it. */
      idempotencyKey: string;
      capturedAt: string;
      attempts: number;
      blocked: OutboxBlock | null;
    };

type EntryPatch = { parsed?: ParseOutcome | null; attempts?: number };

type OutboxState = {
  entries: OutboxEntry[];
  hydrated: boolean;
  /** A flush is running. Not persisted: after a restart nothing is in flight. */
  sending: boolean;
  enqueue: (entry: OutboxEntry) => void;
  update: (id: string, patch: EntryPatch) => void;
  remove: (id: string) => void;
  /** The account is gone: so is everything it left waiting on this phone. */
  removeForUser: (userId: string) => void;
  block: (id: string, blocked: OutboxBlock) => void;
  setSending: (sending: boolean) => void;
};

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const isFresh = (entry: OutboxEntry) =>
  Date.now() - new Date(entry.capturedAt).getTime() <= MAX_AGE_MS;

const patched = (entry: OutboxEntry, patch: EntryPatch): OutboxEntry =>
  entry.kind === 'phrase'
    ? { ...entry, ...patch }
    : { ...entry, attempts: patch.attempts ?? entry.attempts };

/** What of this user's is still waiting to be sent, oldest first. */
export const sendable = (entries: readonly OutboxEntry[], userId: string | null) =>
  entries
    .filter((entry) => entry.userId === userId && entry.blocked === null)
    .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));

export const useOutboxStore = create<OutboxState>()(
  persist(
    (set) => ({
      entries: [],
      hydrated: false,
      sending: false,
      enqueue: (entry) => set((state) => ({ entries: [...state.entries, entry] })),
      update: (id, patch) =>
        set((state) => ({
          entries: state.entries.map((entry) =>
            entry.id === id ? patched(entry, patch) : entry,
          ),
        })),
      remove: (id) =>
        set((state) => ({ entries: state.entries.filter((entry) => entry.id !== id) })),
      removeForUser: (userId) =>
        set((state) => ({
          entries: state.entries.filter((entry) => entry.userId !== userId),
        })),
      block: (id, blocked) =>
        set((state) => ({
          entries: state.entries.map((entry) =>
            entry.id === id ? { ...entry, blocked } : entry,
          ),
        })),
      setSending: (sending) => set({ sending }),
    }),
    {
      name: 'deshka.outbox',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ entries: state.entries }),
      onRehydrateStorage: () => (state) => {
        // A month-old capture is no longer «what I just said»: dropping it beats
        // saving it under a day nobody remembers.
        useOutboxStore.setState({
          entries: (state?.entries ?? []).filter(isFresh),
          hydrated: true,
        });
      },
    },
  ),
);
