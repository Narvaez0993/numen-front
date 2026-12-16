import { useCallback } from 'react';

import { stateOf } from '../../domain';

import { today, useLoans } from './useLoans';

/** How far a bank's charge may sit from the expected payment and still be it. */
const TOLERANCE = 0.03;

/**
 * Tells whether an amount the bank charged is a loan's monthly payment, and how
 * much of it lowers the debt. Insurance and rounding move the figure a little
 * every month, so it is matched with some slack.
 */
export function useInstallment(): (amount: number) => { principal: number } | null {
  const loans = useLoans();
  return useCallback(
    (amount: number) => {
      const now = today();
      for (const loan of loans) {
        const next = stateOf(loan, now).next;
        if (!next) continue;
        const expected = next.total + loan.extraMonthly;
        if (Math.abs(amount - expected) <= expected * TOLERANCE)
          return { principal: next.principal + loan.extraMonthly };
      }
      return null;
    },
    [loans],
  );
}
