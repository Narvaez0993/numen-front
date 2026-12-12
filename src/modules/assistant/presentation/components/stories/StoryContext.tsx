import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import type { AgentOutput } from '../../../domain/types/AgentFeed';
import type { HapticKind } from './haptics';

/**
 * What a story needs to know about where it is drawn.
 *
 * The same ten components render in the player (full screen, animated, on a
 * clock) and in the list (one under the other, still). Rather than two sets of
 * props threaded through every piece, a story reads this: `layout` for the few
 * places the two differ in shape, `animate` for every entrance, and the player's
 * hooks — which in the list simply do nothing.
 */
export type StoryLayout = 'story' | 'list';

export type StoryContextValue = {
  corte: AgentOutput;
  layout: StoryLayout;
  /** Entrances run. Off in the list; the reduced-motion setting turns it off too
   *  (read it through `useMotionOn`, never this alone). */
  animate: boolean;
  haptic: (kind: HapticKind) => void;
  /** Stop the clock where it is: the quiz waiting for a guess, a play being used. */
  block: () => void;
  /** Let the clock run again — from zero when `restart`. */
  release: (restart?: boolean) => void;
  /** Go to the next story, as the footer would. */
  next: () => void;
};

const noop = () => {};

const StoryContext = createContext<StoryContextValue | null>(null);

export function StoryProvider({
  value,
  children,
}: {
  value: StoryContextValue;
  children: ReactNode;
}) {
  return <StoryContext.Provider value={value}>{children}</StoryContext.Provider>;
}

/** The list's context: still, and nothing to drive. */
export function useListStoryContext(corte: AgentOutput): StoryContextValue {
  return useMemo(
    () => ({
      corte,
      layout: 'list' as const,
      animate: false,
      haptic: noop,
      block: noop,
      release: noop,
      next: noop,
    }),
    [corte],
  );
}

export function useStory(): StoryContextValue {
  const value = useContext(StoryContext);
  if (!value) throw new Error('A story must be rendered inside <StoryProvider>');
  return value;
}

/**
 * Whether this piece should move. Respecting the phone's reduce-motion setting
 * is not a nicety here: a screen of springing bars and orbiting light is exactly
 * what that setting exists to stop. With it on, every piece renders its final
 * state at once.
 */
export function useMotionOn(): boolean {
  const { animate } = useStory();
  const reduced = useReducedMotion();
  return animate && !reduced;
}
