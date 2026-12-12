import {
  isMonthEnd,
  type Movement,
  type MovementType,
  type SourceRef,
} from '@/modules/movements/domain';

/** What was used the last time something was written down with the same words. */
export type Recollection = {
  categoryId: string | null;
  source: SourceRef;
};

/**
 * What the app remembers about how this person registers things.
 *
 * It is what lets a capture skip questions it would otherwise have to ask: the
 * category of «Almuerzo» is whatever «Almuerzo» was last time, and money that
 * the sentence did not say the origin of came out of wherever money usually
 * comes out of. Every answer here is visible on the card it lands on, so a wrong
 * guess costs one tap to fix, where a question would have cost one tap every
 * single time.
 */
export type CaptureMemory = {
  /** Category ids of this flow, most used first. Unused ones are not listed. */
  categoryRanking: (flow: 'expense' | 'income') => string[];
  /** The last movement of this type written with these words, if any. */
  recall: (description: string, type: MovementType) => Recollection | null;
  /** Where money of this type usually goes out of (or into): the most recent
   *  one in this category when it has history, else the most recent of the type. */
  usualSource: (type: MovementType, categoryId?: string | null) => SourceRef | null;
  /**
   * Whether an income written with these words goes to the next month: it does
   * when the last one with the same words, at the end of a month, was marked
   * that way. Unmarking that one forgets it; a payday mid-month (nothing to
   * mark) neither remembers nor forgets.
   */
  marksNextMonth: (description: string) => boolean;
};

/** «  Almuerzo  con Juan » and «almuerzo con juan» are the same words. */
export function normalizeDescription(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Under this a prefix says nothing — «ca» is café, casa and carro at once. */
const MIN_PREFIX = 4;

const firstWord = (text: string) => text.split(' ')[0] ?? '';

export function buildCaptureMemory(movements: readonly Movement[]): CaptureMemory {
  // Most recent first. The sort is stable, so movements of the same day keep
  // the API's own order, which is already newest first.
  const recent = [...movements].sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));

  const counts = new Map<string, number>();
  for (const movement of recent) {
    if (movement.type === 'transfer' || movement.categoryId === null) continue;
    const key = `${movement.type}:${movement.categoryId}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return {
    categoryRanking: (flow) =>
      [...counts.entries()]
        .filter(([key]) => key.startsWith(`${flow}:`))
        .sort((a, b) => b[1] - a[1])
        .map(([key]) => key.slice(flow.length + 1)),

    recall: (description, type) => {
      const words = normalizeDescription(description);
      if (words.length === 0) return null;
      const sameType = recent.filter((movement) => movement.type === type);
      const exact = sameType.find(
        (movement) => normalizeDescription(movement.description) === words,
      );
      const loose =
        exact ??
        (words.length >= MIN_PREFIX
          ? sameType.find((movement) => {
              const theirs = normalizeDescription(movement.description);
              return (
                theirs.startsWith(words) ||
                (firstWord(words).length >= MIN_PREFIX &&
                  firstWord(theirs) === firstWord(words))
              );
            })
          : undefined);
      return loose ? { categoryId: loose.categoryId, source: loose.source } : null;
    },

    usualSource: (type, categoryId) => {
      const sameType = recent.filter((movement) => movement.type === type);
      const inCategory =
        categoryId != null
          ? sameType.find((movement) => movement.categoryId === categoryId)
          : undefined;
      return (inCategory ?? sameType[0])?.source ?? null;
    },

    marksNextMonth: (description) => {
      const words = normalizeDescription(description);
      if (words.length === 0) return false;
      const last = recent.find(
        (movement) =>
          movement.type === 'income' &&
          (movement.countsIn !== null || isMonthEnd(movement.occurredOn)) &&
          normalizeDescription(movement.description) === words,
      );
      return last !== undefined && last.countsIn !== null;
    },
  };
}
