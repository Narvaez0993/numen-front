import type { FilterOption } from '@/shared/presentation/components/FilterChip';

import type { MovementCatalogs } from '../hooks/useMovementCatalogs';

/**
 * What the «Cuenta» filter offers: every account, card and goal, and right under
 * each account its pockets, indented. A pocket is a part of its account, so it
 * sits inside it — the same shape «¿De dónde sale?» draws.
 *
 * Ids are unique across accounts and pockets, so one value is enough; the screen
 * tells them apart with `pocketNameById`.
 */
export function accountFilterOptions(catalogs: MovementCatalogs): FilterOption[] {
  const options: FilterOption[] = [];
  for (const source of Object.values(catalogs.sourceById)) {
    options.push({ value: source.id, label: source.name });
    for (const pocket of catalogs.pocketsByAccountId[source.id] ?? []) {
      options.push({
        value: pocket.id,
        label: pocket.name,
        nested: true,
        keywords: source.name,
      });
    }
  }
  return options;
}
