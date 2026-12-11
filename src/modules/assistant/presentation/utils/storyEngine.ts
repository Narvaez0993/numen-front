/**
 * The story player's rules, without React: how long each story lasts, where a
 * tap or the clock moves you, and when a drag down means «close». The player
 * only wires these to gestures and to the UI-thread clock.
 */
import type { SlideType } from '../../domain/types/AgentFeed';

import type { TapZone } from './pressGesture';

/**
 * Seconds per story, the Corte's and the week's — the clocks of the approved
 * boards. The ones with more to read or watch (the line drawing itself, the quiz
 * after its reveal, the play) get longer.
 */
export const STORY_SECONDS: Record<SlideType, number> = {
  month_line: 10,
  income_vs_spend: 8,
  categories: 8,
  small_purchases: 9,
  weekdays: 10,
  caps: 8,
  fixed_charges: 8,
  mode: 9,
  next_month: 9,
  share: 10,
  week_cover: 7,
  week_days: 8,
  week_categories: 8,
  week_caps: 9,
  upcoming: 8,
  week_play: 8,
};

/** How long a run of stories plays, in seconds — the week's cover says it. */
export function storiesSeconds(types: SlideType[]): number {
  return types.reduce((sum, type) => sum + STORY_SECONDS[type], 0);
}

export function storyDurationMs(type: SlideType): number {
  return STORY_SECONDS[type] * 1000;
}

export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(index, 0), count - 1);
}

/**
 * Where a tap takes you. Back on the first story restarts it (same index — the
 * player rewinds it); next on the last one goes nowhere (`null`) — the last story
 * waits for its own buttons.
 */
export function indexAfterTap(
  index: number,
  zone: TapZone,
  count: number,
): number | null {
  if (count <= 0) return null;
  if (zone === 'next') return index < count - 1 ? index + 1 : null;
  return clampIndex(index - 1, count);
}

/** Where the clock takes you when a story runs out: on, or nowhere on the last. */
export function indexAfterClock(index: number, count: number): number | null {
  return index < count - 1 ? index + 1 : null;
}

/** A drag down closes when it went far enough, or was flicked. */
export const CLOSE_DISTANCE = 120;
export const CLOSE_VELOCITY = 900;

export function isCloseSwipe(translationY: number, velocityY: number): boolean {
  'worklet';
  if (translationY >= CLOSE_DISTANCE) return true;
  return velocityY >= CLOSE_VELOCITY && translationY > 24;
}

/** How a dragged story follows the finger: 1:1 down, a little resistance up. */
export function dragOffset(translationY: number): number {
  'worklet';
  return translationY > 0 ? translationY : translationY / 6;
}

/** The share cards cycle: tapping the last one comes back to the first. */
export function nextCard(current: number, count: number): number {
  return count <= 0 ? 0 : (current + 1) % count;
}

/** Five arrangements of the aurora's blobs, walked as the stories advance. */
export const AURORA_VARIANTS = 5;

export function auroraVariant(index: number): number {
  return ((index % AURORA_VARIANTS) + AURORA_VARIANTS) % AURORA_VARIANTS;
}
