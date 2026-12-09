import { useMemo } from 'react';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import { useCategories } from '@/modules/categories/presentation/hooks/useCategories';

import type { BudgetsSnapshot } from '../../domain';
import { type CapStatus, type ScopedCap, capStatus, capsOf } from '../utils/caps';

/** A cap with the words and the icon the user reads. Names are never stored with a cap. */
export type CapRow = ScopedCap & {
  name: string;
  icon: string;
  /** The account a pocket lives in, for the line under its name. */
  accountName: string | null;
  status: CapStatus;
};

const FALLBACK_ICON: Record<ScopedCap['kind'], string> = {
  category: 'layout-grid',
  pocket: 'wallet',
  account: 'building-bank',
};

/**
 * Joins the snapshot's caps with the names the client already caches.
 *
 * The API only sends ids — which is what makes renaming a category or a pocket update
 * this screen for free. Category names come from the categories cache, pocket and account
 * names from the accounts overview (which nests the pockets). A cap whose target has
 * since vanished from the cache keeps showing, with a neutral name, rather than
 * disappearing: the number is real either way.
 */
export function useCapRows(snapshot: BudgetsSnapshot | undefined) {
  const categories = useCategories();
  const accounts = useAccounts();

  return useMemo(() => {
    if (!snapshot) return [] as CapRow[];

    const categoryById = new Map((categories.data ?? []).map((c) => [c.id, c] as const));
    const accountById = new Map(
      (accounts.data?.accounts ?? []).map((a) => [a.id, a] as const),
    );
    const pocketById = new Map(
      (accounts.data?.accounts ?? []).flatMap((a) =>
        a.pockets.map((p) => [p.id, p] as const),
      ),
    );

    return capsOf(snapshot).map((cap): CapRow => {
      const category = cap.kind === 'category' ? categoryById.get(cap.refId) : undefined;
      const pocket = cap.kind === 'pocket' ? pocketById.get(cap.refId) : undefined;
      const account = cap.kind === 'account' ? accountById.get(cap.refId) : undefined;
      const host = cap.accountId ? accountById.get(cap.accountId) : undefined;
      return {
        ...cap,
        name: category?.name ?? pocket?.name ?? account?.name ?? '—',
        icon:
          (cap.kind === 'category'
            ? category?.icon
            : cap.kind === 'account'
              ? account?.icon
              : undefined) ?? FALLBACK_ICON[cap.kind],
        accountName: host?.name ?? null,
        status: capStatus(cap),
      };
    });
  }, [snapshot, categories.data, accounts.data]);
}
