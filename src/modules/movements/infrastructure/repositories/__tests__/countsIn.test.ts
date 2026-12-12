/**
 * The month an income counts in travels as `counts_in` and lands as `countsIn`,
 * the way `pocket_id` does: absent from an older API reads as `null`, a create
 * sends it only when marked, and an edit tells «take the mark off» (`null`)
 * apart from «leave it» (absent).
 */

import type { AxiosInstance } from 'axios';

import type { MovementResponse } from '../../mappers/toMovement';
import { HttpMovementsRepository } from '../HttpMovementsRepository';

const SALARY: MovementResponse = {
  id: 'mov-1',
  type: 'income',
  description: 'Nómina',
  amount: 3_200_000,
  currency: 'COP',
  source_type: 'account',
  source_id: 'acc-1',
  destination_type: null,
  destination_id: null,
  category_id: 'salario',
  pocket_id: null,
  occurred_on: '2026-11-28',
  counts_in: '2026-12',
  captured_via: 'manual',
  subscription_id: null,
};

function repository(data: unknown) {
  const http = {
    get: jest.fn(async () => ({ data })),
    post: jest.fn(async () => ({ data })),
    patch: jest.fn(async () => ({ data })),
  };
  return { http, repo: new HttpMovementsRepository(http as unknown as AxiosInstance) };
}

describe('counts_in ↔ countsIn', () => {
  it('reads the month an income counts in', async () => {
    const { repo } = repository({ movements: [SALARY] });

    const [movement] = await repo.list({ from: '2026-11-01', to: '2026-11-30' });

    expect(movement?.countsIn).toBe('2026-12');
  });

  it('reads an API that does not send it yet as no mark', async () => {
    const { counts_in: _unused, ...older } = SALARY;
    const { repo } = repository({ movements: [older] });

    const [movement] = await repo.list({});

    expect(movement?.countsIn).toBeNull();
  });

  it('asks for the incomes that arrived early for a month', async () => {
    const { http, repo } = repository({ movements: [SALARY] });

    await repo.list({ countedIn: '2026-12', limit: 1000 });

    expect(http.get).toHaveBeenCalledWith('/movements', {
      params: expect.objectContaining({ counted_in: '2026-12', limit: 1000 }),
    });
  });

  it('keeps only the ones marked for that month when the API ignores the filter', async () => {
    // What an API from before `counted_in` answers: the whole history, unmarked.
    const { counts_in: _unused, ...unmarked } = SALARY;
    const history = [
      SALARY,
      { ...unmarked, id: 'mov-2', type: 'expense', description: 'Mecato' },
      { ...SALARY, id: 'mov-3', occurred_on: '2026-10-29', counts_in: '2026-11' },
      { ...SALARY, id: 'mov-4', counts_in: null },
    ];
    const { repo } = repository({ movements: history });

    const early = await repo.list({ countedIn: '2026-12', limit: 1000 });
    const all = await repo.list({ from: '2026-10-01', to: '2026-11-30' });

    expect(early.map((movement) => movement.id)).toEqual(['mov-1']);
    expect(all).toHaveLength(4);
  });

  it('sends the mark with a new income, and nothing without one', async () => {
    const { http, repo } = repository(SALARY);
    const income = {
      type: 'income' as const,
      description: 'Nómina',
      amount: 3_200_000,
      source: { type: 'account' as const, id: 'acc-1' },
      destination: null,
      categoryId: 'salario',
      occurredOn: '2026-11-28',
    };

    await repo.create({ ...income, countsIn: '2026-12' });
    await repo.create(income);

    const bodies = http.post.mock.calls.map((call) => (call as unknown[])[1]);
    expect(bodies[0]).toEqual(expect.objectContaining({ counts_in: '2026-12' }));
    expect((bodies[1] as Record<string, unknown>).counts_in).toBeUndefined();
  });

  it('takes the mark off with null, and leaves it alone when absent', async () => {
    const { http, repo } = repository({ ...SALARY, counts_in: null });

    const unmarked = await repo.update('mov-1', { countsIn: null });
    await repo.update('mov-1', { description: 'Salario' });

    const bodies = http.patch.mock.calls.map(
      (call) => (call as unknown[])[1] as Record<string, unknown>,
    );
    expect(bodies[0]).toHaveProperty('counts_in', null);
    expect(bodies[1]?.counts_in).toBeUndefined();
    expect(JSON.parse(JSON.stringify(bodies[1]))).not.toHaveProperty('counts_in');
    expect(unmarked.countsIn).toBeNull();
  });
});
