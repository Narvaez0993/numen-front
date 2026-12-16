import type { Loan, LoanDraft } from '../domain';

/** Where loans are kept: the server, per account. */
export interface LoansRepository {
  list(): Promise<Loan[]>;
  create(draft: LoanDraft): Promise<Loan>;
  /** Stores the loan as it stands now: after a prepayment, an adjustment or an edit. */
  save(loan: Loan): Promise<Loan>;
  remove(id: string): Promise<void>;
}
