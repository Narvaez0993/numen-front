/** `remind` travels with a loan: read on every answer, stored with every save. */
import type { AxiosInstance } from 'axios';

import type { Loan } from '../../domain';
import { HttpLoansRepository } from '../HttpLoansRepository';

const http = { get: jest.fn(), post: jest.fn(), put: jest.fn() };
const repository = new HttpLoansRepository(http as unknown as AxiosInstance);

const body = (over: Record<string, unknown> = {}) => ({
  id: 'l1',
  name: 'Crédito de vivienda',
  bank: 'BBVA',
  kind: 'fixed',
  rate_ea: 0.112,
  inflation_ea: 0,
  balance: 142_350_000,
  as_of: '2026-12-16',
  payment: 1_800_000,
  insurance: 86_000,
  pay_day: 5,
  extra_monthly: 0,
  adjusted_on: null,
  prepayments: [],
  remind: 'week_before',
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe('HttpLoansRepository · remind', () => {
  it('reads it from the list', async () => {
    http.get.mockResolvedValue({ data: { loans: [body()] } });

    expect((await repository.list())[0]?.remind).toBe('week_before');
  });

  it('reads a loan without one as a day before', async () => {
    http.get.mockResolvedValue({ data: { loans: [body({ remind: undefined })] } });

    expect((await repository.list())[0]?.remind).toBe('day_before');
  });

  it('stores the choice when the loan is saved', async () => {
    http.get.mockResolvedValue({ data: { loans: [body()] } });
    http.put.mockResolvedValue({ data: body({ remind: 'none' }) });
    const [loan] = await repository.list();

    const saved = await repository.save({ ...(loan as Loan), remind: 'none' });

    expect(http.put).toHaveBeenCalledWith(
      '/loans/l1',
      expect.objectContaining({ remind: 'none', pay_day: 5 }),
    );
    expect(saved.remind).toBe('none');
  });
});
