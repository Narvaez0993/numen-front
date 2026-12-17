import axios, { type AxiosInstance } from 'axios';

import { toRemindWhen } from '@/modules/notifications/domain';

import type { LoansRepository } from '../application';
import type { Loan, LoanDraft } from '../domain';

type LoanBody = {
  name: string;
  bank: string;
  kind: Loan['kind'];
  rate_ea: number;
  inflation_ea: number;
  balance: number;
  as_of: string;
  payment: number;
  insurance: number;
  pay_day: number;
  extra_monthly: number;
  adjusted_on: string | null;
  prepayments: Loan['prepayments'];
  /** Older servers do not send it. */
  remind?: string;
};
type LoanResponse = LoanBody & { id: string };

const toBody = (loan: LoanDraft): LoanBody => ({
  name: loan.name,
  bank: loan.bank,
  kind: loan.kind,
  rate_ea: loan.rateEA,
  inflation_ea: loan.inflationEA,
  balance: loan.balance,
  as_of: loan.asOf,
  payment: loan.payment,
  insurance: loan.insurance,
  pay_day: loan.payDay,
  extra_monthly: loan.extraMonthly,
  adjusted_on: loan.adjustedOn,
  prepayments: loan.prepayments,
  remind: loan.remind,
});

const toLoan = (data: LoanResponse): Loan => ({
  id: data.id,
  name: data.name,
  bank: data.bank,
  kind: data.kind,
  rateEA: data.rate_ea,
  inflationEA: data.inflation_ea,
  balance: data.balance,
  asOf: data.as_of,
  payment: data.payment,
  insurance: data.insurance,
  payDay: data.pay_day,
  extraMonthly: data.extra_monthly,
  adjustedOn: data.adjusted_on,
  prepayments: data.prepayments,
  remind: toRemindWhen(data.remind),
});

function asError(error: unknown): Error {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    return new Error(data?.message ?? error.message);
  }
  return error instanceof Error ? error : new Error('Network error');
}

export class HttpLoansRepository implements LoansRepository {
  constructor(private readonly http: AxiosInstance) {}

  async list(): Promise<Loan[]> {
    try {
      const { data } = await this.http.get<{ loans: LoanResponse[] }>('/loans');
      return data.loans.map(toLoan);
    } catch (error) {
      throw asError(error);
    }
  }

  async create(draft: LoanDraft): Promise<Loan> {
    try {
      const { data } = await this.http.post<LoanResponse>('/loans', toBody(draft));
      return toLoan(data);
    } catch (error) {
      throw asError(error);
    }
  }

  async save(loan: Loan): Promise<Loan> {
    try {
      const { data } = await this.http.put<LoanResponse>(
        `/loans/${loan.id}`,
        toBody(loan),
      );
      return toLoan(data);
    } catch (error) {
      throw asError(error);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.http.delete(`/loans/${id}`);
    } catch (error) {
      throw asError(error);
    }
  }
}
