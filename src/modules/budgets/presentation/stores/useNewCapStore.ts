import { create } from 'zustand';

import type { CapKind } from '../utils/caps';

type State = {
  open: boolean;
  /** Opens straight on the picker of this kind, skipping «¿Qué quieres vigilar?». */
  kind: CapKind | null;
  show: (kind?: CapKind) => void;
  hide: () => void;
};

/**
 * Whether the new-cap sheet is up. A store because three places ask for it — the + of
 * the caps screen, each tab's empty state, and Home's «Pon un tope» — and the sheet itself
 * is mounted once, under the tabs, like the capture's.
 */
export const useNewCapStore = create<State>((set) => ({
  open: false,
  kind: null,
  show: (kind) => set({ open: true, kind: kind ?? null }),
  hide: () => set({ open: false }),
}));
