/** `remind` travels with a subscription: read on every answer, sent when chosen. */
import type { AxiosInstance } from 'axios';

import { HttpSubscriptionsRepository } from '../repositories/HttpSubscriptionsRepository';

const http = { get: jest.fn(), post: jest.fn(), patch: jest.fn() };
const repository = new HttpSubscriptionsRepository(http as unknown as AxiosInstance);

const dto = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  name: 'Netflix',
  amount: 16_900,
  currency: 'COP',
  frequency: 'monthly',
  first_charge_on: '2026-12-15',
  next_charge_on: '2027-01-15',
  source_type: 'account',
  source_id: 'a1',
  category_id: 'subs',
  icon: 'tv',
  color: 'purple',
  active: true,
  remind: 'three_days',
  ...over,
});

const input = {
  name: 'Netflix',
  amount: 16_900,
  frequency: 'monthly' as const,
  firstChargeOn: '2026-12-15',
  source: { type: 'account' as const, id: 'a1' },
  categoryId: 'subs',
};

beforeEach(() => jest.clearAllMocks());

describe('HttpSubscriptionsRepository · remind', () => {
  it('reads it from the overview', async () => {
    http.get.mockResolvedValue({
      data: {
        currency: 'COP',
        subscriptions: [dto()],
        monthly: 16_900,
        yearly: 202_800,
        count: 1,
      },
    });

    const overview = await repository.getOverview('2026-12-16');

    expect(overview.subscriptions[0]?.remind).toBe('three_days');
  });

  it('falls back to a day before when the server does not send it', async () => {
    http.post.mockResolvedValue({ data: dto({ remind: undefined }) });

    expect((await repository.create(input)).remind).toBe('day_before');
  });

  it('sends the choice on create', async () => {
    http.post.mockResolvedValue({ data: dto({ remind: 'week_before' }) });

    await repository.create({ ...input, remind: 'week_before' });

    expect(http.post).toHaveBeenCalledWith(
      '/subscriptions',
      expect.objectContaining({ remind: 'week_before' }),
    );
  });

  it('leaves it out on create when nobody chose, so the server decides', async () => {
    http.post.mockResolvedValue({ data: dto() });

    await repository.create(input);

    expect(http.post.mock.calls[0][1].remind).toBeUndefined();
  });

  it('sends only the reminder on a reminder-only update', async () => {
    http.patch.mockResolvedValue({ data: dto({ remind: 'none' }) });

    const updated = await repository.update('s1', { remind: 'none' });

    const body = http.patch.mock.calls[0][1] as Record<string, unknown>;
    expect(http.patch.mock.calls[0][0]).toBe('/subscriptions/s1');
    expect(JSON.parse(JSON.stringify(body))).toEqual({ remind: 'none' });
    expect(updated.remind).toBe('none');
  });
});
