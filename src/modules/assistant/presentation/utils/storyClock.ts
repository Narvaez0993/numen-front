/**
 * The story player's clock, as a pure controller so the timing rules are
 * testable with fake timers.
 *
 * The bar on screen is drawn on the UI thread (`animate` hands it a start and a
 * remaining duration); THIS keeps the authoritative time in JS — elapsed
 * milliseconds and the timer that ends the story — so pausing never has to read
 * a shared value back from the UI thread. The two agree because the bar is told
 * exactly where to resume from.
 *
 * It runs only when nothing holds it. Holds have reasons — a finger resting on
 * the screen, a drag toward closing, the story itself waiting (the quiz before
 * its answer, a play being used) — and releasing one does not release the
 * others: a quiz that is still open keeps the clock stopped after the finger
 * lifts.
 */

export type HoldReason = 'hold' | 'drag' | 'story';

type Deps = {
  now: () => number;
  /** Draw the bar from `fraction` to full in `remainingMs`. */
  animate: (fraction: number, remainingMs: number) => void;
  /** Stop the bar where it is, at `fraction`. */
  freeze: (fraction: number) => void;
  /** The story ran out. */
  onEnd: () => void;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
};

export function createStoryClock(deps: Deps) {
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((id) => clearTimeout(id));

  let duration = 0;
  let elapsed = 0;
  let runningSince: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let ended = false;
  const holds = new Set<HoldReason>();

  const fraction = () => (duration > 0 ? Math.min(1, elapsed / duration) : 1);

  const stopTimer = () => {
    if (timer !== null) {
      clearTimer(timer);
      timer = null;
    }
  };

  /** Fold the running stretch into `elapsed` and stop. */
  const settle = () => {
    if (runningSince !== null) {
      elapsed = Math.min(duration, elapsed + (deps.now() - runningSince));
      runningSince = null;
    }
    stopTimer();
  };

  const run = () => {
    if (ended || holds.size > 0 || runningSince !== null || duration <= 0) return;
    const remaining = Math.max(0, duration - elapsed);
    runningSince = deps.now();
    deps.animate(fraction(), remaining);
    timer = setTimer(() => {
      timer = null;
      runningSince = null;
      elapsed = duration;
      ended = true;
      deps.onEnd();
    }, remaining);
  };

  return {
    /**
     * A story begins: from zero, running unless something holds it. A finger or
     * a drag carry over; the previous story's own hold does not — unless
     * `keepStoryHold`, for the first story, whose hold (the quiz opening the
     * Corte) lands before the player gets to start it.
     */
    start(durationMs: number, options: { keepStoryHold?: boolean } = {}) {
      settle();
      if (!options.keepStoryHold) holds.delete('story');
      duration = durationMs;
      elapsed = 0;
      ended = false;
      deps.freeze(0);
      run();
    },
    hold(reason: HoldReason) {
      if (holds.has(reason)) return;
      holds.add(reason);
      if (runningSince !== null) {
        settle();
        deps.freeze(fraction());
      }
    },
    /** Drop one hold; the clock runs again once none is left. `restart` begins
     *  the story's time from zero (the quiz, once answered). */
    release(reason: HoldReason, options: { restart?: boolean } = {}) {
      holds.delete(reason);
      if (options.restart) {
        settle();
        elapsed = 0;
        ended = false;
        deps.freeze(0);
      }
      run();
    },
    isHeld(reason?: HoldReason) {
      return reason ? holds.has(reason) : holds.size > 0;
    },
    fraction,
    /** The player is leaving: no timer may outlive it. */
    stop() {
      settle();
      ended = true;
    },
  };
}
