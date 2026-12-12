/**
 * The account filter's numbers: a movement counts for where it left and where it
 * landed, and for its pocket.
 */

import type { Movement } from '../../../domain';
import { countByPlace } from '../countByPlace';

const mov = (id: string, overrides: Partial<Movement>): Movement => ({
  id,
  type: 'expense',
  description: id,
  amount: 10_000,
  currency: 'COP',
  source: { type: 'account', id: 'banco' },
  destination: null,
  categoryId: null,
  occurredOn: '2026-12-08',
  capturedVia: 'manual',
  pocketId: null,
  countsIn: null,
  subscriptionId: null,
  ...overrides,
});

describe('countByPlace', () => {
  it('counts each movement in its account, its pocket and where a transfer lands', () => {
    const counts = countByPlace([
      mov('almuerzo', { pocketId: 'gastos' }),
      mov('cena', { pocketId: 'gastos' }),
      mov('arriendo', {}),
      mov('pago-visa', {
        type: 'transfer',
        destination: { type: 'credit_card', id: 'visa' },
      }),
      mov('taxi', { source: { type: 'account', id: 'efectivo' } }),
    ]);

    expect(counts.total).toBe(5);
    expect(counts.bySource).toEqual({ banco: 4, visa: 1, efectivo: 1 });
    expect(counts.byPocket).toEqual({ gastos: 2 });
  });
});
