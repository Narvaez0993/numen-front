import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { DetectedPayment } from '../../domain';

/** A payment waiting, and whose it is: never shown to another account. */
export type WaitingPayment = DetectedPayment & { userId: string };

/** How far back a handled notice is remembered, so it cannot come back. */
const SEEN_LIMIT = 500;
/** A payment nobody reviewed in a month is no longer worth asking about. */
const MAX_AGE = 30 * 86_400_000;

type DetectedState = {
  waiting: WaitingPayment[];
  /** Keys of notices already turned into a payment, saved or discarded. */
  seen: string[];
  /** Ids of notices the person already opened the sheet on. */
  seenNotices: string[];
  /** What the last review saved, so one tap can take it back. Not persisted. */
  lastReview: {
    movementIds: string[];
    payments: WaitingPayment[];
    /** What ended up written down, to say it back: «Rappi · $38.900 anotado». */
    saved: { name: string; amount: number }[];
    reviewed: number;
  } | null;
  hydrated: boolean;
  markNoticesSeen: (ids: string[]) => void;
  setLastReview: (review: DetectedState['lastReview']) => void;
  add: (payments: WaitingPayment[], seenKeys: string[]) => void;
  /** Saved or discarded: either way it stops waiting. */
  resolve: (ids: string[]) => void;
  /** Undo of a discard. */
  restore: (payments: WaitingPayment[]) => void;
};

export const useDetectedStore = create<DetectedState>()(
  persist(
    (set) => ({
      waiting: [],
      seen: [],
      seenNotices: [],
      lastReview: null,
      hydrated: false,
      markNoticesSeen: (ids) =>
        set((state) => ({
          seenNotices: [
            ...state.seenNotices,
            ...ids.filter((id) => !state.seenNotices.includes(id)),
          ].slice(-200),
        })),
      setLastReview: (lastReview) => set({ lastReview }),
      add: (payments, seenKeys) =>
        set((state) => ({
          waiting: [...state.waiting, ...payments],
          seen: [
            ...state.seen,
            ...seenKeys.filter((key) => !state.seen.includes(key)),
          ].slice(-SEEN_LIMIT),
        })),
      resolve: (ids) =>
        set((state) => ({
          waiting: state.waiting.filter((payment) => !ids.includes(payment.id)),
        })),
      restore: (payments) =>
        set((state) => ({
          waiting: [
            ...state.waiting,
            ...payments.filter(
              (payment) => !state.waiting.some((w) => w.id === payment.id),
            ),
          ],
        })),
    }),
    {
      name: 'deshka.detected',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        waiting: state.waiting,
        seen: state.seen,
        seenNotices: state.seenNotices,
      }),
      onRehydrateStorage: () => (state) => {
        const oldest = Date.now() - MAX_AGE;
        useDetectedStore.setState({
          waiting: (state?.waiting ?? []).filter((payment) => payment.postedAt >= oldest),
          hydrated: true,
        });
      },
    },
  ),
);
