import type { Account, CreditCard } from '@/modules/accounts/domain';
import type { Movement } from '@/modules/movements/domain';

import { collect, sameEvent } from '../collect';
import { splitSuggestions, suggest, toNewMovement, type NoticeMemory } from '../suggest';
import type { DetectedPayment, RawNotice } from '../types/BankNotice';

const account = (id: string, name: string, kind: 'debit' | 'cash' = 'debit'): Account =>
  ({
    id,
    name,
    kind,
    sub: '',
    icon: 'bank',
    color: 'purple',
    currency: 'COP',
    balance: 0,
    pockets: [],
    free: 0,
  }) as Account;

const accounts = [
  account('bc', 'Bancolombia'),
  account('nq', 'Nequi'),
  account('ef', 'Efectivo', 'cash'),
];
const noCards: CreditCard[] = [];

const payment = (over: Partial<DetectedPayment> = {}): DetectedPayment => ({
  id: 'n1',
  bank: 'bancolombia',
  sender: null,
  confidence: 'known',
  kind: 'purchase',
  amount: 38900,
  counterpart: 'Rappi',
  productHint: '1234',
  cardHint: null,
  occurredOn: '2026-12-15',
  postedAt: 1_000_000,
  ...over,
});

const movement = (over: Partial<Movement>): Movement => ({
  id: 'm1',
  type: 'expense',
  description: 'Almuerzo',
  amount: 25000,
  currency: 'COP',
  source: { type: 'account', id: 'nq' },
  destination: null,
  categoryId: 'food',
  pocketId: null,
  occurredOn: '2026-12-15',
  countsIn: null,
  capturedVia: 'manual',
  subscriptionId: null,
  ...over,
});

const knows = (known: Record<string, string>): NoticeMemory => ({
  recall: (description) =>
    known[description]
      ? { categoryId: known[description] ?? null, source: { type: 'account', id: 'nq' } }
      : null,
  usualSource: () => ({ type: 'account', id: 'nq' }),
});

const context = (memory: NoticeMemory, movements: Movement[] = []) => ({
  accounts,
  creditCards: noCards,
  movements,
  memory,
});

describe('suggest', () => {
  it('is clear when the shop is known and the bank has one account here', () => {
    const result = suggest(payment(), context(knows({ Rappi: 'delivery' })));
    expect(result).toMatchObject({
      type: 'expense',
      description: 'Rappi',
      categoryId: 'delivery',
      source: { type: 'account', id: 'bc' },
      doubt: null,
    });
  });

  it('trusts the bank over memory for the account', () => {
    const result = suggest(
      payment({ bank: 'bancolombia' }),
      context(knows({ Rappi: 'delivery' })),
    );
    expect(result.source).toEqual({ type: 'account', id: 'bc' });
  });

  it('asks when the shop has never been registered', () => {
    const result = suggest(payment({ counterpart: 'Tienda Nueva' }), context(knows({})));
    expect(result.doubt).toEqual({ reason: 'new' });
    expect(result.categoryId).toBeNull();
  });

  it('asks when the bank has no account in the app', () => {
    const result = suggest(
      payment({ bank: 'bbva' }),
      context(knows({ Rappi: 'delivery' })),
    );
    expect(result.doubt).toEqual({ reason: 'account' });
    expect(result.source).toEqual({ type: 'account', id: 'nq' });
  });

  it('asks when the bank has two products and the notice cannot tell them apart', () => {
    const two = [...accounts, account('bc2', 'Bancolombia ahorros')];
    const result = suggest(payment(), {
      ...context(knows({ Rappi: 'delivery' })),
      accounts: two,
    });
    expect(result.doubt).toEqual({ reason: 'account' });
  });

  it('tells two products of one bank apart by the digits in their names', () => {
    const two = [account('a', 'Bancolombia 1234'), account('b', 'Bancolombia 9999')];
    const result = suggest(payment(), {
      ...context(knows({ Rappi: 'delivery' })),
      accounts: two,
    });
    expect(result).toMatchObject({ source: { type: 'account', id: 'a' }, doubt: null });
  });

  it('flags a movement of the same amount on the same day', () => {
    const result = suggest(
      payment({ amount: 25000, counterpart: 'Crepes & Waffles' }),
      context(knows({ 'Crepes & Waffles': 'food' }), [movement({})]),
    );
    expect(result.doubt).toEqual({ reason: 'duplicate', movementId: 'm1' });
  });

  it('does not flag the same amount on another day', () => {
    const result = suggest(
      payment({ amount: 25000 }),
      context(knows({ Rappi: 'delivery' }), [movement({ occurredOn: '2026-12-14' })]),
    );
    expect(result.doubt).toBeNull();
  });

  it('matches a bank it has never seen to the account with its name', () => {
    const own = [...accounts, account('ej', 'Banco Ejemplo')];
    const result = suggest(
      payment({ bank: null, sender: 'Banco Ejemplo', confidence: 'generic' }),
      {
        ...context(knows({ Rappi: 'delivery' })),
        accounts: own,
      },
    );
    expect(result).toMatchObject({ source: { type: 'account', id: 'ej' }, doubt: null });
  });

  it('asks about a shop it has never seen from a bank it has never seen', () => {
    const result = suggest(
      payment({
        bank: null,
        sender: 'Banco Ejemplo',
        confidence: 'generic',
        counterpart: 'Tienda',
      }),
      context(knows({})),
    );
    expect(result.doubt).not.toBeNull();
  });

  it('never offers a transfer as spending', () => {
    const result = suggest(
      payment({ kind: 'transfer_out', counterpart: 'Nequi' }),
      context(knows({})),
    );
    expect(result).toMatchObject({
      type: 'transfer',
      source: { type: 'account', id: 'bc' },
      destination: { type: 'account', id: 'nq' },
      categoryId: null,
      doubt: { reason: 'own_money' },
    });
  });

  it('sends a withdrawal to the only cash account', () => {
    const result = suggest(
      payment({ kind: 'withdrawal', counterpart: null }),
      context(knows({})),
    );
    expect(result.destination).toEqual({ type: 'account', id: 'ef' });
  });

  it('splits clear from doubtful, newest first', () => {
    const memory = knows({ Rappi: 'delivery' });
    const all = [
      suggest(payment({ id: 'a', postedAt: 1 }), context(memory)),
      suggest(payment({ id: 'b', postedAt: 3 }), context(memory)),
      suggest(payment({ id: 'c', postedAt: 2, counterpart: 'Otro' }), context(memory)),
    ];
    const { clear, doubtful } = splitSuggestions(all);
    expect(clear.map((s) => s.payment.id)).toEqual(['b', 'a']);
    expect(doubtful.map((s) => s.payment.id)).toEqual(['c']);
  });
});

