/**
 * What a snapshot's caps say, as pure functions.
 *
 * The server sends figures; everything the screens *conclude* from them — which tone a
 * row gets, what its status line says, which caps a saved expense counted in, what Home's
 * single line reads — is decided here, once, so the caps list, the detail, the result card
 * and Home can never disagree about the same cap. Nothing in this file renders or
 * translates: it returns keys and values, and the presentation layer says them.
 */

import { addDays, shortDate } from '@/shared/presentation/utils/dates';
import { formatMoney } from '@/shared/presentation/utils/formatMoney';

import type { Cap, BudgetsSnapshot } from '../../domain';

export type CapKind = 'category' | 'pocket' | 'account';

/** Any cap of the snapshot, whatever it watches. `refId` is the thing it watches. */
export type ScopedCap = Cap & {
  kind: CapKind;
  /** The category, pocket or account id, depending on `kind`. */
  refId: string;
  /** The account a pocket lives in; `null` for the other two. */
  accountId: string | null;
  count: number;
};

/** Every cap of the snapshot in one list: categories, then pockets, then accounts. */
export function capsOf(snapshot: BudgetsSnapshot): ScopedCap[] {
  return [
    ...snapshot.categories.map(
      (cap): ScopedCap => ({
        ...cap,
        kind: 'category',
        refId: cap.categoryId,
        accountId: null,
      }),
    ),
    ...snapshot.pockets.map(
      (cap): ScopedCap => ({
        ...cap,
        kind: 'pocket',
        refId: cap.pocketId,
        accountId: cap.accountId,
      }),
    ),
    ...snapshot.accounts.map(
      (cap): ScopedCap => ({
        ...cap,
        kind: 'account',
        refId: cap.accountId,
        accountId: null,
      }),
    ),
  ];
}

/** Where today sits in the month, `0..1`: `daysElapsed / totalDays`. */
export function monthPace(snapshot: Pick<BudgetsSnapshot, 'daysElapsed' | 'totalDays'>) {
  if (snapshot.totalDays <= 0) return 0;
  return Math.min(Math.max(snapshot.daysElapsed / snapshot.totalDays, 0), 1);
}

/**
 * How a cap is doing. Colour is only ever spent on the first two:
 *
 * - **over** — `remaining < 0`. Already past it.
 * - **fast** — the server said it runs out before the month does (`runsOutOn`).
 * - **ok** — everything else, said quietly: «24% usado», or nothing spent at all.
 */
export type CapTone = 'over' | 'fast' | 'ok';

export type CapStatus = {
  tone: CapTone;
  /** How far past the cap, positive; only when `tone === 'over'`. */
  overBy: number | null;
  runsOutOn: string | null;
  /** `used` as a whole percent, 0 and up (it is not capped: 140% is 140). */
  usedPercent: number;
  /** Nothing spent yet this month. */
  empty: boolean;
};

export function capStatus(
  cap: Pick<Cap, 'remaining' | 'runsOutOn' | 'used' | 'spent'>,
): CapStatus {
  const tone: CapTone = cap.remaining < 0 ? 'over' : cap.runsOutOn ? 'fast' : 'ok';
  return {
    tone,
    overBy: tone === 'over' ? -cap.remaining : null,
    runsOutOn: tone === 'fast' ? cap.runsOutOn : null,
    usedPercent: Math.round(cap.used * 100),
    empty: cap.spent <= 0,
  };
}

/** `11 dic` — the date a cap runs out on, short, in the app's language. */
export function runsOutLabel(iso: string, language = 'es'): string {
  return shortDate(iso, language);
}

/** A translation key and what goes into it: the presentation layer owns the words. */
export type StatusLine = { key: string; vars: Record<string, string | number> };

/**
 * The line under a cap's name.
 *
 * `short` is for rows that already say what the thing is (a pocket under its account:
 * «se acaba el 17 dic», «te alcanza»); `long` is for a list of categories, where the
 * line is the only sentence on the row: «A este ritmo se acaba el 11 dic», «24% usado».
 */
export function capStatusLine(
  status: CapStatus,
  style: 'long' | 'short',
  language = 'es',
): StatusLine {
  if (status.tone === 'over') {
    return {
      key: 'topes.status.over',
      vars: { amount: formatMoney(status.overBy ?? 0) },
    };
  }
  if (status.tone === 'fast' && status.runsOutOn) {
    return {
      key: style === 'long' ? 'topes.status.fastLong' : 'topes.status.fastShort',
      vars: { date: runsOutLabel(status.runsOutOn, language) },
    };
  }
  if (style === 'short') return { key: 'topes.status.fits', vars: {} };
  if (status.empty) return { key: 'topes.status.empty', vars: {} };
  return { key: 'topes.status.used', vars: { pct: status.usedPercent } };
}

/**
 * The two tiles of a cap's detail. «SE ACABA EL» is a date, or «Te alcanza», or «Te
 * pasaste»; «PARA QUE ALCANCE» is `perDay`, which the server leaves `null` once the cap
 * is spent.
 */
export type RunsOutTile =
  | { kind: 'over'; overBy: number }
  | { kind: 'date'; date: string; daysBefore: number }
  | { kind: 'fits' };

