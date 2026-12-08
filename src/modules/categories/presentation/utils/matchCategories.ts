/** One category found by what was typed, and where in its name. */
export type CategoryMatch<T> = {
  item: T;
  /** The typed part, as indexes into the name as it is shown. */
  start: number;
  end: number;
};

const isWordChar = (char: string) =>
  /[0-9]/.test(char) || char.toLowerCase() !== char.toUpperCase();

/**
 * Lower case and no accents, one character for each character, so an index
 * found in the folded name is the same index in the name on screen.
 */
export function fold(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const char = text.charAt(i);
    const bare = char
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    out += bare.charAt(0) || char;
  }
  return out;
}

/**
 * The categories that answer to what was typed, best first.
 *
 * Accents and capitals never matter («cafe» finds Café), and any word of a name
 * counts («fu» finds Comida fuera). A word that starts with what was typed beats
 * one that only has it inside; within each, the order they came in is kept, so
 * the caller decides it (the most used first).
 */
export function matchCategories<T extends { name: string }>(
  query: string,
  items: readonly T[],
): CategoryMatch<T>[] {
  const needle = fold(query.trim().replace(/\s+/g, ' '));
  if (!needle) return [];

  const atWordStart: CategoryMatch<T>[] = [];
  const inside: CategoryMatch<T>[] = [];
  for (const item of items) {
    const name = fold(item.name);
    let found = -1;
    let wordStart = false;
    for (let at = name.indexOf(needle); at >= 0; at = name.indexOf(needle, at + 1)) {
      if (found < 0) found = at;
      if (at === 0 || !isWordChar(name.charAt(at - 1))) {
        found = at;
        wordStart = true;
        break;
      }
    }
    if (found < 0) continue;
    const match = { item, start: found, end: found + needle.length };
    (wordStart ? atWordStart : inside).push(match);
  }
  return [...atWordStart, ...inside];
}
