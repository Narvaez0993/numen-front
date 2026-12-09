import type { CapTone } from '@/modules/budgets/presentation/utils/caps';

/** The one cap worth a word after a save: the worst one, and how many more there are. */
export type ResultAlert = { tone: 'over' | 'fast'; name: string; more: number };

/**
 * What the saved pill says about the caps an expense counted in — usually nothing.
 *
 * A cap only earns a word when it needs attention: one that went over beats one
 * running fast, and the rest are counted, not named. Caps that are fine stay out
 * of it: the detail lives in Topes, not in a receipt that leaves in seconds.
 */
export function pickResultAlert(
  caps: readonly { name: string; tone: CapTone }[],
): ResultAlert | null {
  const loud = [
    ...caps.filter((cap) => cap.tone === 'over'),
    ...caps.filter((cap) => cap.tone === 'fast'),
  ];
  const first = loud[0];
  if (first === undefined) return null;
  return {
    tone: first.tone === 'over' ? 'over' : 'fast',
    name: first.name,
    more: loud.length - 1,
  };
}
