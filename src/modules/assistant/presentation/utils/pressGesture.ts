/**
 * Tap-vs-hold for the story player, as a pure controller so the race is
 * testable with fake timers. The rules come from every stories UI ever:
 * a quick touch navigates (left third back, rest next); holding pauses and
 * releasing the hold resumes — a hold release must NEVER also navigate.
 *
 * Two more ways a touch stops being a tap: the finger travelled (it was a drag,
 * whatever caught it), or another gesture took the touch over — the swipe down
 * that closes the player calls `cancel()`, and the release that follows is then
 * nobody's business.
 */

export const HOLD_DELAY_MS = 220;

/** How far a finger may wander and still be tapping, in points. */
export const TAP_SLOP = 12;

export type TapZone = 'back' | 'next';

export type TouchPoint = { x: number; y: number };

/** Where a tap lands, from the touch's horizontal fraction of the screen. */
export function classifyTap(xRatio: number): TapZone {
  return xRatio < 1 / 3 ? 'back' : 'next';
}

type Handlers = {
  onHoldStart: () => void;
  onHoldEnd: () => void;
  onTap: (zone: TapZone) => void;
};

type TimerFns = {
  set: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clear: (id: ReturnType<typeof setTimeout>) => void;
};

const REAL_TIMERS: TimerFns = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (id) => clearTimeout(id),
};

function travelled(from: TouchPoint | null, to: TouchPoint | undefined): boolean {
  if (!from || !to) return false;
  return Math.hypot(to.x - from.x, to.y - from.y) > TAP_SLOP;
}

export function createPressController(
  handlers: Handlers,
  timers: TimerFns = REAL_TIMERS,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let holding = false;
  let cancelled = false;
  // Captured on pressIn, BEFORE the hold timer can fire: the zone belongs to
  // where the finger landed, not to where it was released.
  let xRatio = 0;
  let origin: TouchPoint | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      timers.clear(timer);
      timer = null;
    }
  };

  return {
    pressIn(ratio: number, point?: TouchPoint) {
      clearTimer();
      xRatio = ratio;
      origin = point ?? null;
      holding = false;
      cancelled = false;
      timer = timers.set(() => {
        timer = null;
        holding = true;
        handlers.onHoldStart();
      }, HOLD_DELAY_MS);
    },
    pressOut(point?: TouchPoint) {
      clearTimer();
      if (cancelled) {
        cancelled = false;
        return;
      }
      if (holding) {
        holding = false;
        handlers.onHoldEnd();
        return;
      }
      if (travelled(origin, point)) return;
      handlers.onTap(classifyTap(xRatio));
    },
    /** Another gesture owns this touch now: no tap, and no hold-end either —
     *  whoever cancelled decides when the story runs again. */
    cancel() {
      clearTimer();
      holding = false;
      cancelled = true;
    },
    /** The player is going away: nothing may fire after it. */
    dispose() {
      clearTimer();
      holding = false;
      cancelled = true;
    },
  };
}
