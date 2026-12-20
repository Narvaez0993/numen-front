import type { CurrencyCode } from '@/shared/domain';

import { parseNotice } from './parseNotice';
import type { DetectedPayment, RawNotice } from './types/BankNotice';

/** A bank often says the same thing twice: once by text message, once from its app. */
const SAME_EVENT_WINDOW = 15 * 60_000;

const flat = (text: string | null) =>
  (text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export function sameEvent(a: DetectedPayment, b: DetectedPayment): boolean {
  if (a.amount !== b.amount || a.occurredOn !== b.occurredOn) return false;
  // Two known banks never announce each other's payments. A generic notice may
  // be the shop's own app saying what the bank already said.
  const sameSender = a.bank === b.bank && flat(a.sender) === flat(b.sender);
  if (!sameSender && a.confidence === 'known' && b.confidence === 'known') return false;
  if (!sameSender && a.bank !== null && b.bank !== null) return false;
  if (Math.abs(a.postedAt - b.postedAt) > SAME_EVENT_WINDOW) return false;
  const spending = (payment: DetectedPayment) =>
    payment.kind === 'purchase' || payment.kind === 'payment';
  if (a.kind !== b.kind && !(spending(a) && spending(b))) return false;
  const one = flat(a.counterpart);
  const other = flat(b.counterpart);
  // One of the two may not name the shop; two different shops are two payments.
  return one === '' || other === '' || one.startsWith(other) || other.startsWith(one);
}

/**
 * Turns the notices the phone kept into payments waiting to be reviewed.
 *
 * Money coming in is recognised and left out: it is not spending, and nothing
 * offers it yet. `seen` are the keys already handled — a notification the system
 * re-posts must not come back as a second payment. `currency` is the person's
 * home currency: every amount is read into its minor unit.
 */
export function collect(
  notices: readonly RawNotice[],
  waiting: readonly DetectedPayment[],
  seen: ReadonlySet<string>,
  currency: CurrencyCode,
): DetectedPayment[] {
  const added: DetectedPayment[] = [];
  const ordered = [...notices].sort((a, b) => a.postedAt - b.postedAt);
  for (const notice of ordered) {
    if (seen.has(notice.key)) continue;
    const parsed = parseNotice(notice, currency);
    if (!parsed || parsed.kind === 'income') continue;
    const payment: DetectedPayment = {
      ...parsed,
      id: notice.key,
      postedAt: notice.postedAt,
    };
    const known = [...waiting, ...added];
    if (known.some((other) => other.id === payment.id || sameEvent(other, payment)))
      continue;
    added.push(payment);
  }
  return added;
}
