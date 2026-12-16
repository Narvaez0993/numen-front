import type { Account, CreditCard } from '@/modules/accounts/domain';
import type { Movement, NewMovement, SourceRef } from '@/modules/movements/domain';

import type { BankId, DetectedPayment } from './types/BankNotice';

/** The two things this app's memory is asked while reading a notice. */
export type NoticeMemory = {
  recall: (
    description: string,
    type: 'expense',
  ) => { categoryId: string | null; source: SourceRef } | null;
  usualSource: (type: 'expense') => SourceRef | null;
};

/**
 * Why a payment cannot be written down without asking.
 *
 * - `new`: nothing like it was registered before, so its category is a guess.
 * - `account`: no account of this bank exists in the app.
 * - `duplicate`: a movement of the same amount on the same day is already there.
 * - `own_money`: a transfer or a withdrawal — usually money between the
 *   person's own accounts, which is not spending.
 */
export type Doubt =
  | { reason: 'new' }
  | { reason: 'account' }
  | { reason: 'duplicate'; movementId: string }
  | { reason: 'own_money' };

/** How a detected payment would be written down if the person just said yes. */
export type Suggestion = {
  payment: DetectedPayment;
  type: 'expense' | 'transfer';
  /** The shop or person, as it would be saved. Empty when the bank named none. */
  description: string;
  source: SourceRef | null;
  /** Only a transfer has one. */
  destination: SourceRef | null;
  categoryId: string | null;
  /** `null`: everything is known and nothing contradicts it. */
  doubt: Doubt | null;
};

const BANK_WORDS: Record<BankId, readonly string[]> = {
  bancolombia: ['bancolombia'],
  nequi: ['nequi'],
  daviplata: ['daviplata'],
  davivienda: ['davivienda'],
  bbva: ['bbva'],
  bogota: ['bogota'],
  nu: ['nu', 'nubank'],
};

/** Words in a sender's name that say nothing about which bank it is. */
const COMMON_WORDS = ['banco', 'bank', 'app', 'colombia', 'movil', 'mobile', 'personas'];

const flat = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const named = (name: string, words: readonly string[]) => {
  const parts = flat(name).split(/[^a-z0-9]+/);
  return words.some((word) => parts.includes(word));
};

/** The account or card of the bank that sent the notice, when there is exactly one. */
export function sourceOfBank(
  payment: Pick<DetectedPayment, 'bank' | 'sender' | 'productHint'>,
  accounts: readonly Account[],
  creditCards: readonly CreditCard[],
): SourceRef | null {
  const words = payment.bank
    ? BANK_WORDS[payment.bank]
    : flat(payment.sender ?? '')
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length >= 3 && !COMMON_WORDS.includes(word));
  if (words.length === 0) return null;
  const byName: SourceRef[] = [
    ...accounts
      .filter((account) => named(account.name, words))
      .map((account) => ({ type: 'account' as const, id: account.id })),
    ...creditCards
      .filter((card) => named(card.name, words))
      .map((card) => ({ type: 'credit_card' as const, id: card.id })),
  ];
  if (byName.length === 1) return byName[0] ?? null;
  if (byName.length === 0 || payment.productHint === null) return null;
  // Two products of the same bank: only the digits in their names can tell them apart.
  const hint = payment.productHint;
  const byDigits = byName.filter((ref) => {
    const name =
      ref.type === 'account'
        ? accounts.find((account) => account.id === ref.id)?.name
        : creditCards.find((card) => card.id === ref.id)?.name;
    return name !== undefined && name.includes(hint);
  });
  return byDigits.length === 1 ? (byDigits[0] ?? null) : null;
}

function destinationOf(
  payment: DetectedPayment,
  source: SourceRef | null,
  accounts: readonly Account[],
): SourceRef | null {
  const others = accounts.filter((account) => account.id !== source?.id);
  if (payment.kind === 'withdrawal') {
    const cash = others.filter((account) => account.kind === 'cash');
    return cash.length === 1 && cash[0] ? { type: 'account', id: cash[0].id } : null;
  }
  if (payment.counterpart === null) return null;
  const words = flat(payment.counterpart).split(/[^a-z0-9]+/);
  const match = others.filter((account) =>
    flat(account.name)
      .split(/[^a-z0-9]+/)
      .some((part) => part.length >= 3 && words.includes(part)),
  );
  return match.length === 1 && match[0] ? { type: 'account', id: match[0].id } : null;
}

