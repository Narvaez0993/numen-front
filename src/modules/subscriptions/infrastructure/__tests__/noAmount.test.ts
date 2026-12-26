/** A recurring payment may have no amount: read as `null`, sent as `null`. */
import type { AxiosInstance } from 'axios';

import { HttpSubscriptionsRepository } from '../repositories/HttpSubscriptionsRepository';

const http = { get: jest.fn(), post: jest.fn(), patch: jest.fn() };
const repository = new HttpSubscriptionsRepository(http as unknown as AxiosInstance);

const dto = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  name: 'Internet',
  amount: null,
  currency: 'COP',
  frequency: 'monthly',
  first_charge_on: '2027-01-10',
  next_charge_on: '2027-01-10',
  source_type: 'account',
  source_id: 'a1',
  category_id: null,
  icon: 'wifi',
  color: 'purple',
  active: true,
  remind: 'day_before',
  ...over,
});

const charge = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  subscription_id: 's1',
  due_on: '2027-01-10',
  amount: null,
  currency: 'COP',
  status: 'pending',
  movement_id: null,
  ...over,
});

beforeEach(() => jest.clearAllMocks());

describe('HttpSubscriptionsRepository · without an amount', () => {
  it('reads a subscription without an amount, and totals untouched', async () => {
    http.get.mockResolvedValue({
      data: {
        currency: 'COP',
        subscriptions: [dto(), dto({ id: 's2', amount: 16_900 })],
        monthly: 16_900,
        yearly: 202_800,
        count: 2,
      },
    });

    const overview = await repository.getOverview('2026-12-17');

    expect(overview.subscriptions.map((s) => s.amount)).toEqual([null, 16_900]);
    expect(overview.monthly).toBe(16_900);
    expect(overview.count).toBe(2);
  });

  it('creates one with `amount: null`', async () => {
    http.post.mockResolvedValue({ data: dto() });

    const created = await repository.create({
      name: 'Internet',
      amount: null,
      frequency: 'monthly',
      firstChargeOn: '2027-01-10',
      source: { type: 'account', id: 'a1' },
      categoryId: null,
    });

    expect(http.post.mock.calls[0]?.[1]).toMatchObject({ amount: null });
    expect(created.amount).toBeNull();
  });

  it('clears the amount with an explicit null, and leaves it alone when absent', async () => {
    http.patch.mockResolvedValue({ data: dto() });

    await repository.update('s1', { amount: null });
    expect(http.patch.mock.calls[0]?.[1]).toHaveProperty('amount', null);

    await repository.update('s1', { name: 'Internet casa' });
    expect(http.patch.mock.calls[1]?.[1].amount).toBeUndefined();
  });

  it('reads a charge without an amount', async () => {
    http.get.mockResolvedValue({ data: { charges: [charge()] } });

    expect((await repository.listCharges('pending'))[0]?.amount).toBeNull();
  });

  it('confirms a charge with the amount that was paid', async () => {
    http.post.mockResolvedValue({
      data: charge({ amount: 89_000, status: 'confirmed', movement_id: 'm1' }),
    });

    const settled = await repository.confirmCharge('c1', 89_000);

    expect(http.post).toHaveBeenCalledWith('/subscription-charges/c1/confirm', {
      amount: 89_000,
    });
    expect(settled.amount).toBe(89_000);
  });
});
