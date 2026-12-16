import { create } from 'zustand';

type LoansState = {
  /** What to say on a loan screen after something was done, or failed. */
  flash: string | null;
  say: (message: string | null) => void;
};

/**
 * Only the message that travels between loan screens lives here. The loans
 * themselves are the server's: see `useLoans`.
 */
export const useLoansStore = create<LoansState>()((set) => ({
  flash: null,
  say: (flash) => set({ flash }),
}));
