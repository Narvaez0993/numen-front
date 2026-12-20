/** A notification as the phone showed it. Nothing here has been interpreted. */
export type RawNotice = {
  /** The system's own key for the notification: stable across re-posts. */
  key: string;
  packageName: string;
  /** The name the phone shows for that app («BBVA», «Mensajes»). */
  appName?: string;
  title: string;
  text: string;
  /** Epoch milliseconds the phone posted it at. */
  postedAt: number;
};

export type BankId =
  | 'bancolombia'
  | 'nequi'
  | 'daviplata'
  | 'davivienda'
  | 'bbva'
  | 'bogota'
  | 'nu';

/**
 * What the money did, in the bank's own terms.
 *
 * `income` is recognised so that it is never mistaken for spending; nothing is
 * offered for it yet.
 */
export type NoticeKind =
  | 'purchase'
  | 'payment'
  | 'transfer_out'
  | 'withdrawal'
  /** Paying off the person's own credit card: money between their products. */
  | 'card_payment'
  | 'income';

/** What a bank notice says, and nothing it does not say. */
export type ParsedNotice = {
  /** A bank this app knows by name; `null` for any other sender. */
  bank: BankId | null;
  /** Who sent it when the bank is not a known one: the app's or the message's own name. */
  sender: string | null;
  /**
   * `known`: a format read from real messages and pinned by tests. `generic`:
   * read by its wording alone — right most of the time, never trusted blindly.
   */
  confidence: 'known' | 'generic';
  kind: NoticeKind;
  /** Minor units of the person's home currency (whole pesos in COP), always positive. */
  amount: number;
  /** The shop, biller or person on the other side, when the notice names one. */
  counterpart: string | null;
  /** Last digits of the card or account the bank mentions («*1234» → `1234`). */
  productHint: string | null;
  /** Last digits of the credit card being paid off; only a `card_payment` has them. */
  cardHint: string | null;
  /** The day it happened (`YYYY-MM-DD`): the notice's own date when it has one. */
  occurredOn: string;
};

/** A parsed notice waiting for the person to decide what it is. */
export type DetectedPayment = ParsedNotice & {
  /** The notification's key: also the idempotency key when it is saved. */
  id: string;
  postedAt: number;
};
