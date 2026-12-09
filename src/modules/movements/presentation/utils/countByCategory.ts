import type { Movement } from '../../domain';

/** How many movements each category has in what is shown. */
export type CategoryCounts = {
  total: number;
  byCategory: Record<string, number>;
};

/**
 * The numbers the category filter shows next to each row, so you see where the
 * month's movements are before choosing. A movement with no category counts only
 * in the total.
 */
export function countByCategory(movements: readonly Movement[]): CategoryCounts {
  const byCategory: Record<string, number> = {};
  for (const { categoryId } of movements) {
    if (categoryId) byCategory[categoryId] = (byCategory[categoryId] ?? 0) + 1;
  }
  return { total: movements.length, byCategory };
}
