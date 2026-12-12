/**
 * Where the player goes: the rules every stories UI shares, pinned so the
 * gestures can be rewired without anyone re-deciding them.
 */
import {
  auroraVariant,
  clampIndex,
  CLOSE_DISTANCE,
  CLOSE_VELOCITY,
  dragOffset,
  indexAfterClock,
  indexAfterTap,
  isCloseSwipe,
  nextCard,
  STORY_SECONDS,
  storiesSeconds,
  storyDurationMs,
} from '../storyEngine';

describe('story durations', () => {
  it('give every Corte story its own clock, 7–10 seconds like the boards', () => {
    for (const seconds of Object.values(STORY_SECONDS)) {
      expect(seconds).toBeGreaterThanOrEqual(7);
      expect(seconds).toBeLessThanOrEqual(10);
    }
    expect(storyDurationMs('weekdays')).toBe(10_000);
    expect(storyDurationMs('caps')).toBe(8_000);
  });

  it('give the week’s six their clocks too, and sum to what the cover says', () => {
    expect(storyDurationMs('week_cover')).toBe(7_000);
    expect(
      storiesSeconds([
        'week_cover',
        'week_days',
        'week_categories',
        'week_caps',
        'upcoming',
        'week_play',
      ]),
    ).toBe(48);
  });
});

describe('indexAfterTap', () => {
  it('moves one story either way', () => {
    expect(indexAfterTap(3, 'next', 10)).toBe(4);
    expect(indexAfterTap(3, 'back', 10)).toBe(2);
  });

  it('back on the first story restarts it', () => {
    expect(indexAfterTap(0, 'back', 10)).toBe(0);
  });

  it('next on the last story goes nowhere — the last one waits', () => {
    expect(indexAfterTap(9, 'next', 10)).toBeNull();
  });

  it('has nowhere to go without stories', () => {
    expect(indexAfterTap(0, 'next', 0)).toBeNull();
  });
});

describe('indexAfterClock', () => {
  it('advances when a story runs out, and stops on the last', () => {
    expect(indexAfterClock(0, 10)).toBe(1);
    expect(indexAfterClock(9, 10)).toBeNull();
  });
});

describe('clampIndex', () => {
  it('keeps a remembered index inside the Corte', () => {
    expect(clampIndex(12, 10)).toBe(9);
    expect(clampIndex(-1, 10)).toBe(0);
    expect(clampIndex(3, 0)).toBe(0);
  });
});

describe('swipe down to close', () => {
  it('closes past the distance, or on a flick', () => {
    expect(isCloseSwipe(CLOSE_DISTANCE, 0)).toBe(true);
    expect(isCloseSwipe(60, CLOSE_VELOCITY)).toBe(true);
  });

  it('springs back on a short, slow drag — and never on a flick of a few points', () => {
    expect(isCloseSwipe(60, 200)).toBe(false);
    expect(isCloseSwipe(10, CLOSE_VELOCITY * 2)).toBe(false);
  });

  it('follows the finger down and resists it going up', () => {
    expect(dragOffset(90)).toBe(90);
    expect(dragOffset(-60)).toBe(-10);
  });
});

describe('nextCard', () => {
  it('cycles the three share cards', () => {
    expect([0, 1, 2].map((card) => nextCard(card, 3))).toEqual([1, 2, 0]);
  });
});

describe('auroraVariant', () => {
  it('walks the five arrangements as the stories advance', () => {
    expect([0, 1, 4, 5, 9].map(auroraVariant)).toEqual([0, 1, 4, 0, 4]);
  });
});
