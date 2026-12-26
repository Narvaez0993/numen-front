import { create } from 'zustand';

import type {
  ActionDraft,
  CapturedRecord,
  DebtDraft,
  MovementDraft,
} from '@/modules/assistant/domain/types/Assistant';
import type { MovementType, SourceRef } from '@/modules/movements/domain';

/** What the capture screen is showing. `manual` is the form, a sheet of its own. */
export type SheetFlow = 'entry' | 'recording' | 'processing' | 'manual' | 'review';

/**
 * One thing a capture understood, as its card shows it.
 *
 * `record` is what makes it real: set, the movement (or debt) exists and every
 * change made from the card is an edit of it; `null`, it is still a draft that
 * could not be saved on its own — `problem` says why — and waits for a tap.
 */
export type CaptureItem = {
  /** The draft's id — stable for the life of the card. */
  id: string;
  /** Which capture it came from: the result card undoes only its own. */
  captureId: number;
  kind: 'movement' | 'debt' | 'action';
  movementDraft: MovementDraft | null;
  debtDraft: DebtDraft | null;
  /** Set on an `action`: something that is not money moving — a payment that
   *  repeats, a category — which always waits for a yes on its own card. */
  actionDraft?: ActionDraft | null;
  type: MovementType;
  /** A debt the user is owed, or an income: drawn in the money-in colour. */
  incoming: boolean;
  description: string;
  amount: number;
  categoryId: string | null;
  source: SourceRef | null;
  /** The pocket the expense came out of, when it did — only an account's expense has one. */
  pocketId: string | null;
  occurredOn: string;
  /** `YYYY-MM` when the income was marked to count in the next month. */
  countsIn: string | null;
  /** The mark came from memory — the same words were marked last time. */
  countsInRemembered: boolean;
  record: CapturedRecord | null;
  problem: string | null;
  /** «Cambiado de Café a Comida fuera» — the proof that a tap on a chip took. */
  note: string | null;
  /** Landed in a list the user was already reading. */
  fresh: boolean;
  /**
   * Only on what the outbox sends: how a confirm that gave no record ended.
   * `already-saved` — an earlier attempt's answer was lost and the server says the
   * draft is settled; `error` — the request itself failed.
   */
  confirmFailure?: 'already-saved' | 'error';
};

/**
 * The card that floats over the tabs once a capture has left the screen.
 *
 * Capturing does not wait for the agent: the screen goes away the moment the
 * words are in, and this card says what became of them — first that they are
 * being read, then what was saved, or what is missing.
 */
export type CaptureResult =
  | { id: number; phase: 'thinking'; phrase: string }
  /** `fromOutbox`: these are captures that waited for signal, and the card says so. */
  | { id: number; phase: 'saved'; fromOutbox?: boolean }
  | { id: number; phase: 'incomplete' }
  /** Made without signal: kept on the phone, saved by itself when it returns. */
  | { id: number; phase: 'queued'; detail: string; entryId: string }
  | {
      id: number;
      phase: 'failed';
      phrase: string;
      message: string;
      /** Where a tap on the card takes the user to fix it. */
      next: 'retype' | 'manual';
    }
  /** A nudge that is not a failure: «mantén presionado mientras hablas». */
  | { id: number; phase: 'hint'; message: string };

type State = {
  open: boolean;
  flow: SheetFlow;
  /** The screen opens with the microphone already on — tapping the orb means
   *  «I am about to say something», so asking for a second tap was a toll. */
  autoListen: boolean;
  /** Which tab the manual form opens on. */
  initialType: MovementType;
  /** What was said or typed, quoted over the cards. */
  phrase: string | null;
  /** Words handed back to the bar when a capture could not be understood. */
  retype: string | null;
  items: CaptureItem[];
  /** The single agent draft the manual form is editing (from the chat). */
  editing: MovementDraft | null;
  /** An honest one-liner over the cards or on the form (quota ran out…). */
  notice: string | null;
  error: string | null;
  result: CaptureResult | null;
  openSheet: (
    flow?: SheetFlow,
    initialType?: MovementType,
    draft?: MovementDraft,
  ) => void;
  /** Back to the cards of the last capture — what a tap on the result card does. */
  openReview: () => void;
  /** Back to the bar, with the words that need fixing already in it. */
  openRetype: (text: string, error: string | null) => void;
  /** Hides the screen. The capture it held lives on in `items` and `result`. */
  closeSheet: () => void;
  setFlow: (flow: SheetFlow) => void;
  setPhrase: (phrase: string | null) => void;
  setItems: (items: CaptureItem[]) => void;
  appendItems: (items: CaptureItem[]) => void;
  removeItems: (ids: readonly string[]) => void;
  patchItem: (id: string, patch: Partial<CaptureItem>) => void;
  setNotice: (notice: string | null) => void;
  setError: (error: string | null) => void;
  setResult: (result: CaptureResult | null) => void;
};

let resultSeq = 0;
/** Every result gets its own id, so a timer armed for the last one never closes
 *  the next. */
export const nextResultId = () => ++resultSeq;

export const useExpenseSheetStore = create<State>((set) => ({
  open: false,
  flow: 'entry',
  autoListen: false,
  initialType: 'expense',
  phrase: null,
  retype: null,
  items: [],
  editing: null,
  notice: null,
  error: null,
  result: null,
  openSheet: (flow = 'entry', initialType = 'expense', draft) =>
    set({
      open: true,
      flow,
      autoListen: flow === 'entry',
      initialType,
      phrase: null,
      retype: null,
      items: [],
      editing: draft ?? null,
      notice: null,
      error: null,
      // A new capture replaces whatever the last one left on screen.
      result: null,
    }),
  openReview: () =>
    set({
      open: true,
      flow: 'review',
      autoListen: false,
      retype: null,
      error: null,
      result: null,
    }),
  openRetype: (text, error) =>
    set({
      open: true,
      flow: 'entry',
      autoListen: false,
      retype: text,
      items: [],
      phrase: null,
      error,
      result: null,
    }),
  closeSheet: () =>
    set({ open: false, autoListen: false, editing: null, retype: null, error: null }),
  setFlow: (flow) => set({ flow }),
  setPhrase: (phrase) => set({ phrase }),
  setItems: (items) => set({ items }),
  appendItems: (items) => set((state) => ({ items: [...state.items, ...items] })),
  removeItems: (ids) =>
    set((state) => ({ items: state.items.filter((item) => !ids.includes(item.id)) })),
  patchItem: (id, patch) =>
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    })),
  setNotice: (notice) => set({ notice }),
  setError: (error) => set({ error }),
  setResult: (result) => set({ result }),
}));
