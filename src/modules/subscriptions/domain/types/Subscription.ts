import type { SourceRef } from '@/modules/movements/domain';
import type { RemindWhen } from '@/modules/notifications/domain';
import type { AccentColor, CurrencyCode } from '@/shared/domain';

export type Frequency = 'weekly' | 'monthly' | 'yearly';

/**
 * A recurring charge the user expects — a **commitment**, not a fact. It never
 * moves money by itself: on the due date it opens a `SubscriptionCharge`, and only
 * that becomes a movement.
 *
 * `amount` is an integer in the minor unit of `currency`, or `null` when the
 * figure is not known ahead of time — a utility bill that changes every month.
 * Such a payment is still reminded; its charge asks how much it was, and it
 * stays out of the monthly and yearly totals. The cadence is
 * `frequency` + `firstChargeOn` (an anchor date); `nextChargeOn` is **derived** by
 * the server for the day it was asked about, so nothing here can go stale. `null`
 * means paused.
 *
 * `remind` is how long before each charge the person is told it is coming.
 */
export type Subscription = {
  id: string;
  name: string;
  amount: number | null;
  currency: CurrencyCode;
  frequency: Frequency;
  firstChargeOn: string;
  nextChargeOn: string | null;
  source: SourceRef;
  categoryId: string | null;
  icon: string;
  color: AccentColor;
  active: boolean;
  remind: RemindWhen;
};

export type NewSubscription = {
  name: string;
  /** `null`: the amount changes, so it is asked on the day it is paid. */
  amount: number | null;
  frequency: Frequency;
  firstChargeOn: string;
  source: SourceRef;
  categoryId: string | null;
  icon?: string;
  color?: AccentColor;
  /** Absent: the server uses the account's default. */
  remind?: RemindWhen;
};

/** Absent keys keep their stored value. `active: false` pauses the charges;
 *  `amount: null` takes the amount off. */
export type SubscriptionPatch = {
  name?: string;
  amount?: number | null;
  frequency?: Frequency;
  firstChargeOn?: string;
  source?: SourceRef;
  categoryId?: string | null;
  icon?: string;
  color?: AccentColor;
  active?: boolean;
  remind?: RemindWhen;
};
