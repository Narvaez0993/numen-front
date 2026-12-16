import { buildNotices, unreadCount } from '../notices';

const base = { today: '2026-12-15', payments: [], caps: [], charges: [], summaries: [] };

describe('buildNotices', () => {
  it('says nothing when there is nothing to say', () => {
    expect(buildNotices(base)).toEqual([]);
  });

  it('puts the payments to review first', () => {
    const notices = buildNotices({
      ...base,
      payments: [{ name: 'Rappi' }, { name: '' }],
      caps: [{ name: 'Domicilios', tone: 'over' }],
    });
    expect(notices.map((n) => n.kind)).toEqual(['payments', 'cap_over']);
    expect(notices[0]).toMatchObject({ count: 2, names: ['Rappi'] });
  });

  it('skips a cap that is fine and a charge that is days away', () => {
    const notices = buildNotices({
      ...base,
      caps: [
        { name: 'Mercado', tone: 'fast' },
        { name: 'Ocio', tone: 'ok' },
      ],
      charges: [
        { subscriptionId: 's1', name: 'Netflix', chargeOn: '2026-12-16' },
        { subscriptionId: 's2', name: 'Gym', chargeOn: '2026-12-20' },
      ],
    });
    expect(notices.map((n) => n.id)).toEqual([
      'cap_fast:Mercado:2026-12',
      'charge:s1:2026-12-16',
    ]);
  });

  it('knows that tomorrow of the 31st is the 1st', () => {
    const notices = buildNotices({
      ...base,
      today: '2026-12-31',
      charges: [{ subscriptionId: 's1', name: 'Netflix', chargeOn: '2027-01-01' }],
    });
    expect(notices).toHaveLength(1);
  });
});

describe('unreadCount', () => {
  it('counts every payment, and the rest only until seen', () => {
    const notices = buildNotices({
      ...base,
      payments: [{ name: 'a' }, { name: 'b' }, { name: 'c' }],
      caps: [{ name: 'Domicilios', tone: 'over' }],
      summaries: [{ id: 'w1', kind: 'weekly_review', day: '2026-12-14' }],
    });
    expect(unreadCount(notices, [])).toBe(5);
    expect(unreadCount(notices, ['cap_over:Domicilios:2026-12', 'summary:w1'])).toBe(3);
  });
});