export function suggest(
  payment: DetectedPayment,
  context: {
    accounts: readonly Account[];
    creditCards: readonly CreditCard[];
    /** Recent movements, any order. */
    movements: readonly Movement[];
    memory: NoticeMemory;
  },
): Suggestion {
  const { accounts, creditCards, movements, memory } = context;
  const description = payment.counterpart ?? '';
  const fromBank = sourceOfBank(payment, accounts, creditCards);

  if (
    payment.kind === 'transfer_out' ||
    payment.kind === 'withdrawal' ||
    payment.kind === 'card_payment'
  ) {
    const cards = creditCards.filter(
      (card) => payment.cardHint !== null && card.name.includes(payment.cardHint),
    );
    const ownCard =
      cards.length === 1
        ? cards[0]
        : creditCards.length === 1 && payment.kind === 'card_payment'
          ? creditCards[0]
          : undefined;
    const twin = movements.find(
      (movement) =>
        movement.type === 'transfer' &&
        movement.amount === payment.amount &&
        movement.occurredOn === payment.occurredOn,
    );
    return {
      payment,
      type: 'transfer',
      description,
      source: fromBank,
      destination:
        payment.kind === 'card_payment'
          ? ownCard
            ? { type: 'credit_card', id: ownCard.id }
            : null
          : destinationOf(payment, fromBank, accounts),
      categoryId: null,
      doubt: twin
        ? { reason: 'duplicate', movementId: twin.id }
        : { reason: 'own_money' },
    };
  }

  const remembered =
    description.length > 0 ? memory.recall(description, 'expense') : null;
  // The bank knows which account paid; memory only fills in when the bank's
  // account is not in the app.
  const source = fromBank ?? remembered?.source ?? memory.usualSource('expense');
  const categoryId = remembered?.categoryId ?? null;

  const twin = movements.find(
    (movement) =>
      movement.type === 'expense' &&
      movement.amount === payment.amount &&
      movement.occurredOn === payment.occurredOn,
  );

  let doubt: Doubt | null = null;
  if (twin) doubt = { reason: 'duplicate', movementId: twin.id };
  else if (source === null || fromBank === null) doubt = { reason: 'account' };
  else if (categoryId === null) doubt = { reason: 'new' };

  return {
    payment,
    type: 'expense',
    description,
    source,
    destination: null,
    categoryId,
    doubt,
  };
}

/** The clear ones first, each group newest first. */
export function splitSuggestions(suggestions: readonly Suggestion[]): {
  clear: Suggestion[];
  doubtful: Suggestion[];
} {
  const newest = [...suggestions].sort((a, b) => b.payment.postedAt - a.payment.postedAt);
  return {
    clear: newest.filter((suggestion) => suggestion.doubt === null),
    doubtful: newest.filter((suggestion) => suggestion.doubt !== null),
  };
}

/** The movement a suggestion becomes, or `null` while something is still missing. */
export function toNewMovement(suggestion: Suggestion): NewMovement | null {
  const description = suggestion.description.trim();
  const { payment, source, destination } = suggestion;
  if (source === null || description.length === 0 || payment.amount <= 0) return null;

  if (suggestion.type === 'transfer') {
    if (destination === null) return null;
    if (destination.type === source.type && destination.id === source.id) return null;
    return {
      type: 'transfer',
      description,
      amount: payment.amount,
      source,
      destination,
      categoryId: null,
      occurredOn: payment.occurredOn,
      capturedVia: 'text',
    };
  }

  // An expense without a category would be saved, but it would be a guess the
  // person never saw: the card asks first.
  if (suggestion.categoryId === null) return null;
  return {
    type: 'expense',
    description,
    amount: payment.amount,
    source,
    destination: null,
    categoryId: suggestion.categoryId,
    occurredOn: payment.occurredOn,
    capturedVia: 'text',
  };
}
