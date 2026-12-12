/**
 * The category filter's numbers: each movement counts in its category; one with no
 * category (a transfer) counts only in the total.
 */

import type { Movement } from '../../../domain';
import { countByCategory } from '../countByCategory';

const mov = (id: string, categoryId: string | null): Movement => ({
  id,
  type: categoryId ? 'expense' : 'transfer',
  description: id,
  amount: 10_000,
  currency: 'COP',
  source: { type: 'account', id: 'banco' },
  destination: categoryId ? null : { type: 'account', id: 'efectivo' },
  categoryId,
  occurredOn: '2026-12-08',
  capturedVia: 'manual',
  pocketId: null,
  countsIn: null,
  subscriptionId: null,
});

describe('countByCategory', () => {
  it('counts each movement in its category, and every one in the total', () => {
    const counts = countByCategory([
      mov('almuerzo', 'comida'),
      mov('cena', 'comida'),
      mov('taxi', 'transporte'),
      mov('retiro', null),
    ]);

    expect(counts.total).toBe(4);
    expect(counts.byCategory).toEqual({ comida: 2, transporte: 1 });
  });
});