describe('toNewMovement', () => {
  const clear = suggest(payment(), context(knows({ Rappi: 'delivery' })));

  it('writes a clear payment down as the bank said it', () => {
    expect(toNewMovement(clear)).toEqual({
      type: 'expense',
      description: 'Rappi',
      amount: 38900,
      source: { type: 'account', id: 'bc' },
      destination: null,
      categoryId: 'delivery',
      occurredOn: '2026-12-15',
      capturedVia: 'text',
    });
  });

  it('refuses an expense with no category, no account or no name', () => {
    expect(toNewMovement({ ...clear, categoryId: null })).toBeNull();
    expect(toNewMovement({ ...clear, source: null })).toBeNull();
    expect(toNewMovement({ ...clear, description: '  ' })).toBeNull();
  });

  it('refuses a transfer to nowhere or to the same account', () => {
    const transfer = suggest(
      payment({ kind: 'transfer_out', counterpart: 'Nequi' }),
      context(knows({})),
    );
    expect(toNewMovement(transfer)).toMatchObject({ type: 'transfer', categoryId: null });
    expect(toNewMovement({ ...transfer, destination: null })).toBeNull();
    expect(toNewMovement({ ...transfer, destination: transfer.source })).toBeNull();
  });
});

describe('collect', () => {
  const at = new Date(2026, 11, 15, 13, 15).getTime();
  const raw = (
    key: string,
    text: string,
    postedAt = at,
    packageName = 'com.google.android.apps.messaging',
  ): RawNotice => ({
    key,
    packageName,
    title: '891333',
    text,
    postedAt,
  });
  const buy =
    'Bancolombia: Compraste $38.900,00 en RAPPI con tu T.Deb *1234, el 15/12/2026 a las 13:12.';

  it('keeps a purchase and leaves income and noise out', () => {
    const added = collect(
      [
        raw('a', buy),
        raw(
          'b',
          'Bancolombia: Recibiste una transferencia por $500.000 de JUAN en tu cuenta *1234.',
        ),
        raw('c', 'Bancolombia: Tu clave dinamica es 123456.'),
      ],
      [],
      new Set(),
      'COP',
    );
    expect(added.map((p) => p.id)).toEqual(['a']);
  });

  it('reads the amount in the minor unit of the home currency', () => {
    const lunch = raw('a', 'Compraste $38.50 en RAPPI', at, 'com.todo1.mobile');
    expect(collect([lunch], [], new Set(), 'USD')[0]?.amount).toBe(3850);
    expect(collect([raw('b', buy)], [], new Set(), 'COP')[0]?.amount).toBe(38900);
  });

  it('does not bring back a notice already handled', () => {
    expect(collect([raw('a', buy)], [], new Set(['a']), 'COP')).toEqual([]);
  });

  it('counts the text message and the app notice of one purchase once', () => {
    const added = collect(
      [
        raw('a', buy),
        raw('b', 'Compraste $38.900 en RAPPI COLOMBIA', at + 60_000, 'com.todo1.mobile'),
      ],
      [],
      new Set(),
      'COP',
    );
    expect(added).toHaveLength(1);
  });

  it('counts once a purchase the shop’s own app also announced', () => {
    const bank = payment({ id: 'a', counterpart: 'Didi' });
    const shop = payment({
      id: 'b',
      bank: null,
      sender: 'DiDi',
      confidence: 'generic',
      counterpart: null,
      postedAt: bank.postedAt + 30_000,
    });
    expect(sameEvent(bank, shop)).toBe(true);
  });

  it('keeps two purchases of the same amount at different shops', () => {
    const one = payment({ id: 'a', counterpart: 'Rappi' });
    const two = payment({ id: 'b', counterpart: 'Uber' });
    expect(sameEvent(one, two)).toBe(false);
  });

  it('keeps the same purchase made twice, an hour apart', () => {
    const one = payment({ id: 'a', postedAt: 0 });
    const two = payment({ id: 'b', postedAt: 60 * 60_000 });
    expect(sameEvent(one, two)).toBe(false);
  });
});
