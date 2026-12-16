import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { loansRepository } from '@/core/di/container';

import type { Loan, LoanDraft } from '../../domain';

export const LOANS_KEY = ['loans'] as const;

/** Today as the phone sees it: 'YYYY-MM-DD'. */
export function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function useLoansQuery() {
  return useQuery<Loan[]>({ queryKey: LOANS_KEY, queryFn: () => loansRepository.list() });
}

/** The account's loans; empty while they load. */
export function useLoans(): Loan[] {
  return useLoansQuery().data ?? [];
}

/** One loan, and whether the list it comes from has arrived yet. */
export function useLoan(id: string | undefined): {
  loan: Loan | undefined;
  loading: boolean;
} {
  const query = useLoansQuery();
  return {
    loan: query.data?.find((loan) => loan.id === id),
    loading: query.data === undefined && !query.isError,
  };
}

/**
 * Every change is saved on the server first; the list on screen is updated with
 * what the server answered, so what is shown is what is stored.
 */
export function useLoanActions() {
  const queryClient = useQueryClient();
  const write = (change: (loans: Loan[]) => Loan[]) =>
    queryClient.setQueryData<Loan[]>(LOANS_KEY, (loans) => change(loans ?? []));

  const create = useMutation<Loan, Error, LoanDraft>({
    mutationFn: (draft) => loansRepository.create(draft),
    onSuccess: (loan) => write((loans) => [...loans, loan]),
  });
  const save = useMutation<Loan, Error, Loan>({
    mutationFn: (loan) => loansRepository.save(loan),
    onSuccess: (loan) =>
      write((loans) => loans.map((one) => (one.id === loan.id ? loan : one))),
  });
  const remove = useMutation<void, Error, string>({
    mutationFn: (id) => loansRepository.remove(id),
    onSuccess: (_, id) => write((loans) => loans.filter((one) => one.id !== id)),
  });
  return { create, save, remove };
}
