import type { Movement } from '../../domain';

/** How many movements each account, card, goal and pocket has in what is shown. */
export type PlaceCounts = {
  total: number;
  /** By account, card or goal: a movement counts for where it left and where it landed. */
  bySource: Record<string, number>;
  byPocket: Record<string, number>;
};

/**
 * The numbers the account filter shows next to each row, so you see where the
 * month's movements are before choosing. A transfer between two accounts counts
 * once in each, which is also what filtering by either of them shows.
 */
export function countByPlace(movements: readonly Movement[]): PlaceCounts {
  const bySource: Record<string, number> = {};
  const byPocket: Record<string, number> = {};
  for (const movement of movements) {
    const ids = new Set([movement.source.id]);
    if (movement.destination) ids.add(movement.destination.id);
    for (const id of ids) bySource[id] = (bySource[id] ?? 0) + 1;
    if (movement.pocketId)
      byPocket[movement.pocketId] = (byPocket[movement.pocketId] ?? 0) + 1;
  }
  return { total: movements.length, bySource, byPocket };
}
