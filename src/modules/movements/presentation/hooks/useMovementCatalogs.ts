import { useMemo } from 'react';

import { useAccounts } from '@/modules/accounts/presentation/hooks/useAccounts';
import type { CategoryFlow } from '@/modules/categories/domain/types/Category';
import { useCategories } from '@/modules/categories/presentation/hooks/useCategories';
import { useGoals } from '@/modules/goals/presentation/hooks/useGoals';
import type { AccentColor } from '@/shared/domain';

import { toIsoDate } from '@/shared/presentation/utils/dates';

import type { SourceRef, SourceType } from '../../domain';

/** A movement's source, resolved for display. Carries its `type` because an id
 * alone cannot say whether it is an account or a card. */
export type ResolvedSource = {
  id: string;
  type: SourceType;
  name: string;
  icon: string;
  color: AccentColor;
};

export type ResolvedCategory = {
  id: string;
  name: string;
  icon: string;
  color: AccentColor;
  /** Expense or income: the category filter lists them in their own cards. */
  flow: CategoryFlow;
};

export type MovementCatalogs = {
  categoryById: Record<string, ResolvedCategory>;
  sourceById: Record<string, ResolvedSource>;
  /** A pocket's name by id: an expense paid from a pocket says «Gastos del mes»,
   *  not the bank the pocket lives in. */
  pocketNameById: Record<string, string>;
  /** Each account's pockets in its own order — the account filter lists them
   *  under their account. */
  pocketsByAccountId: Record<string, { id: string; name: string }[]>;
  isLoading: boolean;
  isError: boolean;
};

/**
 * Joins a movement's ids with the category and source lists — both already
 * cached by their own screens, so this costs no extra request.
 *
 * The API stores only references on purpose: renaming a category then updates the
 * whole history for free, instead of leaving stale copies behind.
 */
export function useMovementCatalogs(): MovementCatalogs {
  const categories = useCategories();
  const accounts = useAccounts();
  // Pockets are transfer endpoints too: a contribution row reads "→ Viaje a Japón".
  const goals = useGoals(useMemo(() => toIsoDate(new Date()), []));

  return useMemo(() => {
    const categoryById: Record<string, ResolvedCategory> = {};
    for (const category of categories.data ?? []) {
      categoryById[category.id] = {
        id: category.id,
        name: category.name,
        icon: category.icon,
        color: category.color === 'neutral' ? 'mint' : category.color,
        flow: category.flow,
      };
    }

    const sourceById: Record<string, ResolvedSource> = {};
    const pocketNameById: Record<string, string> = {};
    const pocketsByAccountId: Record<string, { id: string; name: string }[]> = {};
    for (const account of accounts.data?.accounts ?? []) {
      for (const pocket of account.pockets) pocketNameById[pocket.id] = pocket.name;
      pocketsByAccountId[account.id] = account.pockets.map((pocket) => ({
        id: pocket.id,
        name: pocket.name,
      }));
      sourceById[account.id] = {
        id: account.id,
        type: 'account',
        name: account.name,
        icon: account.icon,
        color: account.color,
      };
    }
    for (const card of accounts.data?.creditCards ?? []) {
      sourceById[card.id] = {
        id: card.id,
        type: 'credit_card',
        name: card.name,
        icon: card.icon,
        color: card.color,
      };
    }
    for (const goal of goals.data?.goals ?? []) {
      sourceById[goal.id] = {
        id: goal.id,
        type: 'goal',
        name: goal.name,
        icon: goal.icon,
        color: goal.color,
      };
    }

    return {
      categoryById,
      sourceById,
      pocketNameById,
      pocketsByAccountId,
      isLoading: categories.isLoading || accounts.isLoading,
      isError: categories.isError || accounts.isError,
    };
  }, [
    categories.data,
    categories.isLoading,
    categories.isError,
    accounts.data,
    accounts.isLoading,
    accounts.isError,
    goals.data,
  ]);
}

/** The source shown on a row: a transfer is named by where the money landed. */
export function displaySource(
  catalogs: MovementCatalogs,
  source: SourceRef,
  destination: SourceRef | null,
): ResolvedSource | undefined {
  return catalogs.sourceById[destination?.id ?? source.id];
}