export function runsOutTile(
  cap: Pick<Cap, 'remaining' | 'runsOutOn' | 'used' | 'spent'>,
  monthEnd: string,
): RunsOutTile {
  const status = capStatus(cap);
  if (status.tone === 'over') return { kind: 'over', overBy: status.overBy ?? 0 };
  if (status.runsOutOn) {
    return {
      kind: 'date',
      date: status.runsOutOn,
      daysBefore: Math.max(daysUntil(status.runsOutOn, monthEnd), 0),
    };
  }
  return { kind: 'fits' };
}

function daysUntil(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/** The last day of the month of `today` (`YYYY-MM-DD`). */
export function monthEndOf(today: string): string {
  const first = `${today.slice(0, 7)}-01`;
  const [y, m] = [Number(first.slice(0, 4)), Number(first.slice(5, 7))];
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return addDays(next, -1);
}

/** What the matcher needs of an expense — structural, so the movements module stays out. */
export type SpentMovement = {
  type: string;
  categoryId: string | null;
  source: { type: string; id: string };
  pocketId?: string | null;
  occurredOn: string;
};

/**
 * Which caps a saved expense counted in, in the order the result card lists them:
 * its category, its pocket, then the account it left.
 *
 * Only an **expense of this month** counts — an income or a transfer never touches a cap,
 * and a movement dated last month sits in last month's figures. A card is not an account
 * cap's business either: only `source.type === 'account'` matches the account caps.
 */
export function touchedCaps(
  snapshot: BudgetsSnapshot,
  movement: SpentMovement,
): ScopedCap[] {
  if (movement.type !== 'expense') return [];
  if (!movement.occurredOn.startsWith(snapshot.period)) return [];
  return capsOf(snapshot).filter((cap) => {
    switch (cap.kind) {
      case 'category':
        return movement.categoryId !== null && cap.refId === movement.categoryId;
      case 'pocket':
        return !!movement.pocketId && cap.refId === movement.pocketId;
      case 'account':
        return movement.source.type === 'account' && cap.refId === movement.source.id;
    }
  });
}

/** The caps a whole capture touched, each once, in the order they were found. */
export function touchedByAll(
  snapshot: BudgetsSnapshot,
  movements: readonly SpentMovement[],
): ScopedCap[] {
  const seen = new Set<string>();
  const out: ScopedCap[] = [];
  for (const movement of movements) {
    for (const cap of touchedCaps(snapshot, movement)) {
      if (seen.has(cap.id)) continue;
      seen.add(cap.id);
      out.push(cap);
    }
  }
  return out;
}

/** The tabs' counts line: «1 se pasó · 2 van rápido · 5 bien». */
export type ToneCounts = { over: number; fast: number; ok: number };

export function toneCounts(
  caps: readonly Pick<ScopedCap, 'remaining' | 'runsOutOn' | 'used' | 'spent'>[],
): ToneCounts {
  const counts: ToneCounts = { over: 0, fast: 0, ok: 0 };
  for (const cap of caps) counts[capStatus(cap).tone] += 1;
  return counts;
}

/**
 * Home's single line about caps.
 *
 * - no caps → **none** («Pon un tope», and the row opens the new-cap flow);
 * - one over → its name; several → «2 se pasaron»;
 * - `fast` counts as «van rápido»;
 * - neither → **calm** («Todo en orden»).
 */
export type TopesLine =
  | { kind: 'none' }
  | { kind: 'calm' }
  | { kind: 'issues'; over: { count: number; name: string | null }; fast: number };

export function topesLine(caps: readonly { name: string; tone: CapTone }[]): TopesLine {
  if (caps.length === 0) return { kind: 'none' };
  const over = caps.filter((cap) => cap.tone === 'over');
  const fast = caps.filter((cap) => cap.tone === 'fast').length;
  if (over.length === 0 && fast === 0) return { kind: 'calm' };
  return {
    kind: 'issues',
    over: {
      count: over.length,
      name: over.length === 1 ? (over[0]?.name ?? null) : null,
    },
    fast,
  };
}

/** The server's bar for talking about pace at all: fewer days than this is one dinner. */
const MIN_DAYS_FOR_PROJECTION = 3;

/**
 * «If the cap were X», before it exists: the same arithmetic the server does
 * (`runs_out_on`), run on this month's spending so the new-cap sheet can say whether the
 * number would hold. It is a preview — once the cap is created the server's answer is the
 * only one shown.
 */
export function previewCap(input: {
  spent: number;
  target: number;
  daysElapsed: number;
  today: string;
}): Pick<Cap, 'spent' | 'remaining' | 'used' | 'runsOutOn'> {
  const { spent, target, daysElapsed, today } = input;
  const remaining = target - spent;
  const used = target > 0 ? spent / target : 0;
  let runsOutOn: string | null = null;
  if (daysElapsed >= MIN_DAYS_FOR_PROJECTION && spent > 0 && remaining > 0) {
    const rate = spent / daysElapsed;
    const day = addDays(today, Math.floor(remaining / rate));
    runsOutOn = day > monthEndOf(today) ? null : day;
  }
  return { spent, remaining, used, runsOutOn };
}
